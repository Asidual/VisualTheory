/**
 * Model of the derivatives lab: the composition y(t) = f(a·t + b) seen as two gears,
 *   inner gear  u = g(t) = a·t + b      (local derivative g′ = a)
 *   outer gear  y = f(u)                (local derivative f′(u))
 * with f = square or sigmoid. The same form covers the three scenarios:
 *   x²            f = square,  a = 1, b = 0, t = x
 *   σ(x)          f = sigmoid, a = 1, b = 0, t = x
 *   σ(w·x + b)    f = sigmoid, t = w, a = x (the input), b = bias  → derivative with respect to w.
 */

export type FnKind = 'square' | 'sigmoid';

export interface ChainParams {
  fn: FnKind;
  /** Point where the tangent touches the curve (x, or w in the last scenario). */
  t: number;
  /** Width of the secant (and size of the nudge sent through the gears). */
  h: number;
  /** Slope of the inner gear: g′ = a. */
  a: number;
  /** Offset of the inner gear. */
  b: number;
}

/** Logistic function written so that it never overflows for large |z|. */
export function sigmoid(z: number): number {
  return z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
}

export interface Outer {
  f(u: number): number;
  /** Derivative in closed form. */
  df(u: number): number;
}

export const outers: Record<FnKind, Outer> = {
  square: { f: (u) => u * u, df: (u) => 2 * u },
  sigmoid: {
    f: sigmoid,
    df: (u) => {
      const s = sigmoid(u);
      return s * (1 - s);
    },
  },
};

/** |slope| below this value counts as "flat": y barely reacts to a change of t. */
export const FLAT_SLOPE = 0.05;

export const inner = (p: ChainParams, t: number): number => p.a * t + p.b;

export const value = (p: ChainParams, t: number): number => outers[p.fn].f(inner(p, t));

/** Exact derivative dy/dt = f′(u)·g′ (the chain rule). */
export const derivative = (p: ChainParams, t: number = p.t): number => outers[p.fn].df(inner(p, t)) * p.a;

/** Slope of the secant through (t, y(t)) and (t + h, y(t + h)). */
export function secantSlope(p: ChainParams, t: number = p.t, h: number = p.h): number {
  if (h === 0) return derivative(p, t);
  return (value(p, t + h) - value(p, t)) / h;
}

export interface Gears {
  /** Position of the inner gear, u = g(t). */
  u: number;
  /** Local derivative of the inner gear, g′(t) = a. */
  gPrime: number;
  /** Local derivative of the outer gear, f′(u). */
  fPrime: number;
  /** The nudge sent in: dt = h. */
  dt: number;
  /** Nudge after the inner gear: du = g′·dt (exact, the inner gear is linear). */
  du: number;
  /** Linear prediction after the outer gear: dy = f′(u)·du. */
  dy: number;
  /** What y really did: y(t + h) − y(t). */
  dyActual: number;
  /** Product of the two local derivatives, f′(u)·g′ = dy/dt. */
  product: number;
}

export function gears(p: ChainParams): Gears {
  const u = inner(p, p.t);
  const gPrime = p.a;
  const fPrime = outers[p.fn].df(u);
  const du = gPrime * p.h;
  return {
    u,
    gPrime,
    fPrime,
    dt: p.h,
    du,
    dy: fPrime * du,
    dyActual: value(p, p.t + p.h) - value(p, p.t),
    product: fPrime * gPrime,
  };
}

export const isFlat = (slope: number): boolean => Math.abs(slope) < FLAT_SLOPE;

export function sampleCurve(p: ChainParams, domain: readonly [number, number], n = 161): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = domain[0] + ((domain[1] - domain[0]) * i) / (n - 1);
    points.push([t, value(p, t)]);
  }
  return points;
}

/** Y range that shows a sampled curve with a margin; never degenerate (flat curve) or non-finite. */
export function yDomainOf(points: readonly (readonly [number, number])[]): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [, y] of points) {
    if (!Number.isFinite(y)) continue;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
  const span = Math.max(hi - lo, 0.5);
  const mid = (hi + lo) / 2;
  return [mid - span * 0.56, mid + span * 0.56];
}
