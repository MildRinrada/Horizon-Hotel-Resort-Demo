import type { Locale } from "@/lib/hotel";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { Dict } from "@/lib/i18n";
import { fill } from "@/lib/fill";
import { formatNumber } from "@/lib/format";

export type AdminT = Dict["admin"];

/** Page title with the gold rule from the mockups, plus an optional line and actions. */
export function PageHeader({ title, sub, actions }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-5 text-[2.25rem] text-pine sm:text-[2.75rem]">
          {title}
          <span aria-hidden="true" className="hidden h-px w-24 bg-gold sm:block" />
        </h1>
        {sub && <div className="mt-1 text-lg text-ink-soft">{sub}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className = "", id }: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`adm-panel p-5 sm:p-6 ${className}`} aria-label={typeof title === "string" ? title : undefined}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-[1.75rem] text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS_TONE: Record<string, string> = {
  confirmed: "bg-ok-bg text-ok",
  in_house: "bg-ok-bg text-ok",
  checked_out: "bg-muted-bg text-muted",
  pending: "bg-warn-bg text-warn",
  cancelled: "bg-muted-bg text-muted",
  no_show: "bg-error-bg text-error",
  out_of_order: "bg-muted-bg text-muted",
  paid: "bg-ok-bg text-ok",
  refunded: "bg-muted-bg text-muted",
  failed: "bg-error-bg text-error",
  success: "bg-ok-bg text-ok",
};

export function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex min-h-6 items-center whitespace-nowrap rounded-sm px-2 text-[0.8125rem] font-semibold ${STATUS_TONE[tone] ?? "bg-muted-bg text-muted"}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, t }: { status: string; t: AdminT }) {
  return <Badge tone={status}>{t.status[status as keyof AdminT["status"]] ?? status}</Badge>;
}

export function PayBadge({ status, t }: { status: string; t: AdminT }) {
  return <Badge tone={status === "pending" ? "pending" : status}>{t.payment[status as keyof AdminT["payment"]] ?? status}</Badge>;
}

/** Up/down change chip. `unit` is "%" or " pp". Colour follows the direction, the arrow carries it for colour-blind users. */
export function Delta({ value, unit, label, locale }: { value: number | null | undefined; unit: string; label: string; locale: Locale }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-sm font-semibold ${up ? "bg-ok-bg text-ok" : "bg-error-bg text-error"}`}>
        <Icon className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
        {up ? "+" : "−"}
        {formatNumber(Math.abs(value), locale)}
        {unit}
      </span>
      <span className="text-sm text-ink-soft">{label}</span>
    </div>
  );
}

export function nightsLabel(n: number, t: AdminT): string {
  return fill(n === 1 ? t.common.night1 : t.common.nightsN, { n });
}

/** Time in the hotel's timezone, from an ISO UTC timestamp. */
export function formatTime(iso: string, locale: Locale, timeZone: string, withDate = false): string {
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    ...(withDate ? { day: "numeric", month: "short", year: "numeric" } : {}),
  }).format(new Date(iso));
}

/** Calendar date (hotel time) of an ISO UTC timestamp, as YYYY-MM-DD. */
export function localDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}
