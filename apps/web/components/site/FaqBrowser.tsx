"use client";

import { type ReactNode, useId, useState } from "react";
import { ArrowRight, BedDouble, ChevronDown, CircleHelp, FileText, type LucideIcon, Plane, Search, Users, X } from "lucide-react";
import type { Faq } from "@/lib/api";
import { STROKE } from "./icons";

/** Icon per FAQ category key from the API; unknown keys get a question mark. */
const CATEGORY_ICONS: Record<string, LucideIcon> = { stay: BedDouble, travel: Plane, family: Users, policy: FileText };

export type FaqBrowserLabels = {
  searchLabel: string;
  searchPlaceholder: string;
  searchSubmit: string;
  found: string;
  foundOne: string;
  noResults: string;
  clear: string;
  topics: string;
};

/**
 * FAQ hero search, topic cards and the two-column question list.
 * Without JavaScript every question is listed and the <details> still open and close;
 * search and the topic cards only narrow or move the view.
 */
export function FaqBrowser({
  faqs,
  categories,
  labels,
  hero,
  heroMedia,
}: {
  faqs: Faq[];
  categories: { key: string; label: string }[];
  labels: FaqBrowserLabels;
  /** title and intro, rendered on the server */
  hero: ReactNode;
  /** the photo on the right of the hero */
  heroMedia: ReactNode;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(categories[0]?.key ?? "");
  const searchId = useId();
  const needle = q.trim().toLocaleLowerCase();
  const shown = needle
    ? faqs.filter((f) => `${f.question} ${f.answer}`.toLocaleLowerCase().includes(needle))
    : faqs;
  const visibleCats = categories.filter((c) => shown.some((f) => f.category === c.key));
  const status = needle
    ? shown.length
      ? (shown.length === 1 ? labels.foundOne : labels.found).replace("{n}", String(shown.length))
      : labels.noResults.replace("{q}", q.trim())
    : "";

  const goTo = (key: string) => {
    setActive(key);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(key)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  return (
    <>
      {/* hero: text and search on the left, photo with an arched gold edge on the right */}
      <section aria-labelledby="faq-title" className="relative overflow-hidden">
        <div className="md:absolute md:-inset-y-[12%] md:right-0 md:w-[56%]">{heroMedia}</div>
        <div className="mx-auto w-full max-w-[88rem] px-5 py-12 sm:px-8 md:py-16 lg:py-20 xl:px-10">
          <div className="relative md:w-[44%] md:pr-8">
            {hero}
            <form
              role="search"
              className="mt-8 flex max-w-[28rem] items-stretch overflow-hidden rounded-sm border border-line-strong bg-card shadow-[0_10px_24px_-16px_var(--color-pine-700)] focus-within:border-gold"
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById("faq-topics")?.scrollIntoView({ block: "start" });
              }}
            >
              <label htmlFor={searchId} className="sr-only">
                {labels.searchLabel}
              </label>
              <span className="flex items-center pl-4 text-ink-soft" aria-hidden="true">
                <Search className="size-5" strokeWidth={STROKE} />
              </span>
              <input
                id={searchId}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={labels.searchPlaceholder}
                autoComplete="off"
                className="min-h-13 min-w-0 flex-1 bg-transparent px-3 text-[1.0625rem] text-ink placeholder:text-ink-soft/80 focus:outline-none"
              />
              {q && (
                <button type="button" onClick={() => setQ("")} className="flex items-center px-2 text-ink-soft hover:text-ink" aria-label={labels.clear}>
                  <X className="size-4" strokeWidth={STROKE} aria-hidden="true" />
                </button>
              )}
              <button type="submit" className="btn-gold flex w-14 items-center justify-center" aria-label={labels.searchSubmit}>
                <ArrowRight className="size-5" strokeWidth={STROKE} aria-hidden="true" />
              </button>
            </form>
            <p className="mt-3 min-h-6 text-[0.9375rem] text-ink-soft" aria-live="polite">
              {status}
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[88rem] px-5 pb-16 sm:px-8 xl:px-10">
        {/* topic cards: jump to a topic; the current one is pine with a pointer */}
        <nav id="faq-topics" aria-label={labels.topics} className="scroll-mt-28 pt-8 md:pt-10">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.key] ?? CircleHelp;
              const on = c.key === active && !needle;
              const disabled = Boolean(needle) && !visibleCats.some((v) => v.key === c.key);
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => goTo(c.key)}
                    disabled={disabled}
                    aria-current={on ? "true" : undefined}
                    className={`relative flex min-h-28 w-full flex-col items-center justify-center gap-2.5 rounded-sm border px-3 py-4 font-display text-[length:clamp(1.25rem,1.1rem+0.5vw,1.625rem)] transition-colors disabled:opacity-40 ${
                      on
                        ? "border-pine bg-pine text-on-pine shadow-[0_14px_28px_-18px_var(--color-pine-700)]"
                        : "border-line-strong bg-card-cream/70 text-ink hover:border-gold hover:bg-card-cream"
                    }`}
                  >
                    <Icon className={`size-9 ${on ? "text-gold-light" : "text-pine"}`} strokeWidth={1.25} aria-hidden="true" />
                    {c.label}
                    {on && (
                      <span
                        className="absolute -bottom-2 left-1/2 size-4 -translate-x-1/2 rotate-45 bg-pine"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* questions in two newspaper columns: topics flow down the left, then the right */}
        <div className="mt-12 gap-x-12 md:columns-2 md:[column-rule:1px_solid_var(--color-line)]">
          {visibleCats.map((c) => (
            <section key={c.key} id={c.key} aria-labelledby={`${c.key}-title`} className="mb-10 break-inside-avoid scroll-mt-28">
              <div className="mb-4 flex items-center gap-5">
                <h2 id={`${c.key}-title`} className="text-[length:clamp(1.75rem,1.5rem+0.7vw,2.25rem)]">
                  {c.label}
                </h2>
                <span className="flex-1 border-t border-gold/70" aria-hidden="true" />
              </div>
              <div className="divide-y divide-line-strong overflow-hidden rounded-sm border border-line-strong bg-card">
                {shown
                  .filter((f) => f.category === c.key)
                  .map((f, i) => (
                    <details key={`${c.key}-${i}`} className="group" open={Boolean(needle)}>
                      <summary className="flex min-h-15 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-[1.0625rem] text-ink transition-colors hover:bg-card-cream group-open:bg-gold/15 sm:px-6 [&::-webkit-details-marker]:hidden">
                        <span>{f.question}</span>
                        <ChevronDown
                          className="size-5 shrink-0 text-gold-ink transition-transform group-open:rotate-180"
                          strokeWidth={STROKE}
                          aria-hidden="true"
                        />
                      </summary>
                      <p className="px-5 pt-3 pb-5 text-[1rem] leading-relaxed text-ink-soft sm:px-6">{f.answer}</p>
                    </details>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
