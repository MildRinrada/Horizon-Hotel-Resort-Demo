import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell, ExternalLink, FlaskConical, Search } from "lucide-react";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { PortfolioNote } from "@/components/site/DemoBar";
import { Logo } from "@/components/site/Logo";
import { brandName, getI18n, href } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  // the back office is never indexed, demo or not
  return { title: t.admin.metaTitle, robots: { index: false, follow: false } };
}

/**
 * Back-office chrome ([D-ADMIN-*] mockups): demo bar, pine sidebar, top bar.
 * Show mode: read-only sample data; nothing on these pages is saved.
 */
export default async function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  const { locale, t } = await getI18n();
  const a = t.admin;
  const base = href(locale, "/admin");
  const name = brandName(locale);
  return (
    <div className="min-h-dvh bg-admin text-ink">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow-raised"
      >
        {t.a11y.skip}
      </a>
      <div className="border-b border-gold/40 bg-demo" role="note">
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-1.5 text-center text-sm">
          <span className="inline-flex items-center gap-2 font-semibold">
            <FlaskConical className="size-4 text-gold-ink" strokeWidth={1.6} aria-hidden="true" />
            {a.bar.mode}
          </span>
          <PortfolioNote locale={locale} />
          <span className="hidden text-ink-soft md:inline">{a.bar.text}</span>
          <span className="hidden text-ink-soft sm:inline">{a.bar.resets}</span>
          <Link href={href(locale, "/demo#back-office")} className="font-medium underline underline-offset-4 hover:text-gold-ink">
            {t.demo.guideLink}
          </Link>
          <Link href={`${base}/channels#try`} className="font-medium underline underline-offset-4 hover:text-gold-ink">
            {a.bar.simulate}
          </Link>
          <Link href={`${base}/channels#race`} className="font-medium underline underline-offset-4 hover:text-gold-ink">
            {a.bar.race}
          </Link>
        </p>
      </div>
      <div className="lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
        {/* the active menu item reads the URL, which is request data on dynamic routes */}
        <Suspense fallback={<aside className="sticky top-0 hidden h-dvh bg-pine lg:block" aria-hidden="true" />}>
          <AdminSidebar base={base} siteHref={href(locale)} t={a} logo={<Logo variant="onDark" height={96} alt={name} />} />
        </Suspense>
        <div className="min-w-0">
          <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line bg-admin px-5 py-3.5 sm:px-8">
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-2xl text-ink">{name}</div>
              <div className="text-sm text-ink-soft lg:hidden">{a.brandSub}</div>
            </div>
            <form action={`${base}/reservations`} role="search" className="relative order-last w-full sm:order-none sm:w-80">
              <label htmlFor="admin-find" className="sr-only">{a.top.searchLabel}</label>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-soft" strokeWidth={1.6} aria-hidden="true" />
              <input id="admin-find" name="q" type="search" placeholder={a.top.search} className="adm-input pl-10" maxLength={80} />
            </form>
            <span className="relative inline-flex size-10 items-center justify-center text-ink" title={a.top.notifications}>
              <Bell className="size-5" strokeWidth={1.6} aria-hidden="true" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-error" aria-hidden="true" />
              <span className="sr-only">{a.top.notifications}</span>
            </span>
            <Link href={href(locale)} className="inline-flex min-h-10 items-center gap-2 border-l border-line pl-6 text-ink hover:text-gold-ink">
              <ExternalLink className="size-5" strokeWidth={1.6} aria-hidden="true" />
              {a.top.viewSite}
            </Link>
          </header>
          <main id="admin-main" className="px-5 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
