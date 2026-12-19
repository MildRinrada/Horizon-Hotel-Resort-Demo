import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { RoomType } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { MediaFrame } from "./MediaFrame";
import type { RoomCardLabels } from "./RoomCard";
import { factIcons, STROKE } from "./icons";

const sub = (t: string, n: number) => t.replace("{n}", String(n));

/** Row layouts of the rooms list: photo left, photo right, or a pine panel with a second photo. */
export type RoomRowVariant = "photo-left" | "photo-right" | "dark";

/**
 * One room as a full-width row of the Rooms & Suites list (the home page keeps RoomCard).
 * Pure component so the client-side room filter can render it. The CTA is the row's only link
 * and stretches over the whole row, so the photo and the text are clickable too.
 */
export function RoomRow({
  room,
  locale,
  href,
  labels,
  variant,
  priority = false,
}: {
  room: RoomType;
  locale: Locale;
  href: string;
  labels: RoomCardLabels;
  variant: RoomRowVariant;
  priority?: boolean;
}) {
  const dark = variant === "dark";
  const right = variant === "photo-right";
  const facts = [
    { Icon: factIcons.size, text: sub(labels.sqm, room.size_sqm) },
    { Icon: factIcons.view, text: room.view },
    { Icon: factIcons.bed, text: room.bed_config },
    { Icon: factIcons.guests, text: sub(labels.upToGuests, room.max_occupancy) },
  ];
  const hasFreeCancel = room.rate_plans.some((r) => r.refundable);
  const soft = dark ? "text-on-pine/80" : "text-ink-soft";
  const iconTone = dark ? "text-gold-light" : "text-gold-ink";
  const [photo, second] = room.media;

  const text = (
    // not positioned: the CTA's ::after must stretch to the <article>
    <div className="flex min-w-0 flex-col gap-4 break-words">
      <h2 className={`text-[length:clamp(2rem,1.5rem+1.4vw,2.625rem)] leading-[1.08] ${dark ? "text-on-pine" : ""}`}>
        {room.name}
      </h2>
      <ul className={`grid gap-x-6 gap-y-2.5 text-[0.9375rem] min-[28rem]:grid-cols-2 ${dark ? "text-on-pine" : "text-ink"}`}>
        {facts.map(({ Icon, text: fact }) => (
          <li key={fact} className="flex min-w-0 items-start gap-2.5">
            <Icon className={`mt-0.5 size-5 shrink-0 ${iconTone}`} strokeWidth={STROKE} aria-hidden="true" />
            <span className="min-w-0">{fact}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2">
        {room.from_price ? (
          <p className="num">
            <span className={`text-[1.0625rem] ${soft}`}>{labels.from} </span>
            <span className={`font-display text-[2rem] font-semibold leading-none ${dark ? "text-on-pine" : "text-ink"}`}>
              {formatMoney(room.from_price.amount_minor, room.from_price.currency, locale)}
            </span>
            <span className={`text-[1.0625rem] ${soft}`}> {labels.perNight}</span>
            <span className={`mt-1 block text-[0.875rem] ${soft}`}>{labels.inclTaxes}</span>
          </p>
        ) : (
          <p className={`text-sm font-medium ${soft}`}>{labels.soldOutAll}</p>
        )}
        {hasFreeCancel && (
          <span className={`chip-ok ${dark ? "bg-on-pine/15 text-on-pine" : ""}`}>
            <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
            {labels.freeCancellation}
          </span>
        )}
      </div>
      {/* the row's only link: its ::after covers the whole row (photo included) */}
      <Link
        href={href}
        className={`btn mt-1 self-start after:absolute after:inset-0 ${
          dark
            ? "bg-card-cream text-pine hover:bg-paper focus-visible:outline-gold-light"
            : "bg-pine text-on-pine hover:bg-pine-700"
        }`}
      >
        {labels.viewBook}
        <span className="sr-only"> {room.name}</span>
        <ArrowRight className="size-4" strokeWidth={STROKE} aria-hidden="true" />
      </Link>
    </div>
  );

  if (dark) {
    return (
      <article className="on-pine relative isolate grid overflow-hidden rounded-sm bg-pine leaf-bg text-on-pine lg:grid-cols-[1fr_1.75fr]">
        {/* behind the text (negative z inside the isolated row), above the pine fill */}
        <div className="lg:col-start-2 lg:row-start-1">
          <div className="relative h-full">
            <MediaFrame
              media={photo}
              ratio="auto"
              sizes="(min-width: 1024px) 62vw, 100vw"
              priority={priority}
              tone="dark"
              placeholderLabel={labels.imagePending}
              className="aspect-[3/2] sm:aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[22rem]"
            />
            {/* second photo from the API, inset in the corner like the mockup's residence row */}
            {second && (
              <div className="absolute right-0 bottom-0 hidden w-[34%] border-t-[6px] border-l-[6px] border-paper sm:block">
                <MediaFrame
                  media={second}
                  ratio="4 / 3"
                  sizes="(min-width: 1024px) 20vw, 34vw"
                  tone="dark"
                  placeholderLabel={labels.imagePending}
                />
              </div>
            )}
          </div>
        </div>
        <div className="px-6 py-8 sm:px-8 lg:col-start-1 lg:row-start-1 lg:self-center lg:py-10 xl:px-10">
          {text}
        </div>
      </article>
    );
  }

  return (
    <article className={`relative grid gap-6 lg:items-center lg:gap-10 ${right ? "lg:grid-cols-[1fr_1.45fr]" : "lg:grid-cols-[1.45fr_1fr]"}`}>
      <div className={right ? "lg:col-start-2 lg:row-start-1" : ""}>
        <MediaFrame
          media={photo}
          ratio="auto"
          sizes="(min-width: 1024px) 58vw, 100vw"
          priority={priority}
          placeholderLabel={labels.imagePending}
          className="aspect-[3/2] rounded-sm sm:aspect-[16/9] lg:aspect-[2.25/1]"
        />
      </div>
      <div className={right ? "lg:col-start-1 lg:row-start-1 lg:pl-3" : "lg:pr-3"}>{text}</div>
    </article>
  );
}
