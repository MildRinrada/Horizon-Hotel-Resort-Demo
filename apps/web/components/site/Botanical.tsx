/**
 * Soft palm-frond shadow cast on the paper, the botanical mood of the mockup.
 * Original vector drawn in code (rule 31: nothing is cut out of the mockups); purely decorative.
 */

/** Quadratic Bezier point. */
function q(t: number, a: number[], c: number[], b: number[]) {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

function buildFrond() {
  const a = [10, 390];
  const c = [150, 160];
  const b = [390, 40];
  const parts: string[] = [];
  const steps = 26;
  for (let i = 2; i < steps; i++) {
    const t = i / steps;
    const [x, y] = q(t, a, c, b);
    const [nx, ny] = q(Math.min(1, t + 0.01), a, c, b);
    const ang = Math.atan2(ny - y, nx - x);
    const len = 150 * Math.sin(Math.PI * Math.min(0.92, t + 0.08)) + 18;
    for (const side of [1, -1]) {
      const dir = ang + side * 0.95; // leaflets sweep forward
      const ex = x + Math.cos(dir) * len;
      const ey = y + Math.sin(dir) * len;
      const w = 7 + 6 * (1 - t);
      const px = Math.cos(dir + Math.PI / 2) * w;
      const py = Math.sin(dir + Math.PI / 2) * w;
      const mx = (x + ex) / 2;
      const my = (y + ey) / 2;
      parts.push(
        `M${x.toFixed(1)} ${y.toFixed(1)}Q${(mx + px).toFixed(1)} ${(my + py).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}Q${(mx - px * 0.4).toFixed(1)} ${(my - py * 0.4).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`,
      );
    }
  }
  return parts.join("");
}

const FROND = buildFrond();

export function LeafShadow({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 400 420"
      aria-hidden="true"
      focusable="false"
      className={`pointer-events-none absolute text-pine ${className}`}
      style={{ transform: flip ? "scaleX(-1)" : undefined, filter: "blur(3px)" }}
    >
      <path d="M10 390Q150 160 390 40" fill="none" stroke="currentColor" strokeWidth="4" />
      <path d={FROND} fill="currentColor" />
    </svg>
  );
}
