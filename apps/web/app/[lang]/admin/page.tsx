import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, ArrowRight, BarChart3, BedDouble, CalendarDays, CircleX, Coins, PlusCircle, Wallet } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { OccupancyChart } from "@/components/admin/OccupancyChart";
import { RetryButton } from "@/components/admin/RetryButton";
import { TodayTabs } from "@/components/admin/TodayTabs";
import { Delta, PageHeader, Panel, formatTime, localDate, nightsLabel, type AdminT } from "@/components/admin/ui";
import { getProperty } from "@/lib/api";
import { getDashboard, type AdminDashboard } from "@/lib/admin-api";
import { addDays, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { fill, getI18n, href } from "@/lib/i18n";

export default async function DashboardPage() {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<Loading title={t.admin.dashboard.title} />}>
      <Dashboard locale={locale} t={t.admin} />
    </Suspense>
  );
}

function Loading({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="adm-panel h-36 animate-pulse" />)}
      </div>
    </>
  );
}

async function Dashboard({ locale, t }: { locale: Locale; t: AdminT }) {
  const [data, property] = await Promise.all([getDashboard(locale), getProperty(locale)]);
  const d = t.dashboard;
  const base = href(locale, "/admin");
  const k = data.kpis;
  const money = (m: number) => formatMoney(Math.round(m / 100) * 100, data.currency, locale);
  const tz = property.timezone;

  return (
    <>
      <PageHeader
        title={d.title}
        sub={
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-5 text-gold-ink" strokeWidth={1.6} aria-hidden="true" />
            {fill(d.today, { date: formatDate(data.today, locale, "long") })}
          </span>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<BedDouble />} label={d.occupancy}
          value={`${formatNumber(Math.round(k.occupancy_tonight.pct), locale)}%`}
          sub={fill(d.roomsOf, { n: k.occupancy_tonight.occupied, total: k.occupancy_tonight.available })}
          delta={<Delta value={k.occupancy_tonight.delta_pp} unit=" pp" label={d.vs4w} locale={locale} />} />
        <Kpi icon={<Coins />} label={d.adr} value={money(k.adr.amount_minor ?? 0)}
          delta={<Delta value={k.adr.delta_pct} unit="%" label={d.vsMonth} locale={locale} />} />
        <Kpi icon={<BarChart3 />} label={d.revpar} value={money(k.revpar.amount_minor ?? 0)}
          delta={<Delta value={k.revpar.delta_pct} unit="%" label={d.vsMonth} locale={locale} />} />
        <Kpi icon={<Wallet />} label={d.revenue} value={money(k.revenue_mtd.amount_minor ?? 0)}
          delta={<Delta value={k.revenue_mtd.delta_pct} unit="%" label={d.vsMonth} locale={locale} />} />
      </div>
      <p className="mt-2 text-sm text-ink-soft">{d.kpiNote}</p>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Panel title={d.todayTitle}>
          <TodayTabs lists={data.today_lists} t={t} base={base} />
        </Panel>
        <Panel title={d.forecastTitle}>
          <OccupancyChart
            points={data.forecast}
            locale={locale}
            labels={{ booked: d.booked, forecast: d.forecast, range: d.range, chartLabel: d.chartLabel, table: d.tableView }}
          />
          <p className="mt-2 text-sm text-ink-soft">{d.forecastNote}</p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <ChannelMix data={data} t={t} locale={locale} money={money} />
        <Attention data={data} t={t} locale={locale} tz={tz} base={base} />
        <Activity data={data} t={t} locale={locale} tz={tz} base={base} />
      </div>
    </>
  );
}

function Kpi({ icon, label, value, sub, delta }: { icon: React.ReactElement; label: string; value: string; sub?: string; delta: React.ReactNode }) {
  return (
    <div className="adm-panel flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3 text-[1.0625rem] text-ink">
        <span className="text-gold-ink [&>svg]:size-7 [&>svg]:stroke-[1.4]" aria-hidden="true">{icon}</span>
        {label}
      </div>
      <div>
        <div className="num font-display text-[2.5rem] leading-none text-ink">{value}</div>
        {sub && <div className="mt-1.5 text-ink-soft">{sub}</div>}
      </div>
      <div className="mt-auto border-t border-line pt-3">{delta}</div>
    </div>
  );
}

/** Revenue share per channel. Bars in one hue with every value labelled: five categories in the
 * muted brand colours cannot be told apart reliably (dataviz palette check), and bars compare better. */
function ChannelMix({ data, t, locale, money }: { data: AdminDashboard; t: AdminT; locale: Locale; money: (m: number) => string }) {
  const mix = data.kpis.channel_mix;
  const items = [...mix.items].sort((a, b) => b.share_pct - a.share_pct);
  const max = Math.max(...items.map((i) => i.share_pct), 1);
  return (
    <Panel title={t.dashboard.mixTitle}>
      <div className="mb-4">
        <div className="text-ink-soft">{t.dashboard.mixCentre}</div>
        <div className="num font-display text-[2.25rem] leading-tight">{money(mix.total_minor)}</div>
      </div>
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.key}>
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <span>{t.channelNames[i.key]}</span>
              <span className="num font-semibold">{formatNumber(Math.round(i.share_pct), locale)}%</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2.5 flex-1 rounded-full bg-line/60" aria-hidden="true">
                <div className="h-full rounded-full bg-pine" style={{ width: `${(i.share_pct / max) * 100}%` }} />
              </div>
              <span className="num w-28 text-right text-sm text-ink-soft">{money(i.amount_minor)}</span>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Attention({ data, t, locale, tz, base }: { data: AdminDashboard; t: AdminT; locale: Locale; tz: string; base: string }) {
  const d = t.dashboard;
  return (
    <Panel title={d.attentionTitle}>
      {data.attention.length === 0 ? (
        <p className="text-ink-soft">{d.allClear}</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.attention.map((a, i) => {
            if (a.kind === "sync_failed" && a.job) {
              const j = a.job;
              return (
                <li key={i} className="mb-2 flex items-start gap-3 rounded-md bg-error-bg/60 p-3">
                  <AlertTriangle className="mt-0.5 size-6 shrink-0 text-error" strokeWidth={1.6} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{fill(d.syncFailed, { channel: t.channelNames[j.channel.key] })}</div>
                    <div className="text-sm text-ink-soft">
                      {fill(d.syncFailedLine, {
                        roomType: j.room_type?.name ?? t.common.allRoomTypes,
                        kind: t.kind[j.kind],
                        n: j.attempts,
                        max: j.max_attempts,
                      })}
                      {" | "}
                      <span className="num">{formatTime(j.at, locale, tz)}</span>
                    </div>
                  </div>
                  <RetryButton jobId={j.id} locale={locale} label={d.retry} done={d.retried} />
                </li>
              );
            }
            if (a.kind === "sold_out" && a.room_type && a.from && a.to) {
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <BedDouble className="size-6 shrink-0 text-error" strokeWidth={1.6} aria-hidden="true" />
                  <Link href={`${base}/rates?from=${a.from}`} className="hover:text-gold-ink hover:underline">
                    {fill(d.soldOut, {
                      roomType: a.room_type.name,
                      from: formatDate(a.from, locale, "short"),
                      to: formatDate(addDays(a.to, -1), locale, "short"),
                    })}
                  </Link>
                </li>
              );
            }
            if (a.kind === "pending_payment" && a.count) {
              return (
                <li key={i} className="flex items-center gap-3 py-3">
                  <AlertTriangle className="size-6 shrink-0 text-warn" strokeWidth={1.6} aria-hidden="true" />
                  <Link href={`${base}/reservations?preset=pending_payment`} className="hover:text-gold-ink hover:underline">
                    {fill(a.count === 1 ? d.pending1 : d.pendingN, { n: a.count })}
                  </Link>
                </li>
              );
            }
            return null;
          })}
        </ul>
      )}
    </Panel>
  );
}

function Activity({ data, t, locale, tz, base }: { data: AdminDashboard; t: AdminT; locale: Locale; tz: string; base: string }) {
  const d = t.dashboard;
  return (
    <Panel title={d.activityTitle}>
      <ul className="divide-y divide-line">
        {data.activity.slice(0, 5).map((e) => {
          const b = e.booking;
          const today = localDate(e.at, tz) === data.today;
          return (
            <li key={`${e.kind}-${b.code}`} className="flex gap-3 py-3">
              {e.kind === "booked" ? (
                <PlusCircle className="mt-0.5 size-6 shrink-0 text-ok" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <CircleX className="mt-0.5 size-6 shrink-0 text-error" strokeWidth={1.5} aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-semibold">
                  {e.kind === "booked" ? fill(d.booked_event, { channel: t.channelNames[b.channel.key] }) : d.cancelled_event}
                </div>
                <Link href={`${base}/reservations?open=${b.code}`} className="text-sm text-ink-soft hover:text-gold-ink hover:underline">
                  <span className="num">{b.code}</span> | {b.room_type.name} | {nightsLabel(b.nights, t)}
                </Link>
              </div>
              <div className="num shrink-0 text-right text-sm text-ink-soft">
                <div>{today ? t.common.today : formatDate(localDate(e.at, tz), locale, "short")}</div>
                <div>{formatTime(e.at, locale, tz)}</div>
              </div>
            </li>
          );
        })}
      </ul>
      <Link href={`${base}/reservations?sort=-booked_at`} className="mt-3 inline-flex min-h-10 items-center gap-2 text-gold-ink hover:underline">
        {d.viewLog} <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </Panel>
  );
}
