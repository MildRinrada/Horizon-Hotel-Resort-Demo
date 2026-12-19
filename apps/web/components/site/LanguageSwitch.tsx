"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/lib/hotel";

type Props = {
  current: Locale;
  locales: Locale[];
  names: Record<Locale, string>;
  label: string;
};

/** Keeps the visitor on the same page, and the same search, when switching language. */
export function LanguageSwitch(props: Props) {
  // the path and the query are only known at request time on dynamic routes (a booking code):
  // render plain links to each language's home first, then the same-page links
  return (
    <Suspense fallback={<Links {...props} pathname={`/${props.current}`} qs="" />}>
      <WithQuery {...props} />
    </Suspense>
  );
}

function WithQuery(props: Props) {
  const pathname = usePathname() ?? `/${props.current}`;
  const qs = useSearchParams()?.toString() ?? "";
  return <Links {...props} pathname={pathname} qs={qs} />;
}

function Links({ current, locales, names, label, pathname, qs }: Props & { pathname: string; qs: string }) {
  const rest = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "");
  return (
    <nav aria-label={label}>
      <ul className="flex items-center text-sm font-semibold tracking-caps">
        {locales.map((l, i) => (
          <li key={l} className="flex items-center">
            {i > 0 && (
              <span className="mx-1 text-line-strong" aria-hidden="true">
                |
              </span>
            )}
            <Link
              href={`/${l}${rest}${qs ? `?${qs}` : ""}`}
              hrefLang={l}
              lang={l}
              aria-current={l === current ? "true" : undefined}
              className={`inline-flex min-h-11 min-w-9 items-center justify-center uppercase ${
                l === current ? "text-gold-ink" : "text-ink-soft hover:text-ink"
              }`}
              prefetch={false}
            >
              {l}
              <span className="sr-only"> {names[l]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
