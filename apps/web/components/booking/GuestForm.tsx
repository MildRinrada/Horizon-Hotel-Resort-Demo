"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Info } from "lucide-react";
import type { DetailsField, DetailsState } from "@/app/[lang]/(site)/book/actions";
import type { Dict } from "@/lib/i18n";
import { SubmitButton } from "./SubmitButton";

type Mark = { src: string; name: string; w: number; h: number };
type T = Dict["booking"]["details"];

const OPTION_KEYS = ["late_arrival", "early_check_in", "high_floor", "twin_beds", "baby_cot", "celebration"] as const;

/**
 * Step 3 of the booking flow. Plain HTML fields with server validation (works without JavaScript);
 * errors are tied to their fields for screen readers and the first one is summarised at the top.
 */
export function GuestForm({
  action,
  t,
  countries,
  marks,
}: {
  action: (prev: DetailsState, data: FormData) => Promise<DetailsState>;
  t: T;
  countries: [code: string, name: string][];
  marks: { promptpay: Mark; card: Mark[] };
}) {
  const [state, formAction] = useActionState(action, null);
  const v = state?.values ?? {};
  const err = (f: DetailsField) => state?.errors[f];
  const [noteLen, setNoteLen] = useState((v.note ?? "").length);
  const method = v.payment_method ?? "promptpay";

  const field = (name: DetailsField, label: string, opts: { type?: string; autoComplete?: string; hint?: string; optional?: string } = {}) => {
    const e = err(name);
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`g-${name}`} className="font-medium">
          {label}
          {opts.optional && <span className="font-normal text-ink-soft"> ({opts.optional})</span>}
        </label>
        <input
          id={`g-${name}`}
          name={name}
          type={opts.type ?? "text"}
          autoComplete={opts.autoComplete}
          defaultValue={v[name] ?? ""}
          required={!opts.optional}
          maxLength={name === "email" ? 254 : name === "phone" ? 40 : 100}
          aria-invalid={e ? true : undefined}
          aria-describedby={[e ? `g-${name}-err` : "", opts.hint ? `g-${name}-hint` : ""].filter(Boolean).join(" ") || undefined}
          className="field"
        />
        {opts.hint && <p id={`g-${name}-hint`} className="text-sm text-ink-soft">{opts.hint}</p>}
        {e && (
          <p id={`g-${name}-err`} className="flex items-center gap-1.5 text-sm text-error">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {t[e]}
          </p>
        )}
      </div>
    );
  };

  return (
    <form action={formAction} noValidate className="flex flex-col gap-8">
      <p className="flex gap-3 rounded-sm border border-gold/40 bg-card-cream p-4 text-ink" role="note">
        <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={1.5} aria-hidden="true" />
        {t.demoNote}
      </p>
      {state?.message && (
        <p className="flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t[state.message]}
        </p>
      )}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-4 font-display text-[1.75rem]">{t.contact}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {field("first_name", t.firstName, { autoComplete: "given-name" })}
          {field("last_name", t.lastName, { autoComplete: "family-name" })}
        </div>
        {field("email", t.email, { type: "email", autoComplete: "email", hint: t.emailHint })}
        <div className="grid gap-5 sm:grid-cols-2">
          {field("phone", t.phone, { type: "tel", autoComplete: "tel", hint: t.phoneHint, optional: t.optional })}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="g-country" className="font-medium">{t.country}</label>
            <select
              id="g-country"
              name="country"
              autoComplete="country"
              defaultValue={v.country ?? ""}
              required
              aria-invalid={err("country") ? true : undefined}
              aria-describedby={err("country") ? "g-country-err" : undefined}
              className="field"
            >
              <option value="" disabled>{t.choose}</option>
              {countries.map(([code, name]) => (
                <option key={code} value={code}>{name}</option>
              ))}
            </select>
            {err("country") && (
              <p id="g-country-err" className="flex items-center gap-1.5 text-sm text-error">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                {t.required}
              </p>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-display text-[1.75rem]">{t.requests}</legend>
        <p className="text-ink-soft">{t.requestsHint}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {OPTION_KEYS.map((k) => (
            <label key={k} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border border-line-strong bg-card px-4 has-checked:border-gold has-checked:bg-card-cream">
              <input type="checkbox" name="options" value={k} defaultChecked={state?.options.includes(k)} className="size-4 accent-gold" />
              {t.options[k]}
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="g-note" className="font-medium">
            {t.note} <span className="font-normal text-ink-soft">({t.optional})</span>
          </label>
          <textarea
            id="g-note"
            name="note"
            rows={3}
            maxLength={500}
            defaultValue={v.note ?? ""}
            onChange={(e) => setNoteLen(e.currentTarget.value.length)}
            aria-describedby="g-note-count"
            className="field"
          />
          <p id="g-note-count" className="num self-end text-sm text-ink-soft">
            {t.noteCount.replace("{n}", String(noteLen))}
          </p>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-display text-[1.75rem]">{t.payWith}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["promptpay", "card"] as const).map((m) => (
            <label key={m} className="flex cursor-pointer gap-4 rounded-sm border border-line-strong bg-card p-4 has-checked:border-gold has-checked:bg-card-cream has-checked:shadow-[0_0_0_1px_var(--color-gold)]">
              <input type="radio" name="payment_method" value={m} defaultChecked={method === m} className="mt-1 size-4 accent-gold" />
              <span className="flex flex-col gap-2">
                <span className="font-semibold">{m === "promptpay" ? t.promptpay : t.card}</span>
                <span className="text-sm text-ink-soft">{m === "promptpay" ? t.promptpayHint : t.cardHint}</span>
                <span className="flex items-center gap-3">
                  {(m === "promptpay" ? [marks.promptpay] : marks.card).map((mk) => (
                    // eslint-disable-next-line @next/next/no-img-element -- official acceptance marks, tiny static files
                    <img key={mk.name} src={mk.src} alt={mk.name} width={mk.w} height={mk.h} style={{ height: mk.h, width: "auto" }} />
                  ))}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            name="accept_policy"
            value="1"
            required
            className="mt-1 size-4 accent-gold"
            aria-invalid={err("accept_policy") ? true : undefined}
            aria-describedby={err("accept_policy") ? "g-agree-err" : undefined}
          />
          <span>{t.agree}</span>
        </label>
        {err("accept_policy") && (
          <p id="g-agree-err" className="flex items-center gap-1.5 text-sm text-error">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            {t.mustAgree}
          </p>
        )}
        <label className="flex cursor-pointer items-start gap-3 text-ink-soft">
          <input type="checkbox" name="marketing" value="1" defaultChecked={v.marketing === "1"} className="mt-1 size-4 accent-gold" />
          <span>{t.marketing}</span>
        </label>
      </div>

      <SubmitButton pendingLabel={t.sending} className="btn btn-gold self-start">
        {t.submit}
      </SubmitButton>
    </form>
  );
}
