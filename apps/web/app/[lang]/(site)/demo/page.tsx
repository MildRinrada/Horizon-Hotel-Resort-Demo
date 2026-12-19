import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowRight,
  BarChart3,
  BedDouble,
  CalendarDays,
  CalendarX,
  CreditCard,
  Info,
  LayoutDashboard,
  Network,
  Search,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { guestsText } from "@/components/booking/StaySummary";
import { SubmitButton } from "@/components/booking/SubmitButton";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { type DemoGuide, getDemoGuide } from "@/lib/booking";
import { formatDate } from "@/lib/format";
import { brandName, type Dict, fill, getI18n, href } from "@/lib/i18n";
import { openSampleBooking } from "../book/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.demo.guide.metaTitle, robots: { index: false, follow: true } };
}

const ADMIN: { key: "dashboard" | "reservations" | "rates" | "roomChart" | "channels"; path: string; Icon: LucideIcon }[] = [
  { key: "dashboard", path: "", Icon: LayoutDashboard },
  { key: "reservations", path: "/reservations", Icon: BedDouble },
  { key: "rates", path: "/rates", Icon: CalendarDays },
  { key: "roomChart", path: "/room-chart", Icon: BarChart3 },
  { key: "channels", path: "/channels", Icon: Network },
];

/**
 * Demo guide: how to try the guest site and where the back office is. No mockup (20.6): built from
 * the existing tokens. Every date, code and email comes from GET /v1/demo/guide (rule 29).
 */
export default async function DemoGuidePage() {
  const { locale, t } = await getI18n();
  const g = t.demo.guide;
  const admin = href(locale, "/admin");
  return (
    <Container className="flex flex-col gap-14 pt-10 pb-20 lg:gap-16 lg:pt-14">
      <header className="flex max-w-3xl flex-col gap-4">
        <SectionTitle as="h1" before={g.title} em={g.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
        <p className="text-lg text-ink-soft">{fill(g.intro, { name: brandName(locale) })}</p>
      </header>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="card flex flex-col gap-3 p-6 sm:p-8">
          <Search className="size-8 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          <h2 className="font-display text-[1.875rem] leading-tight">{g.guestCard}</h2>
          <p className="text-ink-soft">{g.guestCardText}</p>
          <a href="#guest" className="btn btn-outline mt-auto self-start">
            {g.guestCardCta}
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
        <div className="on-pine leaf-bg flex flex-col gap-3 rounded-sm bg-pine p-6 text-on-pine sm:p-8">
          <LayoutDashboard className="size-8 text-gold-light" strokeWidth={STROKE} aria-hidden="true" />
          <h2 className="font-display text-[1.875rem] leading-tight text-on-pine">{g.adminCard}</h2>
          <p className="text-on-pine/85">{g.adminCardText}</p>
          <Link href={admin} className="btn btn-gold mt-auto self-start">
            {g.adminCardCta}
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <Suspense fallback={<div className="card h-96 animate-pulse" />}>
        <Steps locale={locale} t={t} />
      </Suspense>
    </Container>
  );
}

async function Steps({ locale, t }: { locale: Locale; t: Dict }) {
  const guide = await getDemoGuide(locale);
  if (!guide) notFound();
  return (
    <>
      <GuestSteps guide={guide} locale={locale} t={t} />
      <AdminTour guide={guide} locale={locale} t={t} />
    </>
  );
}

function searchHref(locale: Locale, s: { check_in: string; check_out: string; adults: number }) {
  return `${href(locale, "/book")}?check_in=${s.check_in}&check_out=${s.check_out}&adults=${s.adults}&rooms=1`;
}

function GuestSteps({ guide, locale, t }: { guide: DemoGuide; locale: Locale; t: Dict }) {
  const g = t.demo.guide;
  const dates = (s: { check_in: string; check_out: string }) =>
    fill(t.booking.stay.dates, { from: formatDate(s.check_in, locale, "medium"), to: formatDate(s.check_out, locale, "medium") });
  const { try_stay: stay, sold_out: sold, sample_booking: sample } = guide;
  const steps: { Icon: LucideIcon; title: string; text: string; action?: React.ReactNode }[] = [
    {
      Icon: Search,
      title: g.bookTitle,
      text: fill(g.bookText, { dates: dates(stay), guests: guestsText({ adults: stay.adults, children: 0, rooms: 1 }, t) }),
      action: <StepLink to={searchHref(locale, stay)} label={g.bookCta} primary />,
    },
    { Icon: CreditCard, title: g.payTitle, text: g.payText },
    {
      Icon: CalendarX,
      title: g.soldTitle,
      text: fill(g.soldText, { room: sold.room_type.name, dates: dates(sold) }),
      action: <StepLink to={searchHref(locale, sold)} label={g.soldCta} />,
    },
    {
      Icon: BedDouble,
      title: g.manageTitle,
      text: g.manageText,
      action: (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-x-6 gap-y-2 rounded-sm bg-card-cream px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)]">
            <dt className="text-sm text-ink-soft">{g.code}</dt>
            <dd className="num font-medium">{sample.code}</dd>
            <dt className="text-sm text-ink-soft">{g.email}</dt>
            <dd className="break-all font-medium">{sample.email}</dd>
          </dl>
          <form action={openSampleBooking.bind(null, locale)}>
            <SubmitButton pendingLabel={g.manageCta} className="btn btn-outline">
              {g.manageCta}
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </SubmitButton>
          </form>
        </div>
      ),
    },
  ];
  return (
    <section id="guest" aria-labelledby="guest-title" className="flex scroll-mt-28 flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-3">
        <SectionTitle id="guest-title" before={g.guestTitle} />
        <p className="text-ink-soft">{g.guestIntro}</p>
      </div>
      <ol className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.title} className="card flex flex-col gap-4 p-5 sm:flex-row sm:gap-5 sm:p-7">
            <span className="num flex size-11 shrink-0 items-center justify-center rounded-full bg-pine font-semibold text-on-pine" aria-hidden="true">
              {i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div>
                <div className="caps text-xs text-gold-ink">{fill(g.step, { n: i + 1 })}</div>
                <h3 className="mt-1 flex items-center gap-2 font-display text-[1.5rem] leading-tight">
                  <s.Icon className="size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                  {s.title}
                </h3>
              </div>
              <p className="text-ink-soft">{s.text}</p>
              {s.action && <div className="mt-1">{s.action}</div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StepLink({ to, label, primary = false }: { to: string; label: string; primary?: boolean }) {
  return (
    <Link href={to} className={`btn ${primary ? "btn-gold" : "btn-outline"} self-start`}>
      {label}
      <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}

function AdminTour({ guide, locale, t }: { guide: DemoGuide; locale: Locale; t: Dict }) {
  const g = t.demo.guide;
  return (
    <section id="back-office" aria-labelledby="admin-title" className="flex scroll-mt-28 flex-col gap-6">
      <div className="flex max-w-3xl flex-col gap-3">
        <SectionTitle id="admin-title" before={g.adminTitle} />
        <p className="text-ink-soft">{g.adminIntro}</p>
      </div>
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {ADMIN.map(({ key, path, Icon }) => {
          const name = t.admin.nav[key];
          return (
            <li key={key}>
              <Link
                href={href(locale, `/admin${path}`)}
                className="card group flex h-full flex-col gap-3 p-6 transition-shadow hover:shadow-[0_0_0_1px_var(--color-gold)]"
              >
                <Icon className="size-7 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
                <span className="font-display text-[1.5rem] leading-tight">{name}</span>
                <span className="text-ink-soft">{fill(g[key], { code: guide.sample_booking.code })}</span>
                <span className="mt-auto inline-flex items-center gap-2 pt-1 font-medium text-gold-ink group-hover:underline">
                  {fill(g.open, { page: name })}
                  <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-2 text-ink-soft">
        <p className="flex gap-3">
          <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          {g.backHint}
        </p>
        <p className="flex gap-3">
          <Info className="mt-0.5 size-5 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          {g.resetNote}
        </p>
      </div>
    </section>
  );
}
