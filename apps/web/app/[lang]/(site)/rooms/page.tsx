import type { Metadata } from "next";
import { LeafShadow } from "@/components/site/Botanical";
import { RoomFilter } from "@/components/site/RoomFilter";
import { roomCardLabels } from "@/components/site/RoomCard";
import { Container, JsonLd, PageIntro } from "@/components/site/ui";
import { getRoomTypes } from "@/lib/api";
import { getI18n, href } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";
import { roomJsonLd } from "@/lib/schema";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/rooms", t.rooms.title, t.rooms.intro);
}

export default async function RoomsPage() {
  const { locale, t } = await getI18n();
  const rooms = await getRoomTypes(locale);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@graph": rooms.map((r) => roomJsonLd(r, locale)) }} />
      <div className="relative overflow-x-clip">
        <LeafShadow className="-top-8 -right-24 hidden w-96 opacity-[0.08] lg:block" flip />
        <PageIntro title={t.rooms.title} intro={t.rooms.intro} />
        <Container className="pb-20">
          <RoomFilter
            rooms={rooms}
            locale={locale}
            hrefs={Object.fromEntries(rooms.map((r) => [r.slug, href(locale, `/rooms/${r.slug}`)]))}
            cardLabels={roomCardLabels(t)}
            labels={{
              guests: t.rooms.filterGuests,
              view: t.rooms.filterView,
              any: t.rooms.filterAny,
              views: { garden: t.rooms.viewGarden, ocean: t.rooms.viewOcean, pool_garden: t.rooms.viewPool },
              noMatch: t.rooms.noMatch,
              reset: t.rooms.resetFilters,
              countOne: t.rooms.countOne,
              countMany: t.rooms.countMany,
              countFiltered: t.rooms.countFiltered,
            }}
          />
        </Container>
      </div>
    </>
  );
}
