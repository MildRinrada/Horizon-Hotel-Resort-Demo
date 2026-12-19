import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { brandName, fill, href, localeNames, locales, mainNav, type Dict } from "@/lib/i18n";
import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { CONTAINER } from "./ui";

export function Header({ locale, t }: { locale: Locale; t: Dict }) {
  const links = mainNav.map((n) => ({ href: href(locale, n.path), label: t.nav[n.key] }));
  const homeLabel = fill(t.a11y.home, { name: brandName(locale) });
  const bookHref = href(locale, "/book");
  const switcher = (
    <LanguageSwitch current={locale} locales={locales} names={localeNames} label={t.a11y.language} />
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className={`${CONTAINER} flex h-18 items-center gap-4 lg:h-[5.25rem] lg:gap-6`}>
        <Link href={href(locale)} aria-label={homeLabel} className="shrink-0">
          <Logo variant="onLight" height={66} alt="" priority />
        </Link>
        <span className="rule-v my-4 hidden xl:block" aria-hidden="true" />
        <NavLinks links={links} label={t.a11y.mainNav} />
        <div className="ml-auto flex items-center gap-2 lg:gap-4">
          <div className="hidden sm:block">{switcher}</div>
          {/* xl: icon only (the menu button is gone and the nav is full), 2xl: the words */}
          <Link
            href={href(locale, "/manage")}
            title={t.nav.myBooking}
            className="hidden items-center text-[0.9375rem] font-medium whitespace-nowrap text-ink hover:text-gold-ink xl:inline-flex"
          >
            <CalendarCheck className="size-5 2xl:hidden" strokeWidth={1.6} aria-hidden="true" />
            <span className="sr-only 2xl:not-sr-only">{t.nav.myBooking}</span>
          </Link>
          <Link href={bookHref} className="btn btn-gold hidden sm:inline-flex">
            {t.nav.book}
          </Link>
          <MobileNav
            links={[
              { href: href(locale), label: t.nav.home },
              ...links,
              { href: href(locale, "/faq"), label: t.nav.faq },
              { href: href(locale, "/manage"), label: t.nav.myBooking },
            ]}
            labels={{ menu: t.a11y.menu, close: t.a11y.close, nav: t.a11y.mainNav }}
            bookHref={bookHref}
            bookLabel={t.nav.book}
          >
            {switcher}
          </MobileNav>
        </div>
      </div>
    </header>
  );
}
