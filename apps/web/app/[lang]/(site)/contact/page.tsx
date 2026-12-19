import type { Metadata } from "next";
import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { LeafShadow } from "@/components/site/Botanical";
import { MediaFrame } from "@/components/site/MediaFrame";
import { STROKE } from "@/components/site/icons";
import { SectionTitle } from "@/components/site/ui";
import { getProperty } from "@/lib/api";
import { getI18n } from "@/lib/i18n";
import { pageMetadata } from "@/lib/meta";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  return pageMetadata(locale, "/contact", t.contact.title, t.contact.intro);
}

const linkCls = "num text-[1.0625rem] text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-gold";

export default async function ContactPage() {
  const { locale, t } = await getI18n();
  const property = await getProperty(locale);
  const { contact } = property;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${property.geo.lat},${property.geo.lng}`;

  return (
    <section aria-labelledby="contact-title" className="relative overflow-hidden md:min-h-[36rem] lg:min-h-[38rem]">
      {/* photo with a wide arched right edge and a gold line along it; the arch runs past the top and bottom */}
      <div className="md:absolute md:-inset-y-[14%] md:left-0 md:w-[54%] xl:w-[56%]">
        <div className="h-full overflow-hidden md:rounded-r-[32%_50%] md:border-r-[3px] md:border-gold">
          <MediaFrame
            media={property.contact_media}
            ratio="auto"
            sizes="(min-width: 768px) 56vw, 100vw"
            priority
            placeholderLabel={t.demo.imagePending}
            className="aspect-[16/10] md:aspect-auto md:h-full"
          />
        </div>
      </div>
      <LeafShadow className="-top-10 -right-16 hidden w-80 opacity-[0.12] md:block" flip />

      <div className="relative px-5 py-10 sm:px-8 md:ml-auto md:flex md:min-h-[36rem] md:w-[46%] md:items-center md:py-14 md:pr-10 md:pl-10 lg:pl-14 xl:w-[44%] lg:min-h-[38rem] lg:pr-16 xl:pr-20">
        <div className="w-full">
          <SectionTitle as="h1" id="contact-title" before={t.contact.title} />
          <p className="mt-4 max-w-[32rem] text-lg leading-relaxed text-ink-soft">{t.contact.intro}</p>

          <ul className="mt-6 divide-y divide-line-strong">
            {contact.phone && (
              <li className="flex gap-5 py-5">
                <Phone className="mt-1 size-7 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl">{t.contact.phone}</h2>
                  <a href={`tel:${contact.phone.replace(/\s/g, "")}`} className={linkCls}>
                    {contact.phone}
                  </a>
                </div>
              </li>
            )}
            {contact.email && (
              <li className="flex gap-5 py-5">
                <Mail className="mt-1 size-7 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="font-display text-xl">{t.contact.email}</h2>
                  <a href={`mailto:${contact.email}`} className={`${linkCls} break-all`}>
                    {contact.email}
                  </a>
                </div>
              </li>
            )}
            {contact.address && (
              <li className="flex gap-5 py-5">
                <MapPin className="mt-1 size-7 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl">{t.contact.address}</h2>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[1.0625rem]">
                    <span>{contact.address}</span>
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-pine underline decoration-pine/40 underline-offset-4 hover:decoration-gold">
                      {t.location.openMap}
                      <ExternalLink className="size-3.5" strokeWidth={STROKE} aria-hidden="true" />
                    </a>
                  </p>
                </div>
              </li>
            )}
            <li className="flex items-center gap-5 py-5">
              <Clock className="size-7 shrink-0 text-gold-ink" strokeWidth={1.25} aria-hidden="true" />
              <p className="text-[1.0625rem] text-ink-soft">{t.contact.hours}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
