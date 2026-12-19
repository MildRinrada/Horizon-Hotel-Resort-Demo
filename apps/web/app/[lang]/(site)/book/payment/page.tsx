import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, CreditCard, FlaskConical, QrCode } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { HoldTimer } from "@/components/booking/HoldTimer";
import { StaySummary } from "@/components/booking/StaySummary";
import { Steps } from "@/components/booking/Steps";
import { SubmitButton } from "@/components/booking/SubmitButton";
import { PAYMENT_MARKS } from "@/components/site/Footer";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { getProperty, getRoomType } from "@/lib/api";
import { getBooking } from "@/lib/booking";
import { fill } from "@/lib/fill";
import { formatDateTime, formatMoney } from "@/lib/format";
import { type Dict, getI18n, href } from "@/lib/i18n";
import { pay } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.payment, robots: { index: false, follow: false } };
}

/**
 * Step 4, test mode only (plan 7.5): no money moves and no card data is ever asked for (rule 23).
 * The buttons stand in for the bank's or the payment provider's answer.
 */
export default async function PaymentPage({ searchParams }: PageProps<"/[lang]/book/payment">) {
  const { locale, t } = await getI18n();
  return (
    <>
      <header className="mx-auto w-full max-w-[88rem] px-5 pt-8 pb-6 sm:px-8 lg:pt-10 xl:px-10">
        <SectionTitle as="h1" before={t.booking.payment.title} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
      </header>
      <Suspense fallback={<Container className="pb-20"><div className="card h-64 animate-pulse" /></Container>}>
        <Payment searchParams={searchParams} locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Payment({
  searchParams,
  locale,
  t,
}: {
  searchParams: PageProps<"/[lang]/book/payment">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code : "";
  const token = typeof params.t === "string" ? params.t : "";
  const p = t.booking.payment;
  const ok = /^[A-Za-z0-9-]{4,20}$/.test(code) && /^[A-Za-z0-9_-]{4,64}$/.test(token);
  const [b, property] = await Promise.all([ok ? getBooking(locale, code, { token }) : null, getProperty(locale)]);
  if (b?.status === "confirmed") redirect(href(locale, `/book/confirmation/${encodeURIComponent(b.code)}?t=${encodeURIComponent(token)}`));
  if (!b || b.status !== "pending_payment" || !b.expires_at) {
    return (
      <Container className="flex flex-col items-start gap-5 pb-20">
        <p className="flex gap-3 rounded-sm border border-warn/30 bg-warn-bg p-4 text-warn" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {b?.status === "expired" ? p.expired : b ? p.notPending : t.booking.manage.notFound}
        </p>
        <Link href={b?.status === "expired" ? href(locale, "/book") : href(locale, "/manage")} className="btn btn-gold">
          {b?.status === "expired" ? t.booking.details.searchAgain : t.booking.manage.find}
        </Link>
      </Container>
    );
  }

  const tz = property.timezone;
  const room = await getRoomType(locale, b.room_type.slug);
  const nonce = crypto.randomUUID();
  const until = formatDateTime(b.expires_at, locale, tz, false);
  const card = b.payment_method === "card";
  const marks = (card ? (["visa", "mastercard"] as const) : (["promptpay"] as const)).map((k) => ({ k, ...PAYMENT_MARKS[k] }));

  return (
    <Container className="pb-20">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div className="xl:max-w-2xl xl:flex-1">
          <HoldTimer expiresAt={b.expires_at} text={fill(p.payBy, { time: until })} leftTemplate={t.booking.details.left} />
        </div>
        <div className="xl:w-[30rem]">
          <Steps current={4} t={t.booking.steps} />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <section aria-labelledby="pay-title" className="card flex flex-col gap-6 p-5 sm:p-8">
          {b.payment_status === "failed" && (
            <p className="flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
              <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              {fill(p.failed, { time: until })}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 id="pay-title" className="font-display text-[1.875rem] leading-tight">
              {card ? p.cardTitle : p.promptpayTitle}
            </h2>
            <span className="inline-flex items-center gap-2 rounded-full bg-demo px-3 py-1 text-sm font-semibold text-ink">
              <FlaskConical className="size-4 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
              {p.testMode}
            </span>
          </div>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="flex size-44 shrink-0 flex-col items-center justify-center gap-2 self-center rounded-sm border-2 border-dashed border-line-strong bg-card-cream text-ink-soft" aria-hidden="true">
              {card ? <CreditCard className="size-16" strokeWidth={1.2} /> : <QrCode className="size-16" strokeWidth={1.2} />}
              <span className="caps text-xs font-semibold">{p.testMode}</span>
            </div>
            <div className="flex flex-col gap-3">
              <div className="text-ink-soft">{p.amount}</div>
              <div className="num font-display text-[2.5rem] leading-none font-semibold">{formatMoney(b.total_minor, b.currency, locale)}</div>
              <div className="flex items-center gap-3">
                {marks.map((m) => (
                  // eslint-disable-next-line @next/next/no-img-element -- official acceptance marks, tiny static files
                  <img key={m.k} src={`/payments/${m.k}.webp`} alt={m.name} width={m.w} height={m.h} style={{ height: m.h, width: "auto" }} />
                ))}
              </div>
            </div>
          </div>
          <p className="text-ink">{card ? p.cardNote : p.qrNote}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <form action={pay.bind(null, locale, b.code, token, "succeeded", nonce)}>
              <SubmitButton pendingLabel={p.working} className="btn btn-gold w-full sm:w-auto">
                {p.succeed}
              </SubmitButton>
            </form>
            <form action={pay.bind(null, locale, b.code, token, "failed", nonce)}>
              <SubmitButton pendingLabel={p.working} className="btn btn-outline w-full sm:w-auto">
                {p.fail}
              </SubmitButton>
            </form>
          </div>
        </section>
        <div className="lg:sticky lg:top-28">
          <StaySummary
            locale={locale}
            t={t}
            stay={{ checkIn: b.check_in, checkOut: b.check_out, nights: b.nights, adults: b.adults, children: b.children, rooms: b.rooms }}
            timeZone={tz}
            media={room?.media[0]}
            roomName={b.room_type.name}
            rateName={b.rate_plan.name}
            timeline={b.cancellation.timeline}
            priced={{ lines: b.lines, taxes: b.taxes_fees, total: b.total_minor, currency: b.currency, payToday: b.total_minor }}
          />
        </div>
      </div>
    </Container>
  );
}
