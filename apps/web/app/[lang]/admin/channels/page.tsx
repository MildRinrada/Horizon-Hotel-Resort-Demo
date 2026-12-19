import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Clock, Globe, Layers } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { RetryButton } from "@/components/admin/RetryButton";
import { TryItYourself } from "@/components/admin/TryItYourself";
import { Badge, PageHeader, Panel, formatTime, localDate, type AdminT } from "@/components/admin/ui";
import { getProperty, getRoomTypes } from "@/lib/api";
import { getChannels, getSyncJobs, type SyncJob } from "@/lib/admin-api";
import { formatDate, formatNumber } from "@/lib/format";
import { fill, getI18n, href } from "@/lib/i18n";

const KINDS = ["availability", "rate", "reservation"] as const;

export default async function ChannelsPage({ searchParams }: PageProps<"/[lang]/admin/channels">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<><PageHeader title={t.admin.channels.title} /><div className="adm-panel h-96 animate-pulse" /></>}>
      <Channels locale={locale} t={t.admin} searchParams={searchParams} />
    </Suspense>
  );
}

async function Channels({ locale, t, searchParams }: { locale: Locale; t: AdminT; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const kind = KINDS.find((k) => k === sp.kind);
  const page = Math.max(1, Math.min(999, Number(sp.page) || 1));
  const [channels, jobs, property, roomTypes] = await Promise.all([
    getChannels(locale),
    getSyncJobs(locale, { kind, page, per_page: 8 }),
    getProperty(locale),
    getRoomTypes(locale),
  ]);
  const k = t.channels;
  const tz = property.timezone;
  const base = href(locale, "/admin/channels");
  const link = (patch: { kind?: string; page?: number }) => {
    const q = new URLSearchParams();
    const kk = "kind" in patch ? patch.kind : kind;
    if (kk) q.set("kind", kk);
    if (patch.page && patch.page > 1) q.set("page", String(patch.page));
    const s = q.toString();
    return `${s ? `${base}?${s}` : base}#log`;
  };
  const pages = Math.max(1, Math.ceil(jobs.total / jobs.per_page));
  // a failed job stacks its retry note over the button, so the column stays narrow
  const outcome = (j: SyncJob) =>
    j.status === "failed" ? (
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-sm">
          {fill(k.retryInfo, { n: j.attempts, max: j.max_attempts, time: j.next_retry_at ? formatTime(j.next_retry_at, locale, tz) : "–" })}
        </span>
        <RetryButton jobId={j.id} locale={locale} label={k.retry} done={k.retried} />
      </div>
    ) : (
      `${formatNumber(Math.round((j.latency_ms ?? 0) / 100) / 10, locale)} s`
    );
  const first = jobs.total ? (jobs.page - 1) * jobs.per_page + 1 : 0;
  const stamp = (iso: string) => `${formatDate(localDate(iso, tz), locale, "medium")} ${formatTime(iso, locale, tz)}`;

  return (
    <>
      <PageHeader title={k.title} sub={k.intro} />
      <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-4">
        {channels.map((c) => (
          <article key={c.key} className={`adm-panel p-5 ${c.kind === "direct" ? "border-l-4 border-l-pine" : ""}`}>
            <div className="flex items-start gap-3">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-md bg-card-cream text-pine" aria-hidden="true">
                <Globe className="size-6" strokeWidth={1.4} />
              </span>
              <div className="flex min-w-0 flex-col items-start gap-1.5">
                {/* OTA names as text only, never their logos (20.2 #11) */}
                <h2 className="text-[1.5rem] leading-tight break-words">{t.channelNames[c.key]}</h2>
                <Badge tone="success">
                  <CheckCircle2 className="mr-1 size-3.5" aria-hidden="true" />
                  {k.connected}{c.simulated ? `, ${k.simulated}` : ""}
                </Badge>
              </div>
            </div>
            <ul className="mt-4 space-y-2 text-[0.9375rem]">
              <li className="flex items-center gap-2">
                <Clock className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                {c.last_sync_at ? fill(k.lastSync, { time: stamp(c.last_sync_at) }) : "–"}
              </li>
              <li className="flex items-center gap-2">
                <Layers className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                {fill(k.mapped, { n: c.mapped, total: c.room_types })}
              </li>
            </ul>
          </article>
        ))}
      </div>

      <div className="mt-6 grid gap-5 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title={k.log} id="log" className="scroll-mt-6">
          <nav aria-label={k.log} className="mb-4 flex flex-wrap gap-2">
            {[undefined, ...KINDS].map((kk) => (
              <Link key={kk ?? "all"} href={link({ kind: kk, page: 1 })} aria-current={kind === kk ? "true" : undefined}
                className={`btn btn-sm ${kind === kk ? "btn-gold" : "btn-quiet"}`}>
                {kk ? t.kindTitle[kk] : k.all} <span className="num">({kk ? jobs.counts[kk] : jobs.counts.all})</span>
              </Link>
            ))}
          </nav>
          {/* no sideways scrolling: a table from md up, a list below (wide content wraps instead) */}
          <table className="hidden w-full text-left md:table">
            <thead>
              <tr className="bg-card-cream text-[0.9375rem]">
                {(["time", "channel", "type", "roomType", "status", "latency"] as const).map((c) => (
                  <th key={c} scope="col" className="px-3 py-2.5 font-semibold">{k.col[c]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.items.map((j) => {
                const failed = j.status === "failed";
                return (
                  <tr key={j.id} className={`border-b border-line align-top ${failed ? "bg-error-bg/50 text-error" : ""}`}>
                    <td className="num px-3 py-2.5 whitespace-nowrap">{formatTime(j.at, locale, tz)}</td>
                    <td className="px-3 py-2.5">{t.channelNames[j.channel.key]}</td>
                    <td className="px-3 py-2.5">{t.kindTitle[j.kind]}</td>
                    <td className="px-3 py-2.5">{j.room_type?.name ?? t.common.allRoomTypes}</td>
                    <td className="px-3 py-2.5"><Badge tone={failed ? "failed" : "success"}>{failed ? k.timeout : k.success}</Badge></td>
                    <td className="num px-3 py-2.5">{outcome(j)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className="flex flex-col md:hidden">
            {jobs.items.map((j) => {
              const failed = j.status === "failed";
              return (
                <li key={j.id} className={`flex flex-col gap-1.5 border-b border-line px-1 py-3 ${failed ? "bg-error-bg/50 text-error" : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      <span className="num">{formatTime(j.at, locale, tz)}</span> {t.channelNames[j.channel.key]}
                    </span>
                    <Badge tone={failed ? "failed" : "success"}>{failed ? k.timeout : k.success}</Badge>
                  </div>
                  <div className={failed ? "" : "text-ink-soft"}>
                    {t.kindTitle[j.kind]}, {j.room_type?.name ?? t.common.allRoomTypes}
                  </div>
                  <div className="num">{outcome(j)}</div>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-ink-soft">{fill(k.showing, { from: first, to: Math.min(jobs.page * jobs.per_page, jobs.total), total: jobs.total })}</p>
            <nav aria-label={t.common.pagination} className="flex items-center gap-2">
              {jobs.page > 1 && (
                <Link href={link({ page: jobs.page - 1 })} className="inline-flex size-10 items-center justify-center rounded-sm border border-line hover:border-gold" aria-label={t.common.prev}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Link>
              )}
              <span className="num px-2">{fill(t.common.page, { n: `${jobs.page} / ${pages}` })}</span>
              {jobs.page < pages && (
                <Link href={link({ page: jobs.page + 1 })} className="inline-flex size-10 items-center justify-center rounded-sm border border-line hover:border-gold" aria-label={t.common.next}>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </nav>
          </div>
        </Panel>

        <Panel title={k.try}>
          <p className="-mt-2 mb-4 text-ink-soft">{k.tryIntro}</p>
          <TryItYourself t={t} locale={locale} roomTypes={roomTypes.map((r) => ({ slug: r.slug, name: r.name }))} today={property.today} />
        </Panel>
      </div>
    </>
  );
}
