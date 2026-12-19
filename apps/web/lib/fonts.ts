/**
 * Fonts (ADR-0007). next/font downloads the files at build time and serves them from this site,
 * so no request goes to Google at runtime (performance and PDPA).
 * Only the Latin faces are preloaded; the Thai faces load through unicode-range when Thai text appears.
 */
import { Cormorant_Garamond, IBM_Plex_Sans_Thai, Inter, Noto_Serif_Thai } from "next/font/google";

export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

export const notoSerifThai = Noto_Serif_Thai({
  subsets: ["thai"],
  weight: ["500", "600"],
  variable: "--font-noto-serif-thai",
  display: "swap",
  preload: false,
});

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const plexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-thai",
  display: "swap",
  preload: false,
});

export const fontVariables = [cormorant, notoSerifThai, inter, plexThai].map((f) => f.variable).join(" ");
