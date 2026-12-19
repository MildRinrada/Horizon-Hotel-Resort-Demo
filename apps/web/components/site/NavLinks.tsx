"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

type Props = { links: { href: string; label: string }[]; label: string };

/**
 * Desktop navigation; marks the current section with aria-current. On dynamic routes (a booking code)
 * the path is only known at request time, so the plain links render first and the mark streams in.
 */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<List {...props} pathname="" />}>
      <Current {...props} />
    </Suspense>
  );
}

function Current(props: Props) {
  return <List {...props} pathname={usePathname() ?? ""} />;
}

function List({ links, label, pathname }: Props & { pathname: string }) {
  return (
    <nav aria-label={label} className="hidden xl:block">
      <ul className="flex items-center gap-0.5 xl:gap-2">
        {links.map((l) => {
          const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`nav-link caps inline-flex min-h-11 items-center border-b px-2 whitespace-nowrap text-[0.8125rem] font-medium transition-colors ${
                  active ? "border-gold text-ink" : "border-transparent text-ink hover:text-gold-ink"
                }`}
              >
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
