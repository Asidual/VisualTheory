/**
 * SimCLR in miniature: a seeded toy data set (K clusters in 8 dimensions), two random augmentations of every point
 * (Gaussian noise and random masking of coordinates), a small MLP encoder that ends with an L2 normalisation (so every
 * embedding lies on the unit circle), the NT-Xent loss, Adam. The class labels are used only to colour the points and
 * to measure the k-NN accuracy: never in training.
 */
import { gaussian, hashSeed, mulberry32 } from '../augmentation-early-stopping/rng';
import { alignment, knnAccuracy, uniformity } from './math';

export const SIMCLR = {
  classes: 4,
  perClass: 40,
  dim: 8,
  hidden: 16,
  /** Length of a run. */
  steps: 300,
  seed: 9201,
  noise: 0.3,
  mask: 0.25,
  lr: 0.01,
} as const;

export const TAU_RANGE = { min: 0.05, max: 1 } as const;
export const BATCH_RANGE = { min: 4, max: 64, step: 4 } as const;

export interface SimclrParams {
  /** Temperature τ. */
  tau: number;
  /** Number of items N per step (2N views). */
  batch: number;
  /** false = alignment only (the "no negatives" switch). */
  negatives: boolean;
}

export const defaultSimclr: SimclrParams = { tau: 0.5, batch: 32, negatives: true };

export interface Dataset {
  x: Float64Array[];
  labels: number[];
}

/** K clusters: a class mean of length 2 in a random direction, plus Gaussian spread of 0.7 per coordinate. */
export function makeDataset(): Dataset {
  const random = mulberry32(SIMCLR.seed);
  const means: number[][] = [];
  for (let k = 0; k < SIMCLR.classes; k++) {
    const m = Array.from({ length: SIMCLR.dim }, () => gaussian(random));
    const norm = Math.hypot(...m) || 1;
    means.push(m.map((v) => (2.2 * v) / norm));
  }
  const x: Float64Array[] = [];
  const labels: number[] = [];
  // The points are interleaved (class 0, 1, 2, 3, 0, 1, …) so that any prefix is balanced.
  for (let i = 0; i < SIMCLR.perClass; i++) {
    for (let k = 0; k < SIMCLR.classes; k++) {
      x.push(Float64Array.from(means[k], (v) => v + 0.7 * gaussian(random)));
      labels.push(k);
    }
  }
  return { x, labels };
}

let cachedData: Dataset | null = null;
/** The data set is the same for every run: built once. */
export function dataset(): Dataset {
  cachedData ??= makeDataset();
  return cachedData;
}

/** One random view: Gaussian noise, then every coordinate is set to 0 with probability `mask`. */
export function augment(x: Float64Array, random: () => number, noise = SIMCLR.noise, mask = SIMCLR.mask): Float64Array {
  return Float64Array.from(x, (v) => (random() < mask ? 0 : v + noise * gaussian(random)));
}

/**
 * NT-Xent of 2N unit vectors in which the positive of view i is view (i + N) mod 2N. The denominator of anchor i runs over
 * the other 2N − 1 views (k ≠ i: the self-similarity is not there), i.e. 2(N − 1) negatives. Returns the mean loss and its
 * gradient with respect to every z.
 */
export function ntXent(z: readonly (readonly [number, number])[], tau: number): { loss: number; dz: [number, number][] } {
  const m = z.length;
  const n = m / 2;
  const dz: [number, number][] = Array.from({ length: m }, () => [0, 0]);
  let loss = 0;
  for (let i = 0; i < m; i++) {
    const pos = (i + n) % m;
    const ks: number[] = [];
    const logits: number[] = [];
    for (let k = 0; k < m; k++) {
      if (k === i) continue;
      ks.push(k);
      logits.push((z[i][0] * z[k][0] + z[i][1] * z[k][1]) / tau);
    }
    const mx = Math.max(...logits);
    let sum = 0;
    for (const l of logits) sum += Math.exp(l - mx);
    const lse = mx + Math.log(sum);
    loss += lse - logits[ks.indexOf(pos)];
    ks.forEach((k, a) => {
      const g = (Math.exp(logits[a] - lse) - (k === pos ? 1 : 0)) / (tau * m);
      dz[i][0] += g * z[k][0];
      dz[i][1] += g * z[k][1];
      dz[k][0] += g * z[i][0];
      dz[k][1] += g * z[i][1];
    });
  }
  return { loss: loss / m, dz };
}

/** The "no negatives" loss: mean ‖z − z′‖² over the N positive pairs (view i and view i + N), and its gradient. */
export function alignmentOnly(z: readonly (readonly [number, number])[]): { loss: number; dz: [number, number][] } {
  const n = z.length / 2;
  const dz: [number, number][] = Array.from({ length: z.length }, () => [0, 0]);
  let loss = 0;
  for (let i = 0; i < n; i++) {
    const a = z[i];
    const b = z[i + n];
    loss += (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    dz[i][0] += (2 * (a[0] - b[0])) / n;
    dz[i][1] += (2 * (a[1] - b[1])) / n;
    dz[i + n][0] -= (2 * (a[0] - b[0])) / n;
    dz[i + n][1] -= (2 * (a[1] - b[1])) / n;
  }
  return { loss: loss / n, dz };
}

export class Mlp {
  w1: Float64Array; // hidden × dim
  b1: Float64Array;
  w2: Float64Array; // 2 × hidden
  b2: Float64Array;

  constructor(random: () => number) {
    const { dim, hidden } = SIMCLR;
    this.w1 = Float64Array.from({ length: hidden * dim }, () => gaussian(random) / Math.sqrt(dim));
    this.b1 = new Float64Array(hidden);
    this.w2 = Float64Array.from({ length: 2 * hidden }, () => gaussian(random) / Math.sqrt(hidden));
    this.b2 = new Float64Array(2);
  }

  /** Forward pass: hidden activations, raw output u and unit output z. */
  forward(x: Float64Array) {
    const { dim, hidden } = SIMCLR;
    const h = new Float64Array(hidden);
    for (let r = 0; r < hidden; r++) {
      let s = this.b1[r];
      for (let c = 0; c < dim; c++) s += this.w1[r * dim + c] * x[c];
      h[r] = Math.tanh(s);
    }
    const u: [number, number] = [this.b2[0], this.b2[1]];
    for (let r = 0; r < hidden; r++) {
      u[0] += this.w2[r] * h[r];
      u[1] += this.w2[hidden + r] * h[r];
    }
    const norm = Math.hypot(u[0], u[1]) || 1e-12;
    return { h, norm, z: [u[0] / norm, u[1] / norm] as [number, number] };
  }
}

export interface Pass {
  x: Float64Array;
  h: Float64Array;
  norm: number;
  z: [number, number];
}

/** Backpropagation through the normalisation and the MLP: gradients of [w1, b1, w2, b2] for the given ∂ℒ/∂z of every pass. */
export function backprop(net: Mlp, passes: readonly Pass[], dz: readonly (readonly [number, number])[]): Float64Array[] {
  const { dim, hidden } = SIMCLR;
  const gw1 = new Float64Array(hidden * dim);
  const gb1 = new Float64Array(hidden);
  const gw2 = new Float64Array(2 * hidden);
  const gb2 = new Float64Array(2);
  passes.forEach(({ z, norm, h, x: input }, i) => {
    const radial = dz[i][0] * z[0] + dz[i][1] * z[1];
    const du = [(dz[i][0] - radial * z[0]) / norm, (dz[i][1] - radial * z[1]) / norm];
    gb2[0] += du[0];
    gb2[1] += du[1];
    for (let r = 0; r < hidden; r++) {
      gw2[r] += du[0] * h[r];
      gw2[hidden + r] += du[1] * h[r];
      const dh = du[0] * net.w2[r] + du[1] * net.w2[hidden + r];
      const dpre = dh * (1 - h[r] * h[r]);
      gb1[r] += dpre;
      for (let c = 0; c < dim; c++) gw1[r * dim + c] += dpre * input[c];
    }
  });
  return [gw1, gb1, gw2, gb2];
}

/** Adam on a flat list of parameter arrays. */
class Adam {
  m: Float64Array[];
  v: Float64Array[];
  t = 0;
  constructor(params: Float64Array[]) {
    this.m = params.map((p) => new Float64Array(p.length));
    this.v = params.map((p) => new Float64Array(p.length));
  }
  update(params: Float64Array[], grads: Float64Array[], lr: number) {
    this.t++;
    const b1 = 0.9;
    const b2 = 0.999;
    const c1 = 1 - b1 ** this.t;
    const c2 = 1 - b2 ** this.t;
    params.forEach((p, k) => {
      for (let i = 0; i < p.length; i++) {
        const g = grads[k][i];
        this.m[k][i] = b1 * this.m[k][i] + (1 - b1) * g;
        this.v[k][i] = b2 * this.v[k][i] + (1 - b2) * g * g;
        p[i] -= (lr * (this.m[k][i] / c1)) / (Math.sqrt(this.v[k][i] / c2) + 1e-8);
      }
    });
  }
}

export interface Metrics {
  /** Training loss of the step (NaN before the first step). */
  loss: number;
  align: number;
  unif: number;
  acc: number;
}

/** A SimCLR run: `step(params)` does one update; `history` has one entry per step, entry 0 being the untrained encoder. */
export class SimclrTrainer {
  readonly data = dataset();
  readonly history: Metrics[] = [];
  private net: Mlp;
  private adam: Adam;
  private random: () => number;
  private evalViews: { a: Float64Array; b: Float64Array }[];
  steps = 0;

  constructor(seed = SIMCLR.seed) {
    this.random = mulberry32(hashSeed(seed, 1));
    this.net = new Mlp(this.random);
    this.adam = new Adam([this.net.w1, this.net.b1, this.net.w2, this.net.b2]);
    // Two fixed views of every point, to measure the alignment always on the same pairs.
    this.evalViews = this.data.x.map((x, i) => ({
      a: augment(x, mulberry32(hashSeed(seed, 2, i))),
      b: augment(x, mulberry32(hashSeed(seed, 3, i))),
    }));
    this.history.push({ loss: NaN, ...this.measure() });
  }

  /** Embeddings of the clean points on the unit circle. */
  embed(): [number, number][] {
    return this.data.x.map((x) => this.net.forward(x).z);
  }

  private measure(): Omit<Metrics, 'loss'> {
    const z = this.embed();
    const za = this.evalViews.map((v) => this.net.forward(v.a).z);
    const zb = this.evalViews.map((v) => this.net.forward(v.b).z);
    return { align: alignment(za, zb), unif: uniformity(z), acc: knnAccuracy(z, this.data.labels) };
  }

  /** One training step with the given temperature, batch size and negatives switch. */
  step({ tau, batch, negatives }: SimclrParams): Metrics {
    const { x } = this.data;
    const n = Math.max(2, Math.min(Math.round(batch), x.length));
    // N distinct items (partial Fisher–Yates)
    const idx = Array.from({ length: x.length }, (_, i) => i);
    for (let i = 0; i < n; i++) {
      const j = i + Math.floor(this.random() * (x.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    // views 0..n−1: first view of items, n..2n−1: second view; the positive of view i is (i + n) mod 2n
    const passes: Pass[] = [];
    for (let v = 0; v < 2; v++) {
      for (let i = 0; i < n; i++) {
        const input = augment(x[idx[i]], this.random);
        passes.push({ x: input, ...this.net.forward(input) });
      }
    }
    const views = passes.map((p) => p.z);
    const { loss, dz } = negatives ? ntXent(views, tau) : alignmentOnly(views);

    const grads = backprop(this.net, passes, dz);
    this.adam.update([this.net.w1, this.net.b1, this.net.w2, this.net.b2], grads, SIMCLR.lr);
    this.steps++;
    const metrics = { loss, ...this.measure() };
    this.history.push(metrics);
    return metrics;
  }

  get last(): Metrics {
    return this.history[this.history.length - 1];
  }
}

/** Runs a whole training with fixed parameters (tests and reduced motion). */
export function runSimclr(params: SimclrParams, steps: number = SIMCLR.steps, seed = SIMCLR.seed): SimclrTrainer {
  const trainer = new SimclrTrainer(seed);
  for (let i = 0; i < steps; i++) trainer.step(params);
  return trainer;
}

