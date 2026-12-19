"use client";

import { useParams } from "next/navigation";
import en from "@/dictionaries/en.json";
import th from "@/dictionaries/th.json";

/** Client error boundary: reads the locale from the URL because root params are server-only. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { lang } = useParams<{ lang: string }>();
  const t = (lang === "en" ? en : th).error;
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-5 py-24 sm:px-8">
      <h1 className="text-[length:var(--text-display)]">{t.title}</h1>
      <p className="text-lg text-ink-soft">{t.body}</p>
      <button type="button" className="btn btn-gold" onClick={reset}>
        {t.retry}
      </button>
    </div>
  );
}
