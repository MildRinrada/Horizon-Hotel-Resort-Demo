import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { BookingSummary } from "@/components/booking/BookingSummary";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { getProperty, getRoomType } from "@/lib/api";
import { getBooking } from "@/lib/booking";
import { fill } from "@/lib/fill";
import { type Dict, getI18n, href } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.confirmation, robots: { index: false, follow: false } };
}

/** After payment. Opens with the booking code plus the magic-link token only (OWASP API1). */
export default async function ConfirmationPage({ params, searchParams }: PageProps<"/[lang]/book/confirmation/[code]">) {
  const { locale, t } = await getI18n();
  return (
    <Suspense fallback={<Container className="py-16"><div className="card h-64 animate-pulse" /></Container>}>
      <Confirmation params={params} searchParams={searchParams} locale={locale} t={t} />
    </Suspense>
  );
}

async function Confirmation({
  params,
  searchParams,
  locale,
  t,
}: {
  params: PageProps<"/[lang]/book/confirmation/[code]">["params"];
  searchParams: PageProps<"/[lang]/book/confirmation/[code]">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const token = typeof sp.t === "string" && /^[A-Za-z0-9_-]{4,64}$/.test(sp.t) ? sp.t : null;
  const c = t.booking.confirmation;
  const b = token && /^[A-Za-z0-9-]{4,20}$/.test(code) ? await getBooking(locale, code, { token }) : null;
  if (!b || !token) {
    return (
      <Container className="flex flex-col items-start gap-5 py-16">
        <p className="flex gap-3 rounded-sm border border-warn/30 bg-warn-bg p-4 text-warn" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t.booking.manage.notFound}
        </p>
        <Link href={href(locale, "/manage")} className="btn btn-gold">{c.manage}</Link>
      </Container>
    );
  }
  const q = `?t=${encodeURIComponent(token)}`;
  if (b.status === "pending_payment") redirect(href(locale, `/book/payment?code=${encodeURIComponent(b.code)}&t=${encodeURIComponent(token)}`));
  if (b.status !== "confirmed") redirect(href(locale, `/manage/${encodeURIComponent(b.code)}${q}`));
  const [property, room] = await Promise.all([getProperty(locale), getRoomType(locale, b.room_type.slug)]);

  return (
    <Container className="flex flex-col gap-10 pt-10 pb-20 lg:pt-14">
      <header className="flex flex-col items-start gap-5">
        <CheckCircle2 className="size-14 text-ok" strokeWidth={1.4} aria-hidden="true" />
        <SectionTitle as="h1" before={c.title} em={c.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
        <p className="max-w-2xl text-lg text-ink-soft">{fill(c.thanks, { name: b.guest.first_name })}</p>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="rounded-sm border border-gold bg-card px-6 py-4">
            <div className="text-sm text-ink-soft">{c.code}</div>
            <div className="num font-display text-[2rem] leading-tight font-semibold tracking-wide">{b.code}</div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={href(locale, `/manage/${encodeURIComponent(b.code)}${q}`)} className="btn btn-gold">{c.manage}</Link>
            <Link href={href(locale)} className="btn btn-outline">{c.home}</Link>
          </div>
        </div>
        <p className="flex max-w-3xl gap-3 rounded-sm border border-gold/40 bg-card-cream p-4" role="note">
          <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          {c.emailNote}
        </p>
      </header>
      <BookingSummary b={b} media={room?.media[0]} property={property} locale={locale} t={t} />
    </Container>
  );
}
