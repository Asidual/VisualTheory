/**
 * Pure math of the RNN lab: a small tanh recurrent network unrolled over a bit sequence, a REAL backward pass
 * through time (BPTT) and the real Jacobian products that decide whether the memory of the first input
 * vanishes or explodes. No React, no DOM, no imports: the same numbers are used by the lab and by the tests.
 *
 * Forward (h₀ = 0, one scalar input xₜ per step, column vectors):
 *   zₜ = W_hh hₜ₋₁ + W_xh xₜ + b,   hₜ = tanh(zₜ),   yₜ = W_hy hₜ + b_y
 * The same W_hh, W_xh, b, W_hy, b_y are used at EVERY step. W_hh = ρQ with Q a fixed orthogonal matrix, so ρ is at
 * the same time its spectral norm and the modulus of all its eigenvalues (the "spectral scale").
 *
 * Influence of the first state on the t-th: ∂hₜ/∂h₁ = Jₜ Jₜ₋₁ ⋯ J₂ with Jₖ = ∂hₖ/∂hₖ₋₁ = diag(1 − hₖ²) W_hh.
 * Loss for the clipping demo: ℒ = ½ (y_T − y*)² at the last step only; BPTT:
 *   δ_T = (y_T − y*) diag(1 − h_T²) W_hyᵀ,   δₜ = diag(1 − hₜ²) W_hhᵀ δₜ₊₁,   ∂ℒ/∂W_hh = Σₜ δₜ hₜ₋₁ᵀ, …
 */

export type Vec = Float64Array;
export type Mat = Float64Array[]; // rows

/** Hidden units. */
export const HIDDEN = 8;
/** Seed of the fixed weights: the lab is fully deterministic. */
export const SEED = 38;
/** Allowed length of the input sequence. */
export const LENGTH_RANGE = { min: 2, max: 30 } as const;
/** Spectral scale ρ of W_hh. */
export const SCALE_RANGE = { min: 0.2, max: 4 } as const;
/** Clipping threshold τ on the global gradient norm. */
export const CLIP_RANGE = { min: 0.1, max: 100 } as const;
/** Target y* of the output at the last step (used only by the loss / BPTT / clipping part). */
export const TARGET = 1;

/** Regime thresholds on r = ‖∂h_T/∂h₁‖ (same as the vanishing/exploding lab: 1/100 and 100). */
export const VANISHING_RATIO = 0.01;
export const EXPLODING_RATIO = 100;

export type Regime = 'vanishing' | 'stable' | 'exploding';

export interface Params {
  /** Spectral scale of W_hh. */
  rho: number;
  /** Input sequence: 0/1 values, length between LENGTH_RANGE.min and LENGTH_RANGE.max. */
  bits: readonly number[];
  /** Global-norm clipping of the gradient on/off and its threshold. */
  clip: boolean;
  threshold: number;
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

// ---- Small linear algebra (matrices are at most HIDDEN × HIDDEN) --------------------------------------------------

const zeros = (n: number): Vec => new Float64Array(n);
const zeroMat = (rows: number, cols: number): Mat => Array.from({ length: rows }, () => new Float64Array(cols));
const identity = (n: number): Mat => {
  const m = zeroMat(n, n);
  for (let i = 0; i < n; i++) m[i][i] = 1;
  return m;
};

export function matVec(m: Mat, v: Vec): Vec {
  const out = zeros(m.length);
  for (let i = 0; i < m.length; i++) {
    let s = 0;
    for (let j = 0; j < v.length; j++) s += m[i][j] * v[j];
    out[i] = s;
  }
  return out;
}

export function matMul(a: Mat, b: Mat): Mat {
  const out = zeroMat(a.length, b[0].length);
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < b.length; k++) {
      const aik = a[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < b[0].length; j++) out[i][j] += aik * b[k][j];
    }
  }
  return out;
}

const transpose = (m: Mat): Mat => Array.from(m[0], (_, j) => Float64Array.from(m, (row) => row[j]));
const scaleMat = (m: Mat, s: number): Mat => m.map((row) => row.map((v) => v * s));
const dot = (a: Vec, b: Vec): number => a.reduce((s, v, i) => s + v * b[i], 0);
export const vecNorm = (v: ArrayLike<number>): number => {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
};

/**
 * Eigenvalues of a symmetric matrix by cyclic Jacobi rotations (exact enough for the 8 × 8 case; 50 sweeps is far
 * more than the ~6 needed). Used for the operator 2-norm √λ_max(MᵀM).
 */
function symmetricEigenvalues(sym: Mat): number[] {
  const n = sym.length;
  const a = sym.map((row) => Float64Array.from(row));
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-300) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
      }
    }
  }
  return a.map((row, i) => row[i]);
}

/** Operator (spectral) 2-norm: the largest factor by which M can stretch a vector. */
export function spectralNorm(m: Mat): number {
  const lambda = Math.max(...symmetricEigenvalues(matMul(transpose(m), m)));
  return Math.sqrt(Math.max(0, lambda));
}

// ---- The fixed weights -----------------------------------------------------------------------------------------

export interface Weights {
  /** Orthogonal matrix Q: W_hh = ρQ. */
  q: Mat;
  /** W_xh as a vector (the input is one number per step). */
  wxh: Vec;
  b: Vec;
  /** W_hy as a vector (the output is one number per step). */
  why: Vec;
  by: number;
}

/** Scale of the input weights and of the bias, and of the output weights. */
export const INPUT_SCALE = 0.6;
export const BIAS_SCALE = 0.1;
export const OUTPUT_SCALE = 0.5;

/** Orthogonal matrix from the Gram–Schmidt orthonormalisation of the rows of a seeded Gaussian matrix. */
function orthogonal(n: number, z: () => number): Mat {
  const rows: Vec[] = [];
  while (rows.length < n) {
    const v = Float64Array.from({ length: n }, () => z());
    for (const u of rows) {
      const c = dot(v, u);
      for (let i = 0; i < n; i++) v[i] -= c * u[i];
    }
    const len = vecNorm(v);
    if (len < 1e-6) continue; // (practically impossible) retry with a fresh draw
    for (let i = 0; i < n; i++) v[i] /= len;
    rows.push(v);
  }
  return rows;
}

export function makeWeights(seed: number): Weights {
  const z = gaussian(mulberry32(seed));
  const q = orthogonal(HIDDEN, z);
  const wxh = Float64Array.from({ length: HIDDEN }, () => z() * INPUT_SCALE);
  const b = Float64Array.from({ length: HIDDEN }, () => z() * BIAS_SCALE);
  const why = Float64Array.from({ length: HIDDEN }, () => z() * OUTPUT_SCALE);
  return { q, wxh, b, why, by: 0 };
}

let weightsCache: Weights | null = null;
export function weights(): Weights {
  weightsCache ??= makeWeights(SEED);
  return weightsCache;
}

// ---- Forward pass ----------------------------------------------------------------------------------------------

/** One recurrent step: hₜ = tanh(ρQ hₜ₋₁ + W_xh xₜ + b). The same function (same weights) is used at every step. */
export function step(h: Vec, x: number, rho: number, w: Weights = weights()): Vec {
  const out = zeros(HIDDEN);
  for (let i = 0; i < HIDDEN; i++) {
    let z = w.b[i] + w.wxh[i] * x;
    for (let j = 0; j < HIDDEN; j++) z += rho * w.q[i][j] * h[j];
    out[i] = Math.tanh(z);
  }
  return out;
}

export interface Forward {
  /** States h₀ … h_T (index 0 is the zero initial state). */
  h: Vec[];
  /** Outputs y₁ … y_T (index 0 is y₁). */
  y: number[];
}

export function forward(rho: number, bits: readonly number[], w: Weights = weights()): Forward {
  const h: Vec[] = [zeros(HIDDEN)];
  const y: number[] = [];
  for (const x of bits) {
    const next = step(h[h.length - 1], x, rho, w);
    h.push(next);
    y.push(dot(w.why, next) + w.by);
  }
  return { h, y };
}

/** Jacobian ∂hₜ/∂hₜ₋₁ = diag(1 − hₜ²)·ρQ. */
function jacobian(hT: Vec, rho: number, w: Weights): Mat {
  const j = scaleMat(w.q, rho);
  for (let i = 0; i < HIDDEN; i++) {
    const d = 1 - hT[i] * hT[i];
    for (let k = 0; k < HIDDEN; k++) j[i][k] *= d;
  }
  return j;
}

/** ∂hₜ/∂h₁ = Jₜ ⋯ J₂ for t = 1 … T (index 0 is t = 1, the identity), from the real Jacobians along the trajectory. */
export function influenceMatrices(rho: number, fwd: Forward, w: Weights = weights()): Mat[] {
  const steps = fwd.h.length - 1;
  const matrices: Mat[] = [identity(HIDDEN)];
  for (let t = 2; t <= steps; t++) matrices.push(matMul(jacobian(fwd.h[t], rho, w), matrices[t - 2]));
  return matrices;
}

/** ‖∂hₜ/∂h₁‖₂ for t = 1 … T (index 0 is t = 1, where the Jacobian is the identity and the norm is 1). */
export function influenceNorms(rho: number, fwd: Forward, w: Weights = weights()): number[] {
  return influenceMatrices(rho, fwd, w).map(spectralNorm);
}

/** ‖hₜ − h′ₜ‖ for t = 1 … T, where h′ is the trajectory of the same network with the FIRST input flipped (0 ↔ 1). */
export function flipEffect(rho: number, bits: readonly number[], fwd: Forward, w: Weights = weights()): number[] {
  const flipped = bits.map((x, i) => (i === 0 ? 1 - x : x));
  const other = forward(rho, flipped, w);
  return fwd.h.slice(1).map((h, i) => vecNorm(h.map((v, k) => v - other.h[i + 1][k])));
}

// ---- Backpropagation through time -----------------------------------------------------------------------------

export interface Gradients {
  /** ∂ℒ/∂W_hh (row-major HIDDEN × HIDDEN). */
  whh: Mat;
  wxh: Vec;
  b: Vec;
  why: Vec;
  by: number;
}

export interface Bptt {
  loss: number;
  gradients: Gradients;
  /** δₜ = ∂ℒ/∂zₜ for t = 1 … T (index 0 is t = 1): the error signal that reaches each time step. */
  deltas: Vec[];
  /** ‖δₜ‖ for t = 1 … T. */
  deltaNorms: number[];
  /** Euclidean norm of all gradients stacked in one vector. */
  norm: number;
}

/** Loss ℒ = ½ (y_T − y*)² and its exact gradient by backpropagation through time. */
export function bptt(rho: number, bits: readonly number[], fwd: Forward, w: Weights = weights(), target = TARGET): Bptt {
  const steps = bits.length;
  const err = fwd.y[steps - 1] - target;
  const loss = 0.5 * err * err;
  const whh = zeroMat(HIDDEN, HIDDEN);
  const wxh = zeros(HIDDEN);
  const b = zeros(HIDDEN);
  const why = Float64Array.from(fwd.h[steps], (v) => err * v);
  const deltas: Vec[] = new Array(steps);
  const deltaNorms: number[] = new Array(steps).fill(0);

  // δₜ = ∂ℒ/∂zₜ, from the last step back to the first.
  let delta = zeros(HIDDEN);
  for (let i = 0; i < HIDDEN; i++) delta[i] = err * w.why[i] * (1 - fwd.h[steps][i] ** 2);
  for (let t = steps; t >= 1; t--) {
    deltas[t - 1] = delta;
    deltaNorms[t - 1] = vecNorm(delta);
    for (let i = 0; i < HIDDEN; i++) {
      for (let j = 0; j < HIDDEN; j++) whh[i][j] += delta[i] * fwd.h[t - 1][j];
      wxh[i] += delta[i] * bits[t - 1];
      b[i] += delta[i];
    }
    if (t > 1) {
      // δₜ₋₁ = diag(1 − hₜ₋₁²) W_hhᵀ δₜ, with W_hh = ρQ.
      const next = zeros(HIDDEN);
      for (let j = 0; j < HIDDEN; j++) {
        let s = 0;
        for (let i = 0; i < HIDDEN; i++) s += rho * w.q[i][j] * delta[i];
        next[j] = s * (1 - fwd.h[t - 1][j] ** 2);
      }
      delta = next;
    }
  }
  const gradients: Gradients = { whh, wxh, b, why, by: err };
  const squares = [...whh.flatMap((row) => Array.from(row)), ...wxh, ...b, ...why, err];
  return { loss, gradients, deltas, deltaNorms, norm: vecNorm(squares) };
}

/** Global-norm clipping factor min(1, τ/‖g‖) (1 when the gradient is zero). */
export function clipFactor(norm: number, threshold: number): number {
  return norm > threshold && norm > 0 ? threshold / norm : 1;
}

// ---- Everything the lab shows ---------------------------------------------------------------------------------

export interface Result {
  steps: number;
  rho: number;
  h: Vec[];
  y: number[];
  /** ‖∂hₜ/∂h₁‖₂, t = 1 … T. */
  influence: number[];
  /** ‖hₜ − h′ₜ‖ after flipping x₁, t = 1 … T. */
  flip: number[];
  /** Upper bound ρᵗ⁻¹ on the influence (valid because |tanh′| ≤ 1 and ‖W_hh‖₂ = ρ). */
  bound: number[];
  loss: number;
  deltaNorms: number[];
  gradNorm: number;
  factor: number;
  clipped: boolean;
  gradNormClipped: number;
  /** r = ‖∂h_T/∂h₁‖₂ and the measured factor per step r^(1/(T−1)). */
  ratio: number;
  perStep: number;
  regime: Regime;
  /** Predicted from the bound only: ρ^(T−1). */
  boundRatio: number;
}

const regimeOf = (ratio: number): Regime =>
  ratio < VANISHING_RATIO ? 'vanishing' : ratio > EXPLODING_RATIO ? 'exploding' : 'stable';

const cache = new Map<string, Result>();

/** Sanitises the input: only 0/1, between LENGTH_RANGE.min and max values. */
export function normalizeBits(bits: readonly number[]): number[] {
  return bits.slice(0, LENGTH_RANGE.max).map((x) => (x ? 1 : 0));
}

export function compute(params: Params): Result {
  const bits = normalizeBits(params.bits);
  if (bits.length < LENGTH_RANGE.min) throw new Error(`The sequence needs at least ${LENGTH_RANGE.min} values`);
  const rho = Math.min(SCALE_RANGE.max, Math.max(SCALE_RANGE.min, params.rho));
  const key = `${rho}|${bits.join('')}|${params.clip}|${params.threshold}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const w = weights();
  const fwd = forward(rho, bits, w);
  const influence = influenceNorms(rho, fwd, w);
  const back = bptt(rho, bits, fwd, w);
  const factor = params.clip ? clipFactor(back.norm, params.threshold) : 1;
  const steps = bits.length;
  const ratio = influence[steps - 1];
  const result: Result = {
    steps,
    rho,
    h: fwd.h,
    y: fwd.y,
    influence,
    flip: flipEffect(rho, bits, fwd, w),
    bound: influence.map((_, i) => rho ** i),
    loss: back.loss,
    deltaNorms: back.deltaNorms,
    gradNorm: back.norm,
    factor,
    clipped: factor < 1,
    gradNormClipped: back.norm * factor,
    ratio,
    perStep: ratio ** (1 / Math.max(1, steps - 1)),
    regime: regimeOf(ratio),
    boundRatio: rho ** (steps - 1),
  };
  if (cache.size > 200) cache.clear();
  cache.set(key, result);
  return result;
}

/** Parses a typed sequence: keeps the characters 0 and 1 and ignores spaces, commas and everything else. */
export function parseBits(text: string): number[] {
  return Array.from(text.matchAll(/[01]/g), (m) => Number(m[0])).slice(0, LENGTH_RANGE.max);
}

export const bitsToText = (bits: readonly number[]): string => bits.join(' ');
