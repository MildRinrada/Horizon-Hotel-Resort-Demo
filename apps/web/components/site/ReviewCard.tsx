import { Star } from "lucide-react";
import type { Locale } from "@/lib/hotel";
import type { Review } from "@/lib/api";
import { fill } from "@/lib/fill";
import { formatYearMonth } from "@/lib/format";

export function Stars({ rating, label, className = "size-4" }: { rating: number; label?: string; className?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={label ?? `${rating} / 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`${className} ${i < Math.round(rating) ? "fill-gold text-gold" : "text-gold/50"}`}
          strokeWidth={1.5}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

/** Sample reviews always carry the "Sample review" badge and never claim to be verified (20.2 #12). */
export function ReviewCard({
  review,
  locale,
  labels,
  regionName,
}: {
  review: Review;
  locale: Locale;
  labels: { sampleBadge: string; stayed: string };
  regionName: (code: string) => string;
}) {
  return (
    <figure className="flex h-full flex-col gap-4 rounded-sm border border-gold/60 px-6 py-5">
      <div className="flex items-center justify-between gap-3">
        <Stars rating={review.rating} />
        {review.is_sample && (
          <span className="rounded-full border border-gold-light/70 px-2.5 py-0.5 text-[0.75rem] font-semibold text-gold-light">
            {labels.sampleBadge}
          </span>
        )}
      </div>
      <blockquote className="flex-1">
        <p className="font-display text-[1.25rem] italic leading-snug">&ldquo;{review.body}&rdquo;</p>
      </blockquote>
      <figcaption className="text-[0.9375rem] text-on-pine/85">
        <span className="font-semibold text-on-pine">{review.author_name}</span>, {regionName(review.country)}
        <span className="block text-[0.8125rem]">{fill(labels.stayed, { date: formatYearMonth(review.stayed_on, locale) })}</span>
      </figcaption>
    </figure>
  );
}
