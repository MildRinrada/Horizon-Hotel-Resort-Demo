/**
 * Back-office API client (server side). Types come from api/openapi.yaml (`npm run gen:api`).
 * Never cached: the back office always shows the live state. The browser reaches the few
 * POST previews through the same-origin proxy in app/api/admin/[...path]/route.ts.
 */
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { ApiError } from "@/lib/api";

type S = components["schemas"];
export type AdminDashboard = S["AdminDashboard"];
export type AdminBookingRow = S["AdminBookingRow"];
export type AdminBookingPage = S["AdminBookingPage"];
export type AdminBookingDetail = S["AdminBookingDetail"];
export type AriGrid = S["AriGrid"];
export type AriPreview = S["AriPreview"];
export type AriBulkEdit = S["AriBulkEdit"];
export type TapeChart = S["TapeChart"];
export type RoomMoveSuggestions = S["RoomMoveSuggestions"];
export type ChannelStatus = S["ChannelStatus"];
export type SyncJob = S["SyncJob"];
export type SyncJobPage = S["SyncJobPage"];
export type OtaSimulation = S["OtaSimulation"];

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8100";

type Query = Record<string, string | number | undefined | null>;

export async function adminFetch<T>(path: string, locale: Locale, init?: { query?: Query; body?: unknown }): Promise<T> {
  const url = new URL(`/v1${path}`, API_URL);
  for (const [k, v] of Object.entries(init?.query ?? {})) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method: init?.body === undefined ? "GET" : "POST",
    headers: { "Accept-Language": locale, Accept: "application/json", "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; title?: string };
    throw new ApiError(res.status, body.code, body.title ?? `API ${res.status} for ${path}`);
  }
  return (await res.json()) as T;
}

export const getDashboard = (l: Locale) => adminFetch<AdminDashboard>("/admin/dashboard", l);
export const getBookings = (l: Locale, query: Query) => adminFetch<AdminBookingPage>("/admin/bookings", l, { query });
export async function getBooking(l: Locale, code: string): Promise<AdminBookingDetail | null> {
  try {
    return await adminFetch<AdminBookingDetail>(`/admin/bookings/${encodeURIComponent(code)}`, l);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}
export const getAri = (l: Locale, from?: string, to?: string) => adminFetch<AriGrid>("/admin/ari", l, { query: { from, to } });
export const getTapeChart = (l: Locale, from?: string, to?: string) =>
  adminFetch<TapeChart>("/admin/tape-chart", l, { query: { from, to } });
export const getChannels = (l: Locale) => adminFetch<ChannelStatus[]>("/admin/channels", l);
export const getSyncJobs = (l: Locale, query: Query) => adminFetch<SyncJobPage>("/admin/channel/sync-jobs", l, { query });
