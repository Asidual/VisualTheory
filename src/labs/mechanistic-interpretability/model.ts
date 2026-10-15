/*
 * Models of the mechanistic-interpretability lab: the toy model of superposition (Elhage et al. 2022) and a sparse
 * autoencoder (Bricken et al. 2023) trained on its hidden vectors. Everything is plain TypeScript, seeded and
 * deterministic: the same settings always give the same numbers.
 */

// ---------------------------------------------------------------------------------------------------------------
// Random numbers and small linear algebra
// ---------------------------------------------------------------------------------------------------------------

/** mulberry32: small seeded generator, uniform in [0, 1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal sample (Box-Muller). */
export function gauss(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export type Matrix = number[][];

export const relu = (v: number) => (v > 0 ? v : 0);

const zeros = (r: number, c: number): Matrix => Array.from({ length: r }, () => new Array<number>(c).fill(0));

/** Gram matrix WᵀW of the columns of W (n × n for an m × n matrix). */
export function gram(W: Matrix): Matrix {
  const m = W.length;
  const n = W[0].length;
  const G = zeros(n, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let k = 0; k < m; k++) s += W[k][i] * W[k][j];
      G[i][j] = s;
    }
  }
  return G;
}

/** x′ = ReLU(WᵀWx + b): the ReLU output model of the toy model of superposition. */
export function toyReconstruct(W: Matrix, b: readonly number[], x: readonly number[]): number[] {
  const m = W.length;
  const n = W[0].length;
  const h = new Array<number>(m).fill(0);
  for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) h[k] += W[k][j] * x[j];
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    let z = b[i];
    for (let k = 0; k < m; k++) z += W[k][i] * h[k];
    out[i] = relu(z);
  }
  return out;
}

export const columnNorm = (W: Matrix, i: number): number => Math.hypot(...W.map((row) => row[i]));

// ---------------------------------------------------------------------------------------------------------------
// Easy: three fixed arrangements of n = 5 features in m = 2 dimensions
// ---------------------------------------------------------------------------------------------------------------

export const N_FEATURES = 5;
export const M_DIM = 2;

export type PresetId = 'orthogonal' | 'antipodal' | 'pentagon';
export const presetIds: readonly PresetId[] = ['orthogonal', 'antipodal', 'pentagon'];

const round6 = (v: number) => Math.round(v * 1e6) / 1e6;

/** Columns of W for each arrangement (row 0 = first coordinate, row 1 = second). */
export function presetW(id: PresetId): Matrix {
  if (id === 'orthogonal') {
    return [
      [1, 0, 0, 0, 0],
      [0, 1, 0, 0, 0],
    ];
  }
  if (id === 'antipodal') {
    return [
      [1, -1, 0, 0, 0],
      [0, 0, 1, -1, 0],
    ];
  }
  const angle = (k: number) => (2 * Math.PI * k) / N_FEATURES;
  return [
    Array.from({ length: N_FEATURES }, (_, k) => round6(Math.cos(angle(k)))),
    Array.from({ length: N_FEATURES }, (_, k) => round6(Math.sin(angle(k)))),
  ];
}

/** Number of features a hidden neuron (a row of W) reads with a weight of at least `tol` in absolute value. */
export function neuronFeatureCount(W: Matrix, neuron: number, tol = 0.2): number {
  return W[neuron].filter((w) => Math.abs(w) >= tol).length;
}

// ---------------------------------------------------------------------------------------------------------------
// Medium: the toy model trained with Adam on a seeded stream of sparse inputs
// ---------------------------------------------------------------------------------------------------------------

export interface ToySettings {
  /** S: probability that a feature is zero. */
  sparsity: number;
  /** α in the importance I_i = α^(i−1) (i = 1, …, 5). */
  decay: number;
  seed: number;
}

export const TOY_LR = 0.02;
/** One lab step = TOY_BLOCK Adam updates; the run lasts TOY_BLOCKS steps. */
export const TOY_BLOCK = 10;
export const TOY_BLOCKS = 100;
/** A feature counts as represented when ‖Wᵢ‖ is at least this. */
export const REPRESENTED_NORM = 0.5;
const VAL_SAMPLES = 2000;

export const importances = (decay: number): number[] => Array.from({ length: N_FEATURES }, (_, i) => Math.pow(decay, i));

/** One input: each feature is 0 with probability S, otherwise uniform in [0, 1]. */
export function sampleFeatures(rng: () => number, sparsity: number, n = N_FEATURES): number[] {
  return Array.from({ length: n }, () => (rng() < sparsity ? 0 : rng()));
}

export interface ToyState {
  settings: ToySettings;
  W: Matrix;
  b: number[];
  /** Number of Adam updates done so far. */
  t: number;
  rng: () => number;
  mW: Matrix;
  vW: Matrix;
  mb: number[];
  vb: number[];
  imp: number[];
  val: number[][];
  /** Validation loss after each block (index 0 = before training). */
  history: number[];
}

export function newToy(settings: ToySettings): ToyState {
  const rng = makeRng(settings.seed);
  const W = Array.from({ length: M_DIM }, () => Array.from({ length: N_FEATURES }, () => 0.3 * gauss(rng)));
  const valRng = makeRng(settings.seed + 7919);
  const val = Array.from({ length: VAL_SAMPLES }, () => sampleFeatures(valRng, settings.sparsity));
  const state: ToyState = {
    settings,
    W,
    b: new Array<number>(N_FEATURES).fill(0),
    t: 0,
    rng,
    mW: zeros(M_DIM, N_FEATURES),
    vW: zeros(M_DIM, N_FEATURES),
    mb: new Array<number>(N_FEATURES).fill(0),
    vb: new Array<number>(N_FEATURES).fill(0),
    imp: importances(settings.decay),
    val,
    history: [],
  };
  state.history.push(toyValLoss(state));
  return state;
}

/** Loss Σᵢ Iᵢ (xᵢ − x′ᵢ)² averaged over a set of inputs. */
export function toyLoss(W: Matrix, b: readonly number[], imp: readonly number[], data: readonly (readonly number[])[]): number {
  let total = 0;
  for (const x of data) {
    const out = toyReconstruct(W, b, x);
    for (let i = 0; i < out.length; i++) total += imp[i] * (x[i] - out[i]) ** 2;
  }
  return total / data.length;
}

/** Batch size: sparser inputs need larger batches, or too few active features reach the gradient. */
export const toyBatch = (sparsity: number): number => (sparsity > 0.95 ? 1024 : 256);

/** `count` Adam updates on fresh mini-batches of the seeded stream. */
export function trainToy(s: ToyState, count: number): void {
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;
  const n = N_FEATURES;
  const S = s.settings.sparsity;
  const batch = toyBatch(S);
  const x = new Float64Array(n);
  const g = new Float64Array(n);
  const gb = new Float64Array(n);
  const gW = [new Float64Array(n), new Float64Array(n)];
  for (let u = 0; u < count; u++) {
    gb.fill(0);
    gW[0].fill(0);
    gW[1].fill(0);
    const [w0, w1] = s.W;
    let zeroCount = 0;
    for (let k = 0; k < batch; k++) {
      let any = false;
      for (let j = 0; j < n; j++) {
        x[j] = s.rng() < S ? 0 : s.rng();
        if (x[j] !== 0) any = true;
      }
      if (!any) {
        zeroCount += 1;
        continue;
      }
      let h0 = 0;
      let h1 = 0;
      for (let j = 0; j < n; j++) {
        h0 += w0[j] * x[j];
        h1 += w1[j] * x[j];
      }
      let wg0 = 0;
      let wg1 = 0;
      for (let i = 0; i < n; i++) {
        const z = s.b[i] + w0[i] * h0 + w1[i] * h1;
        const gi = z > 0 ? (2 * s.imp[i] * (z - x[i])) / batch : 0;
        g[i] = gi;
        gb[i] += gi;
        wg0 += w0[i] * gi;
        wg1 += w1[i] * gi;
      }
      for (let i = 0; i < n; i++) {
        gW[0][i] += h0 * g[i] + wg0 * x[i];
        gW[1][i] += h1 * g[i] + wg1 * x[i];
      }
    }
    // An all-zero input has h = 0, so the output is ReLU(b) and only the bias receives a gradient.
    if (zeroCount > 0) for (let i = 0; i < n; i++) if (s.b[i] > 0) gb[i] += (zeroCount * 2 * s.imp[i] * s.b[i]) / batch;
    s.t += 1;
    const c1 = 1 - Math.pow(beta1, s.t);
    const c2 = 1 - Math.pow(beta2, s.t);
    for (let k = 0; k < M_DIM; k++) {
      for (let i = 0; i < n; i++) {
        const gr = gW[k][i];
        s.mW[k][i] = beta1 * s.mW[k][i] + (1 - beta1) * gr;
        s.vW[k][i] = beta2 * s.vW[k][i] + (1 - beta2) * gr * gr;
        s.W[k][i] -= (TOY_LR * (s.mW[k][i] / c1)) / (Math.sqrt(s.vW[k][i] / c2) + eps);
      }
    }
    for (let i = 0; i < n; i++) {
      s.mb[i] = beta1 * s.mb[i] + (1 - beta1) * gb[i];
      s.vb[i] = beta2 * s.vb[i] + (1 - beta2) * gb[i] * gb[i];
      s.b[i] -= (TOY_LR * (s.mb[i] / c1)) / (Math.sqrt(s.vb[i] / c2) + eps);
    }
  }
}

export const toyValLoss = (s: ToyState): number => toyLoss(s.W, s.b, s.imp, s.val);

export const representedCount = (W: Matrix, threshold = REPRESENTED_NORM): number =>
  Array.from({ length: W[0].length }, (_, i) => columnNorm(W, i)).filter((r) => r >= threshold).length;

/** Training in blocks of TOY_BLOCK updates, recording the validation loss after each one. */
export function trainToyBlocks(s: ToyState, blocks: number): void {
  for (let b = 0; b < blocks; b++) {
    trainToy(s, TOY_BLOCK);
    s.history.push(toyValLoss(s));
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Easy: input and output of a fixed arrangement
// ---------------------------------------------------------------------------------------------------------------

export interface EasyResult {
  W: Matrix;
  /** WᵀW: how much each feature direction overlaps with every other. */
  G: Matrix;
  x: number[];
  out: number[];
  /** Squared error ‖x − x′‖². */
  error: number;
  /** Largest output among the features that are off: interference ("ghosts"). */
  ghost: number;
}

/** Input with `strength` on the active features, reconstructed with the same bias on every output. */
export function easyRun(preset: PresetId, active: readonly boolean[], strength: number, bias: number): EasyResult {
  const W = presetW(preset);
  const x = active.map((a) => (a ? strength : 0));
  const out = toyReconstruct(W, new Array<number>(N_FEATURES).fill(bias), x);
  const error = x.reduce((s, v, i) => s + (v - out[i]) ** 2, 0);
  const ghost = Math.max(0, ...out.filter((_, i) => !active[i]));
  return { W, G: gram(W), x, out, error, ghost };
}
