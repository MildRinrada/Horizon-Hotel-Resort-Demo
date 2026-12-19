import { type NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api";
import { adminFetch } from "@/lib/admin-api";
import { hasLocale } from "@/lib/i18n";

/**
 * Same-origin proxy for the back office's browser actions. Only these previews and simulations
 * pass; none of them saves anything (show mode).
 */
const ALLOWED: RegExp[] = [
  /^admin\/ari\/preview$/,
  /^admin\/tape-chart\/suggest$/,
  /^admin\/channel\/sync-jobs\/SJ\d{4}-\d{4}\/retry$/,
  /^demo\/simulate\/ota-booking$/,
  /^demo\/simulate\/race$/,
];

export async function POST(request: NextRequest, ctx: RouteContext<"/api/admin/[...path]">) {
  const { path } = await ctx.params;
  const joined = path.join("/");
  const lang = request.nextUrl.searchParams.get("lang") ?? "";
  if (!hasLocale(lang) || !ALLOWED.some((r) => r.test(joined))) {
    return NextResponse.json({ code: "NOT_FOUND", title: "Not found" }, { status: 404 });
  }
  const text = await request.text();
  if (text.length > 4_000) return NextResponse.json({ code: "TOO_LARGE", title: "Body too large" }, { status: 413 });
  let body: unknown = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ code: "VALIDATION_ERROR", title: "Invalid JSON" }, { status: 400 });
  }
  try {
    return NextResponse.json(await adminFetch(`/${joined}`, lang, { body }), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError && e.status < 500) {
      return NextResponse.json({ code: e.code, title: e.message }, { status: e.status });
    }
    return NextResponse.json({ code: "UPSTREAM_ERROR", title: "Back office unavailable" }, { status: 502 });
  }
}
