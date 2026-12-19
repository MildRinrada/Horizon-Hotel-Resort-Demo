import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ConciergeBell } from "lucide-react";
import { CurveEdge } from "@/components/site/Curve";
import { FaqBrowser } from "@/components/site/FaqBrowser";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { Container, JsonLd, SectionTitle } from "@/components/site/ui";
import { getFaqs, getProperty } from "@/lib/api";
import { getI18n, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/faq", t.faq.title, t.faq.intro);
}

export default async function FaqPage() {
  const { locale, t } = await getI18n();
  const [faqs, property] = await Promise.all([getFaqs(locale), getProperty(locale)]);
  const f = t.faq;
  const catLabels = f.category as Record<string, string>;
  const categories = [...new Set(faqs.map((x) => x.category))].map((key) => ({ key, label: catLabels[key] ?? key }));
  const heroPhoto = property.page_media?.faq_hero;
  const helpPhoto = property.page_media?.faq_help;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((x) => ({ "@type": "Question", name: x.question, acceptedAnswer: { "@type": "Answer", text: x.answer } })),
        }}
      />
      <FaqBrowser
        faqs={faqs}
        categories={categories}
        labels={{
          searchLabel: f.searchLabel,
          searchPlaceholder: f.searchPlaceholder,
          searchSubmit: f.searchSubmit,
          found: f.found,
          foundOne: f.foundOne,
          noResults: f.noResults,
          clear: f.clear,
          topics: f.topics,
        }}
        hero={
          <>
            <SectionTitle as="h1" id="faq-title" before={f.title} className="text-[length:clamp(2.75rem,1.8rem+2.6vw,4.5rem)] leading-[1.05]" />
            <p className="mt-5 max-w-[30rem] text-[length:clamp(1.125rem,1rem+0.35vw,1.3125rem)] leading-relaxed text-ink-soft">{f.intro}</p>
          </>
        }
        heroMedia={
          // the arch: a wide elliptical left edge with a gold line, running past the top and bottom
          <div className="h-full md:overflow-hidden md:rounded-l-[38%_50%] md:border-l-[3px] md:border-gold">
            <MediaFrame
              media={heroPhoto}
              ratio="auto"
              sizes="(min-width: 768px) 56vw, 100vw"
              priority
              placeholderLabel={t.demo.imagePending}
              className="aspect-[16/10] md:aspect-auto md:h-full"
            />
          </div>
        }
      />

      {/* help band: a team photo on the left, pine panel with the contact link on the right */}
      <Container className="pb-20">
        <section
          aria-labelledby="faq-help"
          className="on-pine relative overflow-hidden rounded-md bg-pine leaf-bg text-on-pine md:min-h-[17rem]"
        >
          <div className="md:absolute md:inset-y-0 md:left-0 md:w-[48%]">
            <MediaFrame
              media={helpPhoto}
              ratio="auto"
              sizes="(min-width: 768px) 45vw, 100vw"
              tone="dark"
              placeholderLabel={t.demo.imagePending}
              className="aspect-[16/9] md:aspect-auto md:h-full"
            />
          </div>
          <CurveEdge className="left-[36%] w-[12.5%]" />
          <div className="relative px-6 py-9 sm:px-10 md:ml-auto md:flex md:min-h-[17rem] md:w-[50%] md:items-center md:py-10 md:pr-12 md:pl-4">
            <div>
              <p className="flex items-center gap-4" aria-hidden="true">
                <ConciergeBell className="size-9 text-gold-light" strokeWidth={1.25} />
                <span className="w-24 border-t border-gold/80" />
              </p>
              <h2 id="faq-help" className="mt-4 text-[length:clamp(1.875rem,1.4rem+1.3vw,2.75rem)] leading-tight">
                {f.helpTitle}
              </h2>
              <p className="mt-2 text-[1.0625rem] text-on-pine/90">{f.helpText}</p>
              <Link href={href(locale, "/contact")} className="btn btn-gold mt-6">
                {f.helpButton} <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
