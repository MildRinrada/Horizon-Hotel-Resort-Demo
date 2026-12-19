import type { Metadata } from "next";
import hotel, { type Locale } from "@/lib/hotel";
import { locales } from "./i18n";

/** Per-page title, description, canonical and hreflang alternates. `path` has no locale prefix. */
export function pageMetadata(locale: Locale, path: string, title: string, description?: string): Metadata {
  const p = path === "/" ? "" : path;
  return {
    title,
    description,
    alternates: {
      canonical: `/${locale}${p}`,
      languages: {
        ...Object.fromEntries(locales.map((l) => [l, `/${l}${p}`])),
        "x-default": `/${hotel.defaultLocale}${p}`,
      },
    },
    openGraph: { title, description, url: `/${locale}${p}` },
  };
}
