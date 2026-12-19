import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import hotel, { type Locale } from "@/lib/hotel";
import en from "@/dictionaries/en.json";
import th from "@/dictionaries/th.json";

export type Dict = typeof en;
// th must have exactly the same keys as en (compile-time check, rule 20)
const thChecked: Dict = th;
const dictionaries: Record<Locale, Dict> = { en, th: thChecked };

export const locales = hotel.locales;
export const defaultLocale = hotel.defaultLocale;

export function hasLocale(value: string): value is Locale {
  return (locales as string[]).includes(value);
}

/** Current locale from the [lang] root segment (server only). */
export async function getLocale(): Promise<Locale> {
  const l = await lang();
  if (!hasLocale(l)) notFound();
  return l;
}

export function getDictionarySync(locale: Locale): Dict {
  return dictionaries[locale];
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale] };
}

export { fill, plural } from "./fill";

export function brandName(locale: Locale): string {
  return hotel.name[locale];
}

export function href(locale: Locale, path = ""): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

/** Each language named in itself, for the language switch. */
export const localeNames: Record<Locale, string> = { th: "ไทย", en: "English" };

export type NavItem = { key: keyof Dict["nav"]; path: string };
/** Main navigation, in mockup order. Spa is part of Experiences in phase 1. */
export const mainNav: NavItem[] = [
  { key: "rooms", path: "/rooms" },
  { key: "offers", path: "/offers" },
  { key: "dining", path: "/dining" },
  { key: "experiences", path: "/experiences" },
  { key: "gallery", path: "/gallery" },
  { key: "location", path: "/location" },
  { key: "contact", path: "/contact" },
];
