"use server";

/**
 * Form actions of the booking flow. Server Actions are public endpoints: every field is checked again
 * here, and the API checks it once more (the API is the source of truth, OWASP API3).
 * `redirect` throws, so it is always called outside try/catch.
 */
import { redirect } from "next/navigation";
import type { Locale } from "@/lib/hotel";
import { ApiError } from "@/lib/api";
import {
  cancelBooking,
  createBooking,
  createHold,
  getBooking,
  getDemoGuide,
  idempotencyKey,
  simulatePayment,
} from "@/lib/booking";
import { isCountryCode } from "@/lib/countries";
import { hasLocale, href } from "@/lib/i18n";

const ID = /^[A-Za-z0-9_-]{4,64}$/;
const CODE = /^[A-Za-z0-9-]{4,20}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^[+0-9 ()-]*$/;
const OPTIONS = ["late_arrival", "early_check_in", "high_floor", "twin_beds", "baby_cot", "celebration"] as const;

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

function locale(l: string): Locale {
  if (!hasLocale(l)) throw new Error("unknown locale");
  return l;
}

// ---------------------------------------------------------------- step 2 -> 3: hold the room

export async function holdRoom(lang: string, formData: FormData) {
  const l = locale(lang);
  const quoteId = str(formData, "quote_id", 64);
  const nonce = str(formData, "nonce", 64);
  const back = str(formData, "back", 600);
  if (!ID.test(quoteId) || !nonce) throw new Error("invalid form");
  const safeBack = back.startsWith(`/${l}/book`) ? back : href(l, "/book");
  let target: string;
  try {
    const hold = await createHold(l, quoteId, idempotencyKey(nonce, quoteId));
    target = href(l, `/book/details?hold=${encodeURIComponent(hold.hold_id)}`);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    const code = e.code === "ROOM_SOLD_OUT" ? "sold_out" : e.code === "QUOTE_EXPIRED" ? "expired" : "generic";
    target = `${safeBack}${safeBack.includes("?") ? "&" : "?"}error=${code}`;
  }
  redirect(target);
}

// ---------------------------------------------------------------- step 3 -> 4: guest details

export type DetailsField = "first_name" | "last_name" | "email" | "phone" | "country" | "accept_policy";
export type DetailsState = {
  errors: Partial<Record<DetailsField, "required" | "invalidEmail" | "invalidPhone" | "mustAgree">>;
  values: Record<string, string>;
  options: string[];
  message?: "fixErrors" | "expired" | "failed";
} | null;

export async function submitDetails(lang: string, holdId: string, nonce: string, _prev: DetailsState, formData: FormData): Promise<DetailsState> {
  const l = locale(lang);
  if (!ID.test(holdId)) throw new Error("invalid hold");
  const values = {
    first_name: str(formData, "first_name", 100),
    last_name: str(formData, "last_name", 100),
    email: str(formData, "email", 254),
    phone: str(formData, "phone", 40),
    country: str(formData, "country", 2).toUpperCase(),
    note: str(formData, "note", 500),
    payment_method: str(formData, "payment_method", 10) === "card" ? "card" : "promptpay",
    marketing: formData.get("marketing") ? "1" : "",
  };
  const options = formData.getAll("options").map(String).filter((o) => (OPTIONS as readonly string[]).includes(o));
  const errors: NonNullable<DetailsState>["errors"] = {};
  if (!values.first_name) errors.first_name = "required";
  if (!values.last_name) errors.last_name = "required";
  if (!values.email) errors.email = "required";
  else if (!EMAIL.test(values.email)) errors.email = "invalidEmail";
  if (!PHONE.test(values.phone)) errors.phone = "invalidPhone";
  if (!isCountryCode(values.country)) errors.country = "required";
  if (!formData.get("accept_policy")) errors.accept_policy = "mustAgree";
  if (Object.keys(errors).length) return { errors, values, options, message: "fixErrors" };

  const body = {
    hold_id: holdId,
    guest: {
      first_name: values.first_name,
      last_name: values.last_name,
      email: values.email,
      phone: values.phone || null,
      country: values.country,
      language: l,
      marketing_consent: values.marketing === "1",
    },
    special_requests: { options, note: values.note || null },
    payment_method: values.payment_method as "promptpay" | "card",
    accept_policy: true as const,
  };
  let target: string;
  try {
    const b = await createBooking(l, body, idempotencyKey(nonce, body));
    target = href(l, `/book/payment?code=${encodeURIComponent(b.code)}&t=${encodeURIComponent(b.access_token ?? "")}`);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    const expired = e.code === "HOLD_EXPIRED" || e.status === 404;
    return { errors: {}, values, options, message: expired ? "expired" : "failed" };
  }
  redirect(target);
}

// ---------------------------------------------------------------- step 4: test-mode payment

export async function pay(lang: string, code: string, token: string, outcome: "succeeded" | "failed", nonce: string) {
  const l = locale(lang);
  if (!CODE.test(code) || !ID.test(token) || (outcome !== "succeeded" && outcome !== "failed")) throw new Error("invalid");
  const q = `code=${encodeURIComponent(code)}&t=${encodeURIComponent(token)}`;
  let target = href(l, `/book/payment?${q}`);
  try {
    const b = await simulatePayment(l, code, token, outcome, idempotencyKey(nonce, outcome));
    if (b.status === "confirmed") target = href(l, `/book/confirmation/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e; // the payment page shows why (expired, already paid)
  }
  redirect(target);
}

// ---------------------------------------------------------------- manage booking

export type FindState = { notFound: boolean; code: string; email: string } | null;

export async function findBooking(lang: string, _prev: FindState, formData: FormData): Promise<FindState> {
  const l = locale(lang);
  const code = str(formData, "code", 20).toUpperCase();
  const email = str(formData, "email", 254);
  if (!CODE.test(code) || !EMAIL.test(email)) return { notFound: true, code, email };
  const b = await getBooking(l, code, { email });
  if (!b?.access_token) return { notFound: true, code, email };
  redirect(href(l, `/manage/${encodeURIComponent(b.code)}?t=${encodeURIComponent(b.access_token)}`));
}

/** Demo guide: opens the shared sample booking. Takes nothing from the form, the API names the booking. */
export async function openSampleBooking(lang: string) {
  const l = locale(lang);
  const guide = await getDemoGuide(l);
  const sample = guide?.sample_booking;
  const b = sample ? await getBooking(l, sample.code, { email: sample.email }) : null;
  if (!b?.access_token) redirect(href(l, "/manage"));
  redirect(href(l, `/manage/${encodeURIComponent(b.code)}?t=${encodeURIComponent(b.access_token)}`));
}

export async function cancelStay(lang: string, code: string, token: string, nonce: string) {
  const l = locale(lang);
  if (!CODE.test(code) || !ID.test(token)) throw new Error("invalid");
  const base = href(l, `/manage/${encodeURIComponent(code)}?t=${encodeURIComponent(token)}`);
  let target = `${base}&done=1`;
  try {
    await cancelBooking(l, code, token, idempotencyKey(nonce, "cancel"));
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    target = `${base}&error=1`;
  }
  redirect(target);
}
