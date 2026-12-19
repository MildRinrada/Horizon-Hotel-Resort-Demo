"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, CalendarDays, LayoutDashboard, Menu, Network, BedDouble, UserCircle2, X } from "lucide-react";
import type { AdminT } from "./ui";

const ITEMS = [
  { key: "dashboard", path: "", Icon: LayoutDashboard },
  { key: "reservations", path: "/reservations", Icon: BedDouble },
  { key: "rates", path: "/rates", Icon: CalendarDays },
  { key: "roomChart", path: "/room-chart", Icon: BarChart3 },
  { key: "channels", path: "/channels", Icon: Network },
] as const;

/**
 * Pine sidebar. The selected item is gold with dark-green text (20.3 [D-ADMIN-RES]: never white on gold).
 * Below lg it becomes a drawer opened from the top bar's menu button.
 * The way back to the guest site is always on screen: the logo and a "Back to website" link (never the browser's Back).
 */
export function AdminSidebar({ base, siteHref, t, logo }: { base: string; siteHref: string; t: AdminT; logo: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // the logo leads home, as on the guest site
  const home = (
    <Link href={siteHref} aria-label={t.nav.backToSite} className="rounded-sm focus-visible:outline-gold-light">
      {logo}
    </Link>
  );

  const nav = (
    <nav aria-label={t.nav.label} className="flex flex-1 flex-col">
      <ul className="flex flex-col gap-1.5 px-3">
        {ITEMS.map(({ key, path, Icon }) => {
          const href = `${base}${path}`;
          const active = path === "" ? pathname === base : pathname.startsWith(href);
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-12 items-center gap-4 rounded-md px-4 text-[1.0625rem] transition-colors ${
                  active
                    ? "bg-gold font-semibold text-on-gold shadow-[inset_0_1px_0_color-mix(in_srgb,white_35%,transparent)]"
                    : "text-on-pine/90 hover:bg-on-pine/10 hover:text-on-pine"
                }`}
              >
                <Icon className="size-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                {t.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto px-3 pb-3">
        <Link
          href={siteHref}
          className="flex min-h-12 items-center gap-4 rounded-md border border-on-pine/25 px-4 text-[1.0625rem] text-on-pine hover:bg-on-pine/10"
        >
          <ArrowLeft className="size-5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          {t.nav.backToSite}
        </Link>
      </div>
      <div className="border-t border-on-pine/15 px-5 py-5">
        <div className="flex items-center gap-3 text-on-pine">
          <UserCircle2 className="size-10 shrink-0" strokeWidth={1.2} aria-hidden="true" />
          <div className="leading-tight">
            <div className="font-semibold">{t.user.name}</div>
            <div className="text-sm text-on-pine/75">{t.user.role}</div>
          </div>
        </div>
      </div>
    </nav>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 inline-flex size-12 items-center justify-center rounded-full bg-pine text-on-pine shadow-raised lg:hidden"
        aria-label={t.nav.openMenu}
        aria-expanded={open}
        aria-controls="admin-drawer"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>
      <aside className="sticky top-0 hidden h-dvh flex-col bg-pine pt-7 lg:flex">
        <div className="mb-8 flex justify-center px-5">{home}</div>
        {nav}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t.nav.label} id="admin-drawer">
          <button type="button" className="absolute inset-0 bg-ink/50" aria-label={t.nav.closeMenu} onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 flex-col bg-pine pt-6">
            <div className="mb-6 flex items-center justify-between px-5">
              {home}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex size-10 items-center justify-center rounded-md text-on-pine hover:bg-on-pine/10"
                aria-label={t.nav.closeMenu}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
