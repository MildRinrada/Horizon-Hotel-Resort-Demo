import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck2, ChevronLeft, ChevronRight, CircleX, Plus, Search, Wallet } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { BookingPanel } from "@/components/admin/BookingPanel";
import { ReservationTable } from "@/components/admin/ReservationTable";
import { PageHeader, type AdminT } from "@/components/admin/ui";
import { getProperty, getRoomTypes } from "@/lib/api";
import { getBooking, getBookings } from "@/lib/admin-api";
import { fill, getI18n, href } from "@/lib/i18n";

type SP = Record<string, string | string[] | undefined>;
const KEYS = ["view", "preset", "status", "channel", "room_type", "from", "to", "q", "sort", "page", "per_page", "open"] as const;
const VIEWS = ["all", "arrivals", "departures", "in_house"] as const;
const PRESETS = [
  { key: "arriving_week", Icon: CalendarCheck2 },
  { key: "pending_payment", Icon: Wallet },
  { key: "cancelled", Icon: CircleX },
] as const;
const STATUSES = ["pending", "confirmed", "in_house", "checked_out", "cancelled", "no_show"] as const;
const CHANNELS = ["direct", "booking_com", "agoda", "expedia", "phone"] as const;
const PER_PAGE = [10, 20, 50];

export default async function ReservationsPage({ searchParams }: PageProps<"/[lang]/admin/reservations">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<><PageHeader title={t.admin.reservations.title} /><div className="adm-panel h-96 animate-pulse" /></>}>
      <Reservations locale={locale} t={t.admin} searchParams={searchParams} />
    </Suspense>
  );
}

function clean(sp: SP): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of KEYS) {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    if (s) out[k] = s.slice(0, 80);
  }
  return out;
}

async function Reservations({ locale, t, searchParams }: { locale: Locale; t: AdminT; searchParams: Promise<SP> }) {
  const p = clean(await searchParams);
  const base = href(locale, "/admin/reservations");
  const url = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams({ ...p, ...patch } as Record<string, string>);
    for (const [k, v] of [...q.entries()]) if (!v || v === "undefined") q.delete(k);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const r = t.reservations;
  const perPage = PER_PAGE.includes(Number(p.per_page)) ? Number(p.per_page) : 10;
  const sort = p.sort ?? "check_in";

  const [page, roomTypes, property, open] = await Promise.all([
    getBookings(locale, { ...p, open: undefined, per_page: perPage }).catch(() => null),
    getRoomTypes(locale),
    getProperty(locale),
    p.open ? getBooking(locale, p.open) : Promise.resolve(null),
  ]);
  if (!page) {
    return (
      <>
        <PageHeader title={r.title} />
        <p className="adm-panel p-6">{r.empty}</p>
        <Link href={base} className="btn btn-sm btn-gold mt-4">{r.reset}</Link>
      </>
    );
  }
  const view = (p.view ?? "all") as (typeof VIEWS)[number];
  const pages = Math.max(1, Math.ceil(page.total / page.per_page));
  const first = page.total ? (page.page - 1) * page.per_page + 1 : 0;
  const last = Math.min(page.page * page.per_page, page.total);
  const linkFor = Object.fromEntries(page.items.map((b) => [b.code, url({ open: b.code })]));
  const sortLinks = {
    check_in: url({ sort: sort === "check_in" ? "-check_in" : "check_in", page: undefined }),
    check_out: url({ sort: sort === "check_out" ? "-check_out" : "check_out", page: undefined }),
    total: url({ sort: sort === "-total" ? "total" : "-total", page: undefined }),
  };

  return (
    <>
      <PageHeader
        title={r.title}
        actions={
          <button type="button" className="btn btn-sm btn-gold" aria-disabled="true" title={t.common.phase2}>
            <Plus className="size-4" aria-hidden="true" /> {r.newReservation}
          </button>
        }
      />
      <div className={`grid gap-6 ${open ? "min-[1800px]:grid-cols-[minmax(0,1fr)_25rem]" : ""}`}>
        <div className="min-w-0">
          <nav aria-label={r.saved} className="mb-5 flex flex-wrap items-center gap-3">
            <span className="text-lg">{r.saved}</span>
            {PRESETS.map(({ key, Icon }) => {
              const active = p.preset === key;
              return (
                <Link
                  key={key}
                  href={active ? url({ preset: undefined, page: undefined }) : url({ preset: key, page: undefined, open: undefined })}
                  aria-current={active ? "true" : undefined}
                  className={`btn btn-sm ${active ? "btn-gold" : "btn-quiet"}`}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {r.presets[key]} <span className="num">({page.presets[key]})</span>
                </Link>
              );
            })}
          </nav>

          <form action={base} className="adm-panel mb-5 grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4" aria-label={r.filters}>
            {p.view && <input type="hidden" name="view" value={p.view} />}
            {p.preset && <input type="hidden" name="preset" value={p.preset} />}
            <Field label={r.from} id="f-from"><input id="f-from" type="date" name="from" defaultValue={p.from} className="adm-input" /></Field>
            <Field label={r.to} id="f-to"><input id="f-to" type="date" name="to" defaultValue={p.to} className="adm-input" /></Field>
            <Field label={r.status} id="f-status">
              <select id="f-status" name="status" defaultValue={p.status ?? ""} className="adm-input">
                <option value="">{r.allStatus}</option>
                {STATUSES.map((s) => <option key={s} value={s}>{t.status[s]}</option>)}
              </select>
            </Field>
            <Field label={r.channel} id="f-channel">
              <select id="f-channel" name="channel" defaultValue={p.channel ?? ""} className="adm-input">
                <option value="">{r.allChannels}</option>
                {CHANNELS.map((c) => <option key={c} value={c}>{t.channelNames[c]}</option>)}
              </select>
            </Field>
            <Field label={r.roomType} id="f-rt">
              <select id="f-rt" name="room_type" defaultValue={p.room_type ?? ""} className="adm-input">
                <option value="">{t.common.allRoomTypes}</option>
                {roomTypes.map((rt) => <option key={rt.slug} value={rt.slug}>{rt.name}</option>)}
              </select>
            </Field>
            <Field label={r.searchLabel} id="f-q" className="sm:col-span-2 xl:col-span-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-soft" strokeWidth={1.6} aria-hidden="true" />
                <input id="f-q" type="search" name="q" defaultValue={p.q} placeholder={r.search} className="adm-input pl-10" maxLength={80} />
              </div>
            </Field>
            <div className="flex items-end gap-3">
              <button type="submit" className="btn btn-sm btn-gold flex-1">{r.applyFilters}</button>
              <Link href={base} className="btn btn-sm btn-quiet">{r.reset}</Link>
            </div>
          </form>

          <div className="adm-panel p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <nav aria-label={r.filters} className="flex flex-wrap gap-1 rounded-md bg-card-cream p-1">
                {VIEWS.map((v) => (
                  <Link
                    key={v}
                    href={url({ view: v === "all" ? undefined : v, page: undefined })}
                    aria-current={view === v ? "true" : undefined}
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-sm px-3 ${view === v ? "bg-pine font-semibold text-on-pine" : "hover:bg-card"}`}
                  >
                    {r.views[v]} <span className="num text-sm opacity-80">({page.views[v]})</span>
                  </Link>
                ))}
              </nav>
              <p className="text-ink-soft" aria-live="polite">{fill(r.showing, { from: first, to: last, total: page.total })}</p>
            </div>
            {page.items.length === 0 ? (
              <p className="py-10 text-center text-ink-soft">{r.empty}</p>
            ) : (
              <ReservationTable rows={page.items} t={t} locale={locale} linkFor={linkFor} sortLinks={sortLinks} sort={sort} openCode={open?.code} />
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm">
                <span>{r.perPage}:</span>
                {PER_PAGE.map((n) => (
                  <Link key={n} href={url({ per_page: String(n), page: undefined })} aria-current={n === perPage ? "true" : undefined}
                    className={`inline-flex size-9 items-center justify-center rounded-sm border ${n === perPage ? "border-gold bg-gold-light/40 font-semibold" : "border-line hover:border-gold"}`}>
                    {n}
                  </Link>
                ))}
              </div>
              <Pager page={page.page} pages={pages} url={(n) => url({ page: String(n) })} t={t} />
            </div>
          </div>
        </div>
        {open && (
          // a drawer over the list on most screens; beside it when there is room (mockup layout)
          <div className="fixed inset-y-0 right-0 z-40 w-full max-w-[27rem] overflow-y-auto border-l border-line bg-admin p-3 shadow-raised min-[1800px]:static min-[1800px]:z-auto min-[1800px]:max-w-none min-[1800px]:overflow-visible min-[1800px]:border-0 min-[1800px]:bg-transparent min-[1800px]:p-0 min-[1800px]:shadow-none">
            <BookingPanel b={open} t={t} locale={locale} tz={property.timezone} closeHref={url({ open: undefined })} />
          </div>
        )}
      </div>
    </>
  );
}

function Field({ label, id, children, className = "" }: { label: string; id: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-medium">{label}</label>
      {children}
    </div>
  );
}

/** 1 2 3 4 5 … last, around the current page. */
function Pager({ page, pages, url, t }: { page: number; pages: number; url: (n: number) => string; t: AdminT }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pages].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);
  const cell = "inline-flex size-10 items-center justify-center rounded-sm";
  return (
    <nav aria-label={t.common.pagination} className="flex items-center gap-1">
      {page > 1 ? (
        <Link href={url(page - 1)} className={`${cell} border border-line hover:border-gold`} aria-label={t.common.prev}><ChevronLeft className="size-4" aria-hidden="true" /></Link>
      ) : (
        <span className={`${cell} border border-line opacity-40`} aria-hidden="true"><ChevronLeft className="size-4" /></span>
      )}
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-soft" aria-hidden="true">…</span>}
          <Link href={url(n)} aria-current={n === page ? "page" : undefined} aria-label={fill(t.common.page, { n })}
            className={`${cell} num ${n === page ? "bg-gold font-semibold text-on-gold" : "hover:bg-card-cream"}`}>
            {n}
          </Link>
        </span>
      ))}
      {page < pages ? (
        <Link href={url(page + 1)} className={`${cell} border border-line hover:border-gold`} aria-label={t.common.next}><ChevronRight className="size-4" aria-hidden="true" /></Link>
      ) : (
        <span className={`${cell} border border-line opacity-40`} aria-hidden="true"><ChevronRight className="size-4" /></span>
      )}
    </nav>
  );
}
