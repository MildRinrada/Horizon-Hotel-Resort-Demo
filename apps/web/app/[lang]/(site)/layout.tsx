import { DemoBar } from "@/components/site/DemoBar";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { getProperty } from "@/lib/api";
import { getI18n, href } from "@/lib/i18n";

/** Guest-site chrome: skip link, demo bar, header and footer around every public page. */
export default async function SiteLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale, t } = await getI18n();
  const property = await getProperty(locale);
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:shadow-raised"
      >
        {t.a11y.skip}
      </a>
      <DemoBar locale={locale} t={t.demo} guideHref={href(locale, "/demo")} adminHref={href(locale, "/admin")} />
      <Header locale={locale} t={t} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer locale={locale} t={t} property={property} />
    </>
  );
}
