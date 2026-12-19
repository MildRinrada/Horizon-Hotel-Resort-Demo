/**
 * Horizon Hotel & Resort: the one made-up hotel this portfolio demo shows.
 * The API keeps the same facts in services/api/app/core/hotel.py.
 */

export type Locale = "th" | "en";
export type I18n = Record<Locale, string>;
export type PaymentMethod = "promptpay" | "visa" | "mastercard";

const locales: Locale[] = ["en", "th"];
const defaultLocale: Locale = "en";
/** marks shown in the footer; each has an official file in public/payments/ (test mode only) */
const paymentMethods: PaymentMethod[] = ["promptpay", "visa", "mastercard"];

export const hotel = {
  name: { en: "Horizon Hotel & Resort", th: "ฮอไรซัน โฮเทล แอนด์ รีสอร์ท" } as I18n,
  bookingCodePrefix: "HZN",
  location: { en: "Krabi, Thailand", th: "กระบี่ ประเทศไทย" } as I18n,
  geo: { country: "TH", region: "Krabi" },
  logo: {
    onLight: "/brand/logo-green-240.webp",
    onLightGold: "/brand/logo-gold-240.webp",
    onDark: "/brand/logo-gold-240.webp",
    onPhoto: "/brand/logo-cream-240.webp",
    width: 1055,
    height: 762,
  },
  /** browser theme colour, the same pine green as --t-color-brand-green */
  themeColor: "#1F3A32",
  locales,
  defaultLocale,
  paymentMethods,
};

export default hotel;
