/**
 * Toys of the hard scenario of the `adversarial-examples` lab, in plain TypeScript (no DOM, no React, everything seeded):
 *  - the linear argument of Goodfellow et al. (2015): for a score wᵀx the perturbation ε·sign(w) moves it by ε‖w‖₁;
 *  - a small 2D classifier (a tanh MLP 2 → H → H → 1) trained on two moons, either on the clean points (standard
 *    training) or on adversarial points inside the L∞ ball of radius ε around them (adversarial training).
 */
import { gaussian, makeRng } from '../cnn-interpretability/model';

// ---- The linear argument ------------------------------------------------------------------------------

/** Largest input dimension of the toy: the 784 pixels of an MNIST digit. */
export const LINEAR_MAX_N = 784;
/** Seed of the weights and the inputs of the linear toy. */
export const LINEAR_SEED = 5;
/** The clean score is held fixed at this margin above the threshold, whatever the dimension. */
export const LINEAR_MARGIN = 1;

export interface LinearToy {
  /** The first n entries of a fixed seeded sequence: |w_i| uniform in [0.05, 0.15] (mean 0.1), random sign. */
  w: Float64Array;
  /** Random signs of the "noise" perturbation (±1, seeded). */
  noise: Float64Array;
}

/** The seeded sequences (the toy of dimension n uses their first n entries, so moving n never reshuffles them). */
export function linearToy(seed = LINEAR_SEED): LinearToy {
  const rng = makeRng(seed);
  const w = new Float64Array(LINEAR_MAX_N);
  const noise = new Float64Array(LINEAR_MAX_N);
  for (let i = 0; i < LINEAR_MAX_N; i++) {
    w[i] = (rng() < 0.5 ? -1 : 1) * (0.05 + 0.1 * rng());
    noise[i] = rng() < 0.5 ? -1 : 1;
  }
  return { w, noise };
}

export const l1 = (v: ArrayLike<number>, n = v.length): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += Math.abs(v[i]);
  return sum;
};
export const l2 = (v: ArrayLike<number>, n = v.length): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += v[i] * v[i];
  return Math.sqrt(sum);
};

export interface LinearReport {
  n: number;
  /** ‖w‖₁ of the first n weights. */
  norm1: number;
  /** ‖w‖₂ of the first n weights. */
  norm2: number;
  /** Clean score s = wᵀx + b, held at LINEAR_MARGIN. */
  score: number;
  /** Change of the score under ε sign(w) (adversarial direction, against the class): −ε‖w‖₁. */
  adversarialChange: number;
  /** Score after the adversarial perturbation. */
  adversarialScore: number;
  /** Change of the score under ε times random signs: ε wᵀr. */
  noiseChange: number;
  noiseScore: number;
  /** Smallest ε that flips the sign of the score with sign(w): margin / ‖w‖₁. */
  epsFlip: number;
  /** ε at which random signs move the score by one standard deviation: margin / ‖w‖₂. */
  epsFlipNoise: number;
  /** L2 norm of the perturbation ε sign(w): ε √n. */
  perturbationL2: number;
  flipped: boolean;
}

/** Everything the lab shows for dimension n and perturbation size ε. */
export function linearReport(toy: LinearToy, n: number, eps: number): LinearReport {
  const norm1 = l1(toy.w, n);
  const norm2 = l2(toy.w, n);
  let noise = 0;
  for (let i = 0; i < n; i++) noise += toy.w[i] * toy.noise[i];
  const adversarialChange = -eps * norm1;
  const noiseChange = eps * noise;
  return {
    n,
    norm1,
    norm2,
    score: LINEAR_MARGIN,
    adversarialChange,
    adversarialScore: LINEAR_MARGIN + adversarialChange,
    noiseChange,
    noiseScore: LINEAR_MARGIN + noiseChange,
    epsFlip: LINEAR_MARGIN / norm1,
    epsFlipNoise: LINEAR_MARGIN / norm2,
    perturbationL2: eps * Math.sqrt(n),
    flipped: LINEAR_MARGIN + adversarialChange < 0,
  };
}

/** Dimensions of the curve of ε against n: a geometric grid from 2 to 784 plus the dimension of the slider. */
export function dimensionGrid(extra: number): number[] {
  const grid = new Set<number>([2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 640, LINEAR_MAX_N, Math.round(extra)]);
  return [...grid].filter((n) => n >= 2 && n <= LINEAR_MAX_N).sort((a, b) => a - b);
}

// ---- Two moons ----------------------------------------------------------------------------------------

export interface Dataset {
  /** Interleaved coordinates: x[2i], x[2i + 1]. */
  x: Float64Array;
  /** Labels 0 or 1. */
  y: Uint8Array;
  n: number;
}

export const DATA_SEED = 11;
export const TRAIN_POINTS = 60;
export const TEST_POINTS = 200;
export const MOON_NOISE = 0.07;
/** Region drawn in the plot: [−X_RANGE, X_RANGE] × [−Y_RANGE, Y_RANGE]. */
export const X_RANGE = 2.1;
export const Y_RANGE = 1.2;

/** Two interleaved half circles (scaled to roughly [−1.95, 1.95] × [−0.98, 0.98]) with Gaussian noise; half of the points per class. */
export function makeMoons(n: number, noise: number, seed: number): Dataset {
  const rng = makeRng(seed);
  const x = new Float64Array(2 * n);
  const y = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cls = i % 2;
    const t = Math.PI * rng();
    const px = cls === 0 ? Math.cos(t) : 1 - Math.cos(t);
    const py = cls === 0 ? Math.sin(t) : 0.5 - Math.sin(t);
    x[2 * i] = (px - 0.5) * 1.3 + noise * gaussian(rng);
    x[2 * i + 1] = (py - 0.25) * 1.3 + noise * gaussian(rng);
    y[i] = cls;
  }
  return { x, y, n };
}

// ---- The MLP ------------------------------------------------------------------------------------------

export const HIDDEN = 16;

/** Offsets of the parameter blocks inside the flat vector θ. */
function layout(h: number) {
  const w1 = 0;
  const b1 = w1 + 2 * h;
  const w2 = b1 + h;
  const b2 = w2 + h * h;
  const w3 = b2 + h;
  const b3 = w3 + h;
  return { w1, b1, w2, b2, w3, b3, size: b3 + 1 };
}

export const paramCount = (h: number): number => layout(h).size;

/** Gaussian weights with standard deviation 1/sqrt(fan-in) (so tanh starts in its linear range), zero biases. */
export function initParams(h: number, seed: number): Float64Array {
  const rng = makeRng(seed);
  const L = layout(h);
  const theta = new Float64Array(L.size);
  for (let i = 0; i < 2 * h; i++) theta[L.w1 + i] = gaussian(rng) * Math.sqrt(1 / 2) * 1.5;
  for (let i = 0; i < h * h; i++) theta[L.w2 + i] = gaussian(rng) * Math.sqrt(1 / h);
  for (let i = 0; i < h; i++) theta[L.w3 + i] = gaussian(rng) * Math.sqrt(1 / h);
  return theta;
}

/** Scratch buffers for one forward/backward pass. */
class Scratch {
  a1: Float64Array;
  a2: Float64Array;
  constructor(h: number) {
    this.a1 = new Float64Array(h);
    this.a2 = new Float64Array(h);
  }
}

/** The logit of the point (x0, x1). */
export function logit(theta: Float64Array, h: number, x0: number, x1: number, scratch = new Scratch(h)): number {
  const L = layout(h);
  const { a1, a2 } = scratch;
  for (let j = 0; j < h; j++) a1[j] = Math.tanh(theta[L.w1 + 2 * j] * x0 + theta[L.w1 + 2 * j + 1] * x1 + theta[L.b1 + j]);
  for (let j = 0; j < h; j++) {
    let s = theta[L.b2 + j];
    for (let i = 0; i < h; i++) s += theta[L.w2 + j * h + i] * a1[i];
    a2[j] = Math.tanh(s);
  }
  let z = theta[L.b3];
  for (let j = 0; j < h; j++) z += theta[L.w3 + j] * a2[j];
  return z;
}

const sigmoid = (z: number): number => 1 / (1 + Math.exp(-z));
/** Binary cross-entropy of a logit z against the label y ∈ {0, 1}: log(1 + e^z) − y z (stable). */
export const bce = (z: number, y: number): number => Math.max(z, 0) + Math.log1p(Math.exp(-Math.abs(z))) - y * z;

/**
 * Backward pass of the loss of ONE point: adds ∂ℒ/∂θ to `gradTheta` (if given) and returns ∂ℒ/∂x (2 numbers) in `gradX`.
 * The forward pass is redone inside, so the function is self-contained.
 */
export function pointGradient(
  theta: Float64Array,
  h: number,
  x0: number,
  x1: number,
  y: number,
  gradTheta: Float64Array | null,
  gradX: Float64Array,
  scale = 1,
): number {
  const L = layout(h);
  const a1 = new Float64Array(h);
  const a2 = new Float64Array(h);
  const z = logit(theta, h, x0, x1, { a1, a2 });
  const dz = (sigmoid(z) - y) * scale;
  const d2 = new Float64Array(h);
  const d1 = new Float64Array(h);
  for (let j = 0; j < h; j++) {
    d2[j] = dz * theta[L.w3 + j] * (1 - a2[j] * a2[j]);
    if (gradTheta) gradTheta[L.w3 + j] += dz * a2[j];
  }
  if (gradTheta) gradTheta[L.b3] += dz;
  for (let j = 0; j < h; j++) {
    if (gradTheta) gradTheta[L.b2 + j] += d2[j];
    for (let i = 0; i < h; i++) {
      if (gradTheta) gradTheta[L.w2 + j * h + i] += d2[j] * a1[i];
      d1[i] += d2[j] * theta[L.w2 + j * h + i];
    }
  }
  let g0 = 0;
  let g1 = 0;
  for (let i = 0; i < h; i++) {
    const d = d1[i] * (1 - a1[i] * a1[i]);
    if (gradTheta) {
      gradTheta[L.b1 + i] += d;
      gradTheta[L.w1 + 2 * i] += d * x0;
      gradTheta[L.w1 + 2 * i + 1] += d * x1;
    }
    g0 += d * theta[L.w1 + 2 * i];
    g1 += d * theta[L.w1 + 2 * i + 1];
  }
  gradX[0] = g0;
  gradX[1] = g1;
  return bce(z, y);
}

// ---- Attacks inside the L∞ ball (a square in 2D) -----------------------------------------------------

export type TrainAttack = 'fgsm' | 'pgd';
export const PGD_TRAIN_STEPS = 5;
export const PGD_EVAL_STEPS = 20;

/**
 * The attacked version of the point (x0, x1) with label y: FGSM moves it by ε sign(∂ℒ/∂x); PGD takes `steps` steps of
 * size α = 2.5 ε / steps along the sign of the gradient and projects back onto the square [x − ε, x + ε]² after each.
 */
export function attackPoint(theta: Float64Array, h: number, x0: number, x1: number, y: number, eps: number, kind: TrainAttack, steps: number): [number, number] {
  if (eps <= 0) return [x0, x1];
  const g = new Float64Array(2);
  let c0 = x0;
  let c1 = x1;
  const k = kind === 'fgsm' ? 1 : steps;
  const alpha = kind === 'fgsm' ? eps : (2.5 * eps) / steps;
  for (let t = 0; t < k; t++) {
    pointGradient(theta, h, c0, c1, y, null, g);
    c0 = Math.min(x0 + eps, Math.max(x0 - eps, c0 + alpha * Math.sign(g[0])));
    c1 = Math.min(x1 + eps, Math.max(x1 - eps, c1 + alpha * Math.sign(g[1])));
  }
  return [c0, c1];
}

/** Fraction of points classified correctly (logit > 0 means class 1). */
export function accuracy(theta: Float64Array, h: number, data: Dataset): number {
  const scratch = new Scratch(h);
  let ok = 0;
  for (let i = 0; i < data.n; i++) if ((logit(theta, h, data.x[2 * i], data.x[2 * i + 1], scratch) > 0 ? 1 : 0) === data.y[i]) ok += 1;
  return ok / data.n;
}

/** Robust accuracy: fraction of points still classified correctly after a PGD attack of radius ε (20 steps). */
export function robustAccuracy(theta: Float64Array, h: number, data: Dataset, eps: number): number {
  const scratch = new Scratch(h);
  let ok = 0;
  for (let i = 0; i < data.n; i++) {
    const [a, b] = attackPoint(theta, h, data.x[2 * i], data.x[2 * i + 1], data.y[i], eps, 'pgd', PGD_EVAL_STEPS);
    if ((logit(theta, h, a, b, scratch) > 0 ? 1 : 0) === data.y[i]) ok += 1;
  }
  return ok / data.n;
}

/** For each point: true when the attack of radius ε flips it (or it was wrong already). */
export function vulnerable(theta: Float64Array, h: number, data: Dataset, eps: number): boolean[] {
  const scratch = new Scratch(h);
  return Array.from({ length: data.n }, (_, i) => {
    const [a, b] = attackPoint(theta, h, data.x[2 * i], data.x[2 * i + 1], data.y[i], eps, 'pgd', PGD_EVAL_STEPS);
    return (logit(theta, h, a, b, scratch) > 0 ? 1 : 0) !== data.y[i];
  });
}

// ---- Training -----------------------------------------------------------------------------------------

export interface TrainSettings {
  /** 0 = standard training; otherwise the radius of the adversarial points the model is trained on. */
  eps: number;
  attack: TrainAttack;
  seed: number;
  lr: number;
}

export const TRAIN_STEPS = 400;
export const TRAIN_LR = 0.02;

/**
 * Full-batch training with Adam. At every step the batch is the training set itself (standard training) or its
 * attacked version for the CURRENT parameters (adversarial training: the min–max step, inner maximisation then descent).
 * Everything is a function of the seed: the same settings always give the same run.
 */
export class Trainer {
  readonly h = HIDDEN;
  theta: Float64Array;
  step = 0;
  loss = Number.NaN;
  private m: Float64Array;
  private v: Float64Array;
  constructor(
    readonly data: Dataset,
    readonly settings: TrainSettings,
  ) {
    this.theta = initParams(this.h, settings.seed);
    this.m = new Float64Array(this.theta.length);
    this.v = new Float64Array(this.theta.length);
  }

  /** One update of Adam (β₁ = 0.9, β₂ = 0.999) on the full batch. */
  train(): void {
    const { data, settings, h } = this;
    const grad = new Float64Array(this.theta.length);
    const gx = new Float64Array(2);
    let total = 0;
    for (let i = 0; i < data.n; i++) {
      let a = data.x[2 * i];
      let b = data.x[2 * i + 1];
      if (settings.eps > 0) [a, b] = attackPoint(this.theta, h, a, b, data.y[i], settings.eps, settings.attack, PGD_TRAIN_STEPS);
      total += pointGradient(this.theta, h, a, b, data.y[i], grad, gx, 1 / data.n);
    }
    this.loss = total / data.n;
    this.step += 1;
    const b1 = 0.9;
    const b2 = 0.999;
    for (let i = 0; i < grad.length; i++) {
      this.m[i] = b1 * this.m[i] + (1 - b1) * grad[i];
      this.v[i] = b2 * this.v[i] + (1 - b2) * grad[i] * grad[i];
      const mh = this.m[i] / (1 - b1 ** this.step);
      const vh = this.v[i] / (1 - b2 ** this.step);
      this.theta[i] -= (settings.lr * mh) / (Math.sqrt(vh) + 1e-8);
    }
  }

  /** Runs `count` updates. */
  run(count: number): void {
    for (let i = 0; i < count; i++) this.train();
  }
}

/** Logits on a regular grid covering the plot (row-major, `cols` x `rows`), for the decision boundary. */
export function logitGrid(theta: Float64Array, h: number, cols: number, rows: number): Float64Array {
  const scratch = new Scratch(h);
  const out = new Float64Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = -X_RANGE + ((c + 0.5) / cols) * 2 * X_RANGE;
      const x1 = Y_RANGE - ((r + 0.5) / rows) * 2 * Y_RANGE;
      out[r * cols + c] = logit(theta, h, x0, x1, scratch);
    }
  }
  return out;
}
