import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { TapeChartView } from "@/components/admin/TapeChartView";
import { PageHeader, type AdminT } from "@/components/admin/ui";
import { getProperty } from "@/lib/api";
import { getTapeChart } from "@/lib/admin-api";
import { addDays, daysBetween, formatDate } from "@/lib/format";
import { fill, getI18n, href } from "@/lib/i18n";

const DAYS = 14;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function RoomChartPage({ searchParams }: PageProps<"/[lang]/admin/room-chart">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<><PageHeader title={t.admin.chart.title} /><div className="adm-panel h-[40rem] animate-pulse" /></>}>
      <RoomChart locale={locale} t={t.admin} searchParams={searchParams} />
    </Suspense>
  );
}

async function RoomChart({ locale, t, searchParams }: { locale: Locale; t: AdminT; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const property = await getProperty(locale);
  // default: two days of history, so the Today line and in-house stays are in view
  const from = typeof sp.from === "string" && ISO.test(sp.from) ? sp.from : addDays(property.today, -2);
  const chart = await getTapeChart(locale, from, addDays(from, DAYS));
  const c = t.chart;
  const base = href(locale, "/admin/room-chart");
  const last = addDays(chart.to, -1);
  return (
    <>
      <PageHeader title={c.title} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="adm-panel flex items-center gap-1 p-1">
          <Link href={`${base}?from=${addDays(chart.from, -7)}`} className="inline-flex size-10 items-center justify-center rounded-sm hover:bg-card-cream" aria-label={t.rates.earlier}>
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <span className="flex items-center gap-2 px-3 text-[1.0625rem]">
            <CalendarDays className="size-5 text-gold-ink" strokeWidth={1.6} aria-hidden="true" />
            {fill(c.range, { from: formatDate(chart.from, locale, "short"), to: formatDate(last, locale, "medium"), n: daysBetween(chart.from, chart.to) })}
          </span>
          <Link href={`${base}?from=${addDays(chart.from, 7)}`} className="inline-flex size-10 items-center justify-center rounded-sm hover:bg-card-cream" aria-label={t.rates.later}>
            <ChevronRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
        <Link href={base} className="btn btn-sm btn-quiet">{t.common.today}</Link>
      </div>
      <TapeChartView key={chart.from} chart={chart} t={t} locale={locale} />
    </>
  );
}
