"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, Search, Tag, Users, X } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { CalendarDay, CalendarResponse } from "@/lib/api";
import { plural } from "@/lib/fill";
import { daysBetween, formatDate } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { type CalendarLabels, RangeCalendar } from "./RangeCalendar";
import { GuestPicker, type GuestLimits, type Guests } from "./GuestPicker";

export type SearchValues = {
  checkIn: string | null;
  checkOut: string | null;
  adults: number;
  children: number;
  ages: (number | null)[];
  rooms: number;
  promo: string;
};

type Panel = "dates" | "guests" | null;

export type SearchBarProps = {
  locale: Locale;
  action: string;
  today: string;
  lastNight: string;
  calendar: CalendarResponse;
  /** Adults the server-side calendar was fetched for. */
  calendarAdults: number;
  initial: SearchValues;
  limits: GuestLimits;
  t: { search: Dict["search"]; units: Dict["units"]; a11y: Dict["a11y"] };
};

const toMap = (days: CalendarDay[]) => Object.fromEntries(days.map((d) => [d.date, d]));

/**
 * Plan-your-stay search. Without JavaScript the form still submits its defaults (GET /{lang}/book).
 * Desktop: one inline bar with pop-over panels. Mobile: a compact card that opens a bottom sheet.
 */
export function SearchBar({
  locale,
  action,
  today,
  lastNight,
  calendar,
  calendarAdults,
  initial,
  limits,
  t,
}: SearchBarProps) {
  const s = t.search;
  const [checkIn, setCheckIn] = useState(initial.checkIn);
  const [checkOut, setCheckOut] = useState(initial.checkOut);
  const [guests, setGuests] = useState<Guests>({
    adults: initial.adults,
    children: initial.children,
    ages: initial.ages,
    rooms: initial.rooms,
  });
  const [promo, setPromo] = useState(initial.promo);
  const [panel, setPanel] = useState<Panel>(null);
  const [days, setDays] = useState(() => toMap(calendar.days));
  const [loadedFor, setLoadedFor] = useState(calendarAdults);
  const [loading, setLoading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);

  // prices depend on the number of adults per room: refetch when it changes
  const adultsPerRoom = Math.ceil(guests.adults / guests.rooms);
  useEffect(() => {
    if (adultsPerRoom === loadedFor) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const q = new URLSearchParams({ lang: locale, from: today, to: calendar.days.at(-1)!.date, adults: String(adultsPerRoom) });
        const res = await fetch(`/api/calendar?${q}`, { signal: ctrl.signal });
        if (res.ok) {
          const data = (await res.json()) as CalendarResponse;
          setDays(toMap(data.days));
          setLoadedFor(adultsPerRoom);
        }
      } catch {
        /* aborted or offline: keep the last prices */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [adultsPerRoom, loadedFor, locale, today, calendar.days]);

  // close desktop panels on outside click
  useEffect(() => {
    if (!panel) return;
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) setPanel(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [panel]);

  const openSheet = () => {
    setSheetOpen(true);
    sheetRef.current?.showModal();
  };

  // "#plan-your-stay" links (header, room pages) open the search
  const openFromHash = useCallback(() => {
    if (window.location.hash !== "#plan-your-stay") return;
    // the bar or the card shows depending on the room the search has, not the window width
    if (barRef.current?.getClientRects().length) setPanel("dates");
    else {
      setSheetOpen(true);
      sheetRef.current?.showModal();
    }
  }, []);
  useEffect(() => {
    // the URL hash is outside React: read it after the first paint, then follow changes
    const frame = requestAnimationFrame(openFromHash);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, [openFromHash]);

  const nights = checkIn && checkOut ? daysBetween(checkIn, checkOut) : 0;
  const nightsText = nights ? plural(nights, t.units.night, t.units.nights) : undefined;
  const agesMissing = guests.ages.some((a) => a === null);
  const guestsText = [
    plural(guests.adults, s.adult1, s.adultsN),
    guests.children ? plural(guests.children, s.child1, s.childrenN) : null,
    plural(guests.rooms, s.room1, s.roomsN),
  ]
    .filter(Boolean)
    .join(", ");
  const dateText = (d: string | null) => (d ? formatDate(d, locale, "medium") : s.selectDates);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (!checkIn || !checkOut) {
      e.preventDefault();
      setShowErrors(true);
      if (sheetRef.current?.open) return;
      setPanel("dates");
      return;
    }
    if (agesMissing) {
      e.preventDefault();
      setShowErrors(true);
      if (!sheetRef.current?.open) setPanel("guests");
    }
  };

  const calLabels: CalendarLabels = {
    checkIn: s.checkIn,
    checkOut: s.checkOut,
    soldOut: s.soldOut,
    closed: s.closed,
    noArrival: s.noArrival,
    noDeparture: s.noDeparture,
    from: s.from,
    previous: t.a11y.previous,
    next: t.a11y.next,
    selectCheckIn: s.selectCheckIn,
    selectCheckOut: s.selectCheckOut,
    invalidRange: s.invalidRange,
    lowestPrice: s.lowestPrice,
    checkoutNote: s.checkoutNote,
    loading: s.loading,
  };
  const guestLabels = {
    adults: s.adults,
    adultsHint: s.adultsHint,
    children: s.children,
    childrenHint: s.childrenHint,
    rooms: s.rooms,
    childAge: s.childAge,
    ageYears: s.ageYears,
    ageUnder1: s.ageUnder1,
    agesRequired: s.agesRequired,
    decrease: s.decrease,
    increase: s.increase,
  };
  const calendarProps = {
    locale,
    today,
    lastNight,
    days,
    currency: calendar.currency,
    checkIn,
    checkOut,
    onChange: (ci: string | null, co: string | null) => {
      setCheckIn(ci);
      setCheckOut(co);
    },
    labels: calLabels,
    loading,
    nightsText,
  };

  const fieldLabel = "caps text-[0.6875rem] font-semibold text-gold-ink";
  // desktop bar (mockup): icon, two-line label/value, chevron
  const dField = "flex min-h-16 min-w-0 items-center gap-2.5 px-3.5 text-left text-[0.9375rem] text-ink hover:bg-paper/60";
  const dLabel = "text-[0.8125rem] text-ink-soft";
  const dIcon = "size-5 shrink-0 text-gold-ink";
  const dChevron = "ml-auto size-4 shrink-0 text-ink-soft";

  return (
    <form
      action={action}
      method="get"
      onSubmit={onSubmit}
      className="@container text-ink"
      aria-label={s.planYourStay}
      id="plan-your-stay"
    >
      {/* the values that are submitted; the visible controls only edit state */}
      <input type="hidden" name="check_in" value={checkIn ?? ""} />
      <input type="hidden" name="check_out" value={checkOut ?? ""} />
      <input type="hidden" name="adults" value={guests.adults} />
      <input type="hidden" name="children" value={guests.children} />
      {guests.children > 0 && <input type="hidden" name="ages" value={guests.ages.map((a) => a ?? "").join(",")} />}
      <input type="hidden" name="rooms" value={guests.rooms} />
      {promo.trim() && <input type="hidden" name="promo" value={promo.trim()} />}

      {/* ---------- desktop bar ---------- */}
      <div ref={barRef} className="relative hidden @min-[42rem]:block">
        <div className="card-paper px-3 pt-2 pb-1 shadow-raised">
        <div className="flex flex-wrap items-stretch">
          <button
            type="button"
            className={`${dField} flex-[1.25_1_auto]`}
            aria-expanded={panel === "dates"}
            aria-controls="search-dates-panel"
            onClick={() => setPanel(panel === "dates" ? null : "dates")}
          >
            <CalendarDays className={dIcon} strokeWidth={1.25} aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <span className={dLabel}>{s.checkIn}</span>
              <span className="num truncate">{dateText(checkIn)}</span>
            </span>
            <ChevronDown className={dChevron} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`${dField} flex-[1.25_1_auto] border-l border-line`}
            aria-expanded={panel === "dates"}
            aria-controls="search-dates-panel"
            onClick={() => setPanel(panel === "dates" ? null : "dates")}
          >
            <CalendarDays className={dIcon} strokeWidth={1.25} aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <span className={dLabel}>{s.checkOut}</span>
              <span className="num truncate">{checkOut ? dateText(checkOut) : s.selectDates}</span>
            </span>
            <ChevronDown className={dChevron} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <div className={`${dField} w-24 flex-none border-l border-line`} aria-live="polite">
            <span className="flex flex-col">
              <span className={dLabel}>{s.stay}</span>
              <span className="num">{nightsText ?? "\u2013"}</span>
            </span>
          </div>
          <button
            type="button"
            className={`${dField} flex-[1.45_1_auto] border-l border-line`}
            aria-expanded={panel === "guests"}
            aria-controls="search-guests-panel"
            onClick={() => setPanel(panel === "guests" ? null : "guests")}
          >
            <Users className={dIcon} strokeWidth={1.25} aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <span className={dLabel}>{s.guests}</span>
              <span className="truncate">{guestsText}</span>
            </span>
            <ChevronDown className={dChevron} strokeWidth={1.5} aria-hidden="true" />
          </button>
          {/* one row needs about 68rem; with less room the promo code and the button take a second row */}
          <div className="flex w-full items-stretch border-t border-line pt-1 @min-[70rem]:w-auto @min-[70rem]:border-t-0 @min-[70rem]:border-l @min-[70rem]:pt-0">
          <div className={`${dField} flex-1 @min-[70rem]:w-36 @min-[70rem]:flex-none`}>
            <Tag className={dIcon} strokeWidth={1.25} aria-hidden="true" />
            <span className="flex min-w-0 flex-col">
              <label htmlFor="search-promo" className={dLabel}>
                {s.promo}
              </label>
              <input
                id="search-promo"
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                placeholder={s.promoPlaceholder}
                maxLength={32}
                autoComplete="off"
                className="w-full bg-transparent text-ink placeholder:text-ink-soft focus:outline-none"
              />
            </span>
          </div>
          <div className="flex items-center pl-3">
            <button type="submit" className="btn btn-gold px-6 tracking-[0.12em]">
              {s.submit}
            </button>
          </div>
          </div>
        </div>
        <p className="mt-1 border-t border-line pt-2 pb-1 text-center font-display text-base italic text-ink">{s.trust}</p>
        </div>

        {panel === "dates" && (
          <div
            id="search-dates-panel"
            className="card absolute top-full left-0 z-30 mt-2 w-[44rem] max-w-[calc(100vw-2rem)] p-5 shadow-raised"
            onKeyDown={(e) => e.key === "Escape" && setPanel(null)}
          >
            <RangeCalendar {...calendarProps} months={2} idPrefix="bar-cal" />
            <div className="mt-3 flex justify-between border-t border-line pt-3">
              <button
                type="button"
                className="link-caps min-h-11"
                onClick={() => {
                  setCheckIn(null);
                  setCheckOut(null);
                }}
              >
                {s.clear}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setPanel(checkOut ? "guests" : null)}>
                {s.done}
              </button>
            </div>
          </div>
        )}
        {panel === "guests" && (
          <div
            id="search-guests-panel"
            className="card absolute top-full left-1/3 z-30 mt-2 w-96 p-5 shadow-raised"
            onKeyDown={(e) => e.key === "Escape" && setPanel(null)}
          >
            <GuestPicker
              value={guests}
              onChange={setGuests}
              limits={limits}
              labels={guestLabels}
              idPrefix="bar-guests"
              showAgeError={showErrors}
            />
            <div className="mt-3 flex justify-end border-t border-line pt-3">
              <button type="button" className="btn btn-outline" onClick={() => setPanel(null)}>
                {s.done}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ---------- mobile card + bottom sheet ---------- */}
      <div className="card p-4 shadow-raised @min-[42rem]:hidden">
        <button
          type="button"
          className="flex w-full flex-col gap-3 text-left"
          aria-haspopup="dialog"
          onClick={openSheet}
        >
          <span className="grid w-full grid-cols-2 gap-3">
            <span className="flex flex-col rounded-md border border-line px-3 py-2">
              <span className={fieldLabel}>{s.checkIn}</span>
              <span className="num text-sm">{dateText(checkIn)}</span>
            </span>
            <span className="flex flex-col rounded-md border border-line px-3 py-2">
              <span className={fieldLabel}>{s.checkOut}</span>
              <span className="num text-sm">{checkOut ? dateText(checkOut) : s.selectDates}</span>
            </span>
          </span>
          <span className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
            <Users className="size-4 text-gold-ink" strokeWidth={1.5} aria-hidden="true" />
            {guestsText}
            {nightsText && <span className="ml-auto text-ink-soft">{nightsText}</span>}
          </span>
        </button>
        <button type="submit" className="btn btn-gold mt-3 w-full">
          <Search className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {s.submitMobile}
        </button>
      </div>

      <dialog
        ref={sheetRef}
        aria-labelledby="search-sheet-title"
        className="mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-lg rounded-t-xl bg-paper p-0 text-ink backdrop:bg-pine/60"
        onClick={(e) => {
          if (e.target === e.currentTarget) sheetRef.current?.close();
        }}
        onClose={() => setSheetOpen(false)}
      >
        {sheetOpen && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 id="search-sheet-title" className="text-xl">
              {s.planYourStay}
            </h2>
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center"
              aria-label={t.a11y.close}
              onClick={() => sheetRef.current?.close()}
            >
              <X className="size-6" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <RangeCalendar {...calendarProps} months={1} idPrefix="sheet-cal" />
            <div className="mt-4 border-t border-line pt-2">
              <GuestPicker
                value={guests}
                onChange={setGuests}
                limits={limits}
                labels={guestLabels}
                idPrefix="sheet-guests"
                showAgeError={showErrors}
              />
            </div>
            <div className="mt-2 flex flex-col gap-1 border-t border-line pt-4">
              <label htmlFor="sheet-promo" className={fieldLabel}>
                {s.promo}
              </label>
              <input
                id="sheet-promo"
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                placeholder={s.promoPlaceholder}
                maxLength={32}
                autoComplete="off"
                className="min-h-11 rounded-md border border-line-strong bg-card px-3"
              />
            </div>
          </div>
          <div className="border-t border-line bg-card px-5 py-3">
            {showErrors && (!checkIn || !checkOut) && (
              <p className="mb-2 text-sm text-error" role="alert">
                {checkIn ? s.selectCheckOut : s.selectCheckIn}
              </p>
            )}
            <button type="submit" className="btn btn-gold w-full">
              {nightsText ? `${s.submitMobile} (${nightsText})` : s.submitMobile}
            </button>
          </div>
        </div>
        )}
      </dialog>
      {!checkIn && showErrors && <span className="sr-only" role="alert">{s.selectCheckIn}</span>}
    </form>
  );
}
