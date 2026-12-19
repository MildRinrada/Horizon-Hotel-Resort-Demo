"use client";

import { useMemo, useState } from "react";
import { BedDouble, ChevronDown, Phone, Sparkles, Undo2, Wrench, X } from "lucide-react";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { addDays, daysBetween, formatDate, parsePlainDate } from "@/lib/format";
import { fill } from "@/lib/fill";
import { nightsLabel, type AdminT } from "./ui";

type Chart = components["schemas"]["TapeChart"];
type Suggestion = components["schemas"]["RoomMoveSuggestions"]["suggestions"][number];
type Block = Chart["groups"][number]["rooms"][number]["blocks"][number];

const TONE: Record<string, string> = {
  direct: "bg-gold-light/70 border-gold",
  ota: "bg-ok-bg border-ok/40",
  phone: "bg-muted-bg border-line-strong",
};

/**
 * Tape chart ([D-ADMIN-CHART], plan 11.5). Stays sit on real rooms; "Optimise room assignment" asks
 * the API for moves (never into a conflict), and Apply shows them on the chart for review. Not saved.
 */
export function TapeChartView({ chart, t, locale }: { chart: Chart; t: AdminT; locale: Locale }) {
  const c = t.chart;
  const days = useMemo(() => Array.from({ length: daysBetween(chart.from, chart.to) }, (_, i) => addDays(chart.from, i)), [chart.from, chart.to]);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [only, setOnly] = useState("");
  const [channel, setChannel] = useState("");
  const [busy, setBusy] = useState(false);
  const [sug, setSug] = useState<Suggestion[] | null>(null);
  const [review, setReview] = useState(false);
  const [applied, setApplied] = useState<Suggestion | null>(null);

  const moved = useMemo(() => new Map((applied?.moves ?? []).map((m) => [m.code, m])), [applied]);
  const rows = useMemo(() => {
    // apply previewed moves: take each moved stay out of its room and put it in the target room
    const lifted = new Map<string, Block>();
    for (const g of chart.groups) for (const r of g.rooms) for (const b of r.blocks) if (b.code && moved.has(b.code)) lifted.set(b.code, b);
    return chart.groups.map((g) => ({
      ...g,
      rooms: g.rooms.map((r) => ({
        ...r,
        blocks: [
          ...r.blocks.filter((b) => !(b.code && moved.has(b.code))),
          ...[...moved.values()].filter((m) => m.to_room === r.number && lifted.has(m.code)).map((m) => lifted.get(m.code)!),
        ],
      })),
    }));
  }, [chart, moved]);

  async function optimise() {
    setBusy(true);
    const res = await fetch(`/api/admin/admin/tape-chart/suggest?lang=${locale}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: chart.from, to: chart.to }),
    });
    setBusy(false);
    setSug(res.ok ? ((await res.json()) as { suggestions: Suggestion[] }).suggestions : []);
    setReview(false);
  }

  const todayIdx = daysBetween(chart.from, chart.today);
  const col = "4.25rem";
  const grid = { gridTemplateColumns: `11rem repeat(${days.length}, minmax(${col}, 1fr))` };
  const top = sug?.[0];
  const groupNames = chart.groups.map((g) => ({ slug: g.slug, name: g.name }));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="tc-type">{t.common.roomTypes}</label>
        <select id="tc-type" className="adm-input w-auto" value={only} onChange={(e) => setOnly(e.target.value)}>
          <option value="">{t.common.allRoomTypes}</option>
          {groupNames.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}
        </select>
        <label className="sr-only" htmlFor="tc-channel">{t.reservations.channel}</label>
        <select id="tc-channel" className="adm-input w-auto" value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value="">{t.reservations.allChannels}</option>
          <option value="direct">{c.direct}</option>
          <option value="ota">{c.ota}</option>
          <option value="phone">{c.phone}</option>
        </select>
        <ul className="flex flex-wrap items-center gap-4 text-[0.9375rem]">
          {(["direct", "ota", "phone"] as const).map((k) => (
            <li key={k} className="flex items-center gap-2"><span className={`size-4 rounded-sm border ${TONE[k]}`} aria-hidden="true" />{c[k]}</li>
          ))}
          <li className="flex items-center gap-2"><span className="size-4 rounded-sm border border-line-strong bg-[repeating-linear-gradient(135deg,var(--color-line)_0_3px,transparent_3px_7px)]" aria-hidden="true" />{c.ooo}</li>
        </ul>
        <div className="relative ml-auto">
          <button type="button" className="btn btn-sm btn-gold" onClick={optimise} disabled={busy} aria-expanded={sug !== null} aria-controls="tc-suggest">
            <Sparkles className="size-4" aria-hidden="true" /> {c.optimise} <ChevronDown className="size-4" aria-hidden="true" />
          </button>
          {sug !== null && (
            <div id="tc-suggest" role="dialog" aria-label={c.optimise} className="adm-panel absolute right-0 z-30 mt-2 w-[22rem] p-4 shadow-raised">
              <button type="button" onClick={() => setSug(null)} className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-sm hover:bg-card-cream" aria-label={t.common.close}>
                <X className="size-4" aria-hidden="true" />
              </button>
              {!top ? (
                <p className="pr-6">{c.none}</p>
              ) : (
                <>
                  <p className="pr-6 font-medium" aria-live="polite">
                    {fill(top.moves.length === 1 ? c.suggest1 : c.suggest, { n: top.moves.length, nights: top.longest_after, roomType: top.room_type.name })}
                  </p>
                  {review && (
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {top.moves.map((m) => (
                        <li key={m.code} className="num">{fill(c.move, { code: m.code, guest: m.guest, from: m.from_room, to: m.to_room })}</li>
                      ))}
                      {top.slot.from && top.slot.to && (
                        <li className="font-semibold text-ok">
                          {fill(c.freed, { room: top.slot.room, from: formatDate(top.slot.from, locale, "short"), to: formatDate(top.slot.to, locale, "short") })}
                        </li>
                      )}
                    </ul>
                  )}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" className="btn btn-sm btn-quiet" onClick={() => setReview((v) => !v)} aria-expanded={review}>
                      {review ? c.hide : c.review}
                    </button>
                    {applied === top ? (
                      <button type="button" className="btn btn-sm btn-quiet" onClick={() => setApplied(null)}>
                        <Undo2 className="size-4" aria-hidden="true" /> {c.undo}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-sm btn-gold" onClick={() => { setApplied(top); setOnly(top.room_type.slug); }}>
                        {t.common.apply}
                      </button>
                    )}
                  </div>
                  {applied === top && <p className="mt-3 text-sm text-ink-soft">{c.applied} {t.common.notSaved}</p>}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="adm-panel overflow-x-auto">
        <div className="relative min-w-max" role="region" aria-label={c.title}>
          <div className="sticky top-0 z-20 grid border-b border-line bg-card" style={grid}>
            <div className="sticky left-0 z-10 flex items-end bg-card px-4 py-2 font-semibold">{c.roomCol}</div>
            {days.map((d, i) => (
              <div key={d} className={`py-2 text-center leading-tight ${[0, 6].includes(parsePlainDate(d).getUTCDay()) ? "bg-gold-light/20" : ""}`}>
                <span className="block text-sm">{formatDate(d, locale, "weekdayShort")}</span>
                {i === todayIdx ? (
                  <span className="mx-auto mt-0.5 block w-fit rounded-sm bg-error px-1.5 text-sm font-semibold text-card">{c.today}</span>
                ) : null}
                <span className={`num block font-semibold ${i === todayIdx ? "text-error" : ""}`}>{parsePlainDate(d).getUTCDate()}</span>
              </div>
            ))}
          </div>

          {rows.filter((g) => !only || g.slug === only).map((g) => {
            const isClosed = closed.has(g.slug);
            return (
              <div key={g.slug}>
                <div className="grid border-b border-line bg-card-cream" style={grid}>
                  <button
                    type="button"
                    className="sticky left-0 z-10 col-span-full flex items-center gap-2 bg-card-cream px-3 py-2 text-left text-[1.0625rem]"
                    aria-expanded={!isClosed}
                    aria-label={fill(c.toggle, { roomType: g.name })}
                    onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(g.slug)) n.delete(g.slug); else n.add(g.slug); return n; })}
                  >
                    <ChevronDown className={`size-4 transition-transform ${isClosed ? "-rotate-90" : ""}`} aria-hidden="true" />
                    <span className="font-semibold">{g.name}</span>
                    <span className="text-ink-soft">{fill(g.rooms.length === 1 ? c.rooms1 : c.roomsN, { n: g.rooms.length })}</span>
                  </button>
                </div>
                {!isClosed &&
                  g.rooms.map((r) => (
                    <div key={r.number} className="relative grid border-b border-line/70" style={grid}>
                      <div className="sticky left-0 z-10 flex items-center gap-3 bg-card px-4 py-1.5 text-[0.9375rem]">
                        <span className="num w-12 font-semibold">{r.number}</span>
                        <span className="truncate text-ink-soft">{g.name}</span>
                      </div>
                      {days.map((d) => (
                        <div key={d} className={`min-h-9 border-l border-line/50 ${[0, 6].includes(parsePlainDate(d).getUTCDay()) ? "bg-gold-light/10" : ""}`} />
                      ))}
                      {r.blocks.map((b) => {
                        if (channel && b.kind === "booking" && b.channel !== channel) return null;
                        const s = Math.max(0, daysBetween(chart.from, b.start));
                        const e = Math.min(days.length, daysBetween(chart.from, b.end));
                        if (e <= s) return null;
                        const isMoved = b.code ? moved.has(b.code) : false;
                        const label = b.kind === "out_of_order" ? c.ooo : fill(c.block, { guest: b.guest ?? "", nights: nightsLabel(b.nights, t), status: t.status[b.status as keyof AdminT["status"]] ?? b.status });
                        return (
                          <div
                            key={`${b.code ?? "ooo"}-${b.start}`}
                           
                            title={b.code ? `${b.code} | ${label}` : label}
                            className={`absolute top-1 bottom-1 z-[1] flex items-center gap-1.5 overflow-hidden rounded-sm border px-2 text-sm whitespace-nowrap ${
                              b.kind === "out_of_order"
                                ? "border-line-strong bg-[repeating-linear-gradient(135deg,var(--color-line)_0_3px,var(--color-card)_3px_8px)] text-ink-soft"
                                : TONE[b.channel ?? "direct"]
                            } ${isMoved ? "ring-2 ring-gold ring-offset-1" : ""}`}
                            style={{
                              // half-day offsets: a stay starts at check-in (afternoon) and ends at check-out (noon)
                              left: `calc(11rem + (100% - 11rem) * ${(s + (b.start >= chart.from ? 0.5 : 0)) / days.length})`,
                              width: `calc((100% - 11rem) * ${(e - s - (b.start >= chart.from ? 0.5 : 0) + (b.end < chart.to ? 0.4 : 0)) / days.length})`,
                            }}
                          >
                            {b.kind === "out_of_order" ? <Wrench className="size-3.5 shrink-0" aria-hidden="true" /> : b.channel === "phone" ? <Phone className="size-3.5 shrink-0" aria-hidden="true" /> : <BedDouble className="size-3.5 shrink-0" aria-hidden="true" />}
                            <span className="font-medium">{b.kind === "out_of_order" ? c.ooo : b.guest}</span>
                            {b.kind === "booking" && <span className="text-ink-soft">({nightsLabel(b.nights, t)})</span>}
                          </div>
                        );
                      })}
                    </div>
                  ))}
              </div>
            );
          })}
          {todayIdx >= 0 && todayIdx < days.length && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 z-[2] w-0.5 bg-error"
              style={{ left: `calc(11rem + (100% - 11rem) * ${(todayIdx + 0.5) / days.length})` }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
