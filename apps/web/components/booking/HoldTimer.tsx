"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

/**
 * Time left on a hold or a payment window. The deadline itself is printed by the server in hotel time;
 * this only counts down, and asks the page to refresh once the time is up so the server shows the outcome.
 */
export function HoldTimer({ expiresAt, text, leftTemplate }: { expiresAt: string; text: string; leftTemplate: string }) {
  const end = new Date(expiresAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    let id = 0;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      if (t >= end) {
        window.clearInterval(id);
        window.location.reload();
      }
    };
    const first = window.setTimeout(tick, 0); // the server render shows no count, so it never mismatches
    id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [end]);
  const left = now === null ? null : Math.max(0, Math.round((end - now) / 1000));
  const low = left !== null && left < 180;
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border px-4 py-3 ${low ? "border-warn/40 bg-warn-bg text-warn" : "border-gold/40 bg-card-cream text-ink"}`}>
      <Clock className="size-5 shrink-0 text-gold-ink" strokeWidth={1.5} aria-hidden="true" />
      <span>{text}</span>
      {left !== null && (
        // announced politely once a minute at most: screen readers should not read every second
        <span className="num ml-auto font-semibold" aria-live={left % 60 === 0 ? "polite" : "off"}>
          {leftTemplate.replace("{m}", String(Math.floor(left / 60))).replace("{s}", String(left % 60).padStart(2, "0"))}
        </span>
      )}
    </p>
  );
}
