import type { WarpLayer } from './data.schema';

export type Vec2 = readonly [number, number];
export type Layers = readonly WarpLayer[];

/**
 * The network is x → (affine → tanh) × H → affine → logit, with 2 units in every hidden layer, so that the
 * representation after each step is a point of the plane. A "stage" is one step of this chain:
 *   stage 0           the input x
 *   stage 2l − 1      the affine part of hidden layer l:  z = W h + b
 *   stage 2l          its activation:                      h = tanh(z)    (or z itself when `linear` is on)
 * so there are 2H + 1 stages for H hidden layers. A fractional stage interpolates linearly between two stages.
 */
export function hiddenLayerCount(layers: Layers): number {
  return layers.length - 1;
}

export function stageCount(layers: Layers): number {
  return 2 * hiddenLayerCount(layers);
}

function affine(layer: WarpLayer, v: readonly number[]): number[] {
  return layer.W.map((row, j) => row.reduce((sum, w, k) => sum + w * v[k], layer.b[j]));
}

/** The point at every stage 0 … 2H. With `linear`, tanh is replaced by the identity (the weights are not retrained). */
export function stages(layers: Layers, p: Vec2, linear = false): Vec2[] {
  const out: Vec2[] = [p];
  let h: number[] = [p[0], p[1]];
  for (let l = 0; l < hiddenLayerCount(layers); l++) {
    const z = affine(layers[l], h);
    out.push([z[0], z[1]]);
    h = linear ? z : z.map(Math.tanh);
    out.push([h[0], h[1]]);
  }
  return out;
}

/** Position of the point at the (possibly fractional) stage t, between 0 and 2H. */
export function mapPoint(layers: Layers, p: Vec2, t: number, linear = false): Vec2 {
  const all = stages(layers, p, linear);
  const clamped = Math.min(Math.max(t, 0), all.length - 1);
  const s = Math.min(Math.floor(clamped), all.length - 2);
  const f = clamped - s;
  const a = all[s];
  const b = all[s + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Output logit (before the sigmoid) for an input point. */
export function logit(layers: Layers, p: Vec2, linear = false): number {
  const last = stages(layers, p, linear)[stageCount(layers)];
  const out = affine(layers[layers.length - 1], last);
  return out[0];
}

/** P(class 1) = sigmoid(logit). */
export function probability(layers: Layers, p: Vec2, linear = false): number {
  const z = logit(layers, p, linear);
  return z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
}

export interface LabelledPoint {
  x: number;
  y: number;
  label: 0 | 1;
}

/** Fraction of points whose class matches the sign of the logit. */
export function accuracyOf(layers: Layers, points: readonly LabelledPoint[], linear = false): number {
  if (points.length === 0) return 1;
  let correct = 0;
  for (const p of points) {
    if (logit(layers, [p.x, p.y], linear) > 0 === (p.label === 1)) correct++;
  }
  return correct / points.length;
}

/**
 * Matrix W and vector b such that, with identity activations, the whole chain up to the last hidden layer is
 * h = W x + b. It is the product of the layer matrices: depth without non-linearity collapses to one layer.
 */
export function collapseLinear(layers: Layers): { W: number[][]; b: number[] } {
  const hidden = layers.slice(0, -1);
  let W = [
    [1, 0],
    [0, 1],
  ];
  let b = [0, 0];
  for (const layer of hidden) {
    W = layer.W.map((row) => [0, 1].map((c) => row.reduce((s, w, k) => s + w * W[k][c], 0)));
    b = affine(layer, b);
  }
  return { W, b };
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* The grid                                                                                                             */
/* ------------------------------------------------------------------------------------------------------------------ */

export interface GridLine {
  /** 'x' lines have a constant x (vertical in the input plane), 'y' lines a constant y. */
  axis: 'x' | 'y';
  /** The constant coordinate. */
  value: number;
  /** True for the two coordinate axes x = 0 and y = 0, drawn in a different style. */
  isAxis: boolean;
  points: Vec2[];
}

/** (lines + 1) vertical and (lines + 1) horizontal grid lines covering [−domain, domain]², each with `samples` points. */
export function gridLines(domain: number, lines = 12, samples = 40): GridLine[] {
  const result: GridLine[] = [];
  for (const axis of ['x', 'y'] as const) {
    for (let i = 0; i <= lines; i++) {
      const raw = -domain + (2 * domain * i) / lines;
      const value = Math.abs(raw) < 1e-9 ? 0 : raw;
      const points: Vec2[] = [];
      for (let k = 0; k < samples; k++) {
        const u = -domain + (2 * domain * k) / (samples - 1);
        points.push(axis === 'x' ? [value, u] : [u, value]);
      }
      result.push({ axis, value, isAxis: Math.abs(value) < 1e-9, points });
    }
  }
  return result;
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* The decision boundary                                                                                                */
/* ------------------------------------------------------------------------------------------------------------------ */

export type Segment = readonly [Vec2, Vec2];

/**
 * Marching squares: the segments of the curve f = 0 for values of f on an (n + 1) × (n + 1) grid of points over
 * [−domain, domain]², stored row by row (index j · (n + 1) + i, x grows with i, y with j).
 * With `f` (the function the values come from) every crossing point is refined by bisection along its cell edge. Linear
 * interpolation alone is wrong where f changes a lot inside one cell, and once the end points are carried through
 * the network a small error in f becomes a large error in position.
 */
export function zeroContour(
  values: readonly number[],
  n: number,
  domain: number,
  f?: (x: number, y: number) => number,
): Segment[] {
  const step = (2 * domain) / n;
  const coord = (i: number) => -domain + i * step;
  const at = (i: number, j: number) => values[j * (n + 1) + i];
  const segments: Segment[] = [];
  const cross = (x0: number, y0: number, v0: number, x1: number, y1: number, v1: number): Vec2 => {
    if (f) {
      let lo = 0;
      let hi = 1;
      const positive = v0 > 0;
      for (let it = 0; it < 30; it++) {
        const mid = (lo + hi) / 2;
        if (f(x0 + (x1 - x0) * mid, y0 + (y1 - y0) * mid) > 0 === positive) lo = mid;
        else hi = mid;
      }
      const k = (lo + hi) / 2;
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
    const k = v0 / (v0 - v1);
    return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x0 = coord(i);
      const x1 = coord(i + 1);
      const y0 = coord(j);
      const y1 = coord(j + 1);
      const v00 = at(i, j);
      const v10 = at(i + 1, j);
      const v11 = at(i + 1, j + 1);
      const v01 = at(i, j + 1);
      const pts: Vec2[] = [];
      if (v00 > 0 !== v10 > 0) pts.push(cross(x0, y0, v00, x1, y0, v10)); // bottom edge
      if (v10 > 0 !== v11 > 0) pts.push(cross(x1, y0, v10, x1, y1, v11)); // right edge
      if (v01 > 0 !== v11 > 0) pts.push(cross(x0, y1, v01, x1, y1, v11)); // top edge
      if (v00 > 0 !== v01 > 0) pts.push(cross(x0, y0, v00, x0, y1, v01)); // left edge
      if (pts.length === 2) segments.push([pts[0], pts[1]]);
      else if (pts.length === 4) {
        // Saddle cell (the corners alternate in sign). If the centre has the sign of the 00 and 11 corners, those two are
        // joined through the middle and the boundary cuts off the corners 10 and 01; otherwise it cuts off 00 and 11.
        const centre = (v00 + v10 + v11 + v01) / 4;
        if (centre > 0 === v00 > 0) {
          segments.push([pts[0], pts[1]], [pts[2], pts[3]]);
        } else {
          segments.push([pts[0], pts[3]], [pts[1], pts[2]]);
        }
      }
    }
  }
  return segments;
}

/**
 * The decision boundary logit = 0 in the input plane, on a resolution × resolution grid over [−domain, domain]².
 * Mapping the segment end points through `mapPoint` draws the boundary at any stage.
 */
export function boundarySegments(layers: Layers, domain: number, resolution = 72, linear = false): Segment[] {
  const n = resolution;
  const step = (2 * domain) / n;
  const values: number[] = new Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) values[j * (n + 1) + i] = logit(layers, [-domain + i * step, -domain + j * step], linear);
  }
  return zeroContour(values, n, domain, (x, y) => logit(layers, [x, y], linear));
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Separability                                                                                                         */
/* ------------------------------------------------------------------------------------------------------------------ */

/**
 * The best accuracy that ANY straight line can reach on a set of labelled points: sweep the direction of the normal and,
 * for each direction, every threshold between consecutive projections, with both polarities.
 */
export function bestLineAccuracy(points: readonly { p: Vec2; label: 0 | 1 }[], angles = 180): number {
  const n = points.length;
  if (n === 0) return 1;
  let best = 0;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let a = 0; a < angles; a++) {
    const theta = (Math.PI * a) / angles;
    const dx = Math.cos(theta);
    const dy = Math.sin(theta);
    const proj = points.map(({ p }) => p[0] * dx + p[1] * dy);
    order.sort((i, j) => proj[i] - proj[j]);
    let positivesTotal = 0;
    for (const { label } of points) positivesTotal += label;
    // threshold after k points: the first k are predicted 0, the others 1
    let negativesBefore = 0;
    let positivesBefore = 0;
    let bestHere = positivesTotal; // k = 0
    for (let k = 1; k <= n; k++) {
      const point = points[order[k - 1]];
      if (point.label === 1) positivesBefore++;
      else negativesBefore++;
      const correct = negativesBefore + (positivesTotal - positivesBefore);
      // both polarities: `correct` for "high side = 1", n − correct for "high side = 0"
      bestHere = Math.max(bestHere, correct, n - correct);
    }
    bestHere = Math.max(bestHere, n - positivesTotal);
    best = Math.max(best, bestHere);
  }
  return best / n;
}

/**
 * The straight line w·h + b = 0 of the output neuron, in the plane of the last hidden layer, clipped to the square
 * [cx − half, cx + half] × [cy − half, cy + half]. Returns null when it does not cross the square (or w = 0).
 */
export function readoutLine(layers: Layers, view: { cx: number; cy: number; half: number }): Segment | null {
  const out = layers[layers.length - 1];
  const [w0, w1] = out.W[0];
  const c = out.b[0];
  if (!(Math.hypot(w0, w1) > 1e-12)) return null;
  const x0 = view.cx - view.half;
  const x1 = view.cx + view.half;
  const y0 = view.cy - view.half;
  const y1 = view.cy + view.half;
  const hits: Vec2[] = [];
  const add = (x: number, y: number) => {
    const eps = 1e-9 * view.half;
    if (x >= x0 - eps && x <= x1 + eps && y >= y0 - eps && y <= y1 + eps) hits.push([x, y]);
  };
  if (Math.abs(w1) > 1e-12) {
    add(x0, -(c + w0 * x0) / w1);
    add(x1, -(c + w0 * x1) / w1);
  }
  if (Math.abs(w0) > 1e-12) {
    add(-(c + w1 * y0) / w0, y0);
    add(-(c + w1 * y1) / w0, y1);
  }
  if (hits.length < 2) return null;
  // Two extreme hits along the line direction (corner hits may appear twice).
  const dir: Vec2 = [-w1, w0];
  hits.sort((a, b) => a[0] * dir[0] + a[1] * dir[1] - (b[0] * dir[0] + b[1] * dir[1]));
  return [hits[0], hits[hits.length - 1]];
}

/** Axis-aligned bounds of a set of points, grown by `margin` (relative) and made square around their centre. */
export function squareBounds(points: readonly Vec2[], margin = 0.15, minHalf = 1): { cx: number; cy: number; half: number } {
  if (points.length === 0) return { cx: 0, cy: 0, half: minHalf };
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  if (!Number.isFinite(x0)) return { cx: 0, cy: 0, half: minHalf };
  const half = Math.max(minHalf, ((Math.max(x1 - x0, y1 - y0) / 2) * (1 + margin)));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, half };
}

/** Names the stage in words: input, "linear step of layer l" or "after the tanh of layer l". */
export function describeStage(t: number, hiddenLayers: number): { kind: 'input' | 'affine' | 'activation'; layer: number } {
  const s = Math.round(t);
  if (s <= 0) return { kind: 'input', layer: 0 };
  return { kind: s % 2 === 1 ? 'affine' : 'activation', layer: Math.min(Math.ceil(s / 2), hiddenLayers) };
}

/** Mean binary cross-entropy of the network on labelled points: mean of log(1 + e^z) − y z, written stably. */
export function meanLoss(layers: Layers, points: readonly LabelledPoint[], linear = false): number {
  if (points.length === 0) return 0;
  let sum = 0;
  for (const p of points) {
    const z = logit(layers, [p.x, p.y], linear);
    sum += Math.max(z, 0) - z * p.label + Math.log1p(Math.exp(-Math.abs(z)));
  }
  return sum / points.length;
}
