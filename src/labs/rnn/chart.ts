/** Helpers of the RNN lab charts: log axis in whole decades, diverging-colour weights and sparse time labels. Pure, no DOM. */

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
  // (+ 0 turns a possible -0 into 0)
  let lo = Math.floor(Math.min(...exponents) - 0.05) + 0;
  let hi = Math.ceil(Math.max(...exponents) + 0.05) + 0;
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

/** Exponents that get a tick: every decade when there are few, every 2nd, 3rd… when there are many (at most ~maxTicks). */
export function tickExponents(domain: LogDomain, maxTicks = 6): number[] {
  const span = domain.hi - domain.lo;
  const step = Math.max(1, Math.ceil(span / maxTicks));
  const ticks: number[] = [];
  for (let e = domain.lo; e <= domain.hi; e += step) ticks.push(e);
  return ticks;
}

/** Exponent of a tick label, drawn as a raised tspan: the mono font has no ⁰ or ⁴–⁹, so 10⁰ would look like 10°. */
export function exponentText(exponent: number): string {
  const n = Math.round(exponent);
  return n < 0 ? `−${-n}` : String(n);
}

/** Time steps 0, stride, 2·stride… that get a number under the axis (every step when stride is 1). */
export function labelledSteps(steps: number, stride = 1): number[] {
  const every = Math.max(1, Math.floor(stride));
  return Array.from({ length: steps + 1 }, (_, t) => t).filter((t) => t % every === 0);
}

/** Label stride (1, 2, 5, 10, …) so that numbers `labelWidth` px wide do not touch in columns `pitch` px apart. */
export function labelStride(pitch: number, labelWidth = 20): number {
  if (!(pitch > 0)) return 5;
  const needed = Math.ceil(labelWidth / pitch);
  const nice = [1, 2, 5, 10, 20];
  return nice.find((n) => n >= needed) ?? 20;
}

export interface CellColour {
  /** 'pos' → orange (--path), 'neg' → blue (--start). */
  sign: 'pos' | 'neg';
  /** Strength in [0, 1] (the CSS caps the visible mix, so that text on top stays readable). */
  amount: number;
}

/** Diverging colour of a value that lives in [−scale, scale]; values outside are clamped, non-finite ones are 0. */
export function cellColour(value: number, scale = 1): CellColour {
  const v = Number.isFinite(value) ? value / scale : 0;
  // Rounded: Node and the browser can differ in the last digit of Math results, and the value ends up in a style
  // attribute (a hydration mismatch). Three decimals are far below what a color can show.
  return { sign: v < 0 ? 'neg' : 'pos', amount: Math.round(Math.min(1, Math.abs(v)) * 1000) / 1000 };
}
