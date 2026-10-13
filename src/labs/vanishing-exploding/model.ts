/**
 * Pure math of the vanishing/exploding-gradients lab: a deep MLP of `depth` square layers, a forward pass,
 * a REAL backward pass (the recurrence of the backpropagation lesson) on a seeded batch, per-layer gradient
 * norms and global-norm gradient clipping. No React, no DOM.
 *
 * Network (biases are zero and left out):
 *   a⁽⁰⁾ = x,   z⁽ˡ⁾ = W⁽ˡ⁾ a⁽ˡ⁻¹⁾,   a⁽ˡ⁾ = φ(z⁽ˡ⁾) for l < L,   output z⁽ᴸ⁾ (linear)
 *   loss ℒ = (1 / 2B) Σ_b ‖z⁽ᴸ⁾_b − y_b‖²
 * Backward:
 *   δ⁽ᴸ⁾ = (z⁽ᴸ⁾ − y) / B,   δ⁽ˡ⁾ = (W⁽ˡ⁺¹⁾ᵀ δ⁽ˡ⁺¹⁾) ⊙ φ′(z⁽ˡ⁾),   ∂ℒ/∂W⁽ˡ⁾ = Σ_b δ⁽ˡ⁾_b a⁽ˡ⁻¹⁾_bᵀ
 */

export type Activation = 'sigmoid' | 'tanh' | 'relu';
export const activations: readonly Activation[] = ['sigmoid', 'tanh', 'relu'];

/** Neurons per layer (every layer is width × width). */
export const WIDTH = 24;
/** Samples in the batch. */
export const BATCH = 16;
/** Seed of the batch and of the weights: the lab is fully deterministic. */
export const SEED = 7;

export const DEPTH_RANGE = { min: 2, max: 30 } as const;
export const SCALE_RANGE = { min: 0.1, max: 4 } as const;
export const CLIP_RANGE = { min: 0.1, max: 1000 } as const;

/** Regime thresholds on the ratios r = ‖g₁‖ / ‖g_L‖ and r_δ = ‖δ⁽¹⁾‖ / ‖δ⁽ᴸ⁾‖. */
export const VANISHING_RATIO = 0.01;
export const EXPLODING_RATIO = 100;

export type Regime = 'vanishing' | 'balanced' | 'exploding';

export interface Params {
  depth: number;
  activation: Activation;
  /** Multiplier of the standard deviation of He (ReLU) or Xavier (sigmoid, tanh) initialization. */
  scale: number;
  clip: boolean;
  /** Clipping threshold τ on the global gradient norm. */
  threshold: number;
}

export interface Result {
  depth: number;
  /** ‖∂ℒ/∂W⁽ˡ⁾‖_F for l = 1..L (index 0 = layer 1, next to the input). */
  norms: number[];
  /** The same norms after clipping (equal to `norms` when clipping is off or inactive). */
  clippedNorms: number[];
  /** ‖δ⁽ˡ⁾‖ for l = 1..L: the backpropagated error signal. */
  deltaNorms: number[];
  loss: number;
  /** ∂ℒ/∂W⁽ˡ⁾ for l = 1..L, each a row-major WIDTH × WIDTH array (used by the tests to check against finite differences). */
  gradients: Float64Array[];
  totalBefore: number;
  totalAfter: number;
  /** Factor applied to every gradient: min(1, τ/‖g‖) with clipping on, else 1. */
  clipFactor: number;
  clipped: boolean;
  /** r = ‖g₁‖ / ‖g_L‖: first over last layer, weight gradients. */
  ratio: number;
  /** r_δ = ‖δ⁽¹⁾‖ / ‖δ⁽ᴸ⁾‖: the same for the backpropagated error signal. */
  deltaRatio: number;
  /** Measured geometric-mean factor per layer of the error signal, r_δ^(1/(L−1)). */
  rhoMeasured: number;
  /** Predicted factor per layer, c·g·√(mean φ′²) (see the lesson). */
  rhoPredicted: number;
  regime: Regime;
}

// ---- Seeded random numbers -------------------------------------------------------------------------------------

/** mulberry32: 32-bit seeded generator, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal numbers by the Box–Muller transform. */
export function gaussian(rand: () => number): () => number {
  return () => {
    const u = Math.max(rand(), 1e-12);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

type Matrix = Float64Array[]; // rows

function normalMatrix(rows: number, cols: number, seed: number): Matrix {
  const z = gaussian(mulberry32(seed));
  return Array.from({ length: rows }, () => Float64Array.from({ length: cols }, () => z()));
}

let batchCache: { x: Matrix; y: Matrix } | null = null;
/** The seeded batch: B inputs x_b and B targets y_b, all standard normal vectors of length WIDTH. */
export function makeBatch(): { x: Matrix; y: Matrix } {
  batchCache ??= { x: normalMatrix(BATCH, WIDTH, SEED), y: normalMatrix(BATCH, WIDTH, SEED + 1) };
  return batchCache;
}

const weightCache = new Map<number, Matrix>();
/** Standard-normal draws of the weights of layer l (1-based): independent of the depth, so adding layers keeps the old ones. */
export function baseWeights(layer: number): Matrix {
  let w = weightCache.get(layer);
  if (!w) {
    w = normalMatrix(WIDTH, WIDTH, SEED * 1000 + 17 * layer);
    weightCache.set(layer, w);
  }
  return w;
}

// ---- Activations ------------------------------------------------------------------------------------------------

export function phi(activation: Activation, z: number): number {
  switch (activation) {
    case 'sigmoid':
      return 1 / (1 + Math.exp(-z));
    case 'tanh':
      return Math.tanh(z);
    case 'relu':
      return z > 0 ? z : 0;
  }
}

/** φ′(z), computed from z. */
export function dphi(activation: Activation, z: number): number {
  switch (activation) {
    case 'sigmoid': {
      const s = 1 / (1 + Math.exp(-z));
      return s * (1 - s);
    }
    case 'tanh': {
      const t = Math.tanh(z);
      return 1 - t * t;
    }
    case 'relu':
      return z > 0 ? 1 : 0;
  }
}

/** Largest value of φ′: 1/4 for the sigmoid, 1 for tanh and ReLU. */
export const maxDerivative: Record<Activation, number> = { sigmoid: 0.25, tanh: 1, relu: 1 };

/** Standard deviation of the weights at scale 1, for a layer with `fanIn` inputs: He √(2/n) for ReLU, Xavier √(1/n) otherwise. */
export function initStd(activation: Activation, fanIn: number = WIDTH): number {
  return Math.sqrt((activation === 'relu' ? 2 : 1) / fanIn);
}

/** g in ρ = c·g·√(mean φ′²): the gain of the weights alone, √2 for He and 1 for Xavier. */
export const weightGain = (activation: Activation): number => (activation === 'relu' ? Math.SQRT2 : 1);

// ---- Forward and backward ---------------------------------------------------------------------------------------

const BIG = 1e300;
const finite = (v: number): number => (Number.isFinite(v) ? Math.min(BIG, Math.max(-BIG, v)) : v > 0 ? BIG : v < 0 ? -BIG : 0);

function matVec(w: Matrix, scale: number, v: Float64Array): Float64Array {
  return Float64Array.from(w, (row) => {
    let s = 0;
    for (let j = 0; j < row.length; j++) s += row[j] * v[j];
    return s * scale;
  });
}

function matTVec(w: Matrix, scale: number, v: Float64Array): Float64Array {
  const out = new Float64Array(WIDTH);
  for (let i = 0; i < w.length; i++) {
    const row = w[i];
    for (let j = 0; j < row.length; j++) out[j] += row[j] * v[i];
  }
  for (let j = 0; j < WIDTH; j++) out[j] *= scale;
  return out;
}

const normOf = (v: ArrayLike<number>): number => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
};

/** Exploding or vanishing as soon as either the weight gradients or the error signal are off by more than two decades. */
export function classifyRegime(ratio: number, deltaRatio: number): Regime {
  if (ratio > EXPLODING_RATIO || deltaRatio > EXPLODING_RATIO) return 'exploding';
  if (ratio < VANISHING_RATIO || deltaRatio < VANISHING_RATIO) return 'vanishing';
  return 'balanced';
}

/** Adds `delta` to one entry of the (scaled) weight matrix of a layer: only used to check the gradient by finite differences. */
export interface Perturbation {
  layer: number;
  row: number;
  col: number;
  delta: number;
}

/** Runs the forward pass, the real backward pass and the clipping for one parameter set. */
export function compute(params: Params, perturb?: Perturbation): Result {
  const L = Math.round(Math.min(DEPTH_RANGE.max, Math.max(DEPTH_RANGE.min, params.depth)));
  const { activation } = params;
  const c = initStd(activation) * params.scale;
  const { x, y } = makeBatch();

  // Forward: keep every a⁽ˡ⁻¹⁾ and z⁽ˡ⁾ of every sample.
  const a: Float64Array[][] = [x.map((v) => Float64Array.from(v))]; // a[l][b], l = 0..L-1 (a[L] = output z⁽ᴸ⁾)
  const z: Float64Array[][] = [[]]; // z[l][b], l = 1..L
  for (let l = 1; l <= L; l++) {
    const w = baseWeights(l);
    const zl = a[l - 1].map((v) => {
      const out = matVec(w, c, v);
      if (perturb && perturb.layer === l) out[perturb.row] += perturb.delta * v[perturb.col];
      return out;
    });
    z.push(zl);
    a.push(l < L ? zl.map((v) => v.map((t) => phi(activation, t))) : zl);
  }

  // Loss and the error at the output.
  let loss = 0;
  let delta: Float64Array[] = z[L].map((zb, b) => {
    const d = new Float64Array(WIDTH);
    for (let i = 0; i < WIDTH; i++) {
      const e = zb[i] - y[b][i];
      loss += (e * e) / (2 * BATCH);
      d[i] = e / BATCH;
    }
    return d;
  });

  // Backward: δ⁽ˡ⁾ → gradient of W⁽ˡ⁾ → δ⁽ˡ⁻¹⁾.
  const norms = new Array<number>(L);
  const gradients = new Array<Float64Array>(L);
  const deltaNorms = new Array<number>(L);
  let derivativeEnergy = 0; // Σ over hidden layers of mean φ′²
  for (let l = L; l >= 1; l--) {
    deltaNorms[l - 1] = finite(Math.sqrt(delta.reduce((s, d) => s + normOf(d) ** 2, 0)));
    // ‖Σ_b δ_b a_bᵀ‖_F, accumulated entry by entry.
    let sumSq = 0;
    const grad = new Float64Array(WIDTH * WIDTH);
    for (let i = 0; i < WIDTH; i++) {
      for (let j = 0; j < WIDTH; j++) {
        let g = 0;
        for (let b = 0; b < BATCH; b++) g += delta[b][i] * a[l - 1][b][j];
        grad[i * WIDTH + j] = g;
        sumSq += g * g;
      }
    }
    gradients[l - 1] = grad;
    norms[l - 1] = finite(Math.sqrt(sumSq));
    if (l > 1) {
      const w = baseWeights(l);
      let m = 0;
      delta = delta.map((d, b) => {
        const back = matTVec(w, c, d);
        for (let j = 0; j < WIDTH; j++) {
          const dp = dphi(activation, z[l - 1][b][j]);
          back[j] *= dp;
          m += (dp * dp) / (WIDTH * BATCH);
        }
        return back;
      });
      derivativeEnergy += m;
    }
  }

  const totalBefore = finite(Math.sqrt(norms.reduce((s, n) => s + n * n, 0)));
  const clipFactor = params.clip && totalBefore > params.threshold ? params.threshold / totalBefore : 1;
  const ratio = finite(norms[0] / Math.max(norms[L - 1], 1e-300));
  const deltaRatio = finite(deltaNorms[0] / Math.max(deltaNorms[L - 1], 1e-300));
  const meanDerivativeEnergy = derivativeEnergy / (L - 1);
  return {
    depth: L,
    norms,
    clippedNorms: norms.map((n) => n * clipFactor),
    deltaNorms,
    loss: finite(loss),
    gradients,
    totalBefore,
    totalAfter: totalBefore * clipFactor,
    clipFactor,
    clipped: clipFactor < 1,
    ratio,
    deltaRatio,
    rhoMeasured: Math.exp(Math.log(Math.max(deltaRatio, 1e-300)) / (L - 1)),
    rhoPredicted: params.scale * weightGain(activation) * Math.sqrt(meanDerivativeEnergy),
    regime: classifyRegime(ratio, deltaRatio),
  };
}
