"use client";

import { useState } from "react";
import { Check, RotateCw } from "lucide-react";
import type { Locale } from "@/lib/hotel";

/** Retries a failed channel push through the same-origin proxy (show mode: the outcome is not saved). */
export function RetryButton({ jobId, locale, label, done }: { jobId: string; locale: Locale; label: string; done: string }) {
  const [state, setState] = useState<"idle" | "busy" | "ok" | "error">("idle");
  if (state === "ok") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ok" role="status">
        <Check className="size-4" aria-hidden="true" /> {done}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="btn btn-sm btn-gold"
      disabled={state === "busy"}
      onClick={async () => {
        setState("busy");
        const res = await fetch(`/api/admin/admin/channel/sync-jobs/${encodeURIComponent(jobId)}/retry?lang=${locale}`, { method: "POST" });
        setState(res.ok ? "ok" : "error");
      }}
    >
      <RotateCw className={`size-4 ${state === "busy" ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
      {label}
    </button>
  );
}
