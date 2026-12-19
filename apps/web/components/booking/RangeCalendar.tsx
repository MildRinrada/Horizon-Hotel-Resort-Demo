"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { CalendarDay } from "@/lib/api";
import { addDays, formatAmount, formatDate, formatMoney, formatYearMonth, parsePlainDate } from "@/lib/format";

export type CalendarLabels = {
  checkIn: string;
  checkOut: string;
  soldOut: string;
  closed: string;
  noArrival: string;
  noDeparture: string;
  from: string;
  previous: string;
  next: string;
  selectCheckIn: string;
  selectCheckOut: string;
  invalidRange: string;
  lowestPrice: string; // "... {currency}"
  checkoutNote: string;
  loading: string;
};

type Props = {
  locale: Locale;
  today: string;
  /** Last night we have availability for; the last possible check-out is the day after. */
  lastNight: string;
  days: Record<string, CalendarDay>;
  currency: string;
  checkIn: string | null;
  checkOut: string | null;
  onChange: (checkIn: string | null, checkOut: string | null) => void;
  months: 1 | 2;
  labels: CalendarLabels;
  loading?: boolean;
  idPrefix: string;
  /** Message shown under the grid; the parent owns it so it can show "pick dates" on submit. */
  nightsText?: string;
};

const ym = (iso: string) => iso.slice(0, 7);
const addMonths = (m: string, n: number) => {
  const d = parsePlainDate(`${m}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

/**
 * Accessible date-range grid: one tab stop, arrow keys move by day and week, Page Up/Down by month.
 * Sold-out or closed nights cannot start a stay or sit inside one; a sold-out day can still be the
 * check-out day, because no night is charged for it (search.checkoutNote).
 */
export function RangeCalendar({
  locale,
  today,
  lastNight,
  days,
  currency,
  checkIn,
  checkOut,
  onChange,
  months,
  labels,
  loading = false,
  idPrefix,
  nightsText,
}: Props) {
  const lastCheckout = addDays(lastNight, 1);
  const minMonth = ym(today);
  const maxMonth = addMonths(ym(lastCheckout), -(months - 1));
  const clampMonth = (m: string) => (m < minMonth ? minMonth : m > maxMonth ? maxMonth : m);

  const [view, setView] = useState(() => clampMonth(ym(checkIn ?? today)));
  const [focus, setFocus] = useState<string>(() => checkIn ?? today);
  const [message, setMessage] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);

  const choosingCheckout = checkIn !== null && checkOut === null;
  const weekStart = locale === "th" ? 0 : 1;

  const isNightOpen = (d: string) => days[d]?.status === "available" || days[d]?.status === "ctd";
  const canCheckIn = (d: string) => d >= today && d <= lastNight && (days[d]?.status === "available" || days[d]?.status === "ctd");
  const canCheckOutOn = (d: string) => {
    if (!checkIn || d <= checkIn || d > lastCheckout) return false;
    if (days[d]?.status === "ctd") return false;
    for (let n = checkIn; n < d; n = addDays(n, 1)) if (!isNightOpen(n)) return false;
    return true;
  };
  const selectable = (d: string) => canCheckIn(d) || (choosingCheckout && canCheckOutOn(d));

  const select = (d: string) => {
    setFocus(d);
    if (choosingCheckout && d > checkIn!) {
      if (canCheckOutOn(d)) {
        setMessage(null);
        onChange(checkIn, d);
        return;
      }
      // a sold-out night sits inside the range: start again from the clicked day if possible
      setMessage(labels.invalidRange);
      if (canCheckIn(d)) onChange(d, null);
      return;
    }
    if (canCheckIn(d)) {
      setMessage(null);
      onChange(d, null);
    }
  };

  // keep the focused day visible and focused after keyboard moves
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLButtonElement>(`button[data-date="${focus}"]`)?.focus();
  }, [focus, view]);

  const onKey = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next: string | null = null;
    if (e.key in steps) next = addDays(focus, steps[e.key]);
    else if (e.key === "PageUp" || e.key === "PageDown") {
      const d = parsePlainDate(focus);
      d.setUTCMonth(d.getUTCMonth() + (e.key === "PageUp" ? -1 : 1));
      next = d.toISOString().slice(0, 10);
    } else if (e.key === "Home" || e.key === "End") {
      const wd = (parsePlainDate(focus).getUTCDay() - weekStart + 7) % 7;
      next = addDays(focus, e.key === "Home" ? -wd : 6 - wd);
    }
    if (!next) return;
    e.preventDefault();
    if (next < today) next = today;
    if (next > lastCheckout) next = lastCheckout;
    const m = ym(next);
    if (m < view) setView(clampMonth(m));
    else if (m > addMonths(view, months - 1)) setView(clampMonth(addMonths(m, -(months - 1))));
    moveFocus.current = true;
    setFocus(next);
  };

  const visibleMonths = useMemo(() => Array.from({ length: months }, (_, i) => addMonths(view, i)), [view, months]);
  const weekdayNames = useMemo(() => {
    // 2023-01-01 was a Sunday
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDays("2023-01-01", (weekStart + i) % 7);
      return { short: formatDate(iso, locale, "weekdayShort"), long: new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(parsePlainDate(iso)) };
    });
  }, [locale, weekStart]);

  const prompt = message ?? nightsText ?? (choosingCheckout ? labels.selectCheckOut : labels.selectCheckIn);

  return (
    <div className="select-none">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-card-cream disabled:opacity-30"
          onClick={() => setView(clampMonth(addMonths(view, -1)))}
          disabled={view <= minMonth}
          aria-label={labels.previous}
        >
          <ChevronLeft className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
        <p className="text-xs text-ink-soft" aria-live="polite">
          {loading ? labels.loading : labels.lowestPrice.replace("{currency}", currency)}
        </p>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-md text-ink hover:bg-card-cream disabled:opacity-30"
          onClick={() => setView(clampMonth(addMonths(view, 1)))}
          disabled={view >= maxMonth}
          aria-label={labels.next}
        >
          <ChevronRight className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div ref={gridRef} className={`grid gap-6 ${months === 2 ? "md:grid-cols-2" : ""}`} onKeyDown={onKey}>
        {visibleMonths.map((m) => {
          const titleId = `${idPrefix}-${m}`;
          const first = parsePlainDate(`${m}-01`);
          const lead = (first.getUTCDay() - weekStart + 7) % 7;
          const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
          const cells: (string | null)[] = [
            ...Array.from({ length: lead }, () => null),
            ...Array.from({ length: daysInMonth }, (_, i) => `${m}-${String(i + 1).padStart(2, "0")}`),
          ];
          while (cells.length % 7) cells.push(null);
          const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
          return (
            <div key={m}>
              <h3 id={titleId} className="num mb-2 text-center font-display text-lg">
                {formatYearMonth(m, locale)}
              </h3>
              <table role="grid" aria-labelledby={titleId} className="w-full table-fixed border-collapse">
                <thead>
                  <tr>
                    {weekdayNames.map((w) => (
                      <th key={w.long} scope="col" abbr={w.long} className="pb-1 text-[0.6875rem] font-medium text-ink-soft">
                        {w.short}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((d, ci) => {
                        if (!d) return <td key={ci} />;
                        const info = days[d];
                        const out = d < today || d > lastCheckout;
                        const isStart = d === checkIn;
                        const isEnd = d === checkOut;
                        const inRange = !!checkIn && !!checkOut && d > checkIn && d < checkOut;
                        const can = !out && selectable(d);
                        const soldOut = info?.status === "sold_out";
                        const closed = !info || info.status === "closed";
                        const price =
                          !out && !isEnd && info?.lowest_nightly_minor != null && info.status !== "sold_out"
                            ? info.lowest_nightly_minor
                            : null;
                        const parts = [formatDate(d, locale, "long")];
                        if (isStart) parts.push(labels.checkIn);
                        if (isEnd) parts.push(labels.checkOut);
                        if (price != null) parts.push(`${labels.from} ${formatMoney(price, currency, locale)}`);
                        else if (soldOut) parts.push(labels.soldOut);
                        else if (closed && !out && d <= lastNight) parts.push(labels.closed);
                        if (info?.status === "cta") parts.push(labels.noArrival);
                        if (info?.status === "ctd") parts.push(labels.noDeparture);
                        return (
                          <td key={d} role="gridcell" aria-selected={isStart || isEnd || inRange} className="p-0.5">
                            <button
                              type="button"
                              data-date={d}
                              tabIndex={d === focus ? 0 : -1}
                              aria-disabled={!can}
                              onClick={() => can && select(d)}
                              onFocus={() => setFocus(d)}
                              className={[
                                "num flex h-12 w-full flex-col items-center justify-center rounded-md text-sm leading-tight transition-colors",
                                isStart || isEnd
                                  ? "bg-pine text-on-pine"
                                  : inRange
                                    ? "bg-gold-light/45 text-ink"
                                    : can
                                      ? "text-ink hover:bg-card-cream"
                                      : "cursor-default text-ink-soft/70",
                                soldOut && !isEnd ? "line-through decoration-ink-soft/60" : "",
                                d === today && !isStart && !isEnd ? "font-semibold" : "",
                              ].join(" ")}
                            >
                              <span aria-hidden="true">{Number(d.slice(8))}</span>
                              <span className="sr-only">{parts.join(", ")}</span>
                              <span
                                className={`text-[0.625rem] no-underline ${isStart || isEnd ? "text-gold-light" : "text-ink-soft"}`}
                                aria-hidden="true"
                              >
                                {price != null ? formatAmount(price, locale) : " "}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
      <p className="mt-3 min-h-6 text-sm text-ink" aria-live="polite">
        {prompt}
      </p>
      {checkIn && checkOut && <p className="text-xs text-ink-soft">{labels.checkoutNote}</p>}
    </div>
  );
}
