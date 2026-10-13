import type { Domain } from '../../components/lab-kit/grid';

export type Vec2 = readonly [number, number];
export type DatasetId = 'and' | 'orNoisy' | 'xor';

/** A labelled point: `y` is the class (0 or 1), the same convention as the lesson. */
export interface Sample {
  x: Vec2;
  y: 0 | 1;
}

/** The three numbers that define a perceptron on the plane: ŷ = [w₁x₁ + w₂x₂ + b ≥ 0]. */
export interface Params {
  w1: number;
  w2: number;
  b: number;
}

export interface Dataset {
  id: DatasetId;
  /** True when some line separates the two classes. */
  separable: boolean;
  samples: Sample[];
}

export const DOMAIN: Domain = { x: [-0.5, 1.5], y: [-0.5, 1.5] };

const corner = (x1: 0 | 1, x2: 0 | 1, y: 0 | 1): Sample => ({ x: [x1, x2], y });

export const datasets: Record<DatasetId, Dataset> = {
  // y = x1 AND x2: only the corner (1, 1) is positive.
  and: {
    id: 'and',
    separable: true,
    samples: [corner(0, 0, 0), corner(0, 1, 0), corner(1, 0, 0), corner(1, 1, 1)],
  },
  // y = x1 OR x2 with hand-placed jitter around the corners: separable by x1 + x2 = 0.55 with a margin.
  orNoisy: {
    id: 'orNoisy',
    separable: true,
    samples: [
      { x: [0.05, 0.1], y: 0 },
      { x: [-0.15, 0.2], y: 0 },
      { x: [0.2, -0.1], y: 0 },
      { x: [0.15, 0.2], y: 0 },
      { x: [-0.1, 0.95], y: 1 },
      { x: [0.15, 0.85], y: 1 },
      { x: [0.1, 1.15], y: 1 },
      { x: [1.1, 0.1], y: 1 },
      { x: [0.9, -0.05], y: 1 },
      { x: [0.95, 0.2], y: 1 },
      { x: [0.9, 1.1], y: 1 },
      { x: [1.15, 0.9], y: 1 },
    ],
  },
  // y = x1 XOR x2: the positive corners are on one diagonal, the negative ones on the other.
  xor: {
    id: 'xor',
    separable: false,
    samples: [corner(0, 0, 0), corner(0, 1, 1), corner(1, 0, 1), corner(1, 1, 0)],
  },
};

/** Pre-activation z = w₁x₁ + w₂x₂ + b (positive on the side the weight vector points to). */
export function preactivation(p: Params, x: Vec2): number {
  return p.w1 * x[0] + p.w2 * x[1] + p.b;
}

/** Points closer than this to the boundary count as lying on it, i.e. on the positive side (absorbs float rounding). */
export const TIE = 1e-9;

/** Step activation: 1 when z ≥ 0, otherwise 0. */
export function predict(p: Params, x: Vec2): 0 | 1 {
  return preactivation(p, x) >= -TIE ? 1 : 0;
}

/** Indices of the samples the perceptron gets wrong. */
export function misclassified(p: Params, samples: readonly Sample[]): number[] {
  const wrong: number[] = [];
  samples.forEach((s, i) => {
    if (predict(p, s.x) !== s.y) wrong.push(i);
  });
  return wrong;
}

export function accuracy(p: Params, samples: readonly Sample[]): number {
  if (samples.length === 0) return 1;
  return (samples.length - misclassified(p, samples).length) / samples.length;
}

/** Perceptron rule on one sample: w ← w + η (y − ŷ) x, b ← b + η (y − ŷ). A correct sample changes nothing. */
export function updateOn(p: Params, sample: Sample, eta: number): Params {
  const error = sample.y - predict(p, sample.x);
  if (error === 0) return p;
  return { w1: p.w1 + eta * error * sample.x[0], w2: p.w2 + eta * error * sample.x[1], b: p.b + eta * error };
}

export interface TrainStepResult {
  params: Params;
  /** Index of the sample used for the update, or null when nothing is misclassified. */
  updated: number | null;
  /** Where the next scan starts: just after the sample that was used. */
  cursor: number;
}

/**
 * One step of the perceptron algorithm: scan the samples cyclically from `cursor`, and apply the rule to the
 * first misclassified one. Deterministic, so a run can be replayed and tested.
 */
export function trainStep(p: Params, samples: readonly Sample[], eta: number, cursor = 0): TrainStepResult {
  const n = samples.length;
  for (let k = 0; k < n; k++) {
    const i = (cursor + k) % n;
    if (predict(p, samples[i].x) !== samples[i].y) {
      return { params: updateOn(p, samples[i], eta), updated: i, cursor: (i + 1) % n };
    }
  }
  return { params: p, updated: null, cursor };
}

export interface TrainRun {
  /** states[0] is the start, states[k] the weights after k updates. */
  states: Params[];
  /** Sample used by each update (same length as states minus one). */
  used: number[];
  converged: boolean;
  updates: number;
}

/** Repeats `trainStep` until nothing is misclassified or `maxUpdates` updates were made. */
export function train(start: Params, samples: readonly Sample[], eta: number, maxUpdates = 1000, cursor = 0): TrainRun {
  const states: Params[] = [start];
  const used: number[] = [];
  let p = start;
  let c = cursor;
  while (used.length < maxUpdates) {
    const r = trainStep(p, samples, eta, c);
    if (r.updated === null) return { states, used, converged: true, updates: used.length };
    p = r.params;
    c = r.cursor;
    states.push(p);
    used.push(r.updated);
  }
  return { states, used, converged: misclassified(p, samples).length === 0, updates: used.length };
}

/** Best accuracy reached by any state of a run. */
export function bestAccuracy(run: TrainRun, samples: readonly Sample[]): number {
  return Math.max(...run.states.map((s) => accuracy(s, samples)));
}

/**
 * The decision boundary w₁x₁ + w₂x₂ + b = 0 clipped to the domain box, as two end points.
 * Null when w = 0 (no line) or when the line misses the box.
 */
export function decisionLine(p: Params, d: Domain): [Vec2, Vec2] | null {
  if (p.w1 === 0 && p.w2 === 0) return null;
  const hits: Vec2[] = [];
  const add = (x: number, y: number) => {
    if (x >= d.x[0] - 1e-9 && x <= d.x[1] + 1e-9 && y >= d.y[0] - 1e-9 && y <= d.y[1] + 1e-9) {
      if (!hits.some((h) => Math.hypot(h[0] - x, h[1] - y) < 1e-9)) hits.push([x, y]);
    }
  };
  if (p.w2 !== 0) {
    for (const x of d.x) add(x, -(p.w1 * x + p.b) / p.w2);
  }
  if (p.w1 !== 0) {
    for (const y of d.y) add(-(p.w2 * y + p.b) / p.w1, y);
  }
  return hits.length >= 2 ? [hits[0], hits[1]] : null;
}

/** Signed distance of a point from the boundary (positive on the side where ŷ = 1). Null when w = 0. */
export function signedDistance(p: Params, x: Vec2): number | null {
  const n = Math.hypot(p.w1, p.w2);
  return n === 0 ? null : preactivation(p, x) / n;
}

/**
 * Novikoff's bound on the number of updates, (R/γ)², for a separator `star` (the bias is treated as a weight on a
 * constant input 1). R is the largest norm of (x₁, x₂, 1) and γ the smallest signed margin of the normalised
 * separator. Returns null when `star` does not separate the data with a strictly positive margin.
 */
export function novikoffBound(samples: readonly Sample[], star: Params): number | null {
  const norm = Math.hypot(star.w1, star.w2, star.b);
  if (norm === 0) return null;
  let gamma = Infinity;
  let r = 0;
  for (const s of samples) {
    const sign = s.y === 1 ? 1 : -1;
    gamma = Math.min(gamma, (sign * preactivation(star, s.x)) / norm);
    r = Math.max(r, Math.hypot(s.x[0], s.x[1], 1));
  }
  return gamma > 0 ? (r / gamma) ** 2 : null;
}

/** Highest accuracy over a regular grid of (w₁, w₂, b); a numerical companion to the XOR impossibility proof. */
export function bestAccuracyOnGrid(samples: readonly Sample[], range = 3, step = 0.25): number {
  let best = 0;
  const n = Math.round(range / step);
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      for (let k = -n; k <= n; k++) {
        best = Math.max(best, accuracy({ w1: i * step, w2: j * step, b: k * step }, samples));
      }
    }
  }
  return best;
}

/** Moves the boundary parallel to itself so that it passes through the point (x, y): b = −(w₁x + w₂y). */
export function biasThrough(p: Params, x: number, y: number): Params {
  return { ...p, b: -(p.w1 * x + p.w2 * y) };
}

/**
 * The part of the domain box where ŷ = 1 (z ≥ 0), as a convex polygon (Sutherland–Hodgman clipping of the box).
 * Empty when the whole box is on the negative side; the whole box when w = 0 and b ≥ 0.
 */
export function positiveRegion(p: Params, d: Domain): Vec2[] {
  const box: Vec2[] = [
    [d.x[0], d.y[0]],
    [d.x[1], d.y[0]],
    [d.x[1], d.y[1]],
    [d.x[0], d.y[1]],
  ];
  const inside = (v: Vec2) => preactivation(p, v) >= -TIE;
  const out: Vec2[] = [];
  for (let i = 0; i < box.length; i++) {
    const a = box[i];
    const c = box[(i + 1) % box.length];
    const za = preactivation(p, a);
    const zc = preactivation(p, c);
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(c)) {
      const k = za / (za - zc);
      out.push([a[0] + k * (c[0] - a[0]), a[1] + k * (c[1] - a[1])]);
    }
  }
  return out;
}
