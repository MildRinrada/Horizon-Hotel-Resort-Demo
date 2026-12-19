import type { Metadata } from "next";
import { Car, ExternalLink, MapPin, Plane, Sailboat, TreePalm } from "lucide-react";
import hotel from "@/lib/hotel";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { CONTAINER, SectionTitle } from "@/components/site/ui";
import { getGallery, getProperty } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { fill, getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

const kindIcon = { airport: Plane, beach: TreePalm, island: Sailboat, town: MapPin } as const;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/location", t.location.title, fill(t.location.intro, { location: hotel.location[locale] }));
}

/** No embedded map (no third-party scripts or cookies): a link opens the visitor's own maps app. */
export default async function LocationPage() {
  const { locale, t } = await getI18n();
  const [property, gallery] = await Promise.all([getProperty(locale), getGallery(locale)]);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${property.geo.lat},${property.geo.lng}`;
  const modeLabel = { car: t.location.byCar, boat: t.location.byBoat, walk: t.location.onFoot };
  const map = property.location_media;
  const isIllustration = map?.tags?.includes("map");
  const views = gallery.filter((m) => m.tags?.includes("view") && m.url).slice(0, 3);

  return (
    <>
      {/* ---------- map + title panel ---------- */}
      <section aria-labelledby="location-title" className="grid lg:grid-cols-[2fr_1fr]">
        <div className="relative">
          <MediaFrame
            media={map}
            ratio="auto"
            sizes="(min-width: 1024px) 67vw, 100vw"
            priority
            placeholderLabel={t.demo.imagePending}
            className="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[30rem]"
          />
          {isIllustration && (
            <p className="absolute bottom-3 left-4 font-display text-sm italic text-ink/80">{t.location.mapNote}</p>
          )}
        </div>
        <div className="on-pine relative flex flex-col justify-center overflow-hidden bg-pine leaf-bg px-5 py-10 text-on-pine sm:px-8 lg:px-10 xl:px-12">
          <div className="relative">
            <SectionTitle
              as="h1"
              id="location-title"
              before={t.location.title}
              className="text-[length:var(--text-display)] text-on-pine"
            />
            <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-on-pine/90">
              {fill(t.location.intro, { location: property.location })}
            </p>
            <div className="card-paper mt-6 p-5 text-ink">
              <h2 className="sr-only">{t.location.address}</h2>
              <p className="flex gap-3">
                <MapPin className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                <span>
                  <span className="block font-medium">{property.contact.address}</span>
                  <span className="num text-[0.9375rem] text-ink-soft">
                    {property.geo.lat}, {property.geo.lng}
                  </span>
                </span>
              </p>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-5">
                {t.location.openMap} <ExternalLink className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- getting here ---------- */}
      <section aria-labelledby="getting-title" className="border-b border-line bg-card-cream/60">
        <div className={`${CONTAINER} grid gap-6 py-8 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-10`}>
          <SectionTitle id="getting-title" before={t.location.gettingHere} />
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-line-strong">
            {property.nearby.map((n) => {
              const Icon = kindIcon[n.kind ?? "town"] ?? Car;
              return (
                <li key={n.name} className="flex gap-3 lg:px-6">
                  <Icon className="mt-0.5 size-8 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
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
        </div>
      </section>

      {/* ---------- sea views: photo strip ---------- */}
      {views.length > 0 && (
        <ul className="grid gap-1 sm:grid-cols-3">
          {views.map((m) => (
            <li key={m.key}>
              <MediaFrame media={m} ratio="16 / 9" sizes="(min-width: 640px) 33vw, 100vw" placeholderLabel={t.demo.imagePending} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
