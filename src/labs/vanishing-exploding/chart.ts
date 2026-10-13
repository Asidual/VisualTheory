/** Helpers of the log-scale bar chart: domain in whole decades, ticks, y coordinates. Pure, no DOM. */

export interface LogDomain {
  /** Exponent of the bottom of the axis (10^lo). */
  lo: number;
  /** Exponent of the top of the axis (10^hi). */
  hi: number;
}

const TINY = 1e-300;

/** Smallest range of whole decades that holds every positive finite value, at least `minDecades` tall. */
export function logDomain(values: readonly number[], minDecades = 3): LogDomain {
  const exponents = values.filter((v) => Number.isFinite(v) && v > 0).map((v) => Math.log10(Math.max(v, TINY)));
  if (exponents.length === 0) return { lo: -1, hi: minDecades - 1 };
  // Start a little below the smallest value so that its bar is never flat.
  let lo = Math.floor(Math.min(...exponents) - 0.3);
  let hi = Math.ceil(Math.max(...exponents) + 0.05);
  while (hi - lo < minDecades) {
    if (hi - lo < minDecades) hi += 1;
    if (hi - lo < minDecades) lo -= 1;
  }
  return { lo, hi };
}

/** y coordinate of `value` on a log axis drawn from `top` (10^hi) down to `top + height` (10^lo). Always finite. */
export function logY(value: number, domain: LogDomain, top: number, height: number): number {
  const span = domain.hi - domain.lo;
  const exponent = Number.isFinite(value) && value > 0 ? Math.log10(Math.max(value, TINY)) : domain.lo;
  const fraction = Math.min(1, Math.max(0, (exponent - domain.lo) / span));
  return top + height * (1 - fraction);
}

/** Exponents that get a tick: every decade when there are few, every 2nd, 3rd... when there are many (at most ~maxTicks). */
export function tickExponents(domain: LogDomain, maxTicks = 8): number[] {
  const span = domain.hi - domain.lo;
  const step = Math.max(1, Math.ceil(span / maxTicks));
  const ticks: number[] = [];
  for (let e = domain.lo; e <= domain.hi; e += step) ticks.push(e);
  return ticks;
}

/** Layers that get a number under the axis: all when there are few, otherwise 1 and the multiples of 5, plus the last. */
export function labelledLayers(depth: number): number[] {
  const all = Array.from({ length: depth }, (_, i) => i + 1);
  if (depth <= 12) return all;
  return all.filter((l) => l === 1 || l % 5 === 0 || l === depth).filter((l) => l === depth || depth - l >= 3);
}

/** Exponent of a tick label, drawn as a raised tspan: the mono font has no ⁰ or ⁴–⁹, so 10⁰ would look like 10°. */
export function exponentText(exponent: number): string {
  const n = Math.round(exponent);
  return n < 0 ? `−${-n}` : String(n);
}
