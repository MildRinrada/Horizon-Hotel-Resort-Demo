import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { Media } from "@/lib/api";

/**
 * Renders a licensed photo, or an honest placeholder while none exists yet.
 * Rule 31: photos are never cropped out of the AI mockups.
 */
export function MediaFrame({
  media,
  ratio = "4 / 3",
  sizes = "(min-width: 1024px) 33vw, 100vw",
  priority = false,
  placeholderLabel,
  tone = "light",
  position,
  className = "",
}: {
  media?: Media | null;
  ratio?: string;
  sizes?: string;
  priority?: boolean;
  placeholderLabel: string;
  /** placeholder colouring: "dark" inside the pine bands */
  tone?: "light" | "dark";
  /** CSS object-position for the photo, when a wide crop must keep a lower or side part in view */
  position?: string;
  className?: string;
}) {
  // "auto": the parent sets the size (gallery rows, offer band)
  const style = ratio === "auto" ? undefined : { aspectRatio: ratio };
  if (media?.url) {
    return (
      <div className={`relative overflow-hidden ${className}`} style={style}>
        <Image
          src={media.url}
          alt={media.alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover"
          style={position ? { objectPosition: position } : undefined}
        />
      </div>
    );
  }
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${
        tone === "dark" ? "bg-pine-700 text-on-pine/80" : "bg-gradient-to-br from-line to-card-cream text-ink-soft"
      } ${className}`}
      style={style}
      role="img"
      aria-label={media?.alt ?? placeholderLabel}
    >
      <div className="pointer-events-none absolute inset-2 border border-gold/60" aria-hidden="true" />
      <div className="flex max-w-[80%] flex-col items-center gap-2 text-center" aria-hidden="true">
        <ImageIcon className={`size-6 ${tone === "dark" ? "text-gold-light" : "text-gold-ink"}`} strokeWidth={1.5} />
        {media?.alt && <span className="font-display text-base italic leading-snug">{media.alt}</span>}
        <span className="caps text-[0.625rem]">{placeholderLabel}</span>
      </div>
    </div>
  );
}
