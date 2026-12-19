/**
 * Server-side client of the booking API (plan 10.2). Nothing here is cached: availability, holds and
 * bookings change by the minute, and every amount comes from the engine (rules 14 and 29).
 * Only server components and server actions import this file; the browser never calls the API.
 */
import { createHash } from "node:crypto";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { ApiError } from "./api";

type S = components["schemas"];
export type Availability = S["AvailabilityResponse"];
export type BookingOffer = S["Offer"];
export type Extra = S["Extra"];
export type Quote = S["Quote"];
export type Hold = S["Hold"];
export type Booking = S["Booking"];
export type PenaltyStage = S["PenaltyStage"];
export type PriceLine = S["PriceLine"];
export type TaxLine = S["TaxLine"];
export type CancellationQuote = {
  penalty: S["Money"];
  refund: S["Money"];
  valid_until?: string | null;
  next_change?: string | null;
  can_cancel: boolean;
  blocked_reason?: "channel" | "status" | "arrived" | "sample" | null;
};
export type GuestInput = S["GuestInput"];
export type DemoGuide = S["DemoGuide"];

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8100";

async function call<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  locale: Locale,
  opts: { query?: Record<string, string | number | undefined>; body?: unknown; idempotencyKey?: string } = {},
): Promise<T> {
  const url = new URL(`/v1${path}`, API_URL);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  const headers: Record<string, string> = { "Accept-Language": locale, Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
  const res = await fetch(url, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    cache: "no-store",
  });
  if (!res.ok) {
    const problem = (await res.json().catch(() => ({}))) as { code?: string; title?: string };
    throw new ApiError(res.status, problem.code, problem.title ?? `API ${res.status} for ${path}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** A 404 becomes null: an unknown hold or booking is a normal outcome, not a crash. */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/**
 * Idempotency key for a form submission: the same rendered form sent twice with the same fields
 * (a double click, a retried request) gives the same key, so the API answers with the first result (rule 10).
 */
export function idempotencyKey(nonce: string, payload: unknown): string {
  return createHash("sha256").update(`${nonce}:${JSON.stringify(payload)}`).digest("hex").slice(0, 40);
}

export const getAvailability = (
  locale: Locale,
  q: { checkIn: string; checkOut: string; adults: number; children: number; rooms: number },
) =>
  call<Availability>("GET", "/availability", locale, {
    query: { check_in: q.checkIn, check_out: q.checkOut, adults: q.adults, children: q.children, rooms: q.rooms },
  });

export const getExtras = (locale: Locale, offerId: string) =>
  call<Extra[]>("GET", "/extras", locale, { query: { offer_id: offerId } });

export const createQuote = (locale: Locale, offerId: string, extras: string[]) =>
  call<Quote>("POST", "/quotes", locale, { body: { offer_id: offerId, extras } });

export const createHold = (locale: Locale, quoteId: string, key: string) =>
  call<Hold>("POST", "/holds", locale, { body: { quote_id: quoteId }, idempotencyKey: key });

export const getHold = (locale: Locale, holdId: string) =>
  orNull(call<Hold>("GET", `/holds/${encodeURIComponent(holdId)}`, locale));

export const createBooking = (
  locale: Locale,
  body: {
    hold_id: string;
    guest: GuestInput;
    special_requests: { options: string[]; note: string | null };
    payment_method: "promptpay" | "card";
    accept_policy: true;
  },
  key: string,
) => call<Booking>("POST", "/bookings", locale, { body, idempotencyKey: key });

export const getBooking = (locale: Locale, code: string, auth: { token?: string; email?: string }) =>
  orNull(call<Booking>("GET", `/bookings/${encodeURIComponent(code)}`, locale, { query: auth }));

export const getCancellationQuote = (locale: Locale, code: string, token: string) =>
  orNull(
    call<CancellationQuote>("GET", `/bookings/${encodeURIComponent(code)}/cancellation-quote`, locale, {
      query: { token },
    }),
  );

export const cancelBooking = (locale: Locale, code: string, token: string, key: string) =>
  call<Booking>("POST", `/bookings/${encodeURIComponent(code)}/cancel`, locale, { body: { token }, idempotencyKey: key });

export const simulatePayment = (
  locale: Locale,
  code: string,
  token: string,
  outcome: "succeeded" | "failed",
  key: string,
) =>
  call<Booking>("POST", `/demo/payments/${encodeURIComponent(code)}`, locale, {
    body: { token, outcome },
    idempotencyKey: key,
  });

/** offer_id is "slug~PLAN~check_in~check_out~adults~children~rooms": read back the search it came from. */
export function parseOfferId(id: string) {
  const m = /^([a-z0-9-]{1,64})~([A-Z][A-Z0-9_]{1,15})~(\d{4}-\d{2}-\d{2})~(\d{4}-\d{2}-\d{2})~(\d{1,2})~(\d{1,2})~(\d)$/.exec(id);
  if (!m) return null;
  return {
    roomType: m[1],
    ratePlan: m[2],
    checkIn: m[3],
    checkOut: m[4],
    adults: Number(m[5]),
    children: Number(m[6]),
    rooms: Number(m[7]),
  };
}

/** URL of the room-selection step for a search, optionally with a rate selected. */
export function selectHref(
  base: string,
  s: { checkIn: string; checkOut: string; adults: number; children: number; rooms: number; ages?: (number | null)[] },
  extra: Record<string, string | undefined> = {},
): string {
  const p = new URLSearchParams({
    check_in: s.checkIn,
    check_out: s.checkOut,
    adults: String(s.adults),
    rooms: String(s.rooms),
  });
  if (s.children) {
    p.set("children", String(s.children));
    const ages = s.ages?.filter((a): a is number => a !== null) ?? [];
    if (ages.length === s.children) p.set("ages", ages.join(","));
  }
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v);
  return `${base}?${p.toString()}`;
}

/** What a visitor can try on the demo (20.4 scenes); null when the site is not in demo mode. */
export const getDemoGuide = (locale: Locale) => orNull(call<DemoGuide>("GET", "/demo/guide", locale));
