import type { Metadata, Viewport } from "next";
import hotel from "@/lib/hotel";
import { fontVariables } from "@/lib/fonts";
import { brandName, fill, getI18n, locales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import "../globals.css";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const name = brandName(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: name, template: fill(t.meta.titleTemplate, { name }) },
    description: fill(t.meta.description, { name, location: hotel.location[locale] }),
    applicationName: name,
    alternates: {
      canonical: `/${locale}`,
      languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}`])), "x-default": `/${hotel.defaultLocale}` },
    },
    openGraph: {
      type: "website",
      siteName: name,
      locale: locale === "th" ? "th_TH" : "en_GB",
      images: [{ url: "/media/hero-home-1280.webp", width: 1280, alt: name }],
    },
    icons: {
      icon: [
        { url: "/brand/favicon.ico", sizes: "any" },
        { url: "/brand/icon-32.png", type: "image/png", sizes: "32x32" },
      ],
      apple: "/brand/icon-180.png",
    },
    // portfolio demo of a made-up hotel: never indexed
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: hotel.themeColor,
  colorScheme: "light",
};

/** The document only: the guest site (`(site)/layout.tsx`) and the back office (`admin/layout.tsx`) add their own chrome. */
export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale } = await getI18n();
  return (
    <html lang={locale} className={fontVariables}>
      <body className="flex min-h-dvh flex-col antialiased">{children}</body>
    </html>
  );
}
