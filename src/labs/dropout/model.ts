/**
 * Pure math of the dropout lab: a small ReLU MLP 1 → H → H → 1 trained LIVE with full-batch Adam on a seeded,
 * noisy 1D regression, with (inverted) dropout on the two hidden layers.
 *
 * Everything is deterministic: the data, the initial weights and every dropout mask are functions of a seed.
 * The mask of example i, layer l, unit u at training step t is a pure hash of those five numbers (`isDropped`),
 * so the network diagram can show exactly the mask the training used, without storing anything.
 */

export type Point = readonly [number, number];

/** Units per hidden layer. */
export const HIDDEN = 32;
/** Inputs live in [-1, 1]. */
export const X_DOMAIN: readonly [number, number] = [-1, 1];
/** Vertical range of the fit chart: predictions that leave it are clipped. */
export const FIT_Y_DOMAIN: readonly [number, number] = [-2.4, 2.4];
/** Number of points of the grid on which the fitted curve is recorded. */
export const GRID_SIZE = 81;
/** Largest dropout probability offered by the lab. */
export const P_MAX = 0.8;

export interface TrainSettings {
  /** Training points. */
  n: number;
  /** Standard deviation of the label noise. */
  sigma: number;
  /** Number of fresh points used to measure the validation loss. */
  nVal: number;
  /** Full-batch Adam steps. */
  steps: number;
  /** Adam learning rate η. */
  lr: number;
  /** One frame (loss values + fitted curve) is recorded every `stride` steps. */
  stride: number;
}

export const DEFAULT_SETTINGS: TrainSettings = { n: 12, sigma: 0.3, nVal: 200, steps: 800, lr: 0.02, stride: 10 };

/** The unknown function behind the data: y = target(x) + noise. */
export function target(x: number): number {
  return Math.sin(2.8 * x + 0.4) + 0.3 * x;
}

/** Seed of the training and validation sample: 12 noisy points, fixed so that the lab and its text always agree. */
export const DATA_SEED = 15;
/** Seed of the initial weights and of every dropout mask. */
export const INIT_SEED = 5;

/** Mulberry32: tiny seeded PRNG, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Standard normal sample (Box–Muller). The result is rounded to 6 decimals: Math.log and Math.cos may differ in the last
 * bits between JavaScript engines, and rounding keeps the data (and so the training) identical everywhere.
 */
function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-12);
  return Math.round(Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random()) * 1e6) / 1e6;
}

const round6 = (v: number): number => Math.round(v * 1e6) / 1e6;

export interface Dataset {
  seed: number;
  settings: Pick<TrainSettings, 'n' | 'sigma' | 'nVal'>;
  xs: number[];
  ys: number[];
  valXs: number[];
  valYs: number[];
  /** Grid on which fitted curves are recorded. */
  grid: number[];
  /** Irreducible validation loss: σ². */
  noiseFloor: number;
}

/** Training inputs are evenly spread (with a small jitter); validation inputs are uniform in [-1, 1]. */
export function makeDataset(seed: number, settings: Pick<TrainSettings, 'n' | 'sigma' | 'nVal'> = DEFAULT_SETTINGS): Dataset {
  const { n, sigma, nVal } = settings;
  const random = mulberry32(seed * 7919 + 13);
  const xs = Array.from({ length: n }, () => round6(-1 + 2 * random())).sort((a, b) => a - b);
  const ys = xs.map((x) => round6(target(x) + sigma * gaussian(random)));
  const valXs: number[] = [];
  const valYs: number[] = [];
  for (let i = 0; i < nVal; i++) {
    const x = round6(-1 + 2 * random());
    valXs.push(x);
    valYs.push(round6(target(x) + sigma * gaussian(random)));
  }
  const grid = Array.from({ length: GRID_SIZE }, (_, i) => -1 + (2 * i) / (GRID_SIZE - 1));
  return { seed, settings: { n, sigma, nVal }, xs, ys, valXs, valYs, grid, noiseFloor: sigma * sigma };
}

/** 32-bit integer hash of five integers, uniform in [0, 1). */
function hash01(seed: number, step: number, example: number, layer: number, unit: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  for (const v of [step, example, layer, unit]) {
    h = Math.imul(h ^ (v + 0x7f4a7c15), 0xc2b2ae35);
    h ^= h >>> 15;
    h = Math.imul(h, 0x27d4eb2f);
    h ^= h >>> 13;
  }
  return (h >>> 0) / 4294967296;
}

/**
 * True when the unit is switched off by the dropout mask at this training step.
 * `layer` is 1 or 2 (the two hidden layers), `example` the index of the training point in the batch.
 */
export function isDropped(seed: number, step: number, example: number, layer: number, unit: number, p: number): boolean {
  return p > 0 && hash01(seed, step, example, layer, unit) < p;
}

/** Number of units kept alive by the mask of one layer. */
export function aliveCount(seed: number, step: number, example: number, layer: number, p: number, units = HIDDEN): number {
  let alive = 0;
  for (let u = 0; u < units; u++) if (!isDropped(seed, step, example, layer, u, p)) alive++;
  return alive;
}

/** The inverted-dropout factor 1/(1 − p). */
export function keepScale(p: number): number {
  return 1 / (1 - p);
}

export interface DropoutConfig {
  /** Probability p of switching a hidden unit off, in [0, P_MAX]. */
  p: number;
  /**
   * true: inverted dropout (kept activations multiplied by 1/(1 − p) while training, nothing to do at inference).
   * false: the scaling is forgotten, so inference sees about 1/(1 − p) times larger activations in each hidden layer.
   */
  scaled: boolean;
  /** Seed of the weights and of the masks. */
  seed: number;
}

export interface Frame {
  /** Training steps done when the frame was recorded. */
  step: number;
  /** Loss on the training points with dropout OFF (evaluation mode). */
  trainLoss: number;
  /** Loss on the validation points with dropout OFF. */
  valLoss: number;
  /** Mean loss that Adam actually minimized since the previous frame (dropout ON, masks as in training). */
  trainModeLoss: number;
  /** Prediction of the network (dropout OFF) on the dataset grid. */
  fit: Float64Array;
}

export interface Run {
  config: DropoutConfig;
  frames: Frame[];
}

/** ReLU MLP 1 → H → H → 1 with Adam; one instance trains one run, `advance` can be called in small chunks. */
export class Trainer {
  readonly dataset: Dataset;
  readonly config: DropoutConfig;
  readonly settings: TrainSettings;
  readonly frames: Frame[] = [];
  step = 0;

  private readonly w1 = new Float64Array(HIDDEN);
  private readonly b1 = new Float64Array(HIDDEN);
  private readonly w2 = new Float64Array(HIDDEN * HIDDEN);
  private readonly b2 = new Float64Array(HIDDEN);
  private readonly w3 = new Float64Array(HIDDEN);
  private readonly b3 = new Float64Array(1);
  private readonly params: Float64Array[];
  private readonly grads: Float64Array[];
  private readonly m: Float64Array[];
  private readonly v: Float64Array[];

  // scratch buffers
  private readonly t1 = new Float64Array(HIDDEN);
  private readonly t2 = new Float64Array(HIDDEN);
  private readonly a1 = new Float64Array(HIDDEN);
  private readonly a2 = new Float64Array(HIDDEN);
  private readonly dz2 = new Float64Array(HIDDEN);
  private beta1Pow = 1;
  private beta2Pow = 1;
  private lossSum = 0;
  private lossCount = 0;

  constructor(dataset: Dataset, config: DropoutConfig, settings: TrainSettings = { ...DEFAULT_SETTINGS, ...dataset.settings }) {
    this.dataset = dataset;
    this.config = config;
    this.settings = settings;

    const random = mulberry32(config.seed * 104729 + 7);
    for (let j = 0; j < HIDDEN; j++) {
      this.w1[j] = round6(gaussian(random) * 1.5);
      this.b1[j] = round6(random() * 2 - 1);
    }
    for (let i = 0; i < this.w2.length; i++) this.w2[i] = round6(gaussian(random) / Math.sqrt(HIDDEN));
    for (let k = 0; k < HIDDEN; k++) this.w3[k] = round6(gaussian(random) / Math.sqrt(HIDDEN));

    this.params = [this.w1, this.b1, this.w2, this.b2, this.w3, this.b3];
    this.grads = this.params.map((a) => new Float64Array(a.length));
    this.m = this.params.map((a) => new Float64Array(a.length));
    this.v = this.params.map((a) => new Float64Array(a.length));
    this.record();
  }

  get done(): boolean {
    return this.step >= this.settings.steps;
  }

  get progress(): number {
    return this.step / this.settings.steps;
  }

  /** Runs up to `count` more steps; returns when done or after `count` steps. */
  advance(count: number): void {
    const end = Math.min(this.settings.steps, this.step + count);
    while (this.step < end) {
      this.trainStep();
      this.step++;
      if (this.step % this.settings.stride === 0 || this.step === this.settings.steps) this.record();
    }
  }

  result(): Run {
    return { config: this.config, frames: this.frames };
  }

  /** Forward pass; with `masked` the dropout masks of (step, example) are applied. Returns the output. */
  private forward(x: number, masked: boolean, example: number): number {
    const { w1, b1, w2, b2, w3, t1, t2, a1, a2 } = this;
    const { p, scaled, seed } = this.config;
    const s = masked && scaled ? keepScale(p) : 1;
    for (let j = 0; j < HIDDEN; j++) {
      t1[j] = Math.max(0, w1[j] * x + b1[j]);
      a1[j] = masked && isDropped(seed, this.step, example, 1, j, p) ? 0 : t1[j] * s;
    }
    for (let k = 0; k < HIDDEN; k++) {
      let z = b2[k];
      const row = k * HIDDEN;
      for (let j = 0; j < HIDDEN; j++) z += w2[row + j] * a1[j];
      t2[k] = Math.max(0, z);
      a2[k] = masked && isDropped(seed, this.step, example, 2, k, p) ? 0 : t2[k] * s;
    }
    let y = this.b3[0];
    for (let k = 0; k < HIDDEN; k++) y += w3[k] * a2[k];
    return y;
  }

  private trainStep(): void {
    const { xs, ys } = this.dataset;
    const n = xs.length;
    const { w2, w3, a1, a2, t1, t2, dz2 } = this;
    const { p, scaled, seed } = this.config;
    const s = scaled ? keepScale(p) : 1;
    for (const g of this.grads) g.fill(0);
    const [gw1, gb1, gw2, gb2, gw3, gb3] = this.grads;

    let loss = 0;
    for (let i = 0; i < n; i++) {
      const y = this.forward(xs[i], true, i);
      const err = y - ys[i];
      loss += err * err;
      const dy = (2 * err) / n;
      gb3[0] += dy;
      for (let k = 0; k < HIDDEN; k++) gw3[k] += dy * a2[k];
      for (let k = 0; k < HIDDEN; k++) {
        const keep = isDropped(seed, this.step, i, 2, k, p) ? 0 : s;
        dz2[k] = dy * w3[k] * keep * (t2[k] > 0 ? 1 : 0);
        gb2[k] += dz2[k];
      }
      for (let k = 0; k < HIDDEN; k++) {
        const row = k * HIDDEN;
        const d = dz2[k];
        for (let j = 0; j < HIDDEN; j++) gw2[row + j] += d * a1[j];
      }
      for (let j = 0; j < HIDDEN; j++) {
        let da = 0;
        for (let k = 0; k < HIDDEN; k++) da += w2[k * HIDDEN + j] * dz2[k];
        const keep = isDropped(seed, this.step, i, 1, j, p) ? 0 : s;
        const dz1 = da * keep * (t1[j] > 0 ? 1 : 0);
        gb1[j] += dz1;
        gw1[j] += dz1 * xs[i];
      }
    }
    this.lossSum += loss / n;
    this.lossCount++;

    // Adam
    const { lr } = this.settings;
    // Running powers (plain multiplications) instead of ** : bit-identical on every engine.
    this.beta1Pow *= 0.9;
    this.beta2Pow *= 0.999;
    const b1c = 1 - this.beta1Pow;
    const b2c = 1 - this.beta2Pow;
    for (let q = 0; q < this.params.length; q++) {
      const w = this.params[q];
      const g = this.grads[q];
      const m = this.m[q];
      const v = this.v[q];
      for (let i = 0; i < w.length; i++) {
        m[i] = 0.9 * m[i] + 0.1 * g[i];
        v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
        w[i] -= (lr * (m[i] / b1c)) / (Math.sqrt(v[i] / b2c) + 1e-8);
      }
    }
  }

  /** Mean squared error with dropout OFF. */
  private evalLoss(xs: readonly number[], ys: readonly number[]): number {
    let sum = 0;
    for (let i = 0; i < xs.length; i++) {
      const e = this.forward(xs[i], false, 0) - ys[i];
      sum += e * e;
    }
    return sum / xs.length;
  }

  private record(): void {
    const { xs, ys, valXs, valYs, grid } = this.dataset;
    const fit = new Float64Array(grid.length);
    for (let i = 0; i < grid.length; i++) fit[i] = this.forward(grid[i], false, 0);
    const trainLoss = this.evalLoss(xs, ys);
    const trainModeLoss = this.lossCount > 0 ? this.lossSum / this.lossCount : trainLoss;
    this.lossSum = 0;
    this.lossCount = 0;
    this.frames.push({ step: this.step, trainLoss, valLoss: this.evalLoss(valXs, valYs), trainModeLoss, fit });
  }
}

/** Synchronous convenience wrapper (used by the tests and the scenario checks). */
export function train(dataset: Dataset, config: DropoutConfig, settings?: TrainSettings): Run {
  const trainer = new Trainer(dataset, config, settings);
  trainer.advance(trainer.settings.steps);
  return trainer.result();
}

export type Verdict = 'good' | 'overfit' | 'underfit' | 'mismatch';

/** Thresholds of the verdict, as multiples of the noise floor σ². */
export const VERDICT = { underfitTrain: 1.5, overfitVal: 3, mismatchFloor: 2, mismatchRatio: 2 } as const;

/**
 * Reads a frame like a practitioner would, from three numbers and the noise floor σ²:
 * - mismatch: the loss with dropout OFF is more than twice the loss Adam actually minimized (dropout ON) and clearly
 *   above the noise floor: training mode and inference mode disagree (the 1/(1 − p) scaling is missing);
 * - underfit: even the training points are not fitted down to the noise level;
 * - overfit: the training points are fitted but the validation loss is more than 3σ²;
 * - good otherwise.
 */
export function diagnose(frame: Pick<Frame, 'trainLoss' | 'valLoss' | 'trainModeLoss'>, noiseFloor: number): Verdict {
  const { trainLoss, valLoss, trainModeLoss } = frame;
  if (!Number.isFinite(trainLoss) || !Number.isFinite(valLoss)) return 'mismatch';
  if (trainLoss > VERDICT.mismatchRatio * trainModeLoss && trainLoss > VERDICT.mismatchFloor * noiseFloor) return 'mismatch';
  if (trainLoss > VERDICT.underfitTrain * noiseFloor) return 'underfit';
  if (valLoss > VERDICT.overfitVal * noiseFloor) return 'overfit';
  return 'good';
}

/** Index of the last recorded frame at or before `step`. */
export function frameIndexAt(run: Run, step: number): number {
  const stride = run.frames.length > 1 ? run.frames[1].step - run.frames[0].step : 1;
  return Math.max(0, Math.min(run.frames.length - 1, Math.floor(step / stride)));
}

const cache = new Map<string, Run>();
let datasetCache: Dataset | null = null;

/** The one dataset of the lab (memoized). */
export function getDataset(): Dataset {
  datasetCache ??= makeDataset(DATA_SEED);
  return datasetCache;
}

/** Key of a configuration in the run cache. With p = 0 the scaling is 1 either way, so both toggles share one run. */
export function runKey(p: number, scaled: boolean): string {
  return `${p.toFixed(3)}|${p === 0 ? 1 : scaled ? 1 : 0}`;
}

export function cachedRun(p: number, scaled: boolean): Run | undefined {
  return cache.get(runKey(p, scaled));
}

export function storeRun(run: Run): void {
  cache.set(runKey(run.config.p, run.config.scaled), run);
}

/** Trains (or fetches from the cache) the run of a configuration, synchronously. */
export function runFor(p: number, scaled: boolean): Run {
  const hit = cachedRun(p, scaled);
  if (hit) return hit;
  const run = train(getDataset(), { p, scaled, seed: INIT_SEED });
  storeRun(run);
  return run;
}
