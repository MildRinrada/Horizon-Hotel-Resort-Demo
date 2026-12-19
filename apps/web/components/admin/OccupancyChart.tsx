"use client";

import { useId, useState } from "react";
import type { Locale } from "@/lib/hotel";
import { formatDate, formatNumber } from "@/lib/format";

type Point = { date: string; booked_pct: number; forecast_pct: number; low_pct: number; high_pct: number };
type Labels = { booked: string; forecast: string; range: string; chartLabel: string; table: string };

const W = 600;
const H = 330;
const PAD = { l: 50, r: 10, t: 12, b: 50 };

/**
 * Booked occupancy (solid line with dots) and the pickup forecast (dashed) with its range band.
 * Identity never rests on colour alone: line style differs, a legend names both, and the
 * crosshair tooltip and the table view give every number (dataviz: hover layer + table view).
 */
export function OccupancyChart({ points, labels, locale }: { points: Point[]; labels: Labels; locale: Locale }) {
  const [hover, setHover] = useState<number | null>(null);
  const tableId = useId();
  const n = points.length;
  const min = Math.min(...points.map((p) => Math.min(p.low_pct, p.booked_pct)));
  const lo = Math.min(40, Math.floor(min / 10) * 10);
  const x = (i: number) => PAD.l + (i * (W - PAD.l - PAD.r)) / Math.max(n - 1, 1);
  const y = (v: number) => PAD.t + ((100 - v) * (H - PAD.t - PAD.b)) / (100 - lo);
  const ticks = Array.from({ length: (100 - lo) / 10 + 1 }, (_, i) => lo + i * 10);
  const line = (k: "booked_pct" | "forecast_pct") => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(" ");
  const band =
    points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.high_pct).toFixed(1)}`).join(" ") +
    points.slice().reverse().map((p, j) => `L${x(n - 1 - j).toFixed(1)} ${y(p.low_pct).toFixed(1)}`).join(" ") + "Z";
  const pct = (v: number) => `${formatNumber(Math.round(v), locale)}%`;

  const pick = (clientX: number, rect: DOMRect) => {
    const sx = ((clientX - rect.left) / rect.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((sx - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1)))));
  };
  const h = hover === null ? null : points[hover];

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-pan-y select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          role="img"
          aria-label={labels.chartLabel}
          aria-describedby={tableId}
          tabIndex={0}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover((v) => v ?? 0)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setHover((v) => Math.min(n - 1, (v ?? -1) + 1));
            else if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? 1) - 1));
            else return;
            e.preventDefault();
          }}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
              <text x={PAD.l - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-ink-soft text-[14px]">
                {v}%
              </text>
            </g>
          ))}
          {points.map((p, i) =>
            i % 4 === 0 ? (
              <text key={p.date} x={x(i)} y={H - PAD.b + 18} textAnchor="middle" className="fill-ink-soft text-[13px]">
                <tspan x={x(i)}>{formatDate(p.date, locale, "short")}</tspan>
                <tspan x={x(i)} dy="16">({formatDate(p.date, locale, "weekdayShort")})</tspan>
              </text>
            ) : null,
          )}
          <path d={band} className="fill-gold-light/45" />
          <path d={line("forecast_pct")} fill="none" className="stroke-gold-ink" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
          <path d={line("booked_pct")} fill="none" className="stroke-pine" strokeWidth={2} strokeLinejoin="round" />
          {points.map((p, i) => (
            <circle key={p.date} cx={x(i)} cy={y(p.booked_pct)} r={4} className="fill-pine stroke-card" strokeWidth={2} />
          ))}
          {h && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} className="stroke-ink/40" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(h.booked_pct)} r={6} className="fill-pine stroke-card" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(h.forecast_pct)} r={5} className="fill-card stroke-gold-ink" strokeWidth={2} />
            </g>
          )}
        </svg>
        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-md border border-line bg-card px-3 py-2 text-sm shadow-raised"
            style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 5.5rem), calc(100% - 11rem))` }}
            aria-hidden="true"
          >
            <div className="mb-1 text-ink-soft">{formatDate(h.date, locale, "medium")}</div>
            <div className="flex items-center gap-2">
              <span className="h-0.5 w-4 bg-pine" />
              <strong className="num">{pct(h.booked_pct)}</strong>
              <span className="text-ink-soft">{labels.booked}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-0 w-4 border-t-2 border-dotted border-gold-ink" />
              <strong className="num">{pct(h.forecast_pct)}</strong>
              <span className="text-ink-soft">{labels.forecast}</span>
            </div>
            <div className="pl-6 text-ink-soft">
              {labels.range}: <span className="num">{pct(h.low_pct)} – {pct(h.high_pct)}</span>
            </div>
          </div>
        )}
      </div>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm text-ink-soft">
        <li className="flex items-center gap-2">
          <svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" className="stroke-pine" strokeWidth="2" /><circle cx="13" cy="5" r="3.5" className="fill-pine" /></svg>
          {labels.booked}
        </li>
        <li className="flex items-center gap-2">
          <svg width="26" height="10" aria-hidden="true"><line x1="1" x2="25" y1="5" y2="5" className="stroke-gold-ink" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" /></svg>
          {labels.forecast}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-3 w-6 rounded-sm bg-gold-light/45" aria-hidden="true" />
          {labels.range}
        </li>
      </ul>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-gold-ink underline-offset-4 hover:underline">{labels.table}</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table id={tableId} className="num w-full text-left">
            <thead className="sticky top-0 bg-card text-ink-soft">
              <tr>
                <th className="py-1 pr-3 font-medium" scope="col">{formatDate(points[0].date, locale, "monthYear")}</th>
                <th className="py-1 pr-3 font-medium" scope="col">{labels.booked}</th>
                <th className="py-1 pr-3 font-medium" scope="col">{labels.forecast}</th>
                <th className="py-1 font-medium" scope="col">{labels.range}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.date} className="border-t border-line">
                  <th scope="row" className="py-1 pr-3 font-normal">{formatDate(p.date, locale, "medium")}</th>
                  <td className="py-1 pr-3">{pct(p.booked_pct)}</td>
                  <td className="py-1 pr-3">{pct(p.forecast_pct)}</td>
                  <td className="py-1">{pct(p.low_pct)} – {pct(p.high_pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
