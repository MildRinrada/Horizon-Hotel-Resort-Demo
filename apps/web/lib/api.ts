/**
 * Server-side API client. Types are generated from api/openapi.yaml (rule 21: `npm run gen:api`).
 * Every number shown on the site comes through here from the API (rule 29), never from the UI code.
 */
import { cacheLife, cacheTag } from "next/cache";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";

type S = components["schemas"];
export type Property = S["Property"];
export type RoomType = S["RoomType"];
export type Media = S["Media"];
export type Offer = S["ContentOffer"];
export type Venue = S["Venue"];
export type Experience = S["Experience"];
export type Faq = S["Faq"];
export type Review = S["Review"];
export type ReviewsResponse = { summary: { average: number | null; count: number; all_samples: boolean }; items: Review[] };
export type CalendarDay = {
  date: string;
  status: "available" | "sold_out" | "closed" | "cta" | "ctd";
  lowest_nightly_minor?: number | null;
  available_units?: number | null;
};
export type CalendarResponse = { currency: string; days: CalendarDay[] };

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8100";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, locale: Locale, query?: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(`/v1${path}`, API_URL);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
  // caching is done by the 'use cache' callers (with explicit lifetimes and tags), never by the fetch
  // data cache, which otherwise survives between builds and serves stale seed data
  const res = await fetch(url, {
    headers: { "Accept-Language": locale, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; title?: string };
    throw new ApiError(res.status, body.code, body.title ?? `API ${res.status} for ${path}`);
  }
  return (await res.json()) as T;
}

async function getOrNull<T>(path: string, locale: Locale): Promise<T | null> {
  try {
    return await get<T>(path, locale);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

// Content changes rarely; prices and availability move during the day.

export async function getProperty(locale: Locale): Promise<Property> {
  "use cache";
  cacheLife("hours");
  cacheTag("property");
  return get<Property>("/property", locale);
}

export async function getRoomTypes(locale: Locale): Promise<RoomType[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("room-types", "ari");
  return get<RoomType[]>("/room-types", locale);
}

export async function getRoomType(locale: Locale, slug: string): Promise<RoomType | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("room-types", "ari", `room-type:${slug}`);
  return getOrNull<RoomType>(`/room-types/${encodeURIComponent(slug)}`, locale);
}

export async function getCalendar(
  locale: Locale,
  from: string,
  to: string,
  opts: { adults?: number; roomType?: string } = {},
): Promise<CalendarResponse> {
  "use cache";
  cacheLife("hours");
  cacheTag("ari");
  return get<CalendarResponse>("/calendar", locale, { from, to, adults: opts.adults, room_type: opts.roomType });
}

export async function getOffers(locale: Locale): Promise<Offer[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("offers");
  return get<Offer[]>("/offers", locale);
}

export async function getOffer(locale: Locale, slug: string): Promise<Offer | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("offers");
  return getOrNull<Offer>(`/offers/${encodeURIComponent(slug)}`, locale);
}

export async function getVenues(locale: Locale): Promise<Venue[]> {
  "use cache";
  cacheLife("days");
  cacheTag("content");
  return get<Venue[]>("/venues", locale);
}

export async function getExperiences(locale: Locale): Promise<Experience[]> {
  "use cache";
  cacheLife("days");
  cacheTag("content");
  return get<Experience[]>("/experiences", locale);
}

export async function getFaqs(locale: Locale): Promise<Faq[]> {
  "use cache";
  cacheLife("days");
  cacheTag("content");
  return get<Faq[]>("/faqs", locale);
}

export async function getReviews(locale: Locale): Promise<ReviewsResponse> {
  "use cache";
  cacheLife("days");
  cacheTag("reviews");
  return get<ReviewsResponse>("/reviews", locale);
}

export async function getGallery(locale: Locale): Promise<Media[]> {
  "use cache";
  cacheLife("days");
  cacheTag("content");
  return get<Media[]>("/gallery", locale);
}
