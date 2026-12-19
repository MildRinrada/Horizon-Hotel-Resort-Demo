import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CurveEdge } from "@/components/site/Curve";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { Container, KeepWords, PageIntro } from "@/components/site/ui";
import { getOffers, type Offer } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Locale } from "@/lib/hotel";
import { fill, getI18n, href, type Dict } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/offers", t.offers.title, t.offers.intro);
}

function validity(o: Offer, locale: Locale, t: Dict) {
  return o.valid_to ? fill(t.home.validUntil, { date: formatDate(o.valid_to, locale, "dayMonth") }) : t.offers.noExpiry;
}

export default async function OffersPage() {
  const { locale, t } = await getI18n();
  const offers = await getOffers(locale);
  // the featured offer leads as a wide banner; the rest follow as horizontal cards
  const lead = offers.find((o) => o.featured) ?? offers[0];
  const rest = offers.filter((o) => o !== lead);

  return (
    <>
      <PageIntro title={t.offers.title} intro={t.offers.intro} />
      <Container className="pb-20">
        {lead && (
          <article className="on-pine relative overflow-hidden rounded-sm bg-pine leaf-bg text-on-pine md:min-h-[24rem] lg:min-h-[26rem]">
            <div className="md:absolute md:inset-y-0 md:left-0 md:w-[66%]">
              <MediaFrame
                media={lead.media[0]}
                ratio="auto"
                sizes="(min-width: 768px) 60vw, 100vw"
                priority
                tone="dark"
                placeholderLabel={t.demo.imagePending}
                className="aspect-[16/9] md:aspect-auto md:h-full"
              />
            </div>
            <CurveEdge className="left-[52%] w-[14.5%]" />
            <div className="relative px-6 py-9 sm:px-8 md:ml-auto md:flex md:min-h-[24rem] md:w-[36%] md:items-center md:py-10 md:pr-10 md:pl-2 lg:min-h-[26rem] lg:pr-14">
              <div>
                <h2 className="text-[length:clamp(2rem,1.4rem+1.6vw,3rem)] leading-[1.05]">
                  <Link href={href(locale, `/offers/${lead.slug}`)} className="after:absolute after:inset-0">
                    <KeepWords text={lead.title} />
                  </Link>
                </h2>
                <span className="mt-5 block w-14 border-t border-gold" aria-hidden="true" />
                <p className="mt-4 text-[1.0625rem] leading-relaxed text-on-pine/90">{lead.summary}</p>
                <p className="mt-3 text-[0.9375rem] text-on-pine/75">{validity(lead, locale, t)}</p>
                {/* the whole banner is the link; this is its visible cue */}
                <span className="btn btn-gold mt-6" aria-hidden="true">
                  {t.home.viewOffer} <ArrowRight className="size-4" strokeWidth={STROKE} />
                </span>
              </div>
            </div>
          </article>
        )}

        {rest.length > 0 && (
          <ul className="mt-6 grid gap-6 lg:grid-cols-2">
            {rest.map((o) => (
              <li key={o.slug}>
                <article className="card-paper relative grid h-full overflow-hidden sm:grid-cols-[1fr_1.05fr]">
                  <MediaFrame
                    media={o.media[0]}
                    ratio="auto"
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    placeholderLabel={t.demo.imagePending}
                    className="aspect-[16/10] sm:aspect-auto sm:h-full sm:min-h-[15rem]"
                  />
                  <div className="flex flex-col p-6 sm:py-6 sm:pr-6 sm:pl-7">
                    <h2 className="text-[length:clamp(1.625rem,1.4rem+0.5vw,1.875rem)] leading-tight">
                      <Link href={href(locale, `/offers/${o.slug}`)} className="after:absolute after:inset-0">
                        <KeepWords text={o.title} />
                      </Link>
                    </h2>
                    <span className="mt-3 block w-12 border-t border-gold" aria-hidden="true" />
                    <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-soft">{o.summary}</p>
                    <p className="mt-auto pt-4 text-[0.9375rem] text-ink-soft">{validity(o, locale, t)}</p>
                    <span className="link-caps mt-2 text-gold-ink" aria-hidden="true">
                      {t.home.viewOffer} <ArrowRight className="size-3.5" strokeWidth={STROKE} />
                    </span>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
