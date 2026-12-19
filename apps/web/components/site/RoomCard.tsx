import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { RoomType } from "@/lib/api";
import type { Dict } from "@/lib/i18n";
import { formatMoney } from "@/lib/format";
import { MediaFrame } from "./MediaFrame";
import { factIcons, STROKE } from "./icons";

export type RoomCardLabels = {
  from: string;
  perNight: string;
  inclTaxes: string;
  freeCancellation: string;
  soldOutAll: string;
  viewBook: string;
  sqm: string; // "{n} m²"
  upToGuests: string; // "Up to {n} guests"
  imagePending: string;
};

const sub = (t: string, n: number) => t.replace("{n}", String(n));

/** Pure component (no server-only APIs) so it renders in both server pages and the client-side room filter. */
export function RoomCard({
  room,
  locale,
  href,
  labels,
  wide = false,
  headingLevel = 3,
}: {
  room: RoomType;
  locale: Locale;
  href: string;
  labels: RoomCardLabels;
  wide?: boolean;
  /** 2 when the card sits directly under the page h1 (rooms list), 3 under a section h2. */
  headingLevel?: 2 | 3;
}) {
  const facts = [
    { Icon: factIcons.size, text: sub(labels.sqm, room.size_sqm) },
    { Icon: factIcons.view, text: room.view },
    { Icon: factIcons.bed, text: room.bed_config },
    { Icon: factIcons.guests, text: sub(labels.upToGuests, room.max_occupancy) },
  ];
  const hasFreeCancel = room.rate_plans.some((r) => r.refundable);
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const title = (
    <Heading className={wide ? "text-[2.25rem] leading-tight" : "text-[1.625rem] leading-[1.1]"}>
      <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
        {room.name}
      </Link>
    </Heading>
  );
  const factList = (
    <ul className="grid gap-1.5 text-[0.9375rem] text-ink">
      {facts.map(({ Icon, text }) => (
        <li key={text} className="flex items-center gap-2">
          <Icon className="size-4 shrink-0 text-gold-ink" strokeWidth={STROKE} aria-hidden="true" />
          {text}
        </li>
      ))}
    </ul>
  );
  const priceBlock = (
    <div className="flex flex-col gap-2">
      {room.from_price ? (
        <p className="num">
          <span className="text-[0.9375rem] text-ink-soft">{labels.from} </span>
          <span className="font-display text-[1.75rem] font-semibold leading-none text-ink">
            {formatMoney(room.from_price.amount_minor, room.from_price.currency, locale)}
          </span>
          <span className="text-[0.9375rem] text-ink-soft"> {labels.perNight}</span>
          <span className="mt-1 block text-[0.8125rem] text-ink-soft">{labels.inclTaxes}</span>
        </p>
      ) : (
        <p className="text-sm font-medium text-ink-soft">{labels.soldOutAll}</p>
      )}
      {hasFreeCancel && (
        <span className="chip-ok self-start">
          <Check className="size-3" strokeWidth={2} aria-hidden="true" />
          {labels.freeCancellation}
        </span>
      )}
    </div>
  );
  const cta = (
    <span className="link-caps mt-2" aria-hidden="true">
      {labels.viewBook} <ArrowRight className="size-3.5" strokeWidth={STROKE} />
    </span>
  );
  return (
    <article className="card-paper relative flex h-full flex-col overflow-hidden p-1.5 transition-shadow hover:shadow-raised">
      <MediaFrame
        media={room.media[0]}
        ratio={wide ? "2.35 / 1" : "1.55 / 1"}
        sizes={wide ? "(min-width: 1024px) 40vw, 100vw" : "(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw"}
        placeholderLabel={labels.imagePending}
      />
      {wide ? (
        <div className="flex flex-1 flex-col gap-4 px-5 pt-4 pb-3 sm:grid sm:grid-cols-[1fr_auto] sm:gap-x-6 lg:px-6">
          <div className="flex flex-col gap-2">
            {title}
            {factList}
          </div>
          <div className="flex flex-col justify-center gap-3">{priceBlock}</div>
          <div className="sm:col-span-2">{cta}</div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 px-4 pt-4 pb-3">
          {title}
          {factList}
          <div className="mt-auto flex flex-col gap-2">
            {priceBlock}
            {cta}
          </div>
        </div>
      )}
    </article>
  );
}

export function roomCardLabels(t: Dict): RoomCardLabels {
  return {
    from: t.price.from,
    perNight: t.price.perNight,
    inclTaxes: t.price.inclTaxes,
    freeCancellation: t.price.freeCancellation,
    soldOutAll: t.price.soldOutAll,
    viewBook: t.home.viewBook,
    sqm: t.units.sqm,
    upToGuests: t.units.upToGuests,
    imagePending: t.demo.imagePending,
  };
}
