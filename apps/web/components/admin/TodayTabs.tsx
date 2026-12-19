"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { components } from "@api-client/schema";
import { StatusBadge, type AdminT } from "./ui";

type Row = components["schemas"]["AdminBookingRow"];
type Key = "arrivals" | "departures" | "in_house";
const SHOW = 6;

/** Today panel ([D-ADMIN-DASH]): arrivals, departures and in-house as tabs over one table. */
export function TodayTabs({ lists, t, base }: { lists: Record<Key, Row[]>; t: AdminT; base: string }) {
  const [tab, setTab] = useState<Key>("arrivals");
  const d = t.dashboard;
  const names: Record<Key, string> = { arrivals: d.arrivals, departures: d.departures, in_house: d.inHouse };
  const rows = lists[tab];
  return (
    <div>
      <div role="tablist" aria-label={d.todayTitle} className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(names) as Key[]).map((k) => (
          <button
            key={k}
            role="tab"
            id={`today-tab-${k}`}
            aria-selected={tab === k}
            aria-controls="today-panel"
            onClick={() => setTab(k)}
            className={`btn btn-sm ${tab === k ? "btn-gold" : "btn-quiet"}`}
          >
            {names[k]} <span className="num">({lists[k].length})</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id="today-panel" aria-labelledby={`today-tab-${tab}`} className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="py-6 text-ink-soft">{d.empty}</p>
        ) : (
          <table className="w-full min-w-[30rem] text-left text-[0.9375rem]">
            <thead>
              <tr className="bg-card-cream text-sm text-ink-soft">
                <th scope="col" className="px-2 py-2 font-semibold">{d.guest}</th>
                <th scope="col" className="px-2 py-2 font-semibold">{d.code}</th>
                <th scope="col" className="px-2 py-2 font-semibold">{d.roomType}</th>
                <th scope="col" className="px-2 py-2 text-right font-semibold">{d.nights}</th>
                <th scope="col" className="px-2 py-2 font-semibold">{d.status}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, SHOW).map((r) => (
                <tr key={r.code} className="border-b border-line">
                  <td className="px-2 py-2.5">{r.guest}</td>
                  <td className="px-2 py-2.5">
                    <Link href={`${base}/reservations?open=${r.code}`} className="num whitespace-nowrap underline-offset-4 hover:text-gold-ink hover:underline">
                      {r.code}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5">{r.room_type.name}</td>
                  <td className="num px-2 py-2.5 text-right">{r.nights}</td>
                  <td className="px-2 py-2.5 whitespace-nowrap"><StatusBadge status={r.status} t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Link href={`${base}/reservations?view=${tab}`} className="mt-4 inline-flex min-h-10 items-center gap-2 text-gold-ink hover:underline">
        {d.viewAll} <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
