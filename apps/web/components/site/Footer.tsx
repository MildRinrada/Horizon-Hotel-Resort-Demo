import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import hotel, { type Locale, type PaymentMethod } from "@/lib/hotel";
import type { Property } from "@/lib/api";
import { brandName, fill, href, mainNav, type Dict } from "@/lib/i18n";
import { Logo } from "./Logo";
import { STROKE } from "./icons";
import { CONTAINER } from "./ui";

/** Brand-owner names (alt text) and display size; the stacked Mastercard mark is shown taller to read at the same weight. */
export const PAYMENT_MARKS: Record<PaymentMethod, { name: string; w: number; h: number }> = {
  promptpay: { name: "PromptPay", w: 59, h: 20 },
  visa: { name: "Visa", w: 62, h: 20 },
  mastercard: { name: "Mastercard", w: 36, h: 28 },
};

export function Footer({ locale, t, property }: { locale: Locale; t: Dict; property: Property }) {
  const name = brandName(locale);
  const year = property.today.slice(0, 4); // hotel-time "today" from the API, not the server clock
  const { phone, email, address } = property.contact;
  const heading = "caps mb-3 font-sans text-[0.75rem] font-semibold text-gold-light";
  const linkCls = "hover:underline underline-offset-4";
  return (
    <footer className="on-pine bg-pine text-on-pine">
      <div className={`${CONTAINER} grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[auto_1.3fr_1.25fr_0.8fr_1fr] lg:gap-0 lg:divide-x lg:divide-on-pine/15`}>
        <div className="flex flex-col gap-3 lg:pr-8">
          <Link href={href(locale)} aria-label={fill(t.a11y.home, { name })} className="self-start">
            <Logo variant="onDark" height={76} alt="" />
          </Link>
        </div>

        <div className="lg:px-8">
          <h2 className={heading}>{t.footer.contact}</h2>
          <ul className="grid gap-2 text-[0.9375rem]">
            {address && (
              <li className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold-light" strokeWidth={STROKE} aria-hidden="true" />
                <span>{address}</span>
              </li>
            )}
            {phone && (
              <li className="flex gap-2">
                <Phone className="mt-0.5 size-4 shrink-0 text-gold-light" strokeWidth={STROKE} aria-hidden="true" />
                <a href={`tel:${phone.replace(/\s/g, "")}`} className={`num ${linkCls}`}>
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0 text-gold-light" strokeWidth={STROKE} aria-hidden="true" />
                <a href={`mailto:${email}`} className={`break-all ${linkCls}`}>
                  {email}
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="lg:px-8">
          <h2 className={heading}>{t.footer.quickLinks}</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[0.9375rem]">
            {mainNav.map((n) => (
              <li key={n.key}>
                <Link href={href(locale, n.path)} className={linkCls}>
                  {t.nav[n.key]}
                </Link>
              </li>
            ))}
            <li>
              <Link href={href(locale, "/faq")} className={linkCls}>
                {t.nav.faq}
              </Link>
            </li>
            <li>
              <Link href={href(locale, "/manage")} className={linkCls}>
                {t.nav.myBooking}
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:px-8">
          <h2 className={heading}>{t.footer.policies}</h2>
          <ul className="grid gap-1 text-[0.9375rem]">
            <li>
              <Link href={`${href(locale, "/faq")}#policy`} className={linkCls}>
                {t.footer.cancellation}
              </Link>
            </li>
          </ul>
        </div>

        <div className="lg:pl-8">
          <h2 className={heading}>{t.footer.payment}</h2>
          <ul className="flex flex-wrap items-center gap-2">
            {hotel.paymentMethods.map((m) => {
              const mark = PAYMENT_MARKS[m];
              return (
                <li key={m} className="flex h-9 items-center rounded-sm bg-card px-2.5 shadow-[0_2px_8px_-4px_var(--color-pine-700)]">
                  {/* official acceptance marks (docs/assets-license.md); the name is the alt text */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logos, no resizing needed */}
                  <img src={`/payments/${m}.webp`} alt={mark.name} width={mark.w} height={mark.h} style={{ height: mark.h, width: "auto" }} loading="lazy" decoding="async" />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="border-t border-on-pine/15">
        <div className={`${CONTAINER} flex flex-col gap-1 py-4 text-center text-[0.8125rem] text-on-pine/75`}>
          <p>{fill(t.footer.rights, { year, name })}</p>
          <p>{fill(t.demo.fictional, { name })}</p>
        </div>
      </div>
    </footer>
  );
}
