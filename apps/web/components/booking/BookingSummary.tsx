import { BedDouble, CalendarCheck, CalendarX, MessageSquare, Users, Wallet } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { Media, Property } from "@/lib/api";
import type { Booking } from "@/lib/booking";
import { fill, plural } from "@/lib/fill";
import { formatDate, formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { guestsText, PolicyTimeline, PriceLines } from "./StaySummary";

/** A booking as the guest sees it after paying: confirmation page and Manage booking. */
export function BookingSummary({
  b,
  media,
  property,
  locale,
  t,
}: {
  b: Booking;
  media?: Media | null;
  property: Property;
  locale: Locale;
  t: Dict;
}) {
  const c = t.booking.confirmation;
  const money = (n: number) => formatMoney(n, b.currency, locale);
  const requests = [
    ...b.special_requests.options.map((o) => t.booking.details.options[o as keyof Dict["booking"]["details"]["options"]] ?? o),
    ...(b.special_requests.note ? [b.special_requests.note] : []),
  ];
  const facts = [
    { Icon: CalendarCheck, label: c.checkIn, value: formatDate(b.check_in, locale, "long"), sub: fill(c.fromTime, { time: property.check_in_time }) },
    { Icon: CalendarX, label: c.checkOut, value: formatDate(b.check_out, locale, "long"), sub: fill(c.untilTime, { time: property.check_out_time }) },
    { Icon: Users, label: c.guests, value: guestsText(b, t), sub: plural(b.nights, t.units.night, t.units.nights) },
    { Icon: BedDouble, label: c.rate, value: b.rate_plan.name, sub: b.rate_plan.includes_label },
  ];
  return (
    <article aria-labelledby="booking-summary" className="card overflow-hidden">
      <div className="grid gap-0 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <MediaFrame media={media} ratio="4 / 3" sizes="(min-width: 768px) 20rem, 100vw" placeholderLabel={t.demo.imagePending} className="md:h-full md:w-full" />
        <div className="flex flex-col gap-5 p-6 sm:p-8">
          <div>
            <h2 id="booking-summary" className="sr-only">{c.summary}</h2>
            <div className="text-ink-soft">{c.room}</div>
            <div className="font-display text-[2rem] leading-tight">
              {b.rooms > 1 ? `${b.rooms} x ` : ""}
              {b.room_type.name}
            </div>
          </div>
          <dl className="grid gap-5 sm:grid-cols-2">
            {facts.map(({ Icon, label, value, sub }) => (
              <div key={label} className="flex gap-3">
                <Icon className="mt-1 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                <div>
                  <dt className="text-sm text-ink-soft">{label}</dt>
                  <dd className="num font-medium">{value}</dd>
                  <dd className="text-sm text-ink-soft">{sub}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="grid gap-8 border-t border-line p-6 sm:p-8 lg:grid-cols-2">
        <section aria-labelledby="bs-price" className="flex flex-col gap-4">
          <h3 id="bs-price" className="font-display text-[1.5rem]">{t.booking.select.total}</h3>
          <PriceLines lines={b.lines} taxes={b.taxes_fees} total={b.total_minor} currency={b.currency} stay={b} locale={locale} t={t} />
          {(b.paid_minor > 0 || b.refunded_minor > 0) && (
            <div className="flex flex-col gap-1.5 rounded-sm bg-card-cream px-4 py-3">
              {b.paid_minor > 0 && (
                <div className="flex items-baseline justify-between gap-4">
                  <span className="inline-flex items-center gap-2">
                    <Wallet className="size-4 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                    {c.paid} ({c.method[b.payment_method as keyof typeof c.method] ?? b.payment_method})
                  </span>
                  <span className="num font-semibold">{money(b.paid_minor)}</span>
                </div>
              )}
              {b.refunded_minor > 0 && (
                <div className="flex items-baseline justify-between gap-4 text-ok">
                  <span>{c.refunded}</span>
                  <span className="num font-semibold">{money(b.refunded_minor)}</span>
                </div>
              )}
            </div>
          )}
        </section>
        <div className="flex flex-col gap-8">
          <section aria-labelledby="bs-policy" className="flex flex-col gap-4">
            <h3 id="bs-policy" className="font-display text-[1.5rem]">{t.booking.stay.policy}</h3>
            <PolicyTimeline timeline={b.cancellation.timeline} currency={b.currency} timeZone={property.timezone} locale={locale} t={t} />
          </section>
          {requests.length > 0 && (
            <section aria-labelledby="bs-req" className="flex flex-col gap-3">
              <h3 id="bs-req" className="font-display text-[1.5rem]">{c.requests}</h3>
              <ul className="flex flex-col gap-2">
                {requests.map((r, i) => (
                  <li key={i} className="flex gap-3">
                    <MessageSquare className="mt-1 size-4 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                    {/* guest text is shown as text, never as markup or instructions (rule 27) */}
                    <span className="break-words">{r}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
