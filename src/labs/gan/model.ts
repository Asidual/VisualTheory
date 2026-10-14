/**
 * Pure math of the GAN lab: two small MLPs (generator G and discriminator D) with hand-written backpropagation,
 * trained LIVE and alternately with plain minibatch SGD on a seeded toy distribution.
 *
 * Everything is deterministic: the initial weights, every minibatch of real data and every noise vector z
 * come from a seeded PRNG, so the same configuration always produces the same training run, in the browser
 * and in the tests (Vitest runs this very code headless).
 *
 * Notation of the lesson: x data, z latent noise, G(z) generated sample, D(x) = σ(s(x)) probability "real",
 * s(x) the logit of D, V(D, G) the value of the game.
 */

export type DatasetId = 'gauss1d' | 'ring8';
export type GeneratorLossId = 'nonsaturating' | 'saturating';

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

/** Standard normal numbers (Box–Muller, both values of each pair are used) from a uniform generator. */
export function gaussianSource(uniform: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const v = spare;
      spare = null;
      return v;
    }
    const u = Math.max(uniform(), 1e-12);
    const w = uniform();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * w);
    return r * Math.cos(2 * Math.PI * w);
  };
}

export const sigmoid = (s: number): number => (s >= 0 ? 1 / (1 + Math.exp(-s)) : Math.exp(s) / (1 + Math.exp(s)));
/** log(1 + eˢ) without overflow. */
export const softplus = (s: number): number => (s > 0 ? s + Math.log1p(Math.exp(-s)) : Math.log1p(Math.exp(s)));

// ---------------------------------------------------------------------------------------------------------
// Datasets
// ---------------------------------------------------------------------------------------------------------

export interface Dataset {
  id: DatasetId;
  /** Dimension of x. */
  dim: 1 | 2;
  /** Dimension of the noise z. */
  zDim: number;
  /** Half-width of the plotted square (2D) or interval (1D): the view is [−extent, extent]. */
  extent: number;
}

/** 1D: p_data = N(μ, σ²). */
export const GAUSS_1D = { mean: 3, std: 0.6 } as const;
/** 2D: eight Gaussians N(c_k, σ² I) with centres on a circle. */
export const RING = { modes: 8, radius: 2, std: 0.15 } as const;

export const datasets: Record<DatasetId, Dataset> = {
  gauss1d: { id: 'gauss1d', dim: 1, zDim: 1, extent: 5 },
  ring8: { id: 'ring8', dim: 2, zDim: 1, extent: 3.2 },
};

export function ringCenters(): [number, number][] {
  return Array.from({ length: RING.modes }, (_, k) => {
    const a = (2 * Math.PI * k) / RING.modes;
    return [RING.radius * Math.cos(a), RING.radius * Math.sin(a)] as [number, number];
  });
}

/** Density of p_data at x (1D only). */
export function gaussPdf(x: number, mean: number, std: number): number {
  const u = (x - mean) / std;
  return Math.exp(-0.5 * u * u) / (std * Math.sqrt(2 * Math.PI));
}

/** Draws `n` real samples into `out` (n × dim, row-major). */
function sampleReal(id: DatasetId, n: number, uniform: () => number, normal: () => number, out: Float64Array): void {
  if (id === 'gauss1d') {
    for (let i = 0; i < n; i++) out[i] = GAUSS_1D.mean + GAUSS_1D.std * normal();
    return;
  }
  const centers = ringCenters();
  for (let i = 0; i < n; i++) {
    const c = centers[Math.min(RING.modes - 1, Math.floor(uniform() * RING.modes))];
    out[2 * i] = c[0] + RING.std * normal();
    out[2 * i + 1] = c[1] + RING.std * normal();
  }
}

// ---------------------------------------------------------------------------------------------------------
// MLP with manual backpropagation
// ---------------------------------------------------------------------------------------------------------

/** A fully connected network with tanh hidden layers and a linear output; row-major batches (n × width). */
export class Mlp {
  readonly sizes: number[];
  readonly weights: Float64Array[] = [];
  readonly biases: Float64Array[] = [];
  readonly gradW: Float64Array[] = [];
  readonly gradB: Float64Array[] = [];
  private acts: Float64Array[] = [];
  private deltas: Float64Array[] = [];
  private capacity = 0;

  constructor(sizes: number[], uniform: () => number) {
    this.sizes = sizes;
    for (let l = 1; l < sizes.length; l++) {
      const fanIn = sizes[l - 1];
      const fanOut = sizes[l];
      const limit = Math.sqrt(6 / (fanIn + fanOut)); // Glorot uniform
      const w = new Float64Array(fanOut * fanIn);
      for (let i = 0; i < w.length; i++) w[i] = (2 * uniform() - 1) * limit;
      this.weights.push(w);
      this.biases.push(new Float64Array(fanOut));
      this.gradW.push(new Float64Array(fanOut * fanIn));
      this.gradB.push(new Float64Array(fanOut));
    }
  }

  get inputDim(): number {
    return this.sizes[0];
  }
  get outputDim(): number {
    return this.sizes[this.sizes.length - 1];
  }

  private reserve(n: number): void {
    if (n <= this.capacity) return;
    this.capacity = n;
    this.acts = this.sizes.map((s) => new Float64Array(n * s));
    this.deltas = this.sizes.map((s) => new Float64Array(n * s));
  }

  /** Forward pass of `n` rows of `input`; returns a view of the output (n × outputDim), valid until the next call. */
  forward(input: Float64Array, n: number): Float64Array {
    this.reserve(n);
    this.acts[0].set(input.subarray(0, n * this.sizes[0]));
    const last = this.sizes.length - 1;
    for (let l = 1; l <= last; l++) {
      const inW = this.sizes[l - 1];
      const outW = this.sizes[l];
      const prev = this.acts[l - 1];
      const cur = this.acts[l];
      const w = this.weights[l - 1];
      const b = this.biases[l - 1];
      for (let i = 0; i < n; i++) {
        const pi = i * inW;
        const ci = i * outW;
        for (let j = 0; j < outW; j++) {
          let sum = b[j];
          const wj = j * inW;
          for (let k = 0; k < inW; k++) sum += w[wj + k] * prev[pi + k];
          cur[ci + j] = l === last ? sum : Math.tanh(sum);
        }
      }
    }
    return this.acts[last].subarray(0, n * this.sizes[last]);
  }

  zeroGrad(): void {
    for (let l = 0; l < this.gradW.length; l++) {
      this.gradW[l].fill(0);
      this.gradB[l].fill(0);
    }
  }

  /**
   * Backward pass for the batch of the last `forward` call. `dOutput` is ∂ℒ/∂output (n × outputDim), already divided
   * by whatever averaging the loss uses. Accumulates parameter gradients when `accumulate`, and returns ∂ℒ/∂input.
   */
  backward(dOutput: Float64Array, n: number, accumulate = true): Float64Array {
    const last = this.sizes.length - 1;
    this.deltas[last].set(dOutput.subarray(0, n * this.sizes[last]));
    for (let l = last; l >= 1; l--) {
      const inW = this.sizes[l - 1];
      const outW = this.sizes[l];
      const prev = this.acts[l - 1];
      const dCur = this.deltas[l];
      const dPrev = this.deltas[l - 1];
      const w = this.weights[l - 1];
      dPrev.fill(0, 0, n * inW);
      const gW = this.gradW[l - 1];
      const gB = this.gradB[l - 1];
      for (let i = 0; i < n; i++) {
        const pi = i * inW;
        const ci = i * outW;
        for (let j = 0; j < outW; j++) {
          const d = dCur[ci + j];
          if (d === 0) continue;
          const wj = j * inW;
          if (accumulate) {
            gB[j] += d;
            for (let k = 0; k < inW; k++) gW[wj + k] += d * prev[pi + k];
          }
          for (let k = 0; k < inW; k++) dPrev[pi + k] += d * w[wj + k];
        }
      }
      if (l > 1) {
        // through the tanh of layer l − 1: ∂ℒ/∂z = ∂ℒ/∂a · (1 − a²)
        for (let i = 0; i < n * inW; i++) {
          const a = prev[i];
          dPrev[i] *= 1 - a * a;
        }
      }
    }
    return this.deltas[0].subarray(0, n * this.sizes[0]);
  }

  /** Plain SGD: θ ← θ − η ∇θ. */
  sgdStep(lr: number): void {
    for (let l = 0; l < this.weights.length; l++) {
      const w = this.weights[l];
      const gW = this.gradW[l];
      for (let i = 0; i < w.length; i++) w[i] -= lr * gW[i];
      const b = this.biases[l];
      const gB = this.gradB[l];
      for (let i = 0; i < b.length; i++) b[i] -= lr * gB[i];
    }
  }

  gradNorm(): number {
    let sum = 0;
    for (let l = 0; l < this.gradW.length; l++) {
      for (const g of this.gradW[l]) sum += g * g;
      for (const g of this.gradB[l]) sum += g * g;
    }
    return Math.sqrt(sum);
  }
}

// ---------------------------------------------------------------------------------------------------------
// The GAN
// ---------------------------------------------------------------------------------------------------------

export interface GanSettings {
  dataset: DatasetId;
  /** Learning rate of the generator, ηG. */
  lrG: number;
  /** Learning rate of the discriminator, ηD. */
  lrD: number;
  /** Discriminator steps per generator step. */
  kD: number;
  /** Seed of the weights, the data and the noise. */
  seed: number;
  /** Which generator loss is minimised: −log D(G(z)) or log(1 − D(G(z))). */
  gLoss: GeneratorLossId;
  /** Discriminator-only steps done before the first generator step (a "head start" for D). */
  headStart: number;
}

export interface Architecture {
  hiddenG: number;
  hiddenD: number;
  batch: number;
  /** Number of fixed points used for the picture and the measurements. */
  evalSize: number;
}

export const ARCHITECTURES: Record<DatasetId, Architecture> = {
  gauss1d: { hiddenG: 12, hiddenD: 12, batch: 64, evalSize: 400 },
  ring8: { hiddenG: 24, hiddenD: 24, batch: 64, evalSize: 400 },
};

/** One record per generator step. */
export interface StepRecord {
  step: number;
  /** Discriminator loss of the last D step: −mean log D(x) − mean log(1 − D(G(z))). */
  lossD: number;
  /** Non-saturating generator loss, −mean log D(G(z)), whichever loss the generator really minimises. */
  lossG: number;
  /** Mean D on the real / generated batch of the last D step. */
  dReal: number;
  dFake: number;
  /** ‖∇θ ℒG‖ of the loss the generator really uses. */
  gradG: number;
}

export interface Metrics {
  step: number;
  /** Mean D(x) on the fixed real points / on the fixed generated points. */
  dReal: number;
  dFake: number;
  /** Mean and standard deviation of the generated samples (1D), or of the radius (2D). */
  genMean: number;
  genStd: number;
  /** 2D: number of the 8 modes that hold at least `MODE_MIN_SHARE` of the generated points (within `MODE_RADIUS`). 1D: 0. */
  modes: number;
  /** 2D: share of the generated points lying within `MODE_RADIUS` of some mode. 1D: 0. */
  inModes: number;
  /** 1D: Jensen–Shannon divergence (nats) between the real and generated histograms; 2D: 0. */
  js: number;
}

export const MODE_RADIUS = 3 * RING.std;
export const MODE_MIN_SHARE = 0.02;
/** A metrics snapshot is stored every this many generator steps. */
export const SNAPSHOT_EVERY = 25;

export class GanTrainer {
  readonly dataset: Dataset;
  readonly arch: Architecture;
  settings: GanSettings;
  readonly G: Mlp;
  readonly D: Mlp;
  step = 0;
  readonly history: StepRecord[] = [];
  /** `metrics()` every `SNAPSHOT_EVERY` steps, starting at step 0. */
  readonly snapshots: Metrics[] = [];
  /** True once a loss or a gradient stopped being finite: training stops there. */
  diverged = false;
  /** Fixed real points and fixed noise, for the picture and the measurements (independent of the training stream). */
  readonly evalReal: Float64Array;
  readonly evalZ: Float64Array;

  private uniform: () => number;
  private normal: () => number;
  private xReal: Float64Array;
  private xMix: Float64Array;
  private zBatch: Float64Array;
  private dOut: Float64Array;

  constructor(settings: GanSettings) {
    this.settings = { ...settings };
    this.dataset = datasets[settings.dataset];
    this.arch = ARCHITECTURES[settings.dataset];
    const initUniform = mulberry32(settings.seed * 1009 + 17);
    this.G = new Mlp([this.dataset.zDim, this.arch.hiddenG, this.arch.hiddenG, this.dataset.dim], initUniform);
    this.D = new Mlp([this.dataset.dim, this.arch.hiddenD, this.arch.hiddenD, 1], initUniform);
    this.uniform = mulberry32(settings.seed * 7919 + 3);
    this.normal = gaussianSource(this.uniform);

    const evalUniform = mulberry32(settings.seed * 104729 + 5);
    const evalNormal = gaussianSource(evalUniform);
    const n = this.arch.evalSize;
    this.evalReal = new Float64Array(n * this.dataset.dim);
    sampleReal(settings.dataset, n, evalUniform, evalNormal, this.evalReal);
    this.evalZ = new Float64Array(n * this.dataset.zDim);
    for (let i = 0; i < this.evalZ.length; i++) this.evalZ[i] = evalNormal();

    const m = this.arch.batch;
    this.xReal = new Float64Array(m * this.dataset.dim);
    this.xMix = new Float64Array(2 * m * this.dataset.dim);
    this.zBatch = new Float64Array(m * this.dataset.zDim);
    this.dOut = new Float64Array(2 * m);
    for (let i = 0; i < Math.round(settings.headStart); i++) this.discriminatorStep();
    this.snapshots.push(this.metrics());
  }

  /** Updates the settings that may change during a run; the seed and the dataset are fixed at construction. */
  configure(changes: Partial<Pick<GanSettings, 'lrG' | 'lrD' | 'kD' | 'gLoss'>>): void {
    this.settings = { ...this.settings, ...changes };
  }

  /** One discriminator step on a fresh batch of real and generated points; returns ℒD and the mean D on each half. */
  private discriminatorStep(): { lossD: number; dReal: number; dFake: number } {
    const m = this.arch.batch;
    const dim = this.dataset.dim;
    const zDim = this.dataset.zDim;
    sampleReal(this.settings.dataset, m, this.uniform, this.normal, this.xReal);
    for (let i = 0; i < m * zDim; i++) this.zBatch[i] = this.normal();
    const fake = this.G.forward(this.zBatch, m);
    this.xMix.set(this.xReal, 0);
    this.xMix.set(fake, m * dim);
    const s = this.D.forward(this.xMix, 2 * m);
    let lossD = 0;
    let dReal = 0;
    let dFake = 0;
    for (let i = 0; i < m; i++) {
      const pr = sigmoid(s[i]);
      const pf = sigmoid(s[m + i]);
      lossD += softplus(-s[i]) + softplus(s[m + i]);
      dReal += pr;
      dFake += pf;
      this.dOut[i] = -(1 - pr) / m; // ∂/∂s of softplus(−s)/m
      this.dOut[m + i] = pf / m; // ∂/∂s of softplus(s)/m
    }
    this.D.zeroGrad();
    this.D.backward(this.dOut, 2 * m);
    this.D.sgdStep(this.settings.lrD);
    return { lossD: lossD / m, dReal: dReal / m, dFake: dFake / m };
  }

  /** One generator step: `kD` discriminator steps, then one generator step. */
  train(): StepRecord {
    if (this.diverged && this.history.length > 0) return this.history[this.history.length - 1];
    const { lrG, kD, gLoss } = this.settings;
    const m = this.arch.batch;
    const zDim = this.dataset.zDim;
    let seen = { lossD: 0, dReal: 0, dFake: 0 };
    for (let rep = 0; rep < Math.max(1, Math.round(kD)); rep++) seen = this.discriminatorStep();
    const { lossD, dReal, dFake } = seen;

    // Generator step: gradient through D, D itself is not updated.
    for (let i = 0; i < m * zDim; i++) this.zBatch[i] = this.normal();
    const fake = this.G.forward(this.zBatch, m);
    const s = this.D.forward(fake, m);
    let lossG = 0;
    for (let i = 0; i < m; i++) {
      const p = sigmoid(s[i]);
      lossG += softplus(-s[i]); // −log D(G(z)), reported for both variants
      // ∂ℒG/∂s: non-saturating ℒ = softplus(−s) → −(1 − D); saturating ℒ = log(1 − D) = −softplus(s) → −D
      this.dOut[i] = (gLoss === 'nonsaturating' ? -(1 - p) : -p) / m;
    }
    lossG /= m;
    const dFakeInput = this.D.backward(this.dOut, m, false);
    this.G.zeroGrad();
    this.G.backward(dFakeInput, m);
    const gradG = this.G.gradNorm();
    this.G.sgdStep(lrG);

    this.step += 1;
    const record: StepRecord = { step: this.step, lossD, lossG, dReal, dFake, gradG };
    if (![lossD, lossG, dReal, dFake, gradG].every(Number.isFinite)) this.diverged = true;
    this.history.push(record);
    if (this.step % SNAPSHOT_EVERY === 0) this.snapshots.push(this.metrics());
    return record;
  }

  run(steps: number): void {
    for (let i = 0; i < steps; i++) this.train();
  }

  /** The fixed noise pushed through the current generator (evalSize × dim). */
  generated(): Float64Array {
    return Float64Array.from(this.G.forward(this.evalZ, this.arch.evalSize));
  }

  /** D(x) for each row of `points`. */
  discriminate(points: Float64Array, n: number): Float64Array {
    const s = this.D.forward(points, n);
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = sigmoid(s[i]);
    return out;
  }

  /**
   * Where the generator's gradient pushes a point: −∇ₓℒG(x) = w(x) ∇ₓ s(x) with w = 1 − D (non-saturating) or D (saturating).
   * Returns n × dim.
   */
  push(points: Float64Array, n: number): Float64Array {
    const s = this.D.forward(points, n);
    const w = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const p = sigmoid(s[i]);
      w[i] = this.settings.gLoss === 'nonsaturating' ? 1 - p : p;
    }
    const grad = this.D.backward(new Float64Array(n).fill(1), n, false);
    const out = new Float64Array(n * this.dataset.dim);
    for (let i = 0; i < n; i++) for (let c = 0; c < this.dataset.dim; c++) out[i * this.dataset.dim + c] = w[i] * grad[i * this.dataset.dim + c];
    return out;
  }

  metrics(): Metrics {
    const n = this.arch.evalSize;
    const gen = this.generated();
    const dr = this.discriminate(this.evalReal, n);
    const df = this.discriminate(gen, n);
    let dReal = 0;
    let dFake = 0;
    for (let i = 0; i < n; i++) {
      dReal += dr[i];
      dFake += df[i];
    }
    dReal /= n;
    dFake /= n;
    if (this.dataset.dim === 1) {
      let mean = 0;
      for (let i = 0; i < n; i++) mean += gen[i];
      mean /= n;
      let v = 0;
      for (let i = 0; i < n; i++) v += (gen[i] - mean) ** 2;
      return { step: this.step, dReal, dFake, genMean: mean, genStd: Math.sqrt(v / n), modes: 0, inModes: 0, js: jsDivergence1d(gen) };
    }
    let rMean = 0;
    const radii = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      radii[i] = Math.hypot(gen[2 * i], gen[2 * i + 1]);
      rMean += radii[i];
    }
    rMean /= n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (radii[i] - rMean) ** 2;
    const counts = modeCounts(gen);
    const inModes = counts.reduce((a, b) => a + b, 0) / n;
    const modes = counts.filter((c) => c >= MODE_MIN_SHARE * n).length;
    return { step: this.step, dReal, dFake, genMean: rMean, genStd: Math.sqrt(v / n), modes, inModes, js: 0 };
  }
}

// ---------------------------------------------------------------------------------------------------------
// Measurements
// ---------------------------------------------------------------------------------------------------------

/** Per-mode counts of the points lying within `MODE_RADIUS` of each of the 8 centres. */
export function modeCounts(points: Float64Array): number[] {
  const centers = ringCenters();
  const counts = new Array<number>(RING.modes).fill(0);
  for (let i = 0; i < points.length / 2; i++) {
    for (let k = 0; k < RING.modes; k++) {
      if (Math.hypot(points[2 * i] - centers[k][0], points[2 * i + 1] - centers[k][1]) <= MODE_RADIUS) {
        counts[k] += 1;
        break;
      }
    }
  }
  return counts;
}

/** Number of modes holding at least `MODE_MIN_SHARE` of all the generated points. */
export function modesCovered(points: Float64Array): number {
  const n = points.length / 2;
  return modeCounts(points).filter((c) => c >= MODE_MIN_SHARE * n).length;
}

const HIST_BINS = 40;
const HIST_RANGE: [number, number] = [-5, 5];

/** Histogram (probabilities per bin) of 1D points on the fixed grid [−5, 5]. */
export function histogram1d(points: ArrayLike<number>): Float64Array {
  const bins = new Float64Array(HIST_BINS);
  const width = (HIST_RANGE[1] - HIST_RANGE[0]) / HIST_BINS;
  let inside = 0;
  for (let i = 0; i < points.length; i++) {
    const b = Math.floor((points[i] - HIST_RANGE[0]) / width);
    if (b >= 0 && b < HIST_BINS) {
      bins[b] += 1;
      inside += 1;
    }
  }
  if (inside > 0) for (let b = 0; b < HIST_BINS; b++) bins[b] /= points.length;
  return bins;
}

/** Jensen–Shannon divergence in nats between the exact real histogram (same bins) and the one of `points`. */
export function jsDivergence1d(points: ArrayLike<number>): number {
  const q = histogram1d(points);
  const width = (HIST_RANGE[1] - HIST_RANGE[0]) / HIST_BINS;
  const p = new Float64Array(HIST_BINS);
  let total = 0;
  for (let b = 0; b < HIST_BINS; b++) {
    const x = HIST_RANGE[0] + (b + 0.5) * width;
    p[b] = gaussPdf(x, GAUSS_1D.mean, GAUSS_1D.std) * width;
    total += p[b];
  }
  let qTotal = 0;
  for (let b = 0; b < HIST_BINS; b++) {
    p[b] /= total;
    qTotal += q[b];
  }
  if (qTotal === 0) return Math.log(2);
  let js = 0;
  for (let b = 0; b < HIST_BINS; b++) {
    const qb = q[b] / qTotal;
    const mid = (p[b] + qb) / 2;
    if (p[b] > 0) js += 0.5 * p[b] * Math.log(p[b] / mid);
    if (qb > 0) js += 0.5 * qb * Math.log(qb / mid);
  }
  return js;
}

/** Optimal discriminator for a fixed generator: D*(x) = p_data(x) / (p_data(x) + p_g(x)). */
export function optimalDiscriminator(pData: number, pG: number): number {
  const total = pData + pG;
  return total > 0 ? pData / total : 0.5;
}

/** Gaussian kernel density estimate of `samples` at each of `xs` (1D). */
export function kde1d(samples: ArrayLike<number>, xs: ArrayLike<number>, bandwidth: number): Float64Array {
  const out = new Float64Array(xs.length);
  const norm = 1 / (samples.length * bandwidth * Math.sqrt(2 * Math.PI));
  for (let j = 0; j < xs.length; j++) {
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      const u = (xs[j] - samples[i]) / bandwidth;
      sum += Math.exp(-0.5 * u * u);
    }
    out[j] = sum * norm;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------
// What is going on? (the badge of the lab, and the checks of the tests)
// ---------------------------------------------------------------------------------------------------------

export type Regime = 'starting' | 'learning' | 'matched' | 'vanishing' | 'oscillating' | 'collapsed' | 'away' | 'diverged';

/** Number of direction changes larger than `minJump` in a series. */
export function reversals(values: readonly number[], minJump: number): number {
  let count = 0;
  for (let i = 2; i < values.length; i++) {
    const a = values[i - 1] - values[i - 2];
    const b = values[i] - values[i - 1];
    if (a * b < 0 && Math.abs(b) > minJump) count += 1;
  }
  return count;
}

/** The snapshots of the last `window` steps. */
export function recentSnapshots(trainer: GanTrainer, window: number): Metrics[] {
  return trainer.snapshots.filter((m) => m.step > trainer.step - window);
}

/** Mean ‖∇θ ℒG‖ over the last `n` steps. */
export function recentGradG(trainer: GanTrainer, n = 50): number {
  const h = trainer.history.slice(-n);
  return h.length === 0 ? 0 : h.reduce((a, r) => a + r.gradG, 0) / h.length;
}

/**
 * Diagnosis of the current state. The thresholds are the ones quoted by the lab: "matched" means that the generated
 * distribution is close to the data (1D: mean, spread and JS divergence; 2D: nearly all modes), "vanishing" that the
 * discriminator wins (D ≈ 1 on real data, ≈ 0 on generated data), "oscillating" that the generated mean keeps swinging and
 * "away" that the generated points have left the data (1D: mean more than 4 from the data; 2D: under 5% in the modes).
 */
export function classifyRegime(trainer: GanTrainer): Regime {
  if (trainer.diverged) return 'diverged';
  if (trainer.step < 100) return 'starting';
  const m = trainer.snapshots[trainer.snapshots.length - 1];
  if (!m) return 'starting';
  if (m.dReal > 0.97 && m.dFake < 0.03) return 'vanishing';
  if (trainer.dataset.dim === 1) {
    const swing = recentSnapshots(trainer, 600).map((s) => s.genMean);
    if (swing.length >= 12 && Math.max(...swing) - Math.min(...swing) >= 1.2 && reversals(swing, 0.3) >= 6) return 'oscillating';
    const near = Math.abs(m.genMean - GAUSS_1D.mean) < 0.35 && Math.abs(m.genStd - GAUSS_1D.std) < 0.3 && m.js < 0.15;
    if (near && Math.abs(m.dReal - 0.5) < 0.15 && Math.abs(m.dFake - 0.5) < 0.15) return 'matched';
    if (trainer.step >= 300 && Math.abs(m.genMean - GAUSS_1D.mean) > 4) return 'away';
    return 'learning';
  }
  if (m.modes >= 7 && m.inModes >= 0.35) return 'matched';
  if (trainer.step >= 300 && m.modes <= 4 && m.inModes >= 0.4) return 'collapsed';
  if (trainer.step >= 300 && m.inModes < 0.05) return 'away';
  return 'learning';
}
