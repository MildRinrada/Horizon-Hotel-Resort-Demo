"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/hotel";
import type { CalendarDay, CalendarResponse } from "@/lib/api";
import { fill, plural } from "@/lib/fill";
import { addDays, daysBetween, formatMoney } from "@/lib/format";
import { type CalendarLabels, RangeCalendar } from "./RangeCalendar";

const toMap = (days: CalendarDay[]) => Object.fromEntries(days.map((d) => [d.date, d]));

/**
 * Room page booking box. The stay total is the sum of the nightly prices the API returned for
 * this room type (lowest flexible rate per night, taxes included); nothing is re-priced here.
 */
export function RoomBookingBox({
  locale,
  action,
  roomSlug,
  today,
  lastNight,
  calendar,
  initial,
  maxAdults,
  calendarLabels,
  labels,
}: {
  locale: Locale;
  action: string;
  roomSlug: string;
  today: string;
  lastNight: string;
  calendar: CalendarResponse;
  initial: { checkIn: string | null; checkOut: string | null; adults: number };
  maxAdults: number;
  calendarLabels: CalendarLabels;
  labels: {
    title: string;
    adults: string;
    totalFor: string; // "{total} for {nights}"
    inclTaxes: string;
    submit: string;
    night: string;
    nights: string;
    selectDates: string;
  };
}) {
  const [checkIn, setCheckIn] = useState(initial.checkIn);
  const [checkOut, setCheckOut] = useState(initial.checkOut);
  const [adults, setAdults] = useState(Math.min(initial.adults, maxAdults));
  const [days, setDays] = useState(() => toMap(calendar.days));
  const [loadedFor, setLoadedFor] = useState(Math.min(initial.adults, maxAdults));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (adults === loadedFor) return;
    const ctrl = new AbortController();
    (async () => {
      setLoading(true);
      try {
        const q = new URLSearchParams({
          lang: locale,
          from: today,
          to: addDays(lastNight, 1),
          adults: String(adults),
          room_type: roomSlug,
        });
        const res = await fetch(`/api/calendar?${q}`, { signal: ctrl.signal });
        if (res.ok) {
          setDays(toMap(((await res.json()) as CalendarResponse).days));
          setLoadedFor(adults);
        }
      } catch {
        /* keep the last prices */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [adults, loadedFor, locale, today, lastNight, roomSlug]);

  // total only when every night in the stay has a price from the API
  let total: number | null = null;
  const nights = checkIn && checkOut ? daysBetween(checkIn, checkOut) : 0;
  if (checkIn && checkOut) {
    total = 0;
    for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
      const p = days[d]?.lowest_nightly_minor;
      if (p == null) {
        total = null;
        break;
      }
      total += p;
    }
  }
  const nightsText = nights ? plural(nights, labels.night, labels.nights) : undefined;

  return (
    <form action={action} method="get" className="card p-5 shadow-raised" aria-labelledby="book-box-title">
      <h2 id="book-box-title" className="mb-4 text-2xl">
        {labels.title}
      </h2>
      <input type="hidden" name="room" value={roomSlug} />
      <input type="hidden" name="check_in" value={checkIn ?? ""} />
      <input type="hidden" name="check_out" value={checkOut ?? ""} />
      <input type="hidden" name="rooms" value="1" />
      <RangeCalendar
        locale={locale}
        today={today}
        lastNight={lastNight}
        days={days}
        currency={calendar.currency}
        checkIn={checkIn}
        checkOut={checkOut}
        onChange={(ci, co) => {
          setCheckIn(ci);
          setCheckOut(co);
        }}
        months={1}
        labels={calendarLabels}
        loading={loading}
        idPrefix="room-cal"
        nightsText={nightsText}
      />
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
        <label htmlFor="room-adults" className="font-medium">
          {labels.adults}
        </label>
        <select
          id="room-adults"
          name="adults"
          value={adults}
          onChange={(e) => setAdults(Number(e.target.value))}
          className="min-h-11 rounded-md border border-line-strong bg-card px-3"
        >
          {Array.from({ length: maxAdults }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4 border-t border-line pt-4" aria-live="polite">
        {total != null && nightsText ? (
          <p className="num">
            <span className="font-display text-2xl">
              {fill(labels.totalFor, { total: formatMoney(total, calendar.currency, locale), nights: nightsText })}
            </span>
            <span className="block text-xs text-ink-soft">{labels.inclTaxes}</span>
          </p>
        ) : (
          <p className="text-sm text-ink-soft">{labels.selectDates}</p>
        )}
      </div>
      <button type="submit" className="btn btn-gold mt-4 w-full" aria-disabled={!checkOut} onClick={(e) => !checkOut && e.preventDefault()}>
        {labels.submit}
      </button>
    </form>
  );
}
