import { Fragment } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Faq } from "@/lib/api";

/** Serif heading + gold rule; optional accent word (italic in EN, gold in TH). No eyebrow labels (20.2 #14). */
export function SectionTitle({
  before,
  em,
  after,
  as: Tag = "h2",
  centered = false,
  id,
  className = "",
}: {
  before?: string;
  em?: string;
  after?: string;
  as?: "h1" | "h2" | "h3";
  centered?: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <Tag id={id} className={`section-title ${centered ? "centered" : ""} ${className}`}>
      <span>
        {before}
        {em && (
          <>
            {before ? " " : ""}
            <span className="accent">{em}</span>
          </>
        )}
        {after ? ` ${after}` : ""}
      </span>
    </Tag>
  );
}

export function PageIntro({ title, em, intro }: { title: string; em?: string; intro?: string }) {
  return (
    <header className={`${CONTAINER} pt-10 pb-8 lg:pt-14`}>
      <SectionTitle as="h1" before={title} em={em} className="text-[length:var(--text-display)]" />
      {intro && <p className="mt-4 max-w-2xl text-lg text-ink-soft">{intro}</p>}
    </header>
  );
}

/**
 * Lets a title wrap only at its spaces. Thai has no spaces between words and the browser's
 * dictionary does not know brand names, so it may otherwise split one ("ฮอ / ไรซัน").
 */
export function KeepWords({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {/* the space stays outside the no-wrap span: a space inside it would not be a break point */}
      {words.map((w, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span className="whitespace-nowrap">{w}</span>
        </Fragment>
      ))}
    </>
  );
}

export function Breadcrumb({ items, label }: { items: { href?: string; label: string }[]; label: string }) {
  return (
    <nav aria-label={label} className="text-sm text-ink-soft">
      <ol className="flex flex-wrap items-center gap-1">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />}
            {it.href ? (
              <Link href={it.href} className="hover:text-ink hover:underline underline-offset-4">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Native <details>: works without JavaScript, keyboard and screen-reader friendly. */
export function FaqList({ faqs, idPrefix = "faq", large = false }: { faqs: Faq[]; idPrefix?: string; large?: boolean }) {
  return (
    <div className={`grid ${large ? "gap-3" : "gap-2"}`}>
      {faqs.map((f, i) => (
        <details
          key={i}
          id={`${idPrefix}-${i}`}
          className={`group rounded-sm border border-line-strong bg-card-cream/70 transition-colors open:bg-card-cream hover:border-gold ${large ? "px-5 sm:px-6" : "px-4"}`}
        >
          <summary
            className={`flex cursor-pointer list-none items-center justify-between gap-4 marker:hidden [&::-webkit-details-marker]:hidden ${
              large ? "min-h-16 py-3.5 text-[1.1875rem]" : "min-h-12 py-2.5 text-base"
            }`}
          >
            <span>{f.question}</span>
            <ChevronDown
              className={`shrink-0 text-gold-ink transition-transform group-open:rotate-180 ${large ? "size-5" : "size-4"}`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </summary>
          <p className={`border-t border-line text-ink-soft ${large ? "py-4 text-[1.0625rem] leading-relaxed" : "py-3"}`}>{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // escape "<" so content can never close the script tag (Next.js JSON-LD guide)
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

/** One page width everywhere (header, sections, footer): near full-bleed like the mockup. */
export const CONTAINER = "mx-auto w-full max-w-[88rem] px-5 sm:px-8 xl:px-10";

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`${CONTAINER} ${className}`}>{children}</div>;
}
