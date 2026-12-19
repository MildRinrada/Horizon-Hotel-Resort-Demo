import { type NextRequest, NextResponse } from "next/server";
import { getCalendar } from "@/lib/api";
import { hasLocale } from "@/lib/i18n";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Same-origin proxy so the browser calendar can refetch prices when the guest count changes.
 * Only forwards validated values; the API stays the single source of prices (rule 29).
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const lang = q.get("lang") ?? "";
  const from = q.get("from") ?? "";
  const to = q.get("to") ?? "";
  const adults = Number(q.get("adults") ?? "2");
  const roomType = q.get("room_type") ?? undefined;
  if (!hasLocale(lang) || !DATE.test(from) || !DATE.test(to) || !Number.isInteger(adults) || adults < 1 || adults > 10) {
    return NextResponse.json({ code: "VALIDATION_ERROR", title: "Invalid calendar query" }, { status: 400 });
  }
  if (roomType !== undefined && !/^[a-z0-9-]{1,64}$/.test(roomType)) {
    return NextResponse.json({ code: "VALIDATION_ERROR", title: "Invalid room type" }, { status: 400 });
  }
  try {
    const data = await getCalendar(lang, from, to, { adults, roomType });
    return NextResponse.json(data, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return NextResponse.json({ code: "UPSTREAM_ERROR", title: "Calendar unavailable" }, { status: 502 });
  }
}
