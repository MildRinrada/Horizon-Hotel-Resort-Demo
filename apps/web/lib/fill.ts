/** Fill "{name}"-style placeholders. Unknown keys are left visible so they get noticed. Safe in client code. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Pick the singular or plural template ("{n} night" / "{n} nights") and fill it. */
export function plural(n: number, one: string, many: string): string {
  return fill(n === 1 ? one : many, { n });
}
