import Link from "next/link";
import {
  BedDouble, CalendarDays, CheckCircle2, CircleAlert, CircleDot, FileText, Mail, MessageSquareText, Pencil, Phone,
  Printer, RotateCcw, Send, User, XCircle,
} from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { AdminBookingDetail } from "@/lib/admin-api";
import { formatDate, formatMoney } from "@/lib/format";
import { fill } from "@/lib/i18n";
import { formatTime, localDate, nightsLabel, type AdminT } from "./ui";

/** Booking detail beside the list ([D-ADMIN-RES]). Every amount comes from the API's pricing engine. */
export function BookingPanel({ b, t, locale, tz, closeHref }: {
  b: AdminBookingDetail;
  t: AdminT;
  locale: Locale;
  tz: string;
  closeHref: string;
}) {
  const k = t.booking;
  const cur = b.breakdown.currency;
  const m = (v: number) => formatMoney(v, cur, locale);
  const when = (iso: string) => `${formatDate(localDate(iso, tz), locale, "medium")}, ${formatTime(iso, locale, tz)}`;
  const adults = fill(b.adults === 1 ? k.adult1 : k.adultsN, { n: b.adults });
  const closed = b.status === "cancelled" || b.status === "checked_out" || b.status === "no_show";

  return (
    <aside className="adm-panel sticky top-4 p-5" aria-labelledby="booking-title">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id="booking-title" className="text-[1.75rem]">{fill(k.title, { code: "" })}<span className="num font-sans text-[1.375rem] font-semibold">{b.code}</span></h2>
        <Link href={closeHref} scroll={false} className="inline-flex size-10 items-center justify-center rounded-md hover:bg-card-cream" aria-label={t.common.close}>
          <XCircle className="size-6" strokeWidth={1.4} aria-hidden="true" />
        </Link>
      </div>

      <div className="space-y-4">
        <div className="flex gap-3">
          <User className="mt-0.5 size-6 shrink-0 text-gold-ink" strokeWidth={1.4} aria-hidden="true" />
          <div className="flex-1">
            <div className="text-lg font-semibold">{b.guest}</div>
            <div className="text-ink-soft">{b.country}</div>
          </div>
          <div className="space-y-1 text-right text-sm" aria-label={k.contact}>
            <span className="flex items-center justify-end gap-2"><Phone className="size-4" aria-hidden="true" />{b.phone_masked}</span>
            <span className="flex items-center justify-end gap-2"><Mail className="size-4" aria-hidden="true" />{b.email_masked}</span>
          </div>
        </div>
        <Row icon={<CalendarDays />}>
          <span className="font-semibold">
            {formatDate(b.check_in, locale, "medium")} – {formatDate(b.check_out, locale, "medium")}
          </span>
          <span className="block text-ink-soft">{fill(k.stay, { nights: nightsLabel(b.nights, t), adults })}</span>
        </Row>
        <Row icon={<BedDouble />}>
          <span className="font-semibold">{b.room_type.name}</span>
          <span className="block text-ink-soft">{b.rate_plan.name} | {t.channelNames[b.channel.key]}</span>
        </Row>
      </div>

      <h3 className="mt-5 text-xl">{k.breakdown}</h3>
      <dl className="num mt-2 space-y-1 text-[0.9375rem]">
        <div className="flex justify-between"><dt>{fill(k.room, { nights: nightsLabel(b.nights, t) })}</dt><dd>{m(b.breakdown.room_minor)}</dd></div>
        {b.breakdown.taxes.map((x) => (
          <div key={x.code} className="flex justify-between"><dt>{x.label}</dt><dd>{m(x.amount_minor)}</dd></div>
        ))}
        <div className="mt-2 flex items-baseline justify-between rounded-sm bg-card-cream px-3 py-2 text-lg font-semibold">
          <dt>{k.total}</dt><dd className="font-display text-2xl">{m(b.breakdown.total_minor)}</dd>
        </div>
      </dl>

      <Payment b={b} t={t} m={m} locale={locale} tz={tz} />

      <dl className="mt-4 divide-y divide-line border-t border-line">
        {b.special_request && (
          <Row icon={<MessageSquareText />} title={k.special}>{b.special_request}</Row>
        )}
        <Row icon={<BedDouble />} title={k.assignment}>{b.room ? fill(k.roomN, { n: b.room }) : k.unassigned}</Row>
        <Row icon={<FileText />} title={k.policy}>
          {b.cancelled_at
            ? fill(k.cancelledAt, { date: when(b.cancelled_at) })
            : !b.cancellation.refundable
              ? fill(k.nonRefundable, { amount: m(b.cancellation.penalty_minor) })
              : b.cancellation.free_until
                ? fill(k.freeUntil, { date: when(b.cancellation.free_until), amount: m(b.cancellation.penalty_minor) })
                : fill(k.penaltyNow, { amount: m(b.cancellation.penalty_minor) })}
        </Row>
      </dl>

      <h3 className="mt-5 text-xl">{k.timeline}</h3>
      <ol className="mt-3 space-y-3">
        {b.timeline.map((e, i) => {
          const bad = e.kind === "payment_failed" || e.kind === "cancelled" || e.kind === "no_show";
          const Icon = bad ? CircleAlert : e.kind === "payment_link_sent" ? CircleDot : CheckCircle2;
          return (
            <li key={i} className="flex gap-3">
              <Icon className={`size-5 shrink-0 ${bad ? "text-error" : "text-ok"}`} strokeWidth={1.8} aria-hidden="true" />
              <div className="leading-tight">
                <div className="font-semibold">{k.events[e.kind]}</div>
                <div className="num text-sm text-ink-soft">{when(e.at)}</div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 grid grid-cols-3 gap-2">
        <button type="button" className="btn btn-sm btn-gold" aria-disabled="true" title={t.common.phase2} disabled={closed}>
          <Pencil className="size-4" aria-hidden="true" /> {k.modify}
        </button>
        <button type="button" className="btn btn-sm btn-quiet" aria-disabled="true" title={t.common.phase2} disabled={closed}>
          <XCircle className="size-4" aria-hidden="true" /> {k.cancel}
        </button>
        <button type="button" className="btn btn-sm btn-quiet" aria-disabled="true" title={t.common.phase2}>
          <RotateCcw className="size-4" aria-hidden="true" /> {k.refund}
        </button>
        <button type="button" className="btn btn-sm btn-quiet col-span-3 sm:col-span-1 xl:col-span-3 2xl:col-span-1" aria-disabled="true" title={t.common.phase2}>
          <Mail className="size-4" aria-hidden="true" /> {k.resend}
        </button>
        <button type="button" className="btn btn-sm btn-quiet col-span-3 sm:col-span-2 xl:col-span-3 2xl:col-span-2" aria-disabled="true" title={t.common.phase2}>
          <Printer className="size-4" aria-hidden="true" /> {k.print}
        </button>
      </div>
      <p className="mt-3 text-sm text-ink-soft">{t.common.phase2}</p>
    </aside>
  );
}

function Row({ icon, title, children }: { icon: React.ReactElement; title?: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-3 first:pt-0">
      <span className="mt-0.5 text-gold-ink [&>svg]:size-6 [&>svg]:stroke-[1.4]" aria-hidden="true">{icon}</span>
      {title ? (
        <div className="min-w-0 flex-1">
          <dt className="font-semibold">{title}</dt>
          <dd className="text-ink-soft">{children}</dd>
        </div>
      ) : (
        <div className="min-w-0 flex-1">{children}</div>
      )}
    </div>
  );
}

function Payment({ b, t, m, locale, tz }: { b: AdminBookingDetail; t: AdminT; m: (v: number) => string; locale: Locale; tz: string }) {
  const k = t.booking;
  const p = b.payment;
  if (p.status === "paid") {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-sm border border-ok/30 bg-ok-bg px-3 py-2 font-semibold text-ok">
        <CheckCircle2 className="size-5" aria-hidden="true" />
        {fill(k.paidVia, { amount: m(p.amount_minor), method: t.method[p.method] })}
      </p>
    );
  }
  if (p.status === "refunded") {
    return <p className="mt-3 rounded-sm bg-muted-bg px-3 py-2 font-semibold text-muted">{fill(k.refunded, { amount: m(p.amount_minor) })}</p>;
  }
  return (
    <div className={`mt-3 rounded-sm px-3 py-2 ${p.status === "failed" ? "bg-error-bg text-error" : "bg-warn-bg text-warn"}`}>
      <p className="flex items-center gap-2 font-semibold">
        <CircleAlert className="size-5" aria-hidden="true" />
        {p.status === "failed" ? k.failed : k.awaiting}
      </p>
      {p.link_expires_at && (
        <p className="mt-1 text-sm text-ink">
          {fill(k.linkExpires, { time: `${formatDate(localDate(p.link_expires_at, tz), locale, "short")} ${formatTime(p.link_expires_at, locale, tz)}` })}
        </p>
      )}
      <button type="button" className="btn btn-sm btn-gold mt-2" aria-disabled="true" title={t.common.phase2}>
        <Send className="size-4" aria-hidden="true" /> {k.sendLink}
      </button>
    </div>
  );
}
