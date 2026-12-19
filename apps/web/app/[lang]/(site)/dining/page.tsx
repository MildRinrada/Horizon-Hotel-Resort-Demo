import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, Shirt } from "lucide-react";
import { LeafShadow } from "@/components/site/Botanical";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { getProperty, getVenues, type Venue } from "@/lib/api";
import { fill, getI18n, href, type Dict } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/dining", t.dining.title, t.home.diningIntro);
}

function VenueText({ v, t, dark }: { v: Venue; t: Dict; dark: boolean }) {
  const accent = dark ? "text-gold-light" : "text-gold-ink";
  return (
    <div>
      <h2 id={`${v.slug}-title`} className="text-[length:clamp(2.25rem,1.7rem+1.4vw,3rem)] leading-tight">
        {v.name}
      </h2>
      <p className={`mt-1 font-display text-[length:clamp(1.25rem,1.1rem+0.4vw,1.5rem)] italic ${dark ? "text-on-pine/85" : "text-ink-soft"}`}>
        {v.cuisine}
      </p>
      <span className="mt-4 block w-14 border-t border-gold" aria-hidden="true" />
      <p className={`mt-4 max-w-[32rem] text-[1.0625rem] leading-relaxed ${dark ? "text-on-pine/90" : "text-ink-soft"}`}>{v.description}</p>
      <ul className="mt-5 grid gap-2 text-[0.9375rem]">
        <li className="num flex items-center gap-2.5">
          <Clock className={`size-5 ${accent}`} strokeWidth={STROKE} aria-hidden="true" />
          {fill(t.dining.hours, { open: v.hours.open, close: v.hours.close })}
        </li>
        {v.dress_code && (
          <li className="flex items-center gap-2.5">
            <Shirt className={`size-5 ${accent}`} strokeWidth={STROKE} aria-hidden="true" />
            {fill(t.dining.dressCode, { code: v.dress_code })}
          </li>
        )}
      </ul>
    </div>
  );
}

/** The venue photo, with the dish close-up (second photo, when there is one) overlapping a lower corner. */
function VenuePhotos({ v, t, dark, priority }: { v: Venue; t: Dict; dark: boolean; priority: boolean }) {
  const [main, dish] = v.media;
  return (
    <div className={`relative ${dish ? "pb-16 sm:pb-20" : ""}`}>
      <MediaFrame
        media={main}
        ratio="16 / 10"
        sizes="(min-width: 1024px) 55vw, 100vw"
        priority={priority}
        tone={dark ? "dark" : "light"}
        placeholderLabel={t.demo.imagePending}
        className="rounded-sm"
      />
      {dish?.url && (
        <div className={`absolute bottom-0 w-[42%] ${dark ? "-left-3 sm:-left-8" : "-right-3 sm:-right-6"}`}>
          <MediaFrame
            media={dish}
            ratio="3 / 2"
            sizes="(min-width: 1024px) 20vw, 40vw"
            placeholderLabel={t.demo.imagePending}
            className={`rounded-sm border-[6px] shadow-[0_18px_40px_-18px_var(--color-pine-700)] ${dark ? "border-card-cream" : "border-card"}`}
          />
        </div>
      )}
    </div>
  );
}

export default async function DiningPage() {
  const { locale, t } = await getI18n();
  const [venues, property] = await Promise.all([getVenues(locale), getProperty(locale)]);
  const d = t.dining;

  return (
    <>
      {/* banner: photo with the title over a soft pine fade on the left */}
      <section aria-labelledby="dining-title" className="on-photo relative isolate overflow-hidden text-on-pine">
        <div className="absolute inset-0 -z-10">
          <MediaFrame
            media={property.dining_media}
            ratio="auto"
            sizes="100vw"
            priority
            tone="dark"
            placeholderLabel={t.demo.imagePending}
            className="size-full"
          />
        </div>
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-r from-pine/85 via-pine/65 to-pine/30 sm:via-pine/30 sm:to-transparent"
          aria-hidden="true"
        />
        <Container className="flex min-h-[20rem] items-center py-14 md:min-h-[24rem] lg:min-h-[26rem]">
          <div className="max-w-[30rem]">
            <h1 id="dining-title" className="text-[length:clamp(3rem,2rem+3vw,4.75rem)] leading-none">
              {d.title}
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-on-pine/95">{t.home.diningIntro}</p>
            <span className="mt-6 block w-20 border-t border-gold-light" aria-hidden="true" />
          </div>
        </Container>
      </section>

      <Container className="relative py-12 text-center md:py-16">
        <LeafShadow className="-top-8 -left-24 hidden w-80 opacity-[0.1] lg:block" />
        <SectionTitle before={d.leadBefore} em={d.leadEm} centered className="text-[length:clamp(2.25rem,1.6rem+1.8vw,3.25rem)]" />
        <p className="mx-auto mt-4 max-w-[46rem] text-[1.0625rem] leading-relaxed text-balance text-ink-soft">{d.lead}</p>
      </Container>

      {venues.map((v, i) => {
        const dark = i % 2 === 1;
        return (
          <section
            key={v.slug}
            id={v.slug}
            aria-labelledby={`${v.slug}-title`}
            className={`scroll-mt-28 ${dark ? "on-pine bg-pine leaf-bg py-14 text-on-pine md:py-16" : "pb-14 md:pb-16"}`}
          >
            <Container className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className={dark ? "lg:order-2 lg:col-span-7" : "lg:col-span-7"}>
                <VenuePhotos v={v} t={t} dark={dark} priority={i === 0} />
              </div>
              <div className={dark ? "lg:order-1 lg:col-span-5" : "lg:col-span-5 lg:pl-6"}>
                <VenueText v={v} t={t} dark={dark} />
              </div>
            </Container>
          </section>
        );
      })}

      {/* closing band: dining pairs naturally with the experiences (sunset table, cooking class) */}
      <section aria-labelledby="dining-cta" className="relative overflow-hidden py-14 text-center md:py-16">
        <LeafShadow className="-bottom-24 -left-16 hidden w-72 opacity-[0.12] md:block" />
        <LeafShadow className="-top-16 -right-20 hidden w-80 opacity-[0.12] md:block" flip />
        <Container className="relative">
          <h2 id="dining-cta" className="text-[length:clamp(2rem,1.5rem+1.4vw,2.75rem)]">
            {d.ctaTitle}
          </h2>
          <p className="mx-auto mt-3 max-w-[38rem] text-[1.0625rem] text-ink-soft">{d.ctaText}</p>
          <Link href={href(locale, "/experiences")} className="btn btn-gold mt-7">
            {d.ctaButton} <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
          </Link>
        </Container>
      </section>
    </>
  );
}
