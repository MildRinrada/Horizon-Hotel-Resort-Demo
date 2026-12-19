import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, Info } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { SubmitButton } from "@/components/booking/SubmitButton";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { getProperty, getRoomType } from "@/lib/api";
import { getBooking, getCancellationQuote } from "@/lib/booking";
import { fill } from "@/lib/fill";
import { formatDateTime, formatMoney } from "@/lib/format";
import { type Dict, getI18n, href } from "@/lib/i18n";
import { cancelStay } from "../../book/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.manage, robots: { index: false, follow: false } };
}

const TONE: Record<string, string> = {
  confirmed: "bg-ok-bg text-ok",
  pending_payment: "bg-warn-bg text-warn",
  cancelled: "bg-muted-bg text-ink-soft",
  expired: "bg-muted-bg text-ink-soft",
};

/** One booking: status, details, and cancelling with the refund shown before confirming (G3, 20.6). */
export default async function ManageBookingPage({ params, searchParams }: PageProps<"/[lang]/manage/[code]">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<Container className="py-16"><div className="card h-64 animate-pulse" /></Container>}>
      <Manage params={params} searchParams={searchParams} locale={locale} t={t} />
    </Suspense>
  );
}

async function Manage({
  params,
  searchParams,
  locale,
  t,
}: {
  params: PageProps<"/[lang]/manage/[code]">["params"];
  searchParams: PageProps<"/[lang]/manage/[code]">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const token = typeof sp.t === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(sp.t) ? sp.t : null;
  const m = t.booking.manage;
  const ok = token && /^[A-Za-z0-9-]{4,20}$/.test(code);
  const [b, cq, property] = await Promise.all([
    ok ? getBooking(locale, code, { token }) : null,
    ok ? getCancellationQuote(locale, code, token) : null,
    getProperty(locale),
  ]);
  if (!b || !token) {
    return (
      <Container className="flex flex-col items-start gap-5 py-16">
        <p className="flex gap-3 rounded-sm border border-warn/30 bg-warn-bg p-4 text-warn" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {m.notFound}
        </p>
        <Link href={href(locale, "/manage")} className="btn btn-gold">{m.find}</Link>
      </Container>
    );
  }
  const room = await getRoomType(locale, b.room_type.slug);
  const self = href(locale, `/manage/${encodeURIComponent(b.code)}?t=${encodeURIComponent(token)}`);
  const money = (n: number) => formatMoney(n, b.currency, locale);
  const confirming = sp.confirm === "1" && cq?.can_cancel;
  const nonce = crypto.randomUUID();
  const channelName = m.channels[b.channel as keyof typeof m.channels] ?? b.channel;

  return (
    <Container className="flex flex-col gap-8 pt-10 pb-20 lg:pt-14">
      <Link href={href(locale, "/manage")} className="inline-flex items-center gap-2 self-start text-gold-ink underline underline-offset-4">
        <ArrowLeft className="size-4" strokeWidth={STROKE} aria-hidden="true" />
        {m.another}
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <SectionTitle as="h1" before={m.title} em={m.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
          <div className="flex flex-wrap items-center gap-4">
            <span className="num font-display text-[1.75rem] font-semibold tracking-wide">{b.code}</span>
            <span className={`rounded-full px-3 py-1 text-sm font-semibold ${TONE[b.status] ?? "bg-muted-bg text-ink"}`}>
              {m.status[b.status as keyof typeof m.status] ?? b.status}
            </span>
          </div>
        </div>
        {b.status === "pending_payment" && (
          <Link href={href(locale, `/book/payment?code=${encodeURIComponent(b.code)}&t=${encodeURIComponent(token)}`)} className="btn btn-gold">
            {m.payNow}
          </Link>
        )}
      </header>

      {sp.done === "1" && b.status === "cancelled" && (
        <p className="flex gap-3 rounded-sm border border-ok/30 bg-ok-bg p-4 text-ok" role="status">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {b.refunded_minor > 0 ? fill(m.cancelled, { refund: money(b.refunded_minor) }) : m.cancelledNoRefund}
        </p>
      )}
      {sp.error === "1" && (
        <p className="flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t.booking.errors.generic}
        </p>
      )}

      <BookingSummary b={b} media={room?.media[0]} property={property} locale={locale} t={t} />

      {b.status === "confirmed" && cq && (
        <section id="cancel" aria-labelledby="cancel-title" className="card scroll-mt-28 p-6 sm:p-8">
          <h2 id="cancel-title" className="font-display text-[1.875rem]">{m.cancelTitle}</h2>
          {cq.can_cancel || cq.blocked_reason === "sample" ? (
            <div className="mt-5 flex flex-col gap-5">
              <div>
                <div className="mb-3 text-ink-soft">{m.ifNow}</div>
                <dl className="grid max-w-xl gap-3 sm:grid-cols-2">
                  <div className="rounded-sm bg-card-cream px-4 py-3">
                    <dt className="text-sm text-ink-soft">{m.charge}</dt>
                    <dd className="num font-display text-[1.75rem] font-semibold">{money(cq.penalty.amount_minor)}</dd>
                  </div>
                  <div className="rounded-sm bg-ok-bg px-4 py-3">
                    <dt className="text-sm text-ok">{m.refund}</dt>
                    <dd className="num font-display text-[1.75rem] font-semibold text-ok">{money(cq.refund.amount_minor)}</dd>
                  </div>
                </dl>
                {cq.valid_until && (
                  <p className="mt-3 text-sm text-ink-soft">{fill(m.validUntil, { time: formatDateTime(cq.valid_until, locale, property.timezone) })}</p>
                )}
              </div>
              {!cq.can_cancel ? (
                <p className="flex gap-3 rounded-sm bg-card-cream p-4 text-ink">
                  <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                  {m.blocked.sample}
                </p>
              ) : confirming ? (
                <div className="flex flex-col gap-4 rounded-sm border border-error/30 bg-error-bg/50 p-5" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-text">
                  <h3 id="confirm-title" className="font-display text-[1.5rem]">{m.confirmTitle}</h3>
                  <p id="confirm-text">{fill(m.confirmText, { refund: money(cq.refund.amount_minor) })}</p>
                  <div className="flex flex-wrap gap-3">
                    <form action={cancelStay.bind(null, locale, b.code, token, nonce)}>
                      <SubmitButton pendingLabel={m.cancelling} className="btn bg-error text-card hover:opacity-90">
                        {m.confirmYes}
                      </SubmitButton>
                    </form>
                    <Link href={self} className="btn btn-outline">{m.keep}</Link>
                  </div>
                </div>
              ) : (
                <Link href={`${self}&confirm=1#cancel`} className="btn btn-outline self-start">{m.cancel}</Link>
              )}
            </div>
          ) : (
            <p className="mt-4 flex gap-3 text-ink">
              <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
              {cq.blocked_reason === "channel"
                ? fill(m.blocked.channel, { channel: channelName })
                : cq.blocked_reason === "arrived"
                  ? m.blocked.arrived
                  : m.blocked.status}
            </p>
          )}
        </section>
      )}
    </Container>
  );
}
