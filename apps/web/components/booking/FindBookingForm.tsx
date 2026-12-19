"use client";

import { useActionState } from "react";
import { AlertCircle } from "lucide-react";
import type { FindState } from "@/app/[lang]/(site)/book/actions";
import type { Dict } from "@/lib/i18n";
import { SubmitButton } from "./SubmitButton";

/** Booking code + email (OWASP API1): the same answer whether the code or the email is wrong. */
export function FindBookingForm({
  action,
  t,
  example,
}: {
  action: (prev: FindState, data: FormData) => Promise<FindState>;
  t: Dict["booking"]["manage"];
  example: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {state?.notFound && (
        <p className="flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t.notFound}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="m-code" className="font-medium">{t.code}</label>
        <input
          id="m-code"
          name="code"
          required
          maxLength={20}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          defaultValue={state?.code ?? ""}
          aria-describedby="m-code-hint"
          className="field num uppercase"
        />
        <p id="m-code-hint" className="text-sm text-ink-soft">{t.codeHint.replace("{example}", example)}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="m-email" className="font-medium">{t.email}</label>
        <input id="m-email" name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={state?.email ?? ""} className="field" />
      </div>
      <SubmitButton pendingLabel={t.find} className="btn btn-gold self-start">
        {t.find}
      </SubmitButton>
    </form>
  );
}
