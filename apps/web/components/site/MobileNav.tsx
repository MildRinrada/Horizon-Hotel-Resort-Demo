"use client";

import Link from "next/link";
import { useRef } from "react";
import { Menu, X } from "lucide-react";

/** Native <dialog>: focus trap, Esc to close and inert background come from the browser. */
export function MobileNav({
  links,
  labels,
  bookHref,
  bookLabel,
  children,
}: {
  links: { href: string; label: string }[];
  labels: { menu: string; close: string; nav: string };
  bookHref: string;
  bookLabel: string;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button
        type="button"
        className="inline-flex size-11 items-center justify-center rounded-md text-ink xl:hidden"
        aria-label={labels.menu}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        <Menu className="size-6" strokeWidth={1.5} aria-hidden="true" />
      </button>
      <dialog
        ref={ref}
        aria-label={labels.nav}
        className="m-0 ml-auto h-dvh max-h-none w-[min(22rem,100vw)] max-w-none bg-paper p-0 text-ink backdrop:bg-pine/60"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="flex h-full flex-col gap-6 p-6">
          <div className="flex items-center justify-between">
            {children}
            <button
              type="button"
              className="ml-auto inline-flex size-11 items-center justify-center rounded-md"
              aria-label={labels.close}
              onClick={close}
              autoFocus
            >
              <X className="size-6" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={labels.nav}>
            <ul className="flex flex-col divide-y divide-line border-y border-line">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={close} className="block py-3.5 font-display text-xl">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <Link href={bookHref} onClick={close} className="btn btn-gold mt-auto w-full">
            {bookLabel}
          </Link>
        </div>
      </dialog>
    </>
  );
}
