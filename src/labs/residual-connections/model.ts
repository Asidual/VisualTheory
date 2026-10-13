/**
 * Pure math of the residual-connections lab: the SAME deep MLP twice, plain and with skip connections, a forward pass
 * and a REAL backward pass (the recurrence of the backpropagation lesson) on a seeded batch, per-layer gradient norms.
 * No React, no DOM. Nothing is imported from other labs: the seeded batch and weights are re-implemented here with the
 * same generators and seeds as the lab of lesson 2.8, so the plain network IS the network of that lesson.
 *
 * Network (biases are zero and left out), L layers, width n:
 *   z⁽¹⁾ = W⁽¹⁾ x                                  (stem)
 *   plain     z⁽ˡ⁾ = W⁽ˡ⁾ φ(z⁽ˡ⁻¹⁾)               for l = 2..L−1
 *   residual  z⁽ˡ⁾ = z⁽ˡ⁻¹⁾ + β W⁽ˡ⁾ φ(z⁽ˡ⁻¹⁾)    for l = 2..L−1   (a block: y = x + F(x), F(x) = β W φ(x))
 *   z⁽ᴸ⁾ = W⁽ᴸ⁾ φ(z⁽ᴸ⁻¹⁾)                         (linear head, never residual)
 *   loss ℒ = (1 / 2B) Σ_b ‖z⁽ᴸ⁾_b − y_b‖²
 * Backward (δ⁽ˡ⁾ = ∂ℒ/∂z⁽ˡ⁾, g⁽ˡ⁾ = ∂ℒ/∂W⁽ˡ⁾):
 *   δ⁽ᴸ⁾ = (z⁽ᴸ⁾ − y) / B
 *   plain     δ⁽ˡ⁻¹⁾ = (W⁽ˡ⁾ᵀ δ⁽ˡ⁾) ⊙ φ′(z⁽ˡ⁻¹⁾),                  g⁽ˡ⁾ = Σ_b δ⁽ˡ⁾_b φ(z⁽ˡ⁻¹⁾_b)ᵀ
 *   residual  δ⁽ˡ⁻¹⁾ = δ⁽ˡ⁾ + β (W⁽ˡ⁾ᵀ δ⁽ˡ⁾) ⊙ φ′(z⁽ˡ⁻¹⁾),         g⁽ˡ⁾ = β Σ_b δ⁽ˡ⁾_b φ(z⁽ˡ⁻¹⁾_b)ᵀ   (blocks only)
 */

export type Activation = 'sigmoid' | 'tanh' | 'relu';
export const activations: readonly Activation[] = ['sigmoid', 'tanh', 'relu'];

/** Neurons per layer (every layer is width × width). */
export const WIDTH = 24;
/** Samples in the batch. */
export const BATCH = 16;
/** Seed of the batch and of the weights: the lab is fully deterministic (same as lesson 2.8). */
export const SEED = 7;

export const DEPTH_RANGE = { min: 2, max: 50 } as const;
export const BETA_RANGE = { min: 0.05, max: 2 } as const;

/** Regime thresholds on the ratios r = ‖g⁽¹⁾‖ / ‖g⁽ᴸ⁾‖ and r_δ = ‖δ⁽¹⁾‖ / ‖δ⁽ᴸ⁾‖ (same as lesson 2.8). */
export const VANISHING_RATIO = 0.01;
export const EXPLODING_RATIO = 100;

export type Regime = 'vanishing' | 'balanced' | 'exploding';
export type Variant = 'plain' | 'residual';
export type View = 'plain' | 'residual' | 'both';

export interface Params {
  depth: number;
  activation: Activation;
  /** Scale β of the residual branch: z⁽ˡ⁾ = z⁽ˡ⁻¹⁾ + β W φ(z⁽ˡ⁻¹⁾). Ignored by the plain network. */
  beta: number;
}

export interface NetResult {
  residual: boolean;
  /** ‖∂ℒ/∂W⁽ˡ⁾‖_F for l = 1..L (index 0 = layer 1, next to the input). */
  norms: number[];
  /** ‖δ⁽ˡ⁾‖ for l = 1..L: the backpropagated error signal. */
  deltaNorms: number[];
  loss: number;
  /** ‖g‖: the norm of the whole gradient (all layers in one vector). */
  total: number;
  /** r = ‖g⁽¹⁾‖ / ‖g⁽ᴸ⁾‖. */
  ratio: number;
  /** r_δ = ‖δ⁽¹⁾‖ / ‖δ⁽ᴸ⁾‖. */
  deltaRatio: number;
  /** Measured geometric-mean factor per layer of the error signal, r_δ^(1/(L−1)). */
  rhoMeasured: number;
  /**
   * Predicted factor per layer, the geometric mean of the per-step factors g·√m (plain step) and √(1 + β² g² m)
   * (residual block), with m = mean φ′² measured at that step. The residual network has L − 2 block steps and one plain step (the head).
   */
  rhoPredicted: number;
  regime: Regime;
  /** ∂ℒ/∂W⁽ˡ⁾ for l = 1..L, each a row-major WIDTH × WIDTH array (used by the tests to check against finite differences). */
  gradients: Float64Array[];
}

export interface Result {
  depth: number;
  /** Number of residual blocks, L − 2 (layers 2..L−1). With 0 blocks the two networks are identical. */
  blocks: number;
  plain: NetResult;
  residual: NetResult;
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

/** Standard deviation of the weights, for a layer with `fanIn` inputs: He √(2/n) for ReLU, Xavier √(1/n) otherwise. */
export function initStd(activation: Activation, fanIn: number = WIDTH): number {
  return Math.sqrt((activation === 'relu' ? 2 : 1) / fanIn);
}

/** g in ρ = g·√m: the gain of the weights alone, √2 for He and 1 for Xavier. */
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

/** Adds `delta` to one entry of the weight matrix of a layer: only used to check the gradient by finite differences. */
export interface Perturbation {
  layer: number;
  row: number;
  col: number;
  delta: number;
}

export function clampDepth(depth: number): number {
  return Math.round(Math.min(DEPTH_RANGE.max, Math.max(DEPTH_RANGE.min, depth)));
}

/** Forward and backward pass of ONE network (plain or residual) for one parameter set. */
export function computeNet(params: Params, residual: boolean, perturb?: Perturbation): NetResult {
  const L = clampDepth(params.depth);
  const { activation } = params;
  const beta = residual ? params.beta : 1;
  const c = initStd(activation);
  const { x, y } = makeBatch();
  const isBlock = (l: number) => residual && l >= 2 && l <= L - 1;

  // Forward: z[l][b] for l = 1..L, and a[l][b] = φ(z[l][b]) for l = 1..L−1 (a[0] = x).
  const z: Float64Array[][] = [[]];
  const a: Float64Array[][] = [x.map((v) => Float64Array.from(v))];
  for (let l = 1; l <= L; l++) {
    const w = baseWeights(l);
    const zl = a[l - 1].map((v, b) => {
      const out = matVec(w, c, v);
      if (perturb && perturb.layer === l) out[perturb.row] += perturb.delta * v[perturb.col];
      if (isBlock(l)) {
        const prev = z[l - 1][b];
        for (let i = 0; i < WIDTH; i++) out[i] = prev[i] + beta * out[i];
      }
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
  let logFactor = 0; // Σ over steps of the log of the predicted factor
  const gain = weightGain(activation);
  for (let l = L; l >= 1; l--) {
    deltaNorms[l - 1] = finite(Math.sqrt(delta.reduce((s, d) => s + normOf(d) ** 2, 0)));
    // ‖Σ_b δ_b a_bᵀ‖_F (times β inside a block), accumulated entry by entry.
    const gScale = isBlock(l) ? beta : 1;
    let sumSq = 0;
    const grad = new Float64Array(WIDTH * WIDTH);
    for (let i = 0; i < WIDTH; i++) {
      for (let j = 0; j < WIDTH; j++) {
        let g = 0;
        for (let b = 0; b < BATCH; b++) g += delta[b][i] * a[l - 1][b][j];
        g *= gScale;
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
          m += (dp * dp) / (WIDTH * BATCH);
          back[j] = isBlock(l) ? d[j] + beta * back[j] * dp : back[j] * dp;
        }
        return back;
      });
      logFactor += 0.5 * Math.log(isBlock(l) ? 1 + beta * beta * gain * gain * m : gain * gain * m);
    }
  }

  const total = finite(Math.sqrt(norms.reduce((s, n) => s + n * n, 0)));
  const ratio = finite(norms[0] / Math.max(norms[L - 1], 1e-300));
  const deltaRatio = finite(deltaNorms[0] / Math.max(deltaNorms[L - 1], 1e-300));
  return {
    residual,
    norms,
    deltaNorms,
    loss: finite(loss),
    total,
    ratio,
    deltaRatio,
    rhoMeasured: Math.exp(Math.log(Math.max(deltaRatio, 1e-300)) / (L - 1)),
    rhoPredicted: Math.exp(logFactor / (L - 1)),
    regime: classifyRegime(ratio, deltaRatio),
    gradients,
  };
}

/** Runs both networks (same weights, same batch) for one parameter set. */
export function compute(params: Params): Result {
  const depth = clampDepth(params.depth);
  return {
    depth,
    blocks: depth - 2,
    plain: computeNet({ ...params, depth }, false),
    residual: computeNet({ ...params, depth }, true),
  };
}

/** The two product formulas of the lesson for one neuron per layer: ∏ f′ (plain) and ∏ (1 + f′) (residual). */
export function chainProducts(derivatives: readonly number[]): { plain: number; residual: number } {
  return {
    plain: derivatives.reduce((p, d) => p * d, 1),
    residual: derivatives.reduce((p, d) => p * (1 + d), 1),
  };
}
