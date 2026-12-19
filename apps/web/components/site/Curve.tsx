/**
 * The pine sweep with a thin gold line that bites into a photo's right edge (offer pages).
 * Place it absolutely over the seam between the photo and a pine panel; it hides below md.
 */
export function CurveEdge({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none absolute inset-y-0 hidden h-full md:block ${className}`}
    >
      <path d="M100 0 L72 0 C 48 22, 40 62, 0 100 L100 100 Z" className="fill-pine" />
      <path d="M72 0 C 48 22, 40 62, 0 100" fill="none" className="stroke-gold" strokeWidth="1.25" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
