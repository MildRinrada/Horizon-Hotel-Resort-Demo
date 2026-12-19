import { Check } from "lucide-react";
import type { Dict } from "@/lib/i18n";

const KEYS = ["room", "extras", "details", "payment"] as const;

/** The four booking steps of [D-SELECT]: numbered circles joined by a thin gold line. */
export function Steps({ current, t }: { current: 1 | 2 | 3 | 4; t: Dict["booking"]["steps"] }) {
  return (
    <nav aria-label={t.label}>
      <ol className="flex items-start">
        {KEYS.map((k, i) => {
          const n = i + 1;
          const done = n < current;
          const now = n === current;
          return (
            <li key={k} className="relative flex flex-1 flex-col items-center gap-2 text-center" aria-current={now ? "step" : undefined}>
              {i > 0 && (
                <span
                  className={`absolute top-[17px] right-1/2 h-px w-full ${n <= current ? "bg-gold" : "bg-line-strong"}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative z-[1] inline-flex size-9 items-center justify-center rounded-full border text-sm font-semibold ${
                  now
                    ? "border-pine bg-pine text-on-pine"
                    : done
                      ? "border-gold bg-gold text-on-gold"
                      : "border-line-strong bg-paper text-ink-soft"
                }`}
              >
                {done ? <Check className="size-4" strokeWidth={2.2} aria-hidden="true" /> : n}
              </span>
              <span className={`caps text-[0.75rem] leading-tight ${now ? "font-semibold text-ink" : "text-ink-soft"}`}>
                {t[k]}
                <span className="sr-only">{now ? ` (${t.current})` : done ? ` (${t.done})` : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
