/**
 * schema.org JSON-LD (plan: AI-ready). Built only from API data and lib/hotel.ts.
 * Sample reviews are never published as AggregateRating: they are not real guest reviews.
 */
import hotel, { type Locale } from "@/lib/hotel";
import type { Offer, Property, RoomType } from "./api";
import { brandName } from "./i18n";
import { SITE_URL } from "./site";

const abs = (path: string) => `${SITE_URL}${path}`;

export function hotelJsonLd(property: Property, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    "@id": abs("/#hotel"),
    name: brandName(locale),
    url: abs(`/${locale}`),
    logo: abs(hotel.logo.onLightGold),
    image: abs("/media/hero-home-1280.webp"),
    telephone: property.contact.phone,
    email: property.contact.email,
    address: { "@type": "PostalAddress", streetAddress: property.contact.address, addressCountry: hotel.geo.country, addressRegion: hotel.geo.region },
    geo: { "@type": "GeoCoordinates", latitude: property.geo.lat, longitude: property.geo.lng },
    checkinTime: property.check_in_time,
    checkoutTime: property.check_out_time,
    starRating: { "@type": "Rating", ratingValue: property.star_rating },
    currenciesAccepted: property.currency,
    amenityFeature: property.facilities.map((f) => ({ "@type": "LocationFeatureSpecification", name: f.name, value: true })),
    inLanguage: locale,
  };
}

export function roomJsonLd(room: RoomType, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    name: room.name,
    description: room.description,
    url: abs(`/${locale}/rooms/${room.slug}`),
    floorSize: { "@type": "QuantitativeValue", value: room.size_sqm, unitCode: "MTK" },
    occupancy: { "@type": "QuantitativeValue", maxValue: room.max_occupancy },
    bed: room.bed_config,
    containedInPlace: { "@id": abs("/#hotel") },
    ...(room.from_price
      ? {
          offers: {
            "@type": "Offer",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: room.from_price.amount_minor / 100,
              priceCurrency: room.from_price.currency,
              unitCode: "DAY",
              valueAddedTaxIncluded: true,
            },
          },
        }
      : {}),
  };
}

export function offerJsonLd(offer: Offer, locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: offer.title,
    description: offer.summary,
    url: abs(`/${locale}/offers/${offer.slug}`),
    ...(offer.valid_to ? { validThrough: offer.valid_to } : {}),
    offeredBy: { "@id": abs("/#hotel") },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}
