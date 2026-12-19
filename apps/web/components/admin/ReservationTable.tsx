"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, MessageSquare } from "lucide-react";
import type { components } from "@api-client/schema";
import type { Locale } from "@/lib/hotel";
import { formatDate, formatMoney } from "@/lib/format";
import { fill, plural } from "@/lib/fill";
import { PayBadge, StatusBadge, type AdminT } from "./ui";

type Row = components["schemas"]["AdminBookingRow"];
type SortKey = "check_in" | "check_out" | "total";

/**
 * Reservation rows with selection. Selecting rows shows the bulk bar (20.3 [D-ADMIN-RES]);
 * its actions arrive with the booking engine, so they are shown disabled in show mode.
 */
export function ReservationTable({ rows, t, locale, linkFor, sortLinks, sort, openCode }: {
  rows: Row[];
  t: AdminT;
  locale: Locale;
  linkFor: Record<string, string>;
  sortLinks: Record<SortKey, string>;
  sort: string;
  openCode?: string;
}) {
  const r = t.reservations;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = rows.length > 0 && rows.every((x) => picked.has(x.code));
  const toggle = (code: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

  const sortIcon = (k: SortKey) => {
    const active = sort.replace("-", "") === k;
    return { active, Icon: !active ? ArrowUpDown : sort.startsWith("-") ? ArrowDown : ArrowUp };
  };
  const ariaSort = (k: SortKey) => {
    const { active } = sortIcon(k);
    return active ? (sort.startsWith("-") ? "descending" : "ascending") : undefined;
  };
  const sortLink = (k: SortKey, label: string) => {
    const { Icon } = sortIcon(k);
    return (
      <Link href={sortLinks[k]} className="inline-flex items-center gap-1 hover:text-gold-ink" aria-label={fill(r.sortBy, { col: label })}>
        {label}
        <Icon className="size-3.5" aria-hidden="true" />
      </Link>
    );
  };
  const rowTone = (code: string) =>
    code === openCode ? "bg-gold-light/25" : picked.has(code) ? "bg-card-cream" : "hover:bg-card-cream";
  const box = (b: Row) => (
    <input
      type="checkbox"
      className="size-4 accent-gold"
      checked={picked.has(b.code)}
      onChange={() => toggle(b.code)}
      aria-label={fill(r.select, { code: b.code })}
    />
  );
  const codeLink = (b: Row) => (
    <Link
      href={linkFor[b.code]}
      scroll={false}
      aria-current={b.code === openCode ? "true" : undefined}
      aria-label={fill(r.open, { code: b.code })}
      className="num font-semibold whitespace-nowrap underline-offset-4 hover:text-gold-ink hover:underline"
    >
      {b.code}
    </Link>
  );
  const dates = (b: Row) => (
    <span className="num whitespace-nowrap">
      {formatDate(b.check_in, locale, "short")} <span aria-hidden="true">→</span>
      <span className="sr-only">{r.col.checkOut}</span> {formatDate(b.check_out, locale, "short")}
    </span>
  );
  const nights = (b: Row) => plural(b.nights, t.common.night1, t.common.nightsN);
  const money = (b: Row) => formatMoney(b.total.amount_minor, b.total.currency, locale);
  const selectAll = (
    <input
      type="checkbox"
      className="size-4 accent-gold"
      checked={all}
      onChange={() => setPicked(all ? new Set() : new Set(rows.map((x) => x.code)))}
      aria-label={r.selectAll}
    />
  );

  // Never a sideways scrollbar: the list reflows to the room it is given (the booking drawer can
  // sit beside it), so it follows its container, not the window. Wide: every column. Medium:
  // related columns share a cell. Narrow: one card per booking.
  const wide = "hidden @min-[66rem]:table-cell";
  const medium = "@min-[66rem]:hidden";
  return (
    <div className="@container">
      {picked.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-pine px-4 py-2.5 text-on-pine" role="region" aria-live="polite">
          <span className="font-semibold">{fill(r.selected, { n: picked.size })}</span>
          <button type="button" className="btn btn-sm btn-outline" aria-disabled="true" title={t.common.phase2}>
            <Download className="size-4" aria-hidden="true" /> {r.export}
          </button>
          <button type="button" className="btn btn-sm btn-outline" aria-disabled="true" title={t.common.phase2}>
            <MessageSquare className="size-4" aria-hidden="true" /> {r.message}
          </button>
          <span className="text-sm text-on-pine/80">{t.common.phase2}</span>
        </div>
      )}

      <table className="hidden w-full text-left text-[0.9375rem] @min-[40rem]:table">
        <thead>
          <tr className="border-b border-line bg-card-cream text-ink">
            <th scope="col" className="w-10 px-3 py-3">{selectAll}</th>
            <th scope="col" className="px-3 py-3 font-semibold">{r.col.code}</th>
            <th scope="col" className="px-3 py-3 font-semibold">{r.col.guest}</th>
            <th scope="col" className={`${medium} px-3 py-3 font-semibold whitespace-nowrap`} aria-sort={ariaSort("check_in")}>{sortLink("check_in", r.stay)}</th>
            <th scope="col" className={`${wide} px-3 py-3 font-semibold whitespace-nowrap`} aria-sort={ariaSort("check_in")}>{sortLink("check_in", r.col.checkIn)}</th>
            <th scope="col" className={`${wide} px-3 py-3 font-semibold whitespace-nowrap`} aria-sort={ariaSort("check_out")}>{sortLink("check_out", r.col.checkOut)}</th>
            <th scope="col" className={`${wide} px-3 py-3 text-right font-semibold`}>{r.col.nights}</th>
            <th scope="col" className={`${wide} px-3 py-3 font-semibold`}>{r.col.roomType}</th>
            <th scope="col" className={`${wide} px-3 py-3 font-semibold`}>{r.col.channel}</th>
            <th scope="col" className="px-3 py-3 text-right font-semibold whitespace-nowrap" aria-sort={ariaSort("total")}>{sortLink("total", r.col.total)}</th>
            <th scope="col" className={`${wide} px-3 py-3 font-semibold`}>{r.col.payment}</th>
            <th scope="col" className="px-3 py-3 font-semibold">{r.col.status}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.code} className={`border-b border-line align-top ${rowTone(b.code)}`}>
              <td className="px-3 py-3">{box(b)}</td>
              <td className="px-3 py-3">
                {codeLink(b)}
                <span className={`${medium} block text-sm text-ink-soft`}>{t.channelNames[b.channel.key]}</span>
              </td>
              <td className="px-3 py-3">
                {b.guest}
                <span className={`${medium} block text-sm text-ink-soft`}>{b.room_type.name}</span>
              </td>
              <td className={`${medium} px-3 py-3`}>
                {dates(b)}
                <span className="block text-sm text-ink-soft">{nights(b)}</span>
              </td>
              <td className={`${wide} num px-3 py-3 whitespace-nowrap`}>{formatDate(b.check_in, locale, "short")}</td>
              <td className={`${wide} num px-3 py-3 whitespace-nowrap`}>{formatDate(b.check_out, locale, "short")}</td>
              <td className={`${wide} num px-3 py-3 text-right`}>{b.nights}</td>
              <td className={`${wide} px-3 py-3`}>{b.room_type.name}</td>
              <td className={`${wide} px-3 py-3 whitespace-nowrap`}>{t.channelNames[b.channel.key]}</td>
              <td className="num px-3 py-3 text-right whitespace-nowrap">{money(b)}</td>
              <td className={`${wide} px-3 py-3`}><PayBadge status={b.payment_status} t={t} /></td>
              <td className="px-3 py-3">
                <div className="flex flex-col items-start gap-1.5">
                  <StatusBadge status={b.status} t={t} />
                  <span className={medium}><PayBadge status={b.payment_status} t={t} /></span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="@min-[40rem]:hidden">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-card-cream px-3 py-2.5 text-[0.9375rem]">
          <label className="inline-flex items-center gap-2 font-semibold">
            {selectAll}
            <span aria-hidden="true">{r.selectAll}</span>
          </label>
          <span className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-ink-soft">{r.sortLabel}</span>
            {sortLink("check_in", r.col.checkIn)}
            {sortLink("check_out", r.col.checkOut)}
            {sortLink("total", r.col.total)}
          </span>
        </div>
        <ul className="flex flex-col">
          {rows.map((b) => (
            <li key={b.code} className={`flex gap-3 border-b border-line px-3 py-3.5 ${rowTone(b.code)}`}>
              <div className="pt-1">{box(b)}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {codeLink(b)}
                  <StatusBadge status={b.status} t={t} />
                </div>
                <p className="mt-1 font-semibold break-words">{b.guest}</p>
                <p className="text-ink-soft">{b.room_type.name}</p>
                <p className="mt-1 flex flex-wrap gap-x-3">
                  {dates(b)}
                  <span className="text-ink-soft">{nights(b)}</span>
                </p>
                <p className="text-sm text-ink-soft">{t.channelNames[b.channel.key]}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="num font-semibold">{money(b)}</span>
                  <PayBadge status={b.payment_status} t={t} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
