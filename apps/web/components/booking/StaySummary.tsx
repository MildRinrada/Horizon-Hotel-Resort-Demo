import { CalendarCheck, Users } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { Media } from "@/lib/api";
import type { PenaltyStage, PriceLine, TaxLine } from "@/lib/booking";
import { fill, plural } from "@/lib/fill";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";

export type StayFacts = {
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  rooms: number;
};

/** "2 adults, 1 child, 1 room" from the search dictionary. */
export function guestsText(s: Pick<StayFacts, "adults" | "children" | "rooms">, t: Dict): string {
  const x = t.search;
  return [
    plural(s.adults, x.adult1, x.adultsN),
    s.children ? plural(s.children, x.child1, x.childrenN) : null,
    plural(s.rooms, x.room1, x.roomsN),
  ]
    .filter(Boolean)
    .join(", ");
}

/** Every amount is an API value; this only lays them out (rule 29). */
export function PriceLines({
  lines,
  taxes,
  total,
  currency,
  stay,
  locale,
  t,
}: {
  lines: PriceLine[];
  taxes: TaxLine[];
  total: number;
  currency: string;
  stay: Pick<StayFacts, "nights" | "rooms">;
  locale: Locale;
  t: Dict;
}) {
  const b = t.booking;
  const money = (n: number) => formatMoney(n, currency, locale);
  const nights = plural(stay.nights, t.units.night, t.units.nights);
  return (
    <dl className="flex flex-col gap-2.5 text-[1.0625rem]">
      {lines.map((l) => (
        <div key={`${l.kind}-${l.code}`} className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-soft">
            {l.kind === "room"
              ? stay.rooms > 1
                ? fill(b.stay.roomsLine, { rooms: stay.rooms, nights })
                : fill(b.stay.roomLine, { nights })
              : `${l.label}${l.quantity > 1 ? ` ${fill(b.extras.qty, { n: l.quantity })}` : ""}`}
          </dt>
          <dd className="num shrink-0">{money(l.amount_minor)}</dd>
        </div>
      ))}
      {taxes.map((x) => (
        <div key={x.code} className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-soft">{b.taxes[x.code as keyof typeof b.taxes] ?? x.label}</dt>
          <dd className="num shrink-0">{money(x.amount_minor)}</dd>
        </div>
      ))}
      <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt className="font-display text-2xl">{b.stay.total}</dt>
        <dd className="num font-display text-[2.125rem] leading-none font-semibold">{money(total)}</dd>
      </div>
    </dl>
  );
}

/** The penalty timeline in money and hotel time (20.3 [D-SELECT]): a dot per stage on a thin line. */
export function PolicyTimeline({
  timeline,
  currency,
  timeZone,
  locale,
  t,
}: {
  timeline: PenaltyStage[];
  currency: string;
  timeZone: string;
  locale: Locale;
  t: Dict;
}) {
  const p = t.booking.policy;
  const money = (n: number) => formatMoney(n, currency, locale);
  const hasFree = timeline.some((s) => s.kind === "free");
  const items = timeline.map((s) => {
    if (timeline.length === 1) return { tone: "bad", text: fill(p.nonRefundable, { amount: money(s.penalty_minor) }) };
    if (s.kind === "free")
      return { tone: "ok", text: fill(p.free, { time: formatDateTime(s.until!, locale, timeZone) }) };
    if (s.kind === "one_night")
      return {
        tone: "mid",
        text: fill(hasFree ? p.oneNightAfterFree : p.oneNightFromBooking, { amount: money(s.penalty_minor) }),
      };
    return { tone: "bad", text: fill(p.fullStay, { amount: money(s.penalty_minor) }) };
  });
  return (
    <ol className="relative flex flex-col gap-4">
      {items.length > 1 && <span className="absolute top-2 bottom-2 left-[7px] w-px bg-gold/60" aria-hidden="true" />}
      {items.map((it, i) => (
        <li key={i} className="relative flex gap-3">
          <span
            className={`relative z-[1] mt-1 size-[15px] shrink-0 rounded-full border-2 ${
              it.tone === "ok" ? "border-ok bg-ok" : "border-gold bg-card"
            }`}
            aria-hidden="true"
          />
          <span className={it.tone === "ok" ? "font-medium text-ok" : "text-ink"}>{it.text}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * "Your stay" box of [D-SELECT]: pine header with the leaf shadow, the room, the dates, the price lines,
 * what is paid today and the cancellation timeline. `children` is the step's action (Continue, Pay).
 */
export function StaySummary({
  locale,
  t,
  media,
  roomName,
  rateName,
  stay,
  priced,
  timeZone,
  timeline,
  children,
  empty,
}: {
  locale: Locale;
  t: Dict;
  media?: Media | null;
  roomName?: string;
  rateName?: string;
  stay: StayFacts;
  priced?: { lines: PriceLine[]; taxes: TaxLine[]; total: number; currency: string; payToday: number } | null;
  timeZone: string;
  timeline?: PenaltyStage[];
  children?: React.ReactNode;
  empty?: string;
}) {
  const b = t.booking;
  return (
    <aside aria-labelledby="your-stay" className="card overflow-hidden">
      <div className="on-pine leaf-bg bg-pine px-6 py-5">
        <h2 id="your-stay" className={`font-display text-[2.125rem] leading-tight text-on-pine ${locale === "en" ? "italic" : ""}`}>
          {b.stay.title}
        </h2>
      </div>
      <div className="flex flex-col gap-5 p-6">
        {roomName && (
          <div className="flex items-center gap-4">
            {media && (
              <div className="w-28 shrink-0 overflow-hidden rounded-sm">
                <MediaFrame media={media} ratio="4 / 3" sizes="112px" placeholderLabel={t.demo.imagePending} />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-display text-[1.5rem] leading-tight">{roomName}</div>
              {rateName && <div className={`text-gold-ink ${locale === "en" ? "italic" : ""}`}>{rateName}</div>}
            </div>
          </div>
        )}
        <ul className="flex flex-col gap-2 border-y border-line py-4 text-ink">
          <li className="flex items-start gap-3">
            <CalendarCheck className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
            <span className="num">
              {fill(b.stay.dates, {
                from: formatDate(stay.checkIn, locale, "medium"),
                to: formatDate(stay.checkOut, locale, "medium"),
              })}{" "}
              <span className="text-ink-soft">({plural(stay.nights, t.units.night, t.units.nights)})</span>
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Users className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
            <span>{guestsText(stay, t)}</span>
          </li>
        </ul>
        {priced ? (
          <>
            <PriceLines
              lines={priced.lines}
              taxes={priced.taxes}
              total={priced.total}
              currency={priced.currency}
              stay={stay}
              locale={locale}
              t={t}
            />
            <div className="rounded-sm bg-card-cream px-4 py-3">
              <div className="flex items-baseline justify-between gap-4 font-semibold">
                <span>{b.stay.payToday}</span>
                <span className="num">{formatMoney(priced.payToday, priced.currency, locale)}</span>
              </div>
              <p className="mt-1 text-sm text-ink-soft">{b.stay.payNote}</p>
            </div>
          </>
        ) : (
          <p className="text-ink-soft">{empty ?? b.stay.empty}</p>
        )}
        {timeline && priced && (
          <section aria-labelledby="stay-policy" className="flex flex-col gap-3">
            <h3 id="stay-policy" className="font-display text-[1.375rem]">
              {b.stay.policy}
            </h3>
            <PolicyTimeline timeline={timeline} currency={priced.currency} timeZone={timeZone} locale={locale} t={t} />
          </section>
        )}
        {children}
      </div>
    </aside>
  );
}
