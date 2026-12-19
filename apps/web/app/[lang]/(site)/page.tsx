import Link from "next/link";
import { preload } from "react-dom";
import {
  ArrowRight,
  Award,
  Car,
  Clock,
  ConciergeBell,
  CreditCard,
  Mail,
  MapPin,
  Phone,
  Plane,
  Sailboat,
  TreePalm,
} from "lucide-react";
import type { Metadata } from "next";
import { SearchBar } from "@/components/booking/SearchBar";
import { LeafShadow } from "@/components/site/Botanical";
import { MediaFrame } from "@/components/site/MediaFrame";
import { ReviewCard, Stars } from "@/components/site/ReviewCard";
import { RoomCard, roomCardLabels } from "@/components/site/RoomCard";
import { facilityIcons, perkIcon, STROKE } from "@/components/site/icons";
import { Container, FaqList, JsonLd, SectionTitle } from "@/components/site/ui";
import {
  getExperiences,
  getFaqs,
  getGallery,
  getOffers,
  getProperty,
  getReviews,
  getRoomTypes,
  getVenues,
} from "@/lib/api";
import { formatDate, formatDuration, regionNamer } from "@/lib/format";
import hotel from "@/lib/hotel";
import { brandName, fill, getI18n, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";
import { hotelJsonLd } from "@/lib/schema";
import { getSearchBarProps } from "@/lib/search";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const name = brandName(locale);
  return { ...pageMetadata(locale, "/", name), title: { absolute: name }, description: fill(t.meta.description, { name, location: hotel.location[locale] }) };
}

const nearbyIcon = { airport: Plane, beach: TreePalm, island: Sailboat, town: MapPin } as const;
export default async function HomePage() {
  const { locale, t } = await getI18n();
  const [property, rooms, experiences, offers, venues, reviews, gallery, faqs, search] = await Promise.all([
    getProperty(locale),
    getRoomTypes(locale),
    getExperiences(locale),
    getOffers(locale),
    getVenues(locale),
    getReviews(locale),
    getGallery(locale),
    getFaqs(locale),
    getSearchBarProps(locale, href(locale, "/book")),
  ]);
  const h = t.home;
  const name = brandName(locale);
  const labels = roomCardLabels(t);
  const sortedRooms = [...rooms].sort((a, b) => Number(b.featured) - Number(a.featured));
  const featuredExp = experiences.find((e) => e.featured) ?? experiences[0];
  // beside the featured one: the first and the last of the rest, so the two picks differ in kind
  const restExp = experiences.filter((e) => e !== featuredExp);
  const otherExp = restExp.length > 2 ? [restExp[0], restExp[restExp.length - 1]] : restExp;
  const offer = offers.find((o) => o.featured) ?? offers[0];
  const regionName = regionNamer(locale);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${property.geo.lat},${property.geo.lng}`;
  const modeLabel = { car: t.location.byCar, boat: t.location.byBoat, walk: t.location.onFoot };
  const { phone, email } = property.contact;
  // illustrated map from the API (or the view photo it sends until the map exists)
  const locationPhoto = property.location_media ?? gallery[0];

  // start the hero download with the HTML head, before the stylesheet is parsed (LCP)
  preload("/media/hero-home-768.avif", {
    as: "image",
    type: "image/avif",
    fetchPriority: "high",
    imageSrcSet: "/media/hero-home-768.avif 768w, /media/hero-home-1280.avif 1280w, /media/hero-home-1916.avif 1916w",
    imageSizes: "100vw",
  });
  return (
    <>
      <JsonLd data={hotelJsonLd(property, locale)} />

      {/* ---------- hero: photo fades into the paper, search card sits on its lower edge ---------- */}
      <section aria-labelledby="hero-title" className="relative">
        <div className="on-photo relative isolate overflow-hidden">
          <picture>
            <source
              type="image/avif"
              srcSet="/media/hero-home-768.avif 768w, /media/hero-home-1280.avif 1280w, /media/hero-home-1916.avif 1916w"
              sizes="100vw"
            />
            <source
              type="image/webp"
              srcSet="/media/hero-home-768.webp 768w, /media/hero-home-1280.webp 1280w, /media/hero-home-1916.webp 1916w"
              sizes="100vw"
            />
            {/* pre-built AVIF/WebP set in public/media/ */}
            <img
              src="/media/hero-home-1280.webp"
              alt=""
              width={1913}
              height={822}
              fetchPriority="high"
              className="absolute inset-0 -z-10 size-full object-cover"
            />
          </picture>
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-pine-700/70 via-pine-700/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 -z-10 h-1/4 bg-gradient-to-b from-transparent to-paper/70" />
          <Container className="flex min-h-[24rem] flex-col justify-center pt-10 pb-28 sm:min-h-[28rem] lg:min-h-[34rem] lg:px-16 lg:pb-40 xl:px-20">
            <h1
              id="hero-title"
              className="max-w-[19ch] text-[length:clamp(2.5rem,1.6rem+2.6vw,3.75rem)] leading-[1.02] text-on-pine [text-shadow:0_1px_12px_color-mix(in_srgb,var(--color-pine-700)_45%,transparent)]"
            >
              {h.heroBefore} <span className="accent">{h.heroEm}</span>
              {h.heroAfter ? ` ${h.heroAfter}` : ""}
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-on-pine/95">{h.heroSub}</p>
          </Container>
        </div>
        <Container className="relative z-10 -mt-24 lg:-mt-32 lg:px-16 xl:px-20">
          <SearchBar {...search} />
        </Container>
      </section>

      {/* ---------- trust strip ---------- */}
      <div className="relative overflow-hidden">
        <LeafShadow className="-top-6 -right-20 hidden w-96 opacity-[0.12] lg:block" flip />
        <Container className="py-7 lg:px-16 xl:px-20">
          <ul className="grid grid-cols-2 gap-y-4 text-[0.9375rem] text-ink lg:grid-cols-4 lg:divide-x lg:divide-line-strong">
            {[
              { Icon: Award, text: h.trustBestRate },
              { Icon: ConciergeBell, text: h.trustBreakfast },
              { Icon: Clock, text: h.trustLate },
              { Icon: CreditCard, text: h.trustSecure },
            ].map(({ Icon, text }) => (
              <li key={text} className="flex items-center justify-center gap-3 px-2 font-display text-[1.1875rem]">
                <Icon className="size-7 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </Container>
      </div>

      {/* ---------- rooms ---------- */}
      <section aria-labelledby="rooms-title" className="relative pt-6 pb-14">
        <Container>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle id="rooms-title" before={h.roomsBefore} em={h.roomsEm} />
            <Link href={href(locale, "/rooms")} className="link-caps">
              {h.allRooms} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            {sortedRooms.map((room, i) => (
              <li key={room.slug} className={i === 0 ? "sm:col-span-2 lg:col-span-1" : ""}>
                <RoomCard
                  room={room}
                  locale={locale}
                  href={href(locale, `/rooms/${room.slug}`)}
                  labels={labels}
                  wide={i === 0}
                />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------- experiences ---------- */}
      {featuredExp && (
        <section aria-labelledby="exp-title" className="on-pine relative overflow-hidden bg-pine leaf-bg py-12 text-on-pine lg:py-16">
          <Container className="defer-render relative">
            <SectionTitle id="exp-title" before={h.experiencesBefore} em={h.experiencesEm} centered className="mb-10 italic" />
            <div className="grid gap-8 lg:grid-cols-[1.22fr_1fr] lg:gap-10">
              <article className="relative lg:pr-[14%]">
                <MediaFrame
                  media={featuredExp.media[0]}
                  ratio="1.9 / 1"
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  placeholderLabel={t.demo.imagePending}
                  tone="dark"
                />
                <div className="card-paper relative mx-4 -mt-12 p-6 text-ink sm:absolute sm:top-1/2 sm:right-0 sm:mx-0 sm:mt-0 sm:w-[46%] sm:-translate-y-1/2 lg:p-8">
                  <h3 className="text-[2.125rem] leading-[1.05] italic">{featuredExp.name}</h3>
                  <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{featuredExp.description}</p>
                  {featuredExp.duration_minutes && (
                    <p className="num mt-2 text-sm text-ink-soft">
                      {t.experiences.duration}: {formatDuration(featuredExp.duration_minutes, t.units)}
                    </p>
                  )}
                  <Link href={`${href(locale, "/experiences")}#${featuredExp.slug}`} className="link-caps mt-4 text-gold-ink">
                    {h.explore} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
                  </Link>
                </div>
              </article>
              <ul className="grid content-center gap-8">
                {otherExp.map((e) => (
                  <li key={e.slug} className="grid items-center gap-5 sm:grid-cols-[1fr_1fr]">
                    <MediaFrame
                      media={e.media[0]}
                      ratio="2 / 1"
                      sizes="(min-width: 1024px) 20vw, 50vw"
                      placeholderLabel={t.demo.imagePending}
                      tone="dark"
                    />
                    <div>
                      <h3 className="text-[1.75rem] leading-[1.1] text-on-pine">{e.name}</h3>
                      <p className="mt-2 text-[0.9375rem] leading-relaxed text-on-pine/90">{e.description}</p>
                      <Link href={`${href(locale, "/experiences")}#${e.slug}`} className="link-caps mt-3">
                        {h.explore} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      )}

      {/* ---------- featured offer: full-width band, photo dissolves into the paper ---------- */}
      {offer && (
        <section aria-labelledby="offer-title" className="relative overflow-hidden border-y border-line bg-card-cream">
          {offer.media[0]?.url && (
            <div className="absolute inset-y-0 left-0 hidden w-[30%] [mask-image:linear-gradient(to_right,black_25%,transparent_85%)] lg:block">
              <MediaFrame media={offer.media[0]} ratio="auto" sizes="34vw" placeholderLabel={t.demo.imagePending} className="size-full" />
            </div>
          )}
          <Container className="relative grid items-center gap-6 py-9 lg:grid-cols-[minmax(0,1.25fr)_auto_minmax(0,1.3fr)_auto_auto] lg:gap-8">
            <h2 id="offer-title" className="offer-title text-[length:clamp(2rem,1.4rem+1.8vw,3rem)] leading-[1.02] italic lg:ml-auto lg:max-w-[22rem] lg:text-right">
              {offer.title}
            </h2>
            <span className="rule-v hidden lg:block" aria-hidden="true" />
            <div>
              <p className="font-display text-[1.3125rem] leading-snug italic text-ink">{offer.summary}</p>
              <ul className="mt-3 flex flex-wrap gap-x-7 gap-y-2 text-[0.9375rem] text-ink">
                {offer.perks.map((p) => {
                  const Icon = perkIcon(p.key);
                  return (
                    <li key={p.key} className="flex items-center gap-2">
                      <Icon className="size-6 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                      {p.label}
                    </li>
                  );
                })}
              </ul>
            </div>
            <span className="rule-v hidden lg:block" aria-hidden="true" />
            <div className="flex flex-col items-start gap-3">
              {offer.valid_to && (
                <p className="text-base text-ink">{fill(h.validUntil, { date: formatDate(offer.valid_to, locale, "dayMonth") })}</p>
              )}
              <Link href={href(locale, `/offers/${offer.slug}`)} className="btn btn-gold min-w-52">
                {h.viewOffer} <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              </Link>
            </div>
          </Container>
        </section>
      )}

      {/* ---------- dining: two staggered photos, each with a card overlapping its edge ---------- */}
      <section aria-labelledby="dining-title" className="relative overflow-hidden pt-14 pb-10">
        <LeafShadow className="top-10 -left-24 hidden w-96 opacity-[0.12] lg:block" />
        <Container className="defer-render relative">
          <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr] lg:items-center lg:gap-12">
            <SectionTitle id="dining-title" before={h.diningTitle} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.25rem)]" />
            <p className="max-w-xl text-[1.0625rem] leading-relaxed text-ink">{h.diningIntro}</p>
          </div>
          <ul className="mt-8 grid gap-10 md:grid-cols-2 md:gap-6">
            {venues.map((v, i) => (
              <li key={v.slug} className={`relative ${i % 2 ? "md:mt-10" : "md:pl-4"}`}>
                <div className="md:w-[72%]">
                  <MediaFrame
                    media={v.media[0]}
                    ratio="2.3 / 1"
                    sizes="(min-width: 768px) 34vw, 100vw"
                    placeholderLabel={t.demo.imagePending}
                  />
                </div>
                <div
                  className={`card-paper relative mx-4 -mt-10 p-5 md:absolute md:right-0 md:mx-0 md:mt-0 md:w-[40%] lg:p-6 ${
                    i % 2 ? "md:bottom-0 md:translate-y-3" : "md:top-0 md:-translate-y-0 md:mt-2"
                  }`}
                >
                  <h3 className="text-[1.875rem] leading-tight">{v.name}</h3>
                  <p className="font-display text-[1.125rem] italic text-ink-soft">{v.cuisine}</p>
                  <p className="num mt-3 flex items-center gap-2 text-[0.9375rem]">
                    <Clock className="size-4 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                    {fill(t.dining.hours, { open: v.hours.open, close: v.hours.close })}
                  </p>
                  <Link href={`${href(locale, "/dining")}#${v.slug}`} className="link-caps mt-3">
                    {h.explore} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------- facilities ---------- */}
      <section aria-labelledby="facilities-title" className="pt-8 pb-8">
        <Container className="defer-render">
          <SectionTitle
            id="facilities-title"
            before={h.facilitiesTitle}
            centered
            className="mb-5 text-[length:clamp(1.75rem,1.4rem+1vw,2.25rem)] italic"
          />
          <ul className="grid grid-cols-3 gap-y-6 lg:grid-cols-6 lg:divide-x lg:divide-line-strong">
            {property.facilities.map((f) => {
              const Icon = facilityIcons[f.key ?? ""] ?? MapPin;
              return (
                <li key={f.key} className="flex flex-col items-center gap-1.5 text-center font-display text-[1.1875rem]">
                  <Icon className="size-9 text-gold-ink" strokeWidth={1.1} aria-hidden="true" />
                  {f.name}
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      {/* ---------- gallery: one row of uneven widths ---------- */}
      <section aria-labelledby="gallery-title" className="pt-6 pb-14">
        <Container className="defer-render">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle id="gallery-title" before={h.galleryTitle} />
            <Link href={href(locale, "/gallery")} className="link-caps">
              {h.explore} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
            </Link>
          </div>
          <ul className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.1fr]">
            {gallery.slice(0, 5).map((m) => (
              <li key={m.key} className="h-44 w-[70vw] shrink-0 snap-start sm:w-auto lg:h-40 xl:h-44">
                <MediaFrame media={m} ratio="auto" sizes="(min-width: 1024px) 25vw, 70vw" placeholderLabel={t.demo.imagePending} className="size-full" />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------- reviews ---------- */}
      {reviews.items.length > 0 && (
        <section aria-labelledby="reviews-title" className="on-pine bg-pine py-12 text-on-pine">
          <Container className="defer-render">
            <div className="mb-7 flex flex-wrap items-center gap-x-10 gap-y-3">
              <SectionTitle id="reviews-title" before={h.reviewsBefore} em={h.reviewsEm} className="italic text-on-pine" />
              {reviews.summary.average != null && (
                <p className="num flex items-center gap-3">
                  <Stars rating={reviews.summary.average} className="size-5" />
                  <span>
                    <span className="font-display text-2xl text-on-pine">{reviews.summary.average}</span>{" "}
                    <span className="text-base text-on-pine/85">{fill(h.reviewsSummaryRest, { count: reviews.summary.count })}</span>
                  </span>
                </p>
              )}
            </div>
            <ul className="grid gap-5 md:grid-cols-3">
              {reviews.items.slice(0, 3).map((r) => (
                <li key={r.author_name}>
                  <ReviewCard review={r} locale={locale} labels={{ sampleBadge: h.sampleBadge, stayed: h.stayed }} regionName={regionName} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* ---------- location + FAQ ---------- */}
      <div className="pt-14 pb-8">
        <Container className="defer-render grid gap-12 lg:grid-cols-2 lg:divide-x lg:divide-line-strong">
          <section aria-labelledby="location-title" className="lg:pr-12">
            <SectionTitle id="location-title" before={h.locationTitle} className="mb-6 text-[length:clamp(2rem,1.5rem+1vw,2.375rem)]" />
            <div className="relative">
              <MediaFrame
                media={locationPhoto}
                ratio={locationPhoto?.tags?.includes("map") ? "16 / 9" : "2 / 1"}
                sizes="(min-width: 1024px) 45vw, 100vw"
                placeholderLabel={t.demo.imagePending}
              />
              <div className="card-paper absolute bottom-4 left-4 flex max-w-[80%] items-start gap-3 p-4">
                <MapPin className="mt-0.5 size-6 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                <p className="leading-snug">
                  <span className="block font-display text-xl">{name}</span>
                  <span className="text-[0.9375rem] text-ink-soft">{property.contact.address}</span>
                </p>
              </div>
            </div>
            <ul className="mt-6 grid gap-5 sm:grid-cols-3">
              {property.nearby.slice(0, 3).map((n) => {
                const Icon = nearbyIcon[n.kind ?? "town"] ?? Car;
                return (
                  <li key={n.name} className="flex gap-3">
                    <Icon className="mt-0.5 size-6 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                    <span className="leading-snug">
                      <span className="block font-medium">{n.name}</span>
                      <span className="num text-[0.9375rem] text-ink-soft">
                        {formatDuration(n.travel_minutes ?? 0, t.units)} {n.mode ? modeLabel[n.mode] : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline mt-6">
              <MapPin className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              {t.location.openMap}
            </a>
          </section>
          <section aria-labelledby="faq-title" className="lg:pl-12">
            <SectionTitle id="faq-title" before={h.faqBefore} em={h.faqEm} className="mb-6 text-[length:clamp(2rem,1.5rem+1vw,2.375rem)]" />
            <FaqList faqs={faqs.slice(0, 4)} idPrefix="home-faq" />
            <Link href={href(locale, "/faq")} className="link-caps mt-5">
              {t.nav.faq} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
            </Link>
          </section>
        </Container>
      </div>

      {/* ---------- stay in touch: real contact routes only (no newsletter backend in the demo) ---------- */}
      {(phone || email) && (
        <section aria-labelledby="touch-title" className="pb-14">
          <Container className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
            <h2 id="touch-title" className="text-[2.25rem] leading-none">
              {h.touchBefore} <span className="accent">{h.touchEm}</span>
            </h2>
            <span className="rule-v hidden lg:block" aria-hidden="true" />
            <p className="max-w-lg text-[1.0625rem] leading-relaxed text-ink">{h.touchText}</p>
            <div className="flex flex-wrap gap-3 lg:ml-auto">
              {email && (
                <a href={`mailto:${email}`} className="btn btn-gold">
                  <Mail className="size-4" strokeWidth={STROKE} aria-hidden="true" />
                  {h.touchEmail}
                </a>
              )}
              {phone && (
                <a href={`tel:${phone.replace(/\s/g, "")}`} className="btn btn-outline">
                  <Phone className="size-4" strokeWidth={STROKE} aria-hidden="true" />
                  {h.touchCall}
                </a>
              )}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
