/** Helpers of the per-layer line chart: log domain in whole decades, ticks, coordinates. Pure, no DOM. */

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
  let lo = Math.floor(Math.min(...exponents) - 0.1);
  let hi = Math.ceil(Math.max(...exponents) + 0.1);
  while (hi - lo < minDecades) {
    hi += 1;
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

/** x coordinate of `value` when `min` sits at `left` and `max` at `right` (the middle when min = max). Always finite. */
export function scaleX(value: number, min: number, max: number, left: number, right: number): number {
  if (!(max > min) || !Number.isFinite(value)) return (left + right) / 2;
  return left + ((value - min) / (max - min)) * (right - left);
}

/** Exponents that get a tick: every decade when there are few, every 2nd, 3rd... when there are many (at most ~maxTicks). */
export function tickExponents(domain: LogDomain, maxTicks = 7): number[] {
  const span = domain.hi - domain.lo;
  const step = Math.max(1, Math.ceil(span / maxTicks));
  const ticks: number[] = [];
  for (let e = domain.lo; e <= domain.hi; e += step) ticks.push(e);
  return ticks;
}

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '-': '⁻',
};

/** "10⁻¹⁸" for exponent −18. */
export function powerOfTen(exponent: number): string {
  return `10${String(Math.round(exponent))
    .split('')
    .map((ch) => SUPERSCRIPTS[ch] ?? ch)
    .join('')}`;
}

/** The exponent of a power of ten as plain digits (with a real minus sign), to be drawn small and raised: "−18" for −18. */
export function exponentText(exponent: number): string {
  const n = Math.round(exponent);
  return n < 0 ? `−${-n}` : String(n);
}

/** Layers that get a number under the axis: all when there are few, otherwise 1, the multiples of 5 or 10, and the last. */
export function labelledLayers(depth: number): number[] {
  const all = Array.from({ length: depth }, (_, i) => i + 1);
  if (depth <= 10) return all;
  const every = depth <= 30 ? 5 : 10;
  return all.filter((l) => l === 1 || l % every === 0 || l === depth).filter((l) => l === depth || depth - l >= Math.ceil(every / 2));
}

/** Polyline path through (x, y) points, skipping non-finite ones. */
export function linePath(points: readonly (readonly [number, number])[]): string {
  let d = '';
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    d += `${d === '' ? 'M' : 'L'}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  }
  return d;
}
