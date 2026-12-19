import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Info } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { RatesWorkspace } from "@/components/admin/RatesWorkspace";
import { PageHeader, type AdminT } from "@/components/admin/ui";
import { getAri, type AriGrid } from "@/lib/admin-api";
import { addDays, formatAmount, formatDate, parsePlainDate } from "@/lib/format";
import { fill, getI18n, href } from "@/lib/i18n";

const DAYS = 14;
const WEEK = 7;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function RatesPage({ searchParams }: PageProps<"/[lang]/admin/rates">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<><PageHeader title={t.admin.rates.title} /><div className="adm-panel h-[36rem] animate-pulse" /></>}>
      <Rates locale={locale} t={t.admin} searchParams={searchParams} />
    </Suspense>
  );
}

async function Rates({ locale, t, searchParams }: { locale: Locale; t: AdminT; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const want = typeof sp.from === "string" && ISO.test(sp.from) ? sp.from : undefined;
  let grid: AriGrid;
  try {
    grid = await getAri(locale, want, want ? addDays(want, DAYS) : undefined);
  } catch {
    grid = await getAri(locale);
  }
  const r = t.rates;
  const base = href(locale, "/admin/rates");
  const first = grid.days[0];
  // Two windows from the same data: all DAYS when the grid has room, the first WEEK when it
  // does not. Each has its own range text and arrows, so paging never skips a day.
  const canBack = first > grid.today;
  const windows = [
    { n: DAYS, show: "hidden @min-[64rem]:flex" },
    { n: WEEK, show: "flex @min-[64rem]:hidden" },
  ].map(({ n, show }) => {
    const shown = grid.days.slice(0, n);
    const back = addDays(first, -n) < grid.today ? grid.today : addDays(first, -n);
    return { n: shown.length, show, last: shown[shown.length - 1], back, next: addDays(first, n) };
  });
  const flex = grid.rate_plans.find((p) => !p.derived);
  const derived = grid.rate_plans.find((p) => p.derived);
  const weekend = grid.days.map((d) => [0, 6].includes(parsePlainDate(d).getUTCDay()));
  const types = grid.room_types.map((rt) => ({
    rt,
    rows: [
      {
        label: r.toSell,
        cells: rt.rooms_to_sell.map((n, i) =>
          n === 0 ? (
            <span key={i} className="inline-block rounded-sm bg-error px-1.5 py-0.5 text-xs leading-tight font-semibold text-card">
              {r.soldOut}
            </span>
          ) : (
            <span key={i} title={rt.out_of_order[i] ? fill(r.ooo, { n: rt.out_of_order[i] }) : undefined}>
              {n}{rt.out_of_order[i] ? <sup className="text-warn">*</sup> : null}
            </span>
          ),
        ),
      },
      ...grid.rate_plans.map((p) => ({
        label: p.name,
        cells: rt.rates[p.code].map((v, i) => (rt.rooms_to_sell[i] === 0 ? <span key={i} className="text-ink-soft">–</span> : formatAmount(v, locale))),
      })),
      { label: r.minStay, cells: rt.min_stay.map((v) => v) },
    ] as { label: string; cells: React.ReactNode[] }[],
  }));
  const typeHead = (rt: (typeof grid.room_types)[number]) => (
    <span className="flex items-center gap-3">
      {rt.media?.url ? <Image src={rt.media.url} alt="" width={96} height={60} className="aspect-[16/10] w-16 shrink-0 rounded-sm object-cover" /> : null}
      <span>
        <span className="block font-display text-xl leading-tight font-semibold text-pine">{rt.name}</span>
        <span className="text-sm text-ink-soft">{fill(r.sqm, { n: rt.size_sqm })}</span>
      </span>
    </span>
  );
  // days past the first week only show in the wide grid
  const late = (i: number) => (i >= WEEK ? "hidden @min-[64rem]:table-cell" : "");

  return (
    <>
      <PageHeader title={r.title} />
      <RatesWorkspace
        toolbar={
          <>
        {windows.map((w) => (
          <div key={w.n} className={`adm-panel ${w.show} items-center gap-1 p-1`}>
            {canBack ? (
              <Link href={`${base}?from=${w.back}`} className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm hover:bg-card-cream" aria-label={r.earlier}>
                <ChevronLeft className="size-5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex size-10 shrink-0 items-center justify-center opacity-30" aria-hidden="true"><ChevronLeft className="size-5" /></span>
            )}
            <span className="flex items-center gap-2 px-2 text-[1.0625rem]">
              <CalendarDays className="size-5 shrink-0 text-gold-ink" strokeWidth={1.6} aria-hidden="true" />
              {fill(r.range, { from: formatDate(first, locale, "medium"), to: formatDate(w.last, locale, "medium"), n: w.n })}
            </span>
            <Link href={`${base}?from=${w.next}`} className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm hover:bg-card-cream" aria-label={r.later}>
              <ChevronRight className="size-5" aria-hidden="true" />
            </Link>
          </div>
        ))}
        <Link href={base} className="btn btn-sm btn-quiet">{t.common.today}</Link>
          </>
        }
        t={t}
        locale={locale}
        roomTypes={grid.room_types.map((x) => ({ slug: x.slug, name: x.name }))}
        currency={grid.currency}
        parentPlan={flex?.name ?? ""}
        derivedPlan={derived?.name ?? ""}
        defaults={{ from: first, to: addDays(first, 29) }}
        max={addDays(grid.today, 365)}
      >
        {/* Never a sideways scrollbar. Wide: DAYS columns. Medium: the first WEEK. Narrow: a card per
            room type with one row per day. */}
        <div className="adm-panel hidden @min-[36rem]:block">
          <table className="num w-full table-fixed border-collapse text-center text-[0.9375rem]">
            <caption className="sr-only">{r.title}</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="w-[11rem] px-4 py-3 text-left font-semibold">{r.corner}</th>
                {grid.days.map((d, i) => (
                  <th key={d} scope="col" className={`px-0.5 py-2 font-normal leading-tight ${late(i)} ${weekend[i] ? "bg-gold-light/25" : ""}`}>
                    <span className="block text-sm">{formatDate(d, locale, "weekdayShort")}</span>
                    <span className="block text-lg font-semibold">{parsePlainDate(d).getUTCDate()}</span>
                    <span className="block text-sm">{formatDate(d, locale, "short").replace(/^\d+\s*/, "")}</span>
                  </th>
                ))}
              </tr>
            </thead>
            {types.map(({ rt, rows }) => (
              <tbody key={rt.slug} className="border-b-8 border-admin">
                <tr>
                  {/* spans the first week only: a span over hidden columns would keep their width */}
                  <th scope="colgroup" colSpan={Math.min(WEEK, grid.days.length) + 1} className="bg-card-cream/60 px-4 py-2.5 text-left font-normal">
                    {typeHead(rt)}
                  </th>
                  {grid.days.slice(WEEK).map((d, j) => (
                    <td key={d} className={`bg-card-cream/60 ${late(WEEK + j)}`} />
                  ))}
                </tr>
                {rows.map((row, ri) => (
                  <tr key={ri} className="border-t border-line">
                    <th scope="row" className="px-4 py-2.5 text-left leading-snug font-medium">{row.label}</th>
                    {row.cells.map((cell, i) => (
                      <td key={i} className={`px-0.5 py-2.5 ${late(i)} ${weekend[i] ? "bg-gold-light/25" : ""} ${rt.rooms_to_sell[i] === 0 && ri > 0 ? "bg-error-bg/50" : ""}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <div className="flex flex-col gap-4 @min-[36rem]:hidden">
          {types.map(({ rt, rows }) => (
            <section key={rt.slug} className="adm-panel overflow-hidden" aria-label={rt.name}>
              <div className="border-b border-line bg-card-cream/60 px-4 py-3">{typeHead(rt)}</div>
              <table className="num w-full border-collapse text-center text-[0.9375rem]">
                <thead>
                  <tr className="border-b border-line text-sm leading-tight">
                    <th scope="col" className="w-[4.5rem] px-2 py-2 text-left font-semibold">
                      <span className="sr-only">{r.corner}</span>
                    </th>
                    {rows.map((row) => (
                      <th key={row.label} scope="col" className="px-1 py-2 align-bottom text-xs font-semibold hyphens-auto">{row.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grid.days.slice(0, WEEK).map((d, i) => (
                    <tr key={d} className={`border-t border-line ${weekend[i] ? "bg-gold-light/25" : ""} ${rt.rooms_to_sell[i] === 0 ? "bg-error-bg/50" : ""}`}>
                      <th scope="row" className="px-2 py-2 text-left leading-tight font-normal">
                        <span className="block text-sm">{formatDate(d, locale, "weekdayShort")}</span>
                        <span className="font-semibold">{formatDate(d, locale, "short")}</span>
                      </th>
                      {rows.map((row) => (
                        <td key={row.label} className="px-1 py-2">{row.cells[i]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 text-ink-soft">
          <Info className="size-5" aria-hidden="true" /> {r.note} <span className="text-warn">*</span> {fill(r.ooo, { n: "" }).trim()}
        </p>
      </RatesWorkspace>
    </>
  );
}
