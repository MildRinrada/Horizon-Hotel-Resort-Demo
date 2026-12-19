import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { GuestForm } from "@/components/booking/GuestForm";
import { HoldTimer } from "@/components/booking/HoldTimer";
import { StaySummary } from "@/components/booking/StaySummary";
import { Steps } from "@/components/booking/Steps";
import { PAYMENT_MARKS } from "@/components/site/Footer";
import { Container, SectionTitle } from "@/components/site/ui";
import { getProperty } from "@/lib/api";
import { getHold, parseOfferId } from "@/lib/booking";
import { COUNTRY_CODES } from "@/lib/countries";
import { fill } from "@/lib/fill";
import { formatDateTime, regionNamer } from "@/lib/format";
import { type Dict, getI18n, href } from "@/lib/i18n";
import { submitDetails } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.details, robots: { index: false, follow: false } };
}

/** Step 3: who is staying and how they pay. The room is already held for 15 minutes (plan 11.1). */
export default async function DetailsPage({ searchParams }: PageProps<"/[lang]/book/details">) {
  const { locale, t } = await getI18n();
  return (
    <>
      <header className="mx-auto w-full max-w-[88rem] px-5 pt-8 pb-6 sm:px-8 lg:pt-10 xl:px-10">
        <SectionTitle as="h1" before={t.booking.details.title} em={t.booking.details.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
      </header>
      <Suspense fallback={<Container className="pb-20"><div className="card h-64 animate-pulse" /></Container>}>
        <Details searchParams={searchParams} locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Details({
  searchParams,
  locale,
  t,
}: {
  searchParams: PageProps<"/[lang]/book/details">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const params = await searchParams;
  const holdId = typeof params.hold === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(params.hold) ? params.hold : null;
  const d = t.booking.details;
  const [hold, property] = await Promise.all([holdId ? getHold(locale, holdId) : null, getProperty(locale)]);
  const ended = !hold || hold.status === "expired" || hold.status === "released";
  if (!hold || ended || hold.booking_code) {
    const parsed = hold ? parseOfferId(hold.quote.offer.offer_id) : null;
    return (
      <Container className="flex flex-col items-start gap-5 pb-20">
        <p className="flex gap-3 rounded-sm border border-warn/30 bg-warn-bg p-4 text-warn" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {hold?.booking_code && !ended ? fill(d.alreadyBooked, { code: hold.booking_code }) : d.expired}
        </p>
        <Link
          href={parsed ? `${href(locale, "/book")}?check_in=${parsed.checkIn}&check_out=${parsed.checkOut}&adults=${parsed.adults}&rooms=${parsed.rooms}` : href(locale, "/book")}
          className="btn btn-gold"
        >
          {d.searchAgain}
        </Link>
      </Container>
    );
  }

  const q = hold.quote;
  const o = q.offer;
  const parsed = parseOfferId(o.offer_id)!;
  const regionName = regionNamer(locale);
  const countries = COUNTRY_CODES.map((c) => [c, regionName(c)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale));
  const nonce = crypto.randomUUID();
  const mark = (k: "promptpay" | "visa" | "mastercard") => ({ src: `/payments/${k}.webp`, ...PAYMENT_MARKS[k] });

  return (
    <Container className="pb-20">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <div className="xl:max-w-2xl xl:flex-1">
          <HoldTimer
            expiresAt={hold.expires_at}
            text={fill(d.held, { time: formatDateTime(hold.expires_at, locale, property.timezone, false) })}
            leftTemplate={d.left}
          />
        </div>
        <div className="xl:w-[30rem]">
          <Steps current={3} t={t.booking.steps} />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="card p-5 sm:p-8">
          <GuestForm
            action={submitDetails.bind(null, locale, hold.hold_id, nonce)}
            t={d}
            countries={countries}
            marks={{ promptpay: mark("promptpay"), card: [mark("visa"), mark("mastercard")] }}
          />
        </div>
        <div className="lg:sticky lg:top-28">
          <StaySummary
            locale={locale}
            t={t}
            stay={{ checkIn: parsed.checkIn, checkOut: parsed.checkOut, nights: o.nights, adults: parsed.adults, children: parsed.children, rooms: parsed.rooms }}
            timeZone={property.timezone}
            media={o.room_type.media[0]}
            roomName={o.room_type.name}
            rateName={o.rate_plan.name}
            timeline={o.cancellation.timeline}
            priced={{ lines: q.lines, taxes: q.taxes_fees, total: q.total_minor, currency: q.currency, payToday: q.payment.due_now_minor }}
          />
        </div>
      </div>
    </Container>
  );
}
