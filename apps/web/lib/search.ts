import type { Locale } from "@/lib/hotel";
import type { SearchBarProps, SearchValues } from "@/components/booking/SearchBar";
import { getCalendar, getProperty, getRoomTypes } from "./api";
import { addDays, daysBetween } from "./format";
import type { CalendarLabels } from "@/components/booking/RangeCalendar";
import { type Dict, getDictionarySync } from "./i18n";

/** Window the browser calendar covers; the API allows at most 93 days per request. */
export const CALENDAR_DAYS = 93;
/** Default search from the seed story (plan 20.4): arrive in 14 days, stay 3 nights, 2 adults. */
const DEFAULT_LEAD_DAYS = 14;
const DEFAULT_NIGHTS = 3;
const DEFAULT_ADULTS = 2;
/** Booking-engine limits, not hotel identity. */
const MAX_ROOMS = 4;
const MAX_CHILD_AGE = 17;
const MAX_STAY_NIGHTS = 30;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const int = (v: string | undefined, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

export function defaultSearch(today: string): SearchValues {
  const checkIn = addDays(today, DEFAULT_LEAD_DAYS);
  return {
    checkIn,
    checkOut: addDays(checkIn, DEFAULT_NIGHTS),
    adults: DEFAULT_ADULTS,
    children: 0,
    ages: [],
    rooms: 1,
    promo: "",
  };
}

/** Reads ?check_in=&check_out=&adults=&children=&ages=&rooms=&promo= safely; anything invalid falls back. */
export function parseSearch(params: Params, today: string, lastNight: string): { values: SearchValues; valid: boolean } {
  const ci = one(params.check_in) ?? "";
  const co = one(params.check_out) ?? "";
  const datesOk =
    DATE.test(ci) &&
    DATE.test(co) &&
    ci >= today &&
    ci <= lastNight &&
    co > ci &&
    daysBetween(ci, co) <= MAX_STAY_NIGHTS;
  const rooms = int(one(params.rooms), 1, MAX_ROOMS, 1);
  const adults = int(one(params.adults), rooms, 10, Math.max(DEFAULT_ADULTS, rooms));
  const children = int(one(params.children), 0, 10, 0);
  const rawAges = (one(params.ages) ?? "").split(",");
  const ages = Array.from({ length: children }, (_, i) => {
    const a = rawAges[i];
    return a !== undefined && a !== "" ? int(a, 0, MAX_CHILD_AGE, -1) : -1;
  }).map((a) => (a < 0 ? null : a));
  const promo = (one(params.promo) ?? "").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, 32);
  return {
    values: { checkIn: datesOk ? ci : null, checkOut: datesOk ? co : null, adults, children, ages, rooms, promo },
    valid: datesOk && ages.every((a) => a !== null),
  };
}

/** Everything the client search bar needs, fetched on the server (prices only from the API, rule 29). */
export async function getSearchBarProps(
  locale: Locale,
  action: string,
  initial?: SearchValues,
): Promise<SearchBarProps> {
  const property = await getProperty(locale);
  const today = property.today;
  const to = addDays(today, CALENDAR_DAYS);
  const values = initial ?? defaultSearch(today);
  const adultsPerRoom = Math.ceil(values.adults / values.rooms);
  const [calendar, roomTypes] = await Promise.all([
    getCalendar(locale, today, to, { adults: adultsPerRoom }),
    getRoomTypes(locale),
  ]);
  const maxAdultsPerRoom = Math.max(...roomTypes.map((r) => r.max_adults));
  const maxChildrenPerRoom = Math.max(...roomTypes.map((r) => r.max_children));
  const t = getDictionarySync(locale);
  return {
    locale,
    action,
    today,
    lastNight: addDays(to, -1),
    calendar,
    calendarAdults: adultsPerRoom,
    initial: values,
    limits: {
      maxAdults: Math.min(10, maxAdultsPerRoom * MAX_ROOMS),
      maxChildren: maxChildrenPerRoom * MAX_ROOMS,
      maxRooms: MAX_ROOMS,
      maxChildAge: MAX_CHILD_AGE,
    },
    t: { search: t.search, units: t.units, a11y: t.a11y },
  };
}

export function calendarLabels(t: Dict): CalendarLabels {
  const s = t.search;
  return {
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
}
