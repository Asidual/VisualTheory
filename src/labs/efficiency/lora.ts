/**
 * LoRA part of the lab: a target update ΔW (64 × 64, seeded: low rank plus a little noise) and its best rank-r
 * approximation through the truncated SVD (Eckart-Young: optimal in the Frobenius norm).
 */
import { gaussian, mulberry32 } from './rng';
import { frobenius, subtract, svd, truncatedApprox, zeros, type Matrix, type Svd } from './linalg';

export const LORA_SIZE = 64;
/** Rank of the signal part of the target update. */
export const TRUE_RANK = 4;
export const NOISE = 0.02;
export const SEED = 7;
/** Strengths of the four directions of the signal. */
export const SIGNAL = [10, 6, 3.5, 2] as const;
export const MAX_RANK = 16;

function orthonormalColumns(count: number, size: number, random: () => number): number[][] {
  const cols: number[][] = [];
  for (let c = 0; c < count; c++) {
    let v = Array.from({ length: size }, () => gaussian(random));
    for (const prev of cols) {
      const dot = v.reduce((s, x, i) => s + x * prev[i], 0);
      v = v.map((x, i) => x - dot * prev[i]);
    }
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    cols.push(v.map((x) => x / norm));
  }
  return cols;
}

/** ΔW_true = Σ_k s_k u_k v_kᵀ + noise, with orthonormal u_k and v_k. */
export function makeTarget(seed = SEED): Matrix {
  const random = mulberry32(seed);
  const us = orthonormalColumns(TRUE_RANK, LORA_SIZE, random);
  const vs = orthonormalColumns(TRUE_RANK, LORA_SIZE, random);
  const m = zeros(LORA_SIZE, LORA_SIZE);
  for (let i = 0; i < LORA_SIZE; i++) {
    for (let j = 0; j < LORA_SIZE; j++) {
      let x = 0;
      for (let k = 0; k < TRUE_RANK; k++) x += SIGNAL[k] * us[k][i] * vs[k][j];
      m[i][j] = x + NOISE * gaussian(random);
    }
  }
  return m;
}

export interface LoraProblem {
  target: Matrix;
  decomposition: Svd;
  norm: number;
}

let cached: LoraProblem | null = null;
/** The target and its SVD, computed once. */
export function loraProblem(): LoraProblem {
  if (!cached) {
    const target = makeTarget();
    cached = { target, decomposition: svd(target), norm: frobenius(target) };
  }
  return cached;
}

/** Parameters of a full update d_out × d_in and of the factors B (d_out × r) and A (r × d_in). */
export function loraParams(dOut: number, dIn: number, rank: number): { full: number; lora: number; fraction: number } {
  const full = dOut * dIn;
  const lora = rank * (dOut + dIn);
  return { full, lora, fraction: lora / full };
}

export interface LoraResult {
  rank: number;
  approx: Matrix;
  /** ‖ΔW − ΔW_r‖_F / ‖ΔW‖_F. */
  relativeError: number;
}

export function loraAt(rank: number, problem: LoraProblem = loraProblem()): LoraResult {
  const approx = truncatedApprox(problem.target, problem.decomposition, rank);
  return { rank, approx, relativeError: frobenius(subtract(problem.target, approx)) / problem.norm };
}

/** Relative error of the best rank-r approximation from the singular values: sqrt(Σ_{i>r} σ_i² / Σ σ_i²). */
export function errorFromSigma(sigma: readonly number[], rank: number): number {
  const total = sigma.reduce((s, x) => s + x * x, 0);
  const tail = sigma.slice(rank).reduce((s, x) => s + x * x, 0);
  return Math.sqrt(tail / total);
}

export type LoraRegime = 'good' | 'partial' | 'poor';
/** Relative error below 10% is "good", above 50% is "poor". */
export function loraRegime(relativeError: number): LoraRegime {
  return relativeError < 0.1 ? 'good' : relativeError < 0.5 ? 'partial' : 'poor';
}
