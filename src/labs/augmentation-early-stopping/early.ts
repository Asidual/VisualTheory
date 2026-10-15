/**
 * Pure math of the early-stopping half of the lab: a polynomial of degree 11 (12 parameters) trained LIVE by full-batch
 * gradient descent, from theta = 0, on a handful of noisy 1D points. One epoch is one gradient step (the batch is the whole
 * training set). Every epoch records the weights, so the lab can draw the curve of any epoch and "restore" the best one.
 *
 * Augmentation here is input jitter: k noisy copies of each training point (the input x moves by a Gaussian of standard
 * deviation sigma, clipped to [-1, 1]; the label y stays), added to the original points. Everything is seeded: the data,
 * the validation sample and every jittered copy are pure functions of integers.
 */
import { gaussian, hashSeed, mulberry32 } from './rng';

/** Inputs live in [-1, 1]. */
export const X_DOMAIN: readonly [number, number] = [-1, 1];
/** Degree of the polynomial. */
export const DEGREE = 11;
/** Number of parameters. */
export const PARAMS = DEGREE + 1;
/** Number of epochs of a run: training is never longer than this. */
export const MAX_EPOCHS = 500;
/** Standard deviation of the label noise (so the noise floor of the loss is NOISE_SD squared). */
export const NOISE_SD = 0.3;
export const NOISE_FLOOR = NOISE_SD * NOISE_SD;
/** Fresh points used to measure the validation loss. */
export const VAL_POINTS = 60;
/** Points of the grid on which a fitted curve is drawn. */
export const GRID_SIZE = 101;
/** Seed of the jittered copies. */
export const JITTER_SEED = 77;
/** A run whose losses exceed this is stopped and flagged as diverged. */
export const DIVERGENCE_LIMIT = 1e6;

const round6 = (v: number): number => Math.round(v * 1e6) / 1e6;

/** The unknown function behind the data: y = target(x) + noise. */
export function target(x: number): number {
  return round6(Math.sin(2.6 * x + 0.6) + 0.3 * x);
}

export interface Dataset {
  seed: number;
  xs: number[];
  ys: number[];
  valXs: number[];
  valYs: number[];
  /** Grid on which fitted curves are drawn. */
  grid: number[];
}

/**
 * `n` training points on a jittered grid of [-1, 1] and `VAL_POINTS` validation points at random positions, all with
 * Gaussian label noise of standard deviation NOISE_SD.
 */
export function makeDataset(n: number, seed: number): Dataset {
  const random = mulberry32(seed);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = round6(-1 + (2 * (i + 0.5)) / n + ((random() - 0.5) * 1.2) / n);
    xs.push(x);
    ys.push(round6(target(x) + NOISE_SD * gaussian(random)));
  }
  const valXs: number[] = [];
  const valYs: number[] = [];
  for (let i = 0; i < VAL_POINTS; i++) {
    const x = round6(-1 + 2 * random());
    valXs.push(x);
    valYs.push(round6(target(x) + NOISE_SD * gaussian(random)));
  }
  const grid = Array.from({ length: GRID_SIZE }, (_, i) => round6(-1 + (2 * i) / (GRID_SIZE - 1)));
  return { seed, xs, ys, valXs, valYs, grid };
}

/** Input of copy `c` of training point `i`: x plus `sigma` times a standard normal that does not depend on sigma or k. */
export function jitteredInput(x: number, i: number, c: number, sigma: number): number {
  const g = gaussian(mulberry32(hashSeed(JITTER_SEED, i, c)));
  return round6(Math.min(1, Math.max(-1, x + sigma * g)));
}

export interface TrainingSet {
  xs: number[];
  ys: number[];
  /** The k jittered copies of each of the first `original` points follow the originals. */
  original: number;
}

/** The original points followed by `copies` jittered copies of each. With copies = 0 (or sigma = 0) nothing changes. */
export function augmentedSet(data: Dataset, sigma: number, copies: number): TrainingSet {
  const xs = [...data.xs];
  const ys = [...data.ys];
  for (let i = 0; i < data.xs.length; i++) {
    for (let c = 0; c < copies; c++) {
      xs.push(jitteredInput(data.xs[i], i, c, sigma));
      ys.push(data.ys[i]);
    }
  }
  return { xs, ys, original: data.xs.length };
}

/** Powers 1, x, ..., x^DEGREE. */
export function features(x: number): Float64Array {
  const out = new Float64Array(PARAMS);
  let power = 1;
  for (let j = 0; j < PARAMS; j++) {
    out[j] = power;
    power *= x;
  }
  return out;
}

function designMatrix(xs: readonly number[]): Float64Array {
  const m = new Float64Array(xs.length * PARAMS);
  xs.forEach((x, i) => m.set(features(x), i * PARAMS));
  return m;
}

/** Polynomial value at x for the weights `theta` (a view of PARAMS numbers). */
export function predict(theta: ArrayLike<number>, x: number, offset = 0): number {
  let value = 0;
  let power = 1;
  for (let j = 0; j < PARAMS; j++) {
    value += theta[offset + j] * power;
    power *= x;
  }
  return value;
}

function mse(design: Float64Array, ys: readonly number[], theta: ArrayLike<number>, offset: number): number {
  let sum = 0;
  for (let i = 0; i < ys.length; i++) {
    let p = 0;
    for (let j = 0; j < PARAMS; j++) p += design[i * PARAMS + j] * theta[offset + j];
    sum += (p - ys[i]) ** 2;
  }
  return sum / ys.length;
}

/** Largest eigenvalue of the Hessian H = (2/m) X^T X of the mean squared error (power iteration). */
export function largestCurvature(design: Float64Array, m: number): number {
  let v = new Float64Array(PARAMS).fill(1);
  let value = 0;
  for (let iteration = 0; iteration < 300; iteration++) {
    const w = new Float64Array(PARAMS);
    for (let i = 0; i < m; i++) {
      let p = 0;
      for (let j = 0; j < PARAMS; j++) p += design[i * PARAMS + j] * v[j];
      for (let j = 0; j < PARAMS; j++) w[j] += (2 * p * design[i * PARAMS + j]) / m;
    }
    value = Math.hypot(...w);
    if (!(value > 0)) return 0;
    v = w.map((a) => a / value);
  }
  return value;
}

export interface RunSettings {
  /** Number of original training points. */
  n: number;
  /** Seed of the training and validation sample. */
  dataSeed: number;
  /** Standard deviation of the input jitter. */
  sigma: number;
  /** Jittered copies per training point (0 = no augmentation). */
  copies: number;
  /** Learning rate. */
  eta: number;
}

export interface Run {
  settings: RunSettings;
  data: Dataset;
  /** Number of epochs actually run (MAX_EPOCHS, or fewer when the run diverged). */
  epochs: number;
  /** Mean squared error on the ORIGINAL training points, indexed by epoch 0..epochs (epoch 0 = theta 0). */
  trainLoss: Float64Array;
  /** Mean squared error on the validation points, indexed by epoch 0..epochs. */
  valLoss: Float64Array;
  /** Weights of every epoch: epoch e occupies [e * PARAMS, (e + 1) * PARAMS). */
  theta: Float64Array;
  /** Largest curvature of the training loss and the learning rate 2 / curvature beyond which gradient descent diverges. */
  curvature: number;
  stabilityLimit: number;
  diverged: boolean;
}

/** Trains the polynomial for MAX_EPOCHS epochs (or until the loss explodes). */
export function trainRun(settings: RunSettings): Run {
  const data = makeDataset(settings.n, settings.dataSeed);
  const set = augmentedSet(data, settings.sigma, settings.copies);
  const design = designMatrix(set.xs);
  const original = designMatrix(data.xs);
  const validation = designMatrix(data.valXs);
  const m = set.xs.length;
  const curvature = largestCurvature(design, m);

  const theta = new Float64Array((MAX_EPOCHS + 1) * PARAMS);
  const trainLoss = new Float64Array(MAX_EPOCHS + 1);
  const valLoss = new Float64Array(MAX_EPOCHS + 1);
  const record = (epoch: number) => {
    trainLoss[epoch] = mse(original, data.ys, theta, epoch * PARAMS);
    valLoss[epoch] = mse(validation, data.valYs, theta, epoch * PARAMS);
  };
  record(0);

  let epochs = 0;
  let diverged = false;
  const current = new Float64Array(PARAMS);
  const gradient = new Float64Array(PARAMS);
  for (let epoch = 1; epoch <= MAX_EPOCHS; epoch++) {
    gradient.fill(0);
    for (let i = 0; i < m; i++) {
      let p = 0;
      for (let j = 0; j < PARAMS; j++) p += design[i * PARAMS + j] * current[j];
      const r = (2 * (p - set.ys[i])) / m;
      for (let j = 0; j < PARAMS; j++) gradient[j] += r * design[i * PARAMS + j];
    }
    for (let j = 0; j < PARAMS; j++) current[j] -= settings.eta * gradient[j];
    theta.set(current, epoch * PARAMS);
    record(epoch);
    epochs = epoch;
    if (!(trainLoss[epoch] < DIVERGENCE_LIMIT) || !(valLoss[epoch] < DIVERGENCE_LIMIT)) {
      diverged = true;
      break;
    }
  }
  return {
    settings,
    data,
    epochs,
    trainLoss: trainLoss.slice(0, epochs + 1),
    valLoss: valLoss.slice(0, epochs + 1),
    theta: theta.slice(0, (epochs + 1) * PARAMS),
    curvature,
    stabilityLimit: curvature > 0 ? 2 / curvature : Infinity,
    diverged,
  };
}

/** The fitted curve of epoch `epoch` on the grid of the data. */
export function fitAt(run: Run, epoch: number): Float64Array {
  const e = Math.min(run.epochs, Math.max(0, epoch));
  return Float64Array.from(run.data.grid, (x) => predict(run.theta, x, e * PARAMS));
}

// ---------------------------------------------------------------------------------------------------------------------
// Early stopping bookkeeping
// ---------------------------------------------------------------------------------------------------------------------

export interface Tracking {
  /** Epoch with the best validation loss so far (0 = none yet): the weights that are restored. */
  bestEpoch: number;
  /** Validation loss of that epoch (Infinity before the first epoch). */
  best: number;
  /** Epochs since the last improvement. */
  wait: number;
  /** True when `wait` reached the patience: training stops at `stopEpoch`. */
  stopped: boolean;
  /** The epoch where training stops, or the last epoch looked at when it did not stop. */
  stopEpoch: number;
}

/**
 * Early-stopping bookkeeping over the validation losses of epochs 1..upTo (`valLoss[0]` is the untrained model and is
 * ignored). An epoch is an improvement when its loss is smaller than the best one by MORE than `minDelta`; any other epoch
 * adds 1 to `wait`; training stops at the first epoch where `wait` reaches `patience`. The restored weights are the
 * ones of `bestEpoch`.
 */
export function trackEarlyStopping(
  valLoss: ArrayLike<number>,
  patience: number,
  minDelta: number,
  upTo: number = valLoss.length - 1,
): Tracking {
  let best = Infinity;
  let bestEpoch = 0;
  let wait = 0;
  const last = Math.min(upTo, valLoss.length - 1);
  for (let epoch = 1; epoch <= last; epoch++) {
    if (valLoss[epoch] < best - minDelta) {
      best = valLoss[epoch];
      bestEpoch = epoch;
      wait = 0;
    } else {
      wait += 1;
      if (wait >= patience) return { bestEpoch, best, wait, stopped: true, stopEpoch: epoch };
    }
  }
  return { bestEpoch, best, wait, stopped: false, stopEpoch: Math.max(0, last) };
}

/** Epoch of the smallest validation loss over the whole run (the first one in a tie), 0 for an empty run. */
export function lowestEpoch(valLoss: ArrayLike<number>): number {
  let best = 0;
  for (let epoch = 1; epoch < valLoss.length; epoch++) if (best === 0 || valLoss[epoch] < valLoss[best]) best = epoch;
  return best;
}
