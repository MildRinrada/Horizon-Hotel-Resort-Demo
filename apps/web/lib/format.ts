/**
 * Display formatting only. Money arrives as integer minor units (ADR-0001) and is never
 * re-calculated here; stay dates are plain dates in hotel time (ADR-0002), so they are parsed
 * and formatted in UTC to avoid any timezone shift.
 */
import type { Locale } from "@/lib/hotel";

const intlLocale = (l: Locale) => (l === "th" ? "th-TH" : "en-GB");

// Intl formatters are expensive to create; calendars format hundreds of values per render
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
function numberFormat(locale: Locale, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = locale + JSON.stringify(opts);
  let f = numberFormats.get(key);
  if (!f) numberFormats.set(key, (f = new Intl.NumberFormat(intlLocale(locale), opts)));
  return f;
}
function dateFormat(locale: Locale, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + JSON.stringify(opts);
  let f = dateFormats.get(key);
  if (!f) dateFormats.set(key, (f = new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone: "UTC" })));
  return f;
}

export function formatMoney(amountMinor: number, currency: string, locale: Locale): string {
  if (!Number.isInteger(amountMinor)) throw new Error("money must be integer minor units");
  const whole = amountMinor % 100 === 0;
  return numberFormat(locale, {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amountMinor / 100);
}

export function parsePlainDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = parsePlainDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parsePlainDate(b).getTime() - parsePlainDate(a).getTime()) / 86_400_000);
}

type DateStyle = "short" | "medium" | "long" | "monthYear" | "weekdayShort" | "dayMonth";

export function formatDate(iso: string, locale: Locale, style: DateStyle = "medium"): string {
  const opts: Record<DateStyle, Intl.DateTimeFormatOptions> = {
    short: { day: "numeric", month: "short" },
    medium: { weekday: "short", day: "numeric", month: "short", year: "numeric" },
    long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
    monthYear: { month: "long", year: "numeric" },
    weekdayShort: { weekday: "short" },
    dayMonth: { day: "numeric", month: "long", year: "numeric" },
  };
  return dateFormat(locale, opts[style]).format(parsePlainDate(iso));
}

export function formatYearMonth(ym: string, locale: Locale): string {
  return dateFormat(locale, { month: "long", year: "numeric" }).format(parsePlainDate(`${ym}-01`));
}

/** Amount without the currency symbol, for tight spaces such as calendar cells. */
export function formatAmount(amountMinor: number, locale: Locale): string {
  if (!Number.isInteger(amountMinor)) throw new Error("money must be integer minor units");
  return numberFormat(locale, { maximumFractionDigits: 0 }).format(Math.round(amountMinor / 100));
}

export function formatNumber(n: number, locale: Locale): string {
  return numberFormat(locale, {}).format(n);
}

/** "90 min", "5 h", "2 h 30 min" style durations from templates in the dictionary. */
export function formatDuration(minutes: number, units: { minutes: string; hours: string; hoursOnly: string }): string {
  if (minutes < 60) return units.minutes.replace("{n}", String(minutes));
  if (minutes % 60 === 0) return units.hoursOnly.replace("{h}", String(minutes / 60));
  return units.hours.replace("{h}", String(Math.floor(minutes / 60))).replace("{m}", String(minutes % 60));
}

export function regionNamer(locale: Locale): (code: string) => string {
  const names = new Intl.DisplayNames([intlLocale(locale)], { type: "region" }); // once per page
  return (code) => names.of(code) ?? code;
}

/**
 * A moment (ISO 8601 UTC from the API) in the hotel's time zone, e.g. "Mon, 29 Mar 2027, 23:59 (GMT+7)".
 * Deadlines are always shown in hotel time so a guest abroad reads the same moment the hotel means.
 */
export function formatDateTime(isoUtc: string, locale: Locale, timeZone: string, withDate = true): string {
  const parts = new Intl.DateTimeFormat(intlLocale(locale), {
    ...(withDate ? { weekday: "short", day: "numeric", month: "short", year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(new Date(isoUtc));
  const zone = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
  const rest = parts.filter((p) => p.type !== "timeZoneName").map((p) => p.value).join("").replace(/[\s,]+$/, "");
  return zone ? `${rest} (${zone})` : rest;
}

/** The calendar date (YYYY-MM-DD) of a UTC moment in a given time zone, e.g. a deadline in hotel time. */
export function isoDateInZone(isoUtc: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(isoUtc));
}
