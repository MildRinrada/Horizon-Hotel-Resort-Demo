import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { LeafShadow } from "@/components/site/Botanical";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { Container, PageIntro } from "@/components/site/ui";
import { type Experience, getExperiences } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { type Dict, getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/experiences", t.experiences.title, t.experiences.intro);
}

type Block = { kind: "light" | "dark"; items: [Experience] } | { kind: "pair"; items: [Experience, Experience] };

/** API order, laid out in turn: wide photo with a cream arc, an overlapping pair, wide photo with a pine arc. */
function toBlocks(items: Experience[]): Block[] {
  const cycle = ["light", "pair", "dark"] as const;
  const blocks: Block[] = [];
  let i = 0;
  while (i < items.length) {
    const kind = cycle[blocks.length % cycle.length];
    if (kind === "pair" && i + 1 < items.length) {
      blocks.push({ kind, items: [items[i], items[i + 1]] });
      i += 2;
    } else {
      blocks.push({ kind: kind === "pair" ? "light" : kind, items: [items[i]] });
      i += 1;
    }
  }
  return blocks;
}

function ExperienceText({ e, t, dark = false, titleId }: { e: Experience; t: Dict; dark?: boolean; titleId?: string }) {
  return (
    <div className="max-w-md">
      <p className={`caps flex items-center gap-4 text-[0.8125rem] font-semibold ${dark ? "text-gold-light" : "text-gold-ink"}`}>
        {t.experiences.category[e.category]}
        <span className="w-16 border-t border-gold" aria-hidden="true" />
      </p>
      <h2 id={titleId} className={`mt-3 text-[length:clamp(2.25rem,1.6rem+1.6vw,3rem)] leading-[1.05] ${dark ? "text-on-pine" : ""}`}>{e.name}</h2>
      <p className={`mt-4 text-[1.0625rem] leading-relaxed ${dark ? "text-on-pine/90" : "text-ink-soft"}`}>{e.description}</p>
      {e.duration_minutes && (
        <p className="num mt-5 flex items-center gap-3 text-[1.0625rem]">
          <Clock className={`size-5 ${dark ? "text-gold-light" : "text-gold-ink"}`} strokeWidth={STROKE} aria-hidden="true" />
          {t.experiences.duration}: {formatDuration(e.duration_minutes, t.units)}
        </p>
      )}
    </div>
  );
}

export default async function ExperiencesPage() {
  const { locale, t } = await getI18n();
  const items = await getExperiences(locale);
  const blocks = toBlocks(items);
  return (
    <>
      <PageIntro title={t.experiences.title} intro={t.experiences.intro} />
      <div className="pb-0">
        {blocks.map((b, bi) => {
          if (b.kind === "pair") {
            const [a, c] = b.items;
            return (
              <Container key={a.slug} className="relative grid gap-8 py-14 md:grid-cols-12 md:gap-x-8 md:gap-y-0">
                <LeafShadow className="top-6 -right-16 hidden w-80 opacity-[0.1] lg:block" flip />
                <div id={a.slug} className="scroll-mt-28 md:col-span-7 md:row-start-1">
                  <MediaFrame media={a.media[0]} ratio="16 / 9" sizes="(min-width: 768px) 58vw, 100vw" placeholderLabel={t.demo.imagePending} />
                </div>
                {/* bottom padding: room for the second photo, which rises 5rem into this row */}
                <div className="md:col-span-5 md:row-start-1 md:self-center md:pb-24 md:pl-4">
                  <ExperienceText e={a} t={t} />
                </div>
                <div id={c.slug} className="relative z-10 scroll-mt-28 md:col-span-6 md:col-start-7 md:row-start-2 md:-mt-20">
                  <MediaFrame
                    media={c.media[0]}
                    ratio="16 / 9"
                    sizes="(min-width: 768px) 50vw, 100vw"
                    placeholderLabel={t.demo.imagePending}
                    className="md:border-8 md:border-paper"
                  />
                </div>
                <div className="md:col-span-6 md:col-start-1 md:row-start-2 md:self-center md:pt-10 md:pl-6">
                  <ExperienceText e={c} t={t} />
                </div>
              </Container>
            );
          }
          const [e] = b.items;
          const dark = b.kind === "dark";
          return (
            <section
              key={e.slug}
              id={e.slug}
              aria-labelledby={`${e.slug}-title`}
              className={`relative scroll-mt-28 overflow-hidden ${dark ? "on-pine bg-pine text-on-pine" : ""} ${
                dark && bi === blocks.length - 1 ? "border-b border-gold/70" : ""
              }`}
            >
              <div className="relative md:min-h-[27rem]">
                <div className="md:absolute md:inset-y-0 md:left-0 md:w-[68%]">
                  <MediaFrame
                    media={e.media[0]}
                    ratio="auto"
                    sizes="(min-width: 768px) 68vw, 100vw"
                    priority={bi === 0}
                    placeholderLabel={t.demo.imagePending}
                    className="aspect-[16/10] md:aspect-auto md:h-full"
                  />
                </div>
                {/* curved panel: its rounded left edge bites into the photo */}
                <div
                  className={`relative flex items-center px-5 py-10 sm:px-8 md:ml-auto md:min-h-[27rem] md:w-[40%] md:rounded-l-[22%_50%] md:py-12 md:pr-10 md:pl-[9%] ${
                    dark ? "bg-pine leaf-bg md:border-l md:border-gold/70" : "bg-paper"
                  }`}
                >
                  {!dark && <LeafShadow className="-right-16 -bottom-20 hidden w-72 opacity-[0.1] md:block" flip />}
                  <div className="relative">
                    <ExperienceText e={e} t={t} dark={dark} titleId={`${e.slug}-title`} />
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
