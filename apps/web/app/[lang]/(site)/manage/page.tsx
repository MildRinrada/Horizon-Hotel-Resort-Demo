import type { Metadata } from "next";
import hotel from "@/lib/hotel";
import { FindBookingForm } from "@/components/booking/FindBookingForm";
import { Container, SectionTitle } from "@/components/site/ui";
import { getI18n } from "@/lib/i18n";
import { findBooking } from "../book/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.booking.metaTitles.manage, robots: { index: false, follow: true } };
}

/** Manage booking: code + email open the booking (plan 7.2 /manage). */
export default async function ManagePage() {
  const { locale, t } = await getI18n();
  const m = t.booking.manage;
  return (
    <Container className="grid gap-10 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:pt-14">
      <header className="flex flex-col gap-4">
        <SectionTitle as="h1" before={m.title} em={m.em} className="text-[length:clamp(2.25rem,1.6rem+2vw,3.5rem)]" />
        <p className="max-w-xl text-lg text-ink-soft">{m.intro}</p>
      </header>
      <div className="card p-6 sm:p-8">
        <FindBookingForm action={findBooking.bind(null, locale)} t={m} example={`${hotel.bookingCodePrefix}-A2B3C4`} />
      </div>
    </Container>
  );
}
