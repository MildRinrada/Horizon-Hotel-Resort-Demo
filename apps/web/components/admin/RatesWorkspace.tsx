"use client";

import { useState } from "react";
import { AlertTriangle, Info, Pencil, X } from "lucide-react";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { fill } from "@/lib/fill";
import type { AdminT } from "./ui";

type Preview = components["schemas"]["AriPreview"];
type RT = { slug: string; name: string };

const ISO_DAYS = [1, 2, 3, 4, 5, 6, 7];
// 2024-01-01 was a Monday: names come from Intl, never typed in
const dayName = (iso: number, locale: Locale) =>
  new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, iso)));

/**
 * Grid plus the Bulk edit panel ([D-ADMIN-RATES]). "Preview changes" asks the API which cells would
 * really change for this selection (20.3: the count must be computed); show mode never saves.
 */
export function RatesWorkspace({ children, toolbar, t, locale, roomTypes, currency, parentPlan, derivedPlan, defaults, max }: {
  children: React.ReactNode;
  toolbar: React.ReactNode;
  t: AdminT;
  locale: Locale;
  roomTypes: RT[];
  currency: string;
  parentPlan: string;
  derivedPlan: string;
  defaults: { from: string; to: string };
  max: string;
}) {
  const k = t.rates.panel;
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [days, setDays] = useState<Set<number>>(new Set([5, 6]));
  const [types, setTypes] = useState<Set<string>>(new Set(roomTypes.map((r) => r.slug)));
  const [price, setPrice] = useState("");
  const [toSell, setToSell] = useState("");
  const [minStay, setMinStay] = useState("");
  const [cta, setCta] = useState(false);
  const [stop, setStop] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const changed = () => {
    setResult(null);
    setError(null);
  };
  const flip = <T,>(set: Set<T>, v: T) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    return n;
  };

  async function preview() {
    if (!types.size || !days.size) {
      setError(k.needType);
      return;
    }
    setBusy(true);
    setError(null);
    const body = {
      from,
      to,
      weekdays: [...days],
      room_type_slugs: [...types],
      price_minor: price ? Math.round(Number(price) * 100) : undefined,
      rooms_to_sell: toSell ? Number(toSell) : undefined,
      min_los: minStay ? Number(minStay) : undefined,
      cta,
      stop_sell: stop,
    };
    const res = await fetch(`/api/admin/admin/ari/preview?lang=${locale}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.ok) setResult((await res.json()) as Preview);
    else setError(((await res.json().catch(() => ({}))) as { title?: string }).title ?? t.common.error);
  }

  const c = result?.changes;
  return (
    <div className={`grid gap-6 ${open ? "2xl:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
      {/* a query container: the grid shows as many days as fit, and the bulk panel takes room from it */}
      <div className="@container min-w-0">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {toolbar}
          <button type="button" className="btn btn-sm btn-gold ml-auto" aria-expanded={open} aria-controls="bulk-edit" onClick={() => setOpen((o) => !o)}>
            <Pencil className="size-4" aria-hidden="true" /> {t.rates.bulk}
          </button>
        </div>
        {children}
      </div>
      {open && (
        <aside id="bulk-edit" className="adm-panel h-fit p-5" aria-labelledby="bulk-title">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="bulk-title" className="text-[1.75rem]">{k.title}</h2>
            <button type="button" onClick={() => setOpen(false)} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-card-cream" aria-label={t.common.close}>
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-5" onChange={changed}>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-semibold">{k.from}</span>
                <input type="date" className="adm-input" value={from} min={defaults.from} max={max} onChange={(e) => setFrom(e.target.value)} required />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">{k.to}</span>
                <input type="date" className="adm-input" value={to} min={from} max={max} onChange={(e) => setTo(e.target.value)} required />
              </label>
            </div>
            <fieldset>
              <legend className="mb-2 font-semibold">{k.weekdays}</legend>
              <div className="grid grid-cols-4 gap-2">
                {ISO_DAYS.map((d) => (
                  <label key={d} className="flex min-h-9 items-center gap-2">
                    <input type="checkbox" className="size-4 accent-gold" checked={days.has(d)} onChange={() => setDays((s) => flip(s, d))} />
                    {dayName(d, locale)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 font-semibold">{t.common.roomTypes}</legend>
              <div className="flex flex-wrap gap-2">
                {roomTypes.map((r) => (
                  <button
                    key={r.slug}
                    type="button"
                    aria-pressed={types.has(r.slug)}
                    onClick={() => {
                      setTypes((s) => flip(s, r.slug));
                      changed();
                    }}
                    className={`min-h-9 rounded-full border px-3 text-sm ${types.has(r.slug) ? "border-pine bg-pine text-on-pine" : "border-line-strong bg-card hover:border-gold"}`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="mb-1 block font-semibold">{fill(k.price, { plan: parentPlan })}</span>
              <input type="number" inputMode="numeric" min={0} step={100} className="adm-input num" placeholder={k.pricePlaceholder} value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block font-semibold">{k.toSell}</span>
                <input type="number" min={0} max={500} className="adm-input num" placeholder={k.pricePlaceholder} value={toSell} onChange={(e) => setToSell(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">{k.minStay}</span>
                <input type="number" min={1} max={30} className="adm-input num" placeholder={k.pricePlaceholder} value={minStay} onChange={(e) => setMinStay(e.target.value)} />
              </label>
            </div>
            <label className="flex gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-gold" checked={cta} onChange={(e) => setCta(e.target.checked)} />
              <span><span className="block font-semibold">{k.cta}</span><span className="text-sm text-ink-soft">{k.ctaHint}</span></span>
            </label>
            <label className="flex gap-3">
              <input type="checkbox" className="mt-1 size-4 accent-gold" checked={stop} onChange={(e) => setStop(e.target.checked)} />
              <span><span className="block font-semibold">{k.stopSell}</span><span className="text-sm text-ink-soft">{k.stopSellHint}</span></span>
            </label>
          </div>

          <button type="button" className="btn btn-sm btn-quiet mt-5 w-full" onClick={preview} disabled={busy}>
            {busy ? t.common.loading : k.preview}
          </button>

          <div aria-live="polite">
            {error && <p className="mt-3 rounded-sm bg-error-bg px-3 py-2 text-error">{error}</p>}
            {result && c && (
              <div className="mt-4 rounded-md border border-gold/60 bg-gold-light/20 p-4">
                <p className="flex items-center gap-2 text-lg font-semibold">
                  <Info className="size-5 text-gold-ink" aria-hidden="true" />
                  {result.total_cells === 0 ? k.nothing : fill(result.total_cells === 1 ? k.previewTitle1 : k.previewTitleN, { n: result.total_cells })}
                </p>
                {result.first_night && result.last_night && (
                  <ul className="num mt-2 list-disc space-y-0.5 pl-5 text-[0.9375rem]">
                    <li>{fill(k.nights, { n: result.nights, first: formatDate(result.first_night, locale, "short"), last: formatDate(result.last_night, locale, "short") })}</li>
                    <li>{fill(k.types, { n: result.room_types })}</li>
                    {price && <li>{fill(k.priceNew, { amount: formatMoney(Math.round(Number(price) * 100), currency, locale) })}</li>}
                    {c.price > 0 && <li>{fill(k.priceCells, { n: c.price })}</li>}
                    {c.derived_price > 0 && <li>{fill(k.derived, { plan: derivedPlan, n: c.derived_price })}</li>}
                    {c.rooms_to_sell > 0 && <li>{fill(k.toSellCells, { n: c.rooms_to_sell })}</li>}
                    {c.min_stay > 0 && <li>{fill(k.minStayCells, { n: c.min_stay })}</li>}
                    {c.close_to_arrival > 0 && <li>{fill(k.ctaCells, { n: c.close_to_arrival })}</li>}
                    {c.stop_sell > 0 && <li>{fill(k.stopCells, { n: c.stop_sell })}</li>}
                  </ul>
                )}
                {result.warning_count > 0 && (
                  <p className="mt-2 flex gap-2 text-sm text-warn">
                    <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                    {fill(k.warn, { n: formatNumber(result.warning_count, locale) })}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" className="btn btn-sm btn-quiet" onClick={() => setOpen(false)}>{t.common.cancel}</button>
            <button type="button" className="btn btn-sm btn-gold" aria-disabled="true" title={t.common.notSaved}>{t.common.apply}</button>
          </div>
          <p className="mt-3 text-sm text-ink-soft">{t.common.notSaved}</p>
        </aside>
      )}
    </div>
  );
}
