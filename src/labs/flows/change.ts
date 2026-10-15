/**
 * Change of variables in 1D (easy scenario). A standard Gaussian z is pushed through an invertible increasing map
 * x = f(z); the density of x follows from the formula p_x(x) = p_z(z) / f'(z) with z = f^-1(x), which the lab draws against
 * a histogram of transformed samples. Pure math: no React, no DOM, every random number comes from a seeded generator.
 */
import { normalStream } from '../diffusion/model';

export type MapId = 'affine' | 'sshape' | 'spline';
export const mapIds: readonly MapId[] = ['affine', 'sshape', 'spline'];

/** z-positions where the piecewise-linear map changes slope. */
export const KNOTS = [-1.5, 0, 1.5] as const;
export type Slopes = readonly [number, number, number, number];

export interface MapParams {
  map: MapId;
  /** Affine: x = a z + b. */
  a: number;
  b: number;
  /** S-shaped map x = z + c tanh(z): steeper than the identity near 0 when c > 0, flatter when c < 0 (c > -1 keeps it increasing). */
  bend: number;
  /** Piecewise-linear map through the origin: slope on (-inf, -1.5), (-1.5, 0), (0, 1.5), (1.5, inf). */
  slopes: Slopes;
}

export const CHANGE_SEED = 3;
export const CHANGE_SAMPLES = 3000;
export const LN_2PI = Math.log(2 * Math.PI);

/** Standard normal density and log-density. */
export const logNormal = (z: number): number => -0.5 * z * z - 0.5 * LN_2PI;
export const normalPdf = (z: number): number => Math.exp(logNormal(z));

/** Standard normal CDF (Abramowitz-Stegun 7.1.26 on erf, absolute error below 1.5e-7). */
export function normalCdf(z: number): number {
  const s = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return 0.5 * (1 + s * (1 - poly * Math.exp(-x * x)));
}

/** f(z). */
export function forwardMap(p: MapParams, z: number): number {
  if (p.map === 'affine') return p.a * z + p.b;
  if (p.map === 'sshape') return z + p.bend * Math.tanh(z);
  const [s1, s2, s3, s4] = p.slopes;
  if (z < KNOTS[0]) return KNOTS[0] * s2 + s1 * (z - KNOTS[0]);
  if (z < KNOTS[1]) return s2 * z;
  if (z < KNOTS[2]) return s3 * z;
  return KNOTS[2] * s3 + s4 * (z - KNOTS[2]);
}

/** f'(z), the factor by which f stretches the line around z (always > 0 for the allowed parameters). */
export function slopeAt(p: MapParams, z: number): number {
  if (p.map === 'affine') return Math.abs(p.a);
  if (p.map === 'sshape') {
    const c = Math.cosh(z);
    return 1 + p.bend / (c * c);
  }
  const [s1, s2, s3, s4] = p.slopes;
  return z < KNOTS[0] ? s1 : z < KNOTS[1] ? s2 : z < KNOTS[2] ? s3 : s4;
}

/** f^-1(x): closed form for the affine and piecewise-linear maps, bisection for the S-shaped one. */
export function inverseMap(p: MapParams, x: number): number {
  if (p.map === 'affine') return (x - p.b) / p.a;
  if (p.map === 'sshape') {
    // |f(z) - z| <= |bend|, so the root lies within |bend| of x.
    let lo = x - Math.abs(p.bend) - 1e-9;
    let hi = x + Math.abs(p.bend) + 1e-9;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (lo + hi);
      if (forwardMap(p, mid) < x) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }
  const [s1, s2, s3, s4] = p.slopes;
  const left = KNOTS[0] * s2;
  const right = KNOTS[2] * s3;
  if (x < left) return KNOTS[0] + (x - left) / s1;
  if (x < 0) return x / s2;
  if (x < right) return x / s3;
  return KNOTS[2] + (x - right) / s4;
}

export interface Density {
  /** z = f^-1(x). */
  z: number;
  /** ln p_z(z). */
  logPz: number;
  /** ln |d f^-1 / dx| = -ln f'(z): the stretching term. */
  logJac: number;
  /** ln p_x(x) = logPz + logJac. */
  logPx: number;
  px: number;
}

/** The change-of-variables formula p_x(x) = p_z(f^-1(x)) |d f^-1/dx| at one point, with its two terms. */
export function densityAt(p: MapParams, x: number): Density {
  const z = inverseMap(p, x);
  const logPz = logNormal(z);
  const logJac = -Math.log(slopeAt(p, z));
  const logPx = logPz + logJac;
  return { z, logPz, logJac, logPx, px: Math.exp(logPx) };
}

/** Standard normal samples z from a seed. */
export function sampleZ(count: number, seed: number): number[] {
  const normal = normalStream(seed);
  return Array.from({ length: count }, () => normal());
}

/** x = f(z) for every sample. */
export function pushForward(p: MapParams, zs: readonly number[]): number[] {
  return zs.map((z) => forwardMap(p, z));
}

/** Points (x, p_x(x)) of the exact density on the grid x = lo, lo + step, ..., hi (values are k/10 style, computed as integers/den). */
export function densityCurve(p: MapParams, lo: number, hi: number, perUnit = 10): [number, number][] {
  const out: [number, number][] = [];
  for (let k = Math.round(lo * perUnit); k <= Math.round(hi * perUnit); k++) {
    const x = k / perUnit;
    out.push([x, densityAt(p, x).px]);
  }
  return out;
}

/** Points (x, f'(f^-1(x))): how much the map stretches the line at the place that ends up at x. */
export function stretchCurve(p: MapParams, lo: number, hi: number, perUnit = 10): [number, number][] {
  const out: [number, number][] = [];
  for (let k = Math.round(lo * perUnit); k <= Math.round(hi * perUnit); k++) {
    const x = k / perUnit;
    out.push([x, slopeAt(p, inverseMap(p, x))]);
  }
  return out;
}

export const defaultMap: MapParams = { map: 'affine', a: 1, b: 0, bend: 0, slopes: [1, 1, 1, 1] };
