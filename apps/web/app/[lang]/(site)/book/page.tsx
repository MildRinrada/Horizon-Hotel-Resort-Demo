import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CalendarX2,
  Check,
  Coffee,
  Pencil,
  Users,
} from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { AutoSubmitForm } from "@/components/booking/AutoSubmitForm";
import { SearchBar } from "@/components/booking/SearchBar";
import { guestsText, StaySummary } from "@/components/booking/StaySummary";
import { Steps } from "@/components/booking/Steps";
import { MediaFrame } from "@/components/site/MediaFrame";
import { factIcons, STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { ApiError, getProperty, getRoomTypes, type RoomType } from "@/lib/api";
import { type Availability, type BookingOffer, getAvailability, selectHref } from "@/lib/booking";
import { fill, plural } from "@/lib/fill";
import { addDays, formatDate, formatMoney, isoDateInZone } from "@/lib/format";
import { type Dict, getI18n, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";
import { CALENDAR_DAYS, getSearchBarProps, parseSearch } from "@/lib/search";

/** "X left" only from real inventory and only when it is genuinely low (20.2 #17: no dark patterns). */
const LOW_STOCK = 3;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  // results are per visitor: keep them out of search engines
  return { ...pageMetadata(locale, "/book", t.booking.metaTitles.select, t.search.pricesNote), robots: { index: false, follow: true } };
}

/** Step 1 of the booking flow ([D-SELECT] with the fixes of 20.3). Everything depends on the URL, so it streams. */
export default async function BookPage({ searchParams }: PageProps<"/[lang]/book">) {
  const { locale, t } = await getI18n();
  return (
    <>
      <header className="mx-auto w-full max-w-[88rem] px-5 pt-8 pb-6 sm:px-8 lg:pt-10 xl:px-10">
        <SectionTitle as="h1" before={t.booking.select.title} em={t.booking.select.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
      </header>
      <Suspense fallback={<Container className="pb-20"><div className="card h-64 animate-pulse" /></Container>}>
        <SelectRoom searchParams={searchParams} locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function SelectRoom({
  searchParams,
  locale,
  t,
}: {
  searchParams: PageProps<"/[lang]/book">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const property = await getProperty(locale);
  const { values } = parseSearch(params, property.today, addDays(property.today, CALENDAR_DAYS - 1));
  const base = href(locale, "/book");
  const search = await getSearchBarProps(locale, base, values);
  const s = t.booking.select;
  const filters = { fc: one("fc") === "1" ? "1" : undefined, bf: one("bf") === "1" ? "1" : undefined };

  let res: Availability | null = null;
  if (values.checkIn && values.checkOut) {
    try {
      res = await getAvailability(locale, {
        checkIn: values.checkIn,
        checkOut: values.checkOut,
        adults: values.adults,
        children: values.children,
        rooms: values.rooms,
      });
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 422) throw e;
    }
  }

  if (!res || !values.checkIn || !values.checkOut) {
    return (
      <Container className="flex flex-col gap-6 pb-20">
        <p className="text-lg text-ink-soft">{s.chooseDates}</p>
        <SearchBar {...search} />
      </Container>
    );
  }

  const stay = { checkIn: res.check_in, checkOut: res.check_out, nights: res.nights, adults: res.adults, children: res.children, rooms: res.rooms };
  const link = (extra: Record<string, string | undefined> = {}) => selectHref(base, { ...stay, ages: values.ages }, { ...filters, ...extra });
  const selected = res.offers.find((o) => o.offer_id === one("offer")) ?? null;
  const roomTypes = await getRoomTypes(locale);
  const byRoom = new Map<string, BookingOffer[]>();
  for (const o of res.offers) byRoom.set(o.room_type.slug, [...(byRoom.get(o.room_type.slug) ?? []), o]);
  const unavailable = new Map(res.unavailable.map((u) => [u.room_type_slug, u]));
  const visible = (o: BookingOffer) => (!filters.fc || o.rate_plan.refundable) && (!filters.bf || o.rate_plan.meal_plan === "breakfast");
  const continueHref = selected
    ? `${href(locale, "/book/extras")}?offer=${encodeURIComponent(selected.offer_id)}${
        values.ages.every((a) => a !== null) && values.ages.length ? `&ages=${values.ages.join(",")}` : ""
      }`
    : null;
  const error = one("error");
  const money = (n: number) => formatMoney(n, res.currency, locale);

  return (
    <Container className="pb-28 lg:pb-20">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <details className="card group min-w-0 xl:flex-1">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-[1.0625rem] [&::-webkit-details-marker]:hidden">
            <span className="sr-only">{s.summaryLabel}: </span>
            <span className="inline-flex items-center gap-2.5">
              <CalendarDays className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
              <span className="num font-medium">
                {fill(t.booking.stay.dates, { from: formatDate(stay.checkIn, locale, "medium"), to: formatDate(stay.checkOut, locale, "medium") })}
              </span>
            </span>
            <span className="num text-ink-soft">{plural(stay.nights, t.units.night, t.units.nights)}</span>
            <span className="inline-flex items-center gap-2.5">
              <Users className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
              {guestsText(stay, t)}
            </span>
            <span className="ml-auto inline-flex items-center gap-2 font-medium text-gold-ink underline underline-offset-4">
              <Pencil className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              <span className="group-open:hidden">{s.edit}</span>
              <span className="hidden group-open:inline">{s.closeEdit}</span>
            </span>
          </summary>
          <div className="border-t border-line p-4">
            <SearchBar {...search} />
          </div>
        </details>
        <div className="xl:w-[30rem] xl:pt-2">
          <Steps current={1} t={t.booking.steps} />
        </div>
      </div>

      {error && (
        <p className="mt-6 flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {error === "sold_out" ? t.booking.errors.soldOut : t.booking.errors.generic}
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div id="rooms" className="flex scroll-mt-28 flex-col gap-6">
          <AutoSubmitForm action={base} className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {Object.entries({ check_in: stay.checkIn, check_out: stay.checkOut, adults: String(stay.adults), rooms: String(stay.rooms) }).map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
            {stay.children > 0 && <input type="hidden" name="children" value={stay.children} />}
            {values.ages.every((a) => a !== null) && stay.children > 0 && <input type="hidden" name="ages" value={values.ages.join(",")} />}
            {selected && <input type="hidden" name="offer" value={selected.offer_id} />}
            <span className="font-medium text-ink-soft">{s.filters}</span>
            {(["fc", "bf"] as const).map((k) => (
              <label key={k} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-line-strong bg-card px-4 has-checked:border-gold has-checked:bg-card-cream">
                <input type="checkbox" name={k} value="1" defaultChecked={!!filters[k]} className="size-4 accent-gold" />
                {k === "fc" ? s.freeCancel : s.breakfast}
              </label>
            ))}
            <noscript>
              <button type="submit" className="btn btn-outline btn-sm">{t.booking.extras.update}</button>
            </noscript>
          </AutoSubmitForm>

          {roomTypes.map((rt, i) => {
            const offers = byRoom.get(rt.slug);
            const u = unavailable.get(rt.slug);
            if (!offers && !u) return null;
            const shown = offers?.filter(visible) ?? [];
            if (offers && !shown.length && (filters.fc || filters.bf)) return null;
            return (
              <RoomOffers
                key={rt.slug}
                room={rt}
                priority={i === 0}
                t={t}
                body={
                  offers ? (
                    <ul className="flex flex-col gap-3">
                      {shown.map((o) => (
                        <RateRow key={o.offer_id} o={o} selected={o.offer_id === selected?.offer_id} href={`${link({ offer: o.offer_id })}#stay`} money={money} locale={locale} tz={property.timezone} t={t} />
                      ))}
                    </ul>
                  ) : u?.reason === "SOLD_OUT" ? (
                    <div className="flex gap-4 rounded-sm bg-muted-bg/70 p-5">
                      <CalendarX2 className="mt-0.5 size-7 shrink-0 text-ink-soft" strokeWidth={STROKE} aria-hidden="true" />
                      <div className="flex flex-col gap-2">
                        <p className="font-display text-[1.5rem] leading-tight">{s.soldOut}</p>
                        {u.nearest_available.length > 0 && (
                          <>
                            <p className="text-ink-soft">{s.alternatives}</p>
                            <ul className="flex flex-col gap-1.5">
                              {u.nearest_available.map((a) => (
                                <li key={a.check_in}>
                                  <Link
                                    href={`${selectHref(base, { ...stay, checkIn: a.check_in, checkOut: a.check_out, ages: values.ages }, filters)}#room-${rt.slug}`}
                                    className="num inline-flex items-center gap-2 font-medium text-pine underline underline-offset-4 hover:text-gold-ink"
                                  >
                                    {fill(s.alternative, {
                                      range: fill(t.booking.stay.dates, { from: formatDate(a.check_in, locale, "short"), to: formatDate(a.check_out, locale, "short") }),
                                      amount: money(a.total_minor),
                                    })}
                                    <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}
                        <Link href="#rooms" className="mt-1 text-gold-ink underline underline-offset-4">{s.similar}</Link>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-4 rounded-sm bg-muted-bg/70 p-5">
                      <Users className="size-6 shrink-0 text-ink-soft" strokeWidth={STROKE} aria-hidden="true" />
                      <p className="flex-1">{s.tooMany}</p>
                      {stay.rooms < 4 && (
                        <Link href={link({ rooms: String(stay.rooms + 1) })} className="btn btn-outline btn-sm">
                          {fill(s.tryRooms, { n: stay.rooms + 1 })}
                        </Link>
                      )}
                    </div>
                  )
                }
              />
            );
          })}
          {(filters.fc || filters.bf) && !res.offers.some(visible) && (
            <p className="text-ink-soft">
              {s.noneMatch} <Link href={link({ fc: undefined, bf: undefined, offer: selected?.offer_id })} className="text-gold-ink underline">{s.showAll}</Link>
            </p>
          )}
        </div>

        <div id="stay" className="scroll-mt-28 lg:sticky lg:top-28">
          <StaySummary
            locale={locale}
            t={t}
            stay={stay}
            timeZone={property.timezone}
            media={selected?.room_type.media[0]}
            roomName={selected?.room_type.name}
            rateName={selected?.rate_plan.name}
            timeline={selected?.cancellation.timeline}
            priced={
              selected && {
                lines: [{ kind: "room", code: selected.room_type.slug, label: selected.room_type.name, quantity: selected.nights, amount_minor: selected.room_minor }],
                taxes: selected.taxes_fees,
                total: selected.total_minor,
                currency: res.currency,
                payToday: selected.payment.due_now_minor ?? selected.total_minor,
              }
            }
          >
            {continueHref ? (
              <Link href={continueHref} className="btn btn-gold w-full">
                {t.booking.stay.continue}
                <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              </Link>
            ) : (
              <span className="btn btn-gold w-full opacity-50" aria-disabled="true">{t.booking.stay.continue}</span>
            )}
          </StaySummary>
        </div>
      </div>

      {selected && continueHref && (
        // phones: the total and Continue stay in reach while the list scrolls
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-card px-5 py-3 shadow-raised lg:hidden">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-ink-soft">{selected.room_type.name}</div>
            <div className="num font-display text-[1.5rem] leading-tight font-semibold">{money(selected.total_minor)}</div>
          </div>
          <Link href={continueHref} className="btn btn-gold">
            {t.booking.stay.continue}
          </Link>
        </div>
      )}
    </Container>
  );
}

function RoomOffers({ room, body, priority, t }: { room: RoomType; body: React.ReactNode; priority: boolean; t: Dict }) {
  const facts = [
    { Icon: factIcons.size, text: fill(t.units.sqm, { n: room.size_sqm }) },
    { Icon: factIcons.view, text: room.view },
    { Icon: factIcons.bed, text: room.bed_config },
    { Icon: factIcons.guests, text: fill(t.units.upToGuests, { n: room.max_occupancy }) },
  ];
  return (
    <article id={`room-${room.slug}`} aria-labelledby={`h-${room.slug}`} className="card grid scroll-mt-28 gap-5 p-4 sm:p-5 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <MediaFrame
        media={room.media[0]}
        ratio="4 / 3"
        sizes="(min-width: 1280px) 22rem, (min-width: 768px) 19rem, 100vw"
        priority={priority}
        placeholderLabel={t.demo.imagePending}
        className="rounded-sm md:self-start"
      />
      <div className="flex min-w-0 flex-col gap-4">
        <h2 id={`h-${room.slug}`} className="text-[length:clamp(1.75rem,1.4rem+1vw,2.25rem)] leading-tight">
          {room.name}
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[0.9375rem]">
          {facts.map(({ Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-2">
              <Icon className="size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        {body}
      </div>
    </article>
  );
}

function RateRow({
  o,
  selected,
  href: to,
  money,
  locale,
  tz,
  t,
}: {
  o: BookingOffer;
  selected: boolean;
  href: string;
  money: (n: number) => string;
  locale: Locale;
  tz: string;
  t: Dict;
}) {
  const s = t.booking.select;
  const c = o.cancellation;
  const nights = plural(o.nights, t.units.night, t.units.nights);
  return (
    <li
      className={`flex flex-col gap-4 rounded-sm border p-4 sm:p-5 ${
        selected ? "border-gold bg-card-cream shadow-[0_0_0_1px_var(--color-gold)]" : "border-line bg-card"
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-[1.125rem] font-semibold">{o.rate_plan.name}</span>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
        <span className="inline-flex items-center gap-2 text-[0.9375rem] text-ink-soft">
          {o.rate_plan.meal_plan === "breakfast" ? (
            <Coffee className="size-4 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          ) : (
            <BedDouble className="size-4 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          )}
          {o.rate_plan.includes_label}
        </span>
        {c.kind === "free_until" && c.free_until ? (
          <span className="inline-flex items-center gap-1.5 text-[0.9375rem] font-medium text-ok">
            <Check className="size-4" strokeWidth={2} aria-hidden="true" />
            {fill(s.freeUntilDate, { date: formatDate(isoDateInZone(c.free_until, tz), locale, "medium") })}
          </span>
        ) : (
          <span className="text-[0.9375rem] text-ink-soft">{c.kind === "non_refundable" ? s.nonRefundable : s.chargesApply}</span>
        )}
        {o.available_units <= LOW_STOCK && (
          <span className="text-[0.9375rem] font-medium text-warn">
            {o.available_units === 1 ? s.left1 : fill(s.leftN, { n: o.available_units })}
          </span>
        )}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4">
        <div>
          <div>
            <span className="num font-display text-[1.875rem] leading-none font-semibold">{money(o.total_minor)}</span>{" "}
            <span className="text-ink-soft">{fill(s.forNights, { nights })}</span>
          </div>
          <div className="text-sm text-ink-soft">{s.inclTaxes}</div>
        </div>
        <Link
          href={to}
          scroll={false}
          aria-label={selected ? undefined : fill(s.selectRate, { rate: o.rate_plan.name, room: o.room_type.name })}
          className={`btn btn-sm min-w-32 ${selected ? "btn-gold" : "btn-outline"}`}
        >
          {selected ? (
            <>
              {s.selected}
              <Check className="size-4" strokeWidth={2} aria-hidden="true" />
            </>
          ) : (
            s.select
          )}
        </Link>
      </div>
    </li>
  );
}
