import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { ArrowRight } from "lucide-react";
import { CurveEdge } from "@/components/site/Curve";
import { MediaFrame } from "@/components/site/MediaFrame";
import { perkIcon, STROKE } from "@/components/site/icons";
import { Breadcrumb, Container, JsonLd, KeepWords } from "@/components/site/ui";
import { getOffer, getOffers } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { fill, getI18n, hasLocale, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";
import { offerJsonLd } from "@/lib/schema";

export async function generateStaticParams() {
  const l = await lang();
  if (!hasLocale(l)) return [];
  return (await getOffers(l)).map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/offers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const { locale } = await getI18n();
  const offer = await getOffer(locale, slug);
  return offer ? pageMetadata(locale, `/offers/${slug}`, offer.title, offer.summary) : {};
}

export default async function OfferPage({ params }: PageProps<"/[lang]/offers/[slug]">) {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const offer = await getOffer(locale, slug);
  if (!offer) notFound();

  const bookHref = href(locale, "/book");
  const allHref = href(locale, "/offers");
  const validity = offer.valid_to ? fill(t.home.validUntil, { date: formatDate(offer.valid_to, locale, "dayMonth") }) : t.offers.noExpiry;

  return (
    <>
      <JsonLd data={offerJsonLd(offer, locale)} />
      <div className="border-b border-line">
        <Container className="py-3.5">
          <Breadcrumb
            label={t.a11y.breadcrumb}
            items={[{ href: href(locale), label: t.nav.home }, { href: allHref, label: t.nav.offers }, { label: offer.title }]}
          />
        </Container>
      </div>

      {/* Hero: photo on the left, pine panel on the right with a curved gold edge, wave into the page below */}
      <section aria-labelledby="offer-title" className="on-pine relative overflow-hidden bg-pine leaf-bg text-on-pine">
        <div className="relative md:min-h-[31rem] lg:min-h-[34rem]">
          <div className="md:absolute md:inset-y-0 md:left-0 md:w-[62%]">
            <MediaFrame
              media={offer.media[0]}
              ratio="auto"
              sizes="(min-width: 768px) 62vw, 100vw"
              priority
              tone="dark"
              placeholderLabel={t.demo.imagePending}
              className="aspect-[16/10] md:aspect-auto md:h-full"
            />
          </div>
          {/* the curve: pine fill over the photo's right edge, with a thin gold line along it */}
          <CurveEdge className="left-[44%] w-[18.5%]" />

          <div className="relative px-5 pt-10 pb-20 sm:px-8 md:ml-auto md:flex md:min-h-[31rem] md:w-[42%] md:items-center md:py-16 md:pr-10 md:pl-4 lg:min-h-[34rem] lg:pr-16 xl:pr-20">
            <div>
              <h1 id="offer-title" className="text-[length:clamp(2.5rem,1.6rem+2.4vw,4rem)] leading-[1.05]">
                <KeepWords text={offer.title} />
              </h1>
              <span className="mt-6 block w-16 border-t border-gold" aria-hidden="true" />
              <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-on-pine/90">{offer.summary}</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link href={bookHref} className="btn btn-gold">
                  {t.offers.bookOffer}
                </Link>
                <Link href={allHref} className="link-caps text-gold-light">
                  {t.offers.back} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
        {/* soft wave that carries the paper colour up into the hero */}
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-10 w-full md:h-16"
        >
          <path d="M0 52 C 260 8, 520 6, 760 34 S 1220 78, 1440 40 L1440 80 L0 80 Z" className="fill-paper" />
        </svg>
      </section>

      <Container className="pt-8 pb-20 md:pt-10">
        <p className="mx-auto max-w-[54rem] text-center text-balance font-display text-[length:clamp(1.25rem,1rem+0.7vw,1.625rem)] leading-snug text-ink">
          {offer.body}
        </p>

        {offer.perks.length > 0 && (
          <section aria-labelledby="perks-title" className="mt-14">
            <div className="flex items-center gap-6">
              <span className="flex-1 border-t border-gold/70" aria-hidden="true" />
              <h2 id="perks-title" className="font-display text-[length:clamp(1.875rem,1.5rem+1vw,2.375rem)] text-gold-ink italic">
                {t.offers.perks}
              </h2>
              <span className="flex-1 border-t border-gold/70" aria-hidden="true" />
            </div>
            <ul className="mt-8 grid gap-10 sm:grid-cols-2 md:grid-cols-3 md:gap-0">
              {offer.perks.map((p, i) => {
                const Icon = perkIcon(p.key);
                return (
                  <li
                    key={p.key ?? i}
                    className={`flex flex-col gap-5 md:px-6 ${i > 0 ? "md:border-l md:border-line-strong" : ""}`}
                  >
                    {p.media?.url ? (
                      <MediaFrame
                        media={p.media}
                        ratio="16 / 9"
                        sizes="(min-width: 768px) 30vw, (min-width: 640px) 50vw, 100vw"
                        placeholderLabel={t.demo.imagePending}
                        className="rounded-t-[50%_38%]"
                      />
                    ) : (
                      <div
                        className="flex aspect-[16/9] items-center justify-center rounded-t-[50%_38%] bg-card-cream text-gold-ink"
                        aria-hidden="true"
                      >
                        <Icon className="size-14" strokeWidth={1} />
                      </div>
                    )}
                    <p className="flex items-center justify-center gap-4 font-display text-[length:clamp(1.375rem,1.2rem+0.5vw,1.625rem)] text-ink">
                      <Icon className="size-9 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                      {p.label}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="terms-title"
          className="mt-14 grid items-center gap-6 border-t border-line pt-10 md:grid-cols-[auto_1fr_auto] md:gap-8"
        >
          <h2 id="terms-title" className="font-display text-[length:clamp(1.75rem,1.4rem+0.8vw,2.125rem)] text-gold-ink italic md:pr-8 md:border-r md:border-line-strong">
            {t.offers.terms}
          </h2>
          <div className="text-[0.9375rem] leading-relaxed text-ink-soft">
            <p>{offer.terms}</p>
            <p>{validity}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <Link href={bookHref} className="btn btn-gold">
              {t.offers.bookOffer}
            </Link>
            <Link href={allHref} className="link-caps text-gold-ink">
              {t.offers.back} <ArrowRight className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </Container>
    </>
  );
}
