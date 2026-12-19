import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Car, Check, Coffee, Gift, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { AutoSubmitForm } from "@/components/booking/AutoSubmitForm";
import { StaySummary } from "@/components/booking/StaySummary";
import { Steps } from "@/components/booking/Steps";
import { SubmitButton } from "@/components/booking/SubmitButton";
import { STROKE } from "@/components/site/icons";
import { Container, SectionTitle } from "@/components/site/ui";
import { ApiError, getProperty } from "@/lib/api";
import { createQuote, type Extra, getExtras, parseOfferId, type Quote, selectHref } from "@/lib/booking";
import { fill } from "@/lib/fill";
import { formatMoney } from "@/lib/format";
import { type Dict, getI18n, href } from "@/lib/i18n";
import { holdRoom } from "../actions";

const ICONS: Record<string, LucideIcon> = { car: Car, coffee: Coffee, gift: Gift };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.extras, robots: { index: false, follow: false } };
}

/** Step 2 (optional extras). No mockup: built from the [D-SELECT] layout and tokens (20.6). */
export default async function ExtrasPage({ searchParams }: PageProps<"/[lang]/book/extras">) {
  const { locale, t } = await getI18n();
  return (
    <>
      <header className="mx-auto w-full max-w-[88rem] px-5 pt-8 pb-6 sm:px-8 lg:pt-10 xl:px-10">
        <SectionTitle as="h1" before={t.booking.extras.title} em={t.booking.extras.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
      </header>
      <Suspense fallback={<Container className="pb-20"><div className="card h-64 animate-pulse" /></Container>}>
        <Extras searchParams={searchParams} locale={locale} t={t} />
      </Suspense>
    </>
  );
}

async function Extras({
  searchParams,
  locale,
  t,
}: {
  searchParams: PageProps<"/[lang]/book/extras">["searchParams"];
  locale: Locale;
  t: Dict;
}) {
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const offerId = one("offer") ?? "";
  const parsed = parseOfferId(offerId);
  const ages = /^\d{1,2}(,\d{1,2}){0,9}$/.test(one("ages") ?? "") ? one("ages")! : undefined;
  const e = t.booking.extras;
  const bookHref = href(locale, "/book");
  if (!parsed) return <Problem text={t.booking.errors.generic} back={bookHref} label={e.back} />;

  const back = selectHref(bookHref, { ...parsed, ages: ages?.split(",").map(Number) }, { offer: offerId });
  const property = await getProperty(locale);
  const wanted = ([] as string[]).concat(params.x ?? []).slice(0, 10);
  let quote: Quote;
  let extras: Extra[];
  try {
    extras = await getExtras(locale, offerId);
    const offered = new Set(extras.map((x) => x.code));
    quote = await createQuote(locale, offerId, wanted.filter((c) => offered.has(c)));
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    const soldOut = err.code === "ROOM_SOLD_OUT";
    return <Problem text={soldOut ? e.soldOut : t.booking.errors.generic} back={selectHref(bookHref, parsed)} label={e.back} />;
  }
  const chosen = new Set(quote.extras.map((x) => x.code));
  const nonce = crypto.randomUUID(); // per render: a double click on Continue sends the same key (rule 10)
  const here = `${href(locale, "/book/extras")}?offer=${encodeURIComponent(offerId)}${ages ? `&ages=${ages}` : ""}`;
  const money = (n: number) => formatMoney(n, quote.currency, locale);
  const o = quote.offer;
  const unitText = (unit: string, amount: number) =>
    fill(unit === "per_room" ? e.perRoom : unit === "per_adult_per_night" ? e.perAdultNight : e.perBooking, { amount: money(amount) });

  return (
    <Container className="pb-20">
      <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
        <p className="max-w-2xl text-lg text-ink-soft">{e.intro}</p>
        <div className="xl:w-[30rem]">
          <Steps current={2} t={t.booking.steps} />
        </div>
      </div>
      {one("error") && (
        <p className="mt-6 flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {one("error") === "sold_out" ? e.soldOut : one("error") === "expired" ? e.expired : t.booking.errors.generic}
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="flex flex-col gap-6">
          {extras.length === 0 ? (
            <p className="text-ink-soft">{e.none}</p>
          ) : (
            <AutoSubmitForm action={href(locale, "/book/extras")} className="flex flex-col gap-4">
              <input type="hidden" name="offer" value={offerId} />
              {ages && <input type="hidden" name="ages" value={ages} />}
              {extras.map((x) => {
                const Icon = ICONS[x.icon] ?? Gift;
                return (
                  <label
                    key={x.code}
                    className="group card flex cursor-pointer gap-4 p-5 sm:gap-5 outline-gold has-checked:shadow-[0_0_0_2px_var(--color-gold)] sm:p-6"
                  >
                    <input type="checkbox" name="x" value={x.code} defaultChecked={chosen.has(x.code)} className="sr-only" />
                    <span className="hidden size-14 shrink-0 items-center sm:inline-flex justify-center rounded-full bg-card-cream text-gold-ink">
                      <Icon className="size-7" strokeWidth={STROKE} aria-hidden="true" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="font-display text-[1.5rem] leading-tight">{x.name}</span>
                      <span className="text-ink-soft">{x.description}</span>
                      <span className="num mt-1 text-[0.9375rem]">
                        {unitText(x.unit, x.unit_amount_minor)}
                        {x.quantity > 1 && <span className="text-ink-soft"> {fill(e.qty, { n: x.quantity })}</span>}
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end justify-between gap-3">
                      <span className="num font-display text-[1.5rem] font-semibold">{money(x.amount_minor)}</span>
                      {/* the visible state of the hidden checkbox */}
                      <span className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-gold px-4 text-sm font-semibold text-gold-ink group-has-checked:hidden group-has-focus-visible:outline-2 group-has-focus-visible:outline-focus">
                        {e.add}
                      </span>
                      <span className="hidden min-h-10 items-center gap-2 rounded-sm bg-gold px-4 text-sm font-semibold text-on-gold group-has-checked:inline-flex group-has-focus-visible:outline-2 group-has-focus-visible:outline-focus">
                        <Check className="size-4" strokeWidth={2.2} aria-hidden="true" />
                        {e.added}
                      </span>
                    </span>
                  </label>
                );
              })}
              <noscript>
                <button type="submit" className="btn btn-outline btn-sm self-start">{e.update}</button>
              </noscript>
            </AutoSubmitForm>
          )}
          <Link href={back} className="inline-flex items-center gap-2 self-start text-gold-ink underline underline-offset-4">
            <ArrowLeft className="size-4" strokeWidth={STROKE} aria-hidden="true" />
            {e.back}
          </Link>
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
            priced={{ lines: quote.lines, taxes: quote.taxes_fees, total: quote.total_minor, currency: quote.currency, payToday: quote.payment.due_now_minor }}
          >
            <form action={holdRoom.bind(null, locale)}>
              <input type="hidden" name="quote_id" value={quote.quote_id} />
              <input type="hidden" name="nonce" value={nonce} />
              <input type="hidden" name="back" value={here} />
              <SubmitButton pendingLabel={e.continue} className="btn btn-gold w-full">
                {e.continue}
                <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
              </SubmitButton>
            </form>
          </StaySummary>
        </div>
      </div>
    </Container>
  );
}

function Problem({ text, back, label }: { text: string; back: string; label: string }) {
  return (
    <Container className="flex flex-col items-start gap-5 pb-20">
      <p className="flex gap-3 rounded-sm border border-error/30 bg-error-bg p-4 text-error" role="alert">
        <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        {text}
      </p>
      <Link href={back} className="btn btn-outline">{label}</Link>
    </Container>
  );
}
