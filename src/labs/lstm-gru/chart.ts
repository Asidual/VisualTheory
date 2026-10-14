/** Helpers of the log-scale line chart and of the cell diagram: coordinates, ticks, paths. Pure, no DOM. */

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

/** The exponent of a power of ten as plain digits (with a real minus sign), to be drawn small and raised: "−18" for −18. */
export function exponentText(exponent: number): string {
  const n = Math.round(exponent);
  return n < 0 ? `−${-n}` : String(n);
}

/** Steps that get a number under the time axis: 1, then the multiples of 5 (or of 1 when the sequence is short), and the last. */
export function timeTicks(T: number): number[] {
  const every = T <= 10 ? 1 : 5;
  const ticks = Array.from({ length: T }, (_, i) => i + 1).filter((t) => t === 1 || t % every === 0 || t === T);
  return ticks.filter((t) => t === T || T - t >= Math.ceil(every / 2));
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

/** A finite number, or `fallback`: a last guard so that nothing non-finite reaches an SVG attribute. */
export function finite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

/** Radius of the open part of a valve whose opening is `g` (0..1): the open area is proportional to g. */
export function apertureRadius(g: number, outer: number): number {
  const clamped = Math.min(1, Math.max(0, finite(g)));
  return outer * Math.sqrt(clamped);
}

/** Stroke width of a pipe that carries `value`: 2 px for nothing, 8 px for |value| >= 1. */
export function pipeWidth(value: number): number {
  return 2 + 6 * Math.min(1, Math.abs(finite(value)));
}
