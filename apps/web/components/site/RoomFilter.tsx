"use client";

import { type ReactNode, useState } from "react";
import { BedDouble, Mountain, Users } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { RoomType } from "@/lib/api";
import { STROKE } from "./icons";
import type { RoomCardLabels } from "./RoomCard";
import { RoomRow, type RoomRowVariant } from "./RoomRow";

type ViewKey = RoomType["view_key"];

/** Photo left, photo right, photo left, then a pine panel; repeats for longer lists. */
const ROW_CYCLE: RoomRowVariant[] = ["photo-left", "photo-right", "photo-left", "dark"];

/** Without JavaScript every room is listed; the filter only narrows the list. */
export function RoomFilter({
  rooms,
  locale,
  hrefs,
  cardLabels,
  labels,
}: {
  rooms: RoomType[];
  locale: Locale;
  hrefs: Record<string, string>;
  cardLabels: RoomCardLabels;
  labels: {
    guests: string;
    view: string;
    any: string;
    views: Record<ViewKey, string>;
    noMatch: string;
    reset: string;
    /** "{n} room" / "{n} rooms" when unfiltered, "{shown} of {total} rooms" when narrowed */
    countOne: string;
    countMany: string;
    countFiltered: string;
  };
}) {
  const [guests, setGuests] = useState(0);
  const [view, setView] = useState<ViewKey | "">("");
  const maxGuests = Math.max(...rooms.map((r) => r.max_occupancy));
  const views = [...new Set(rooms.map((r) => r.view_key))];
  const shown = rooms.filter((r) => (!guests || r.max_occupancy >= guests) && (!view || r.view_key === view));
  const filtered = Boolean(guests || view);
  const count = filtered
    ? labels.countFiltered.replace("{shown}", String(shown.length)).replace("{total}", String(rooms.length))
    : (rooms.length === 1 ? labels.countOne : labels.countMany).replace("{n}", String(rooms.length));
  const guestSteps = Array.from({ length: Math.max(0, maxGuests - 1) }, (_, i) => i + 2); // 1+ would equal "any"
  return (
    <>
      <div className="card-paper mb-8 flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-4 sm:px-6">
        <ChipGroup
          label={labels.guests}
          icon={<Users className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />}
          options={[{ value: "0", text: labels.any }, ...guestSteps.map((n) => ({ value: String(n), text: `${n}+` }))]}
          value={String(guests)}
          onChange={(v) => setGuests(Number(v))}
          numeric
        />
        <span className="rule-v hidden h-8 lg:block" aria-hidden="true" />
        <ChipGroup
          label={labels.view}
          icon={<Mountain className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />}
          options={[{ value: "", text: labels.any }, ...views.map((v) => ({ value: v, text: labels.views[v] }))]}
          value={view}
          onChange={(v) => setView(v as ViewKey | "")}
        />
        <p className="num ml-auto flex items-center gap-2 text-[0.9375rem] text-ink-soft" aria-live="polite">
          <BedDouble className="size-5 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          {count}
        </p>
      </div>
      {shown.length ? (
        <ul className="divide-y divide-gold/50">
          {shown.map((room, i) => (
            <li key={room.slug} className="py-8 first:pt-0 last:pb-0 lg:py-5">
              <RoomRow
                room={room}
                locale={locale}
                href={hrefs[room.slug]}
                labels={cardLabels}
                variant={ROW_CYCLE[i % ROW_CYCLE.length]}
                priority={i === 0}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card-paper flex flex-col items-start gap-3 p-8">
          <p>{labels.noMatch}</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setGuests(0);
              setView("");
            }}
          >
            {labels.reset}
          </button>
        </div>
      )}
    </>
  );
}

/** A row of toggle chips (one choice). Buttons with aria-pressed, like the gallery filter. */
function ChipGroup({
  label,
  icon,
  options,
  value,
  onChange,
  numeric = false,
}: {
  label: string;
  icon: ReactNode;
  options: { value: string; text: string }[];
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="flex items-center gap-2 text-[0.9375rem] font-medium text-ink" aria-hidden="true">
        {icon}
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.value)}
              className={`min-h-10 min-w-10 rounded-full border px-4 text-[0.9375rem] transition-colors ${numeric ? "num" : ""} ${
                on
                  ? "border-pine bg-pine text-on-pine shadow-[0_4px_12px_-6px_var(--color-pine)]"
                  : "border-line-strong bg-paper/70 text-ink hover:border-gold hover:bg-card-cream"
              }`}
            >
              {o.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}
