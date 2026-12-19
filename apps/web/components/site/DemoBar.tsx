import Link from "next/link";
import { Info } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import { getDictionarySync, type Dict } from "@/lib/i18n";

/**
 * The portfolio note: always in Thai, followed by the page language when that is not Thai.
 * Every guest page and every back-office page shows it (the hotel is made up, nothing is real).
 */
export function PortfolioNote({ locale }: { locale: Locale }) {
  const th = getDictionarySync("th").demo.bar;
  return (
    <span>
      <span lang="th">{th}</span>
      {locale !== "th" && <span> {getDictionarySync(locale).demo.bar}</span>}
    </span>
  );
}

/** Top bar of every guest page: the portfolio note, the demo guide and the back office. */
export function DemoBar({ locale, t, guideHref, adminHref }: { locale: Locale; t: Dict["demo"]; guideHref: string; adminHref: string }) {
  const link = "font-medium whitespace-nowrap underline underline-offset-4 hover:text-gold-ink";
  return (
    <div className="bg-demo text-ink" role="note">
      <p className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-5 py-1 text-center text-xs sm:px-8">
        <Info className="size-4 shrink-0 text-gold-ink" strokeWidth={1.5} aria-hidden="true" />
        <PortfolioNote locale={locale} />
        <span className="hidden sm:inline">{t.resets}</span>
        <Link href={guideHref} className={`ml-2 ${link}`}>
          {t.guideLink}
        </Link>
        <Link href={adminHref} className={`ml-3 hidden sm:inline ${link}`}>
          {t.backOffice}
        </Link>
      </p>
    </div>
  );
}
