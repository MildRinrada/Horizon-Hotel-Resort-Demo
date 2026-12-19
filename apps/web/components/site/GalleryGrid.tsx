"use client";

import { useState } from "react";
import type { Media } from "@/lib/api";
import { fill } from "@/lib/fill";
import { MediaFrame } from "./MediaFrame";

/** Filter tabs map to the category tag the API puts last on each gallery photo. */
const FILTERS = [
  { key: "all", tag: null },
  { key: "rooms", tag: "room" },
  { key: "dining", tag: "dining" },
  { key: "wellness", tag: "spa" },
  { key: "experiences", tag: "experience" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

export type GalleryLabels = Record<FilterKey, string> & { filterLabel: string; count: string; imagePending: string };

/**
 * Mosaic in blocks of eight (from 768px up): a wide photo with a side photo, then a tall photo beside
 * two small ones and a wide one, then two halves. A block with fewer than eight photos falls back to halves.
 * Literal class names so Tailwind can see them.
 */
const BLOCK = [
  "md:col-span-8 md:row-span-3",
  "md:col-span-4 md:row-span-3",
  "md:col-span-4 md:row-span-4",
  "md:col-span-4 md:row-span-2",
  "md:col-span-4 md:row-span-2",
  "md:col-span-8 md:row-span-2",
  "md:col-span-6 md:row-span-3",
  "md:col-span-6 md:row-span-3",
];
const HALF = "md:col-span-6 md:row-span-3";

function cellClass(i: number, n: number) {
  const pos = i % 8;
  const fullBlock = n - (i - pos) >= 8;
  return fullBlock ? BLOCK[pos] : HALF;
}

export function GalleryGrid({ items, labels }: { items: Media[]; labels: GalleryLabels }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const available = FILTERS.filter((f) => f.tag === null || items.some((m) => m.tags?.includes(f.tag)));
  const tag = FILTERS.find((f) => f.key === filter)?.tag ?? null;
  const shown = tag ? items.filter((m) => m.tags?.includes(tag)) : items;

  return (
    <>
      <div role="group" aria-label={labels.filterLabel} className="flex flex-wrap items-center gap-y-2 lg:justify-end">
        {available.map((f, i) => (
          <span key={f.key} className="flex items-center">
            {i > 0 && <span className="mx-3 hidden h-5 w-px bg-line-strong sm:block" aria-hidden="true" />}
            <button
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`min-h-11 rounded-sm px-4 font-display text-lg transition-colors ${
                filter === f.key ? "bg-pine text-on-pine" : "text-ink hover:text-gold-ink"
              }`}
            >
              {labels[f.key]}
            </button>
          </span>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {fill(labels.count, { n: shown.length })}
      </p>

      <ul className="mt-2 grid grid-flow-dense grid-cols-1 lg:col-span-2 gap-x-3 gap-y-5 md:grid-cols-12 md:auto-rows-[6.75rem]">
        {shown.map((m, i) => {
          const cell = cellClass(i, shown.length);
          const vw = cell.includes("col-span-8") ? 66 : cell.includes("col-span-6") ? 50 : 33;
          return (
          <li key={m.key} className={cell}>
            <figure className="flex h-full flex-col">
              <MediaFrame
                media={m}
                ratio="auto"
                sizes={`(min-width: 768px) ${vw}vw, 100vw`}
                priority={i < 2}
                placeholderLabel={labels.imagePending}
                className="h-64 min-h-0 md:h-auto md:flex-1"
              />
              <figcaption className="mt-2 flex items-center gap-3 font-display text-[1.0625rem] italic text-ink" aria-hidden="true">
                <span className="w-5 shrink-0 border-t border-gold" />
                {m.alt}
              </figcaption>
            </figure>
          </li>
          );
        })}
      </ul>
    </>
  );
}
