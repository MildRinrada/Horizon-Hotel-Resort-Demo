import { NextResponse, type NextRequest } from "next/server";
import hotel from "@/lib/hotel";

/**
 * Redirect locale-less paths (e.g. "/" or "/rooms") to the default language.
 * The owner chose English as the default (2026-12-16); visitors switch with the TH | EN control.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = hotel.locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (hasLocale) return;
  const url = request.nextUrl.clone();
  url.pathname = `/${hotel.defaultLocale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url, 307);
}

export const config = {
  // skip Next internals, API routes, metadata files and anything with a file extension
  matcher: ["/((?!_next|api|brand|media|robots.txt|favicon.ico|.*\\..*).*)"],
};
