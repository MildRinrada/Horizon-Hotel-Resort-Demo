import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { Check } from "lucide-react";
import { RoomBookingBox } from "@/components/booking/RoomBookingBox";
import { MediaFrame } from "@/components/site/MediaFrame";
import { RoomCard, roomCardLabels } from "@/components/site/RoomCard";
import { amenityIcons, factIcons, STROKE } from "@/components/site/icons";
import { Breadcrumb, Container, JsonLd, SectionTitle } from "@/components/site/ui";
import { getCalendar, getProperty, getRoomType, getRoomTypes } from "@/lib/api";
import { addDays } from "@/lib/format";
import { fill, getI18n, hasLocale, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";
import { breadcrumbJsonLd, roomJsonLd } from "@/lib/schema";
import { CALENDAR_DAYS, calendarLabels, defaultSearch } from "@/lib/search";

export async function generateStaticParams() {
  const l = await lang();
  if (!hasLocale(l)) return [];
  const rooms = await getRoomTypes(l);
  return rooms.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/rooms/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { locale } = await getI18n();
  const room = await getRoomType(locale, slug);
  if (!room) return {};
  return pageMetadata(locale, `/rooms/${slug}`, room.name, room.tagline);
}

export default async function RoomPage({ params }: PageProps<"/[lang]/rooms/[slug]">) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const [room, rooms, property] = await Promise.all([getRoomType(locale, slug), getRoomTypes(locale), getProperty(locale)]);
  if (!room) notFound();
  const today = property.today;
  const to = addDays(today, CALENDAR_DAYS);
  const def = defaultSearch(today);
  const adults = Math.min(def.adults, room.max_adults);
  const calendar = await getCalendar(locale, today, to, { adults, roomType: room.slug });
  // pre-select the default stay only if every night of it is bookable for this room
  const open = new Set(calendar.days.filter((d) => d.status === "available").map((d) => d.date));
  let defaultOk = true;
  for (let d = def.checkIn!; d < def.checkOut!; d = addDays(d, 1)) if (!open.has(d)) defaultOk = false;
  const facts = [
    { Icon: factIcons.size, label: t.room.sizeLabel, value: fill(t.units.sqm, { n: room.size_sqm }) },
    { Icon: factIcons.view, label: t.room.viewLabel, value: room.view },
    { Icon: factIcons.bed, label: t.room.bedLabel, value: room.bed_config },
    { Icon: factIcons.guests, label: t.room.guestsLabel, value: fill(t.units.upToGuests, { n: room.max_occupancy }) },
  ];
  const related = rooms.filter((r) => r.slug !== room.slug).slice(0, 3);
  const crumbs = [
    { href: href(locale), label: t.nav.home, path: `/${locale}` },
    { href: href(locale, "/rooms"), label: t.nav.rooms, path: `/${locale}/rooms` },
    { label: room.name, path: `/${locale}/rooms/${room.slug}` },
  ];
  const amenityLabel = (key: string) => (t.amenity as Record<string, string>)[key] ?? key;
  const [main, ...thumbs] = room.media;

  return (
    <>
      <JsonLd data={roomJsonLd(room, locale)} />
      <JsonLd data={breadcrumbJsonLd(crumbs.map((c) => ({ name: c.label, path: c.path })))} />
      <Container className="pt-8">
        <Breadcrumb items={crumbs} label={t.a11y.breadcrumb} />
        <header className="mt-4 mb-6">
          <h1 className="text-[length:var(--text-display)]">{room.name}</h1>
          <p className="mt-2 max-w-2xl text-lg text-ink-soft">{room.tagline}</p>
        </header>
        <div className={`grid gap-3 ${thumbs.length ? "md:grid-cols-[2fr_1fr]" : ""}`}>
          <MediaFrame
            media={main}
            ratio={thumbs.length ? "16 / 10" : "21 / 9"}
            sizes={thumbs.length ? "(min-width: 768px) 66vw, 100vw" : "100vw"}
            priority
            placeholderLabel={t.demo.imagePending}
            className="rounded-md"
          />
          {thumbs.length > 0 && (
            /* the side column takes the main photo's height: one photo fills it, two share it */
            <div className="hidden auto-rows-fr gap-3 md:grid">
              {thumbs.slice(0, 2).map((m) => (
                <MediaFrame key={m.key} media={m} ratio="auto" sizes="33vw" placeholderLabel={t.demo.imagePending} className="size-full min-h-0 rounded-md" />
              ))}
            </div>
          )}
        </div>
      </Container>

      <Container className="grid gap-12 py-12 lg:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-12">
          <section aria-labelledby="overview-title">
            <SectionTitle id="overview-title" before={t.room.overview} className="mb-5" />
            <p className="max-w-prose text-ink">{room.description}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {facts.map(({ Icon, label, value }) => (
                <div key={label} className="flex flex-col gap-1 rounded-md border border-line bg-card-cream p-4">
                  <Icon className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className="text-sm font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="amenities-title">
            <SectionTitle id="amenities-title" before={t.room.amenities} className="mb-5" />
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {room.amenities.map((a) => {
                const Icon = amenityIcons[a] ?? Check;
                return (
                  <li key={a} className="flex items-center gap-2 text-sm">
                    <Icon className="size-4 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                    {amenityLabel(a)}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="rates-title">
            <SectionTitle id="rates-title" before={t.room.selectRate} className="mb-5" />
            <ul className="grid gap-3 sm:grid-cols-2">
              {room.rate_plans.map((rp) => (
                <li key={rp.code} className="card p-4">
                  <p className="font-medium">{rp.name}</p>
                  {rp.refundable && (
                    <span className="chip-ok mt-2">
                      <Check className="size-3" strokeWidth={2} aria-hidden="true" />
                      {t.price.freeCancellation}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-ink-soft">{t.search.pricesNote}</p>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" id="plan-your-stay">
          <RoomBookingBox
            locale={locale}
            action={href(locale, "/book")}
            roomSlug={room.slug}
            today={today}
            lastNight={addDays(to, -1)}
            calendar={calendar}
            initial={defaultOk ? { checkIn: def.checkIn, checkOut: def.checkOut, adults } : { checkIn: null, checkOut: null, adults }}
            maxAdults={room.max_adults}
            calendarLabels={calendarLabels(t)}
            labels={{
              title: t.room.bookYourStay,
              adults: t.search.adults,
              totalFor: t.room.totalFor,
              inclTaxes: t.price.inclTaxes,
              submit: t.room.checkAvailability,
              night: t.units.night,
              nights: t.units.nights,
              selectDates: t.search.selectDates,
            }}
          />
        </aside>
      </Container>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="defer-render border-t border-line bg-card-cream py-14">
          <Container>
            <SectionTitle id="related-title" before={t.room.related} className="mb-8" />
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <RoomCard room={r} locale={locale} href={href(locale, `/rooms/${r.slug}`)} labels={roomCardLabels(t)} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}
    </>
  );
}
