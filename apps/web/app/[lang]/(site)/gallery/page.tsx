import type { Metadata } from "next";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import { Container, SectionTitle } from "@/components/site/ui";
import { getGallery } from "@/lib/api";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/gallery", t.gallery.title, t.gallery.intro);
}

export default async function GalleryPage() {
  const { locale, t } = await getI18n();
  const items = await getGallery(locale);
  const g = t.gallery;
  return (
    <Container className="pt-10 pb-20 lg:pt-12">
      <div className="grid gap-6 lg:grid-cols-[auto_1fr] lg:items-end">
        <header>
          <SectionTitle as="h1" before={g.title} className="text-[length:var(--text-display)]" />
          <p className="mt-2 font-display text-xl text-ink">{g.intro}</p>
        </header>
        <GalleryGrid
          items={items}
          labels={{
            all: g.all,
            rooms: g.rooms,
            dining: g.dining,
            wellness: g.wellness,
            experiences: g.experiences,
            filterLabel: g.filterLabel,
            count: g.count,
            imagePending: t.demo.imagePending,
          }}
        />
      </div>
    </Container>
  );
}
