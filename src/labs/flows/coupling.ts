/**
 * A 2D normalizing flow with three invertible layers (medium scenario), in the style of RealNVP (Dinh et al. 2017):
 *   layer 1: affine coupling   y1 = x1,  y2 = x2 exp(s(x1)) + t(x1)     with s(c) = a1 tanh(c), t(c) = b1 sin(c)
 *   layer 2: rotation by phi   (volume preserving, mixes the two coordinates so the next coupling sees different information)
 *   layer 3: affine coupling   same form with a3, b3.
 * The Jacobian of a coupling layer is triangular, so ln|det J| = s(x1). The log-determinants of the layers add up.
 * Pure math: no React, no DOM.
 */
import { normalStream } from '../diffusion/model';
import { LN_2PI } from './change';

export type Vec2 = readonly [number, number];

export interface CouplingParams {
  a1: number;
  b1: number;
  /** Rotation angle of layer 2, in degrees. */
  phi: number;
  a3: number;
  b3: number;
}

export const LAYER_COUNT = 3;
export type LayerKind = 'coupling' | 'rotation';
export const layerKinds: readonly LayerKind[] = ['coupling', 'rotation', 'coupling'];

/** Scale function s(c) = a tanh(c). */
export const scaleFn = (a: number, c: number): number => a * Math.tanh(c);
/** Shift function t(c) = b sin(c): bounded, so the cloud cannot fly off the chart, and nothing like s: the determinant ignores it. */
export const shiftFn = (b: number, c: number): number => b * Math.sin(c);

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Coefficients (a, b) of coupling layer 0 (the first) or 2 (the third). */
function couplingCoefficients(p: CouplingParams, layer: number): [number, number] {
  return layer === 0 ? [p.a1, p.b1] : [p.a3, p.b3];
}

export interface LayerResult {
  out: [number, number];
  /** ln |det J| of this layer at the input point. */
  logDet: number;
}

/** Forward pass of one layer (0, 1 or 2). */
export function applyLayer(p: CouplingParams, layer: number, x: Vec2): LayerResult {
  if (layer === 1) {
    const c = Math.cos(radians(p.phi));
    const s = Math.sin(radians(p.phi));
    return { out: [c * x[0] - s * x[1], s * x[0] + c * x[1]], logDet: 0 };
  }
  const [a, b] = couplingCoefficients(p, layer);
  const scale = scaleFn(a, x[0]);
  return { out: [x[0], x[1] * Math.exp(scale) + shiftFn(b, x[0])], logDet: scale };
}

/** Inverse of one layer. `logDet` is ln|det| of the inverse map, which is minus that of the forward map at the preimage. */
export function invertLayer(p: CouplingParams, layer: number, y: Vec2): LayerResult {
  if (layer === 1) {
    const c = Math.cos(radians(p.phi));
    const s = Math.sin(radians(p.phi));
    return { out: [c * y[0] + s * y[1], -s * y[0] + c * y[1]], logDet: 0 };
  }
  const [a, b] = couplingCoefficients(p, layer);
  const scale = scaleFn(a, y[0]);
  return { out: [y[0], (y[1] - shiftFn(b, y[0])) * Math.exp(-scale)], logDet: -scale };
}

export interface Transport {
  /** positions[l] = the point after l layers (positions[0] is the input). */
  positions: [number, number][];
  /** logDets[l] = ln|det J| of layer l + 1 at the point it received. */
  logDets: number[];
}

/** Pushes a point through all layers, keeping the intermediate positions and the log-determinants. */
export function transport(p: CouplingParams, z: Vec2): Transport {
  const positions: [number, number][] = [[z[0], z[1]]];
  const logDets: number[] = [];
  let current: Vec2 = z;
  for (let l = 0; l < LAYER_COUNT; l++) {
    const r = applyLayer(p, l, current);
    positions.push(r.out);
    logDets.push(r.logDet);
    current = r.out;
  }
  return { positions, logDets };
}

/** Inverse of the whole flow: x -> z, with the sum of the log-determinants of the inverse layers. */
export function invertAll(p: CouplingParams, x: Vec2): { z: [number, number]; logDetInverse: number } {
  let current: Vec2 = x;
  let logDetInverse = 0;
  for (let l = LAYER_COUNT - 1; l >= 0; l--) {
    const r = invertLayer(p, l, current);
    current = r.out;
    logDetInverse += r.logDet;
  }
  return { z: [current[0], current[1]], logDetInverse };
}

/** ln N(z; 0, I) for a 2D point. */
export const logNormal2 = (z: Vec2): number => -0.5 * (z[0] * z[0] + z[1] * z[1]) - LN_2PI;

/** ln p_x(x) of the flow at a point x, through the inverse: ln p_z(f^-1(x)) + ln|det J of f^-1|. */
export function logDensity(p: CouplingParams, x: Vec2): number {
  const { z, logDetInverse } = invertAll(p, x);
  return logNormal2(z) + logDetInverse;
}

/** The identity-like flow: all layers do nothing. */
export const identityFlow: CouplingParams = { a1: 0, b1: 0, phi: 0, a3: 0, b3: 0 };

// ---- Grid for the deformation picture ---------------------------------------------------------------------------

/** The base grid covers [-GRID_HALF, GRID_HALF]^2 with GRID_CELLS x GRID_CELLS cells. */
export const GRID_HALF = 3;
export const GRID_CELLS = 20;
/** The heat map of ln|det| uses a fixed color domain [-HEAT_MAX, HEAT_MAX], so colors stay comparable while sliders move. */
export const HEAT_MAX = 1.5;

export interface WarpedGrid {
  /** Vertices after `stage` layers, row-major: index j * (GRID_CELLS + 1) + i is the vertex with base column i and row j. */
  vertices: Float64Array;
  /** Cumulative ln|det| after `stage` layers at the center of each cell, row-major (GRID_CELLS^2 values). */
  cellLogDet: Float64Array;
}

/** The grid transported through the first `stage` layers (0 = the base grid). */
export function warpGrid(p: CouplingParams, stage: number): WarpedGrid {
  const n = GRID_CELLS + 1;
  const h = (2 * GRID_HALF) / GRID_CELLS;
  const vertices = new Float64Array(2 * n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const tr = transport(p, [-GRID_HALF + i * h, -GRID_HALF + j * h]);
      const pos = tr.positions[stage];
      vertices[2 * (j * n + i)] = pos[0];
      vertices[2 * (j * n + i) + 1] = pos[1];
    }
  }
  const cellLogDet = new Float64Array(GRID_CELLS * GRID_CELLS);
  for (let j = 0; j < GRID_CELLS; j++) {
    for (let i = 0; i < GRID_CELLS; i++) {
      const tr = transport(p, [-GRID_HALF + (i + 0.5) * h, -GRID_HALF + (j + 0.5) * h]);
      let sum = 0;
      for (let l = 0; l < stage; l++) sum += tr.logDets[l];
      cellLogDet[j * GRID_CELLS + i] = sum;
    }
  }
  return { vertices, cellLogDet };
}

// ---- Samples ----------------------------------------------------------------------------------------------------

export const COUPLING_SEED = 12;
export const COUPLING_POINTS = 300;

/** Standard Gaussian samples z (flat [z1, z2, ...]) from the lab's seed; the first one is point 1. */
export function gaussianCloud(count = COUPLING_POINTS, seed = COUPLING_SEED): Float64Array {
  const normal = normalStream(seed);
  const out = new Float64Array(2 * count);
  for (let i = 0; i < out.length; i++) out[i] = normal();
  return out;
}

/** Positions of all samples after `stage` layers (flat). */
export function cloudAtStage(p: CouplingParams, cloud: Float64Array, stage: number): Float64Array {
  const out = new Float64Array(cloud.length);
  for (let i = 0; i < cloud.length / 2; i++) {
    const pos = transport(p, [cloud[2 * i], cloud[2 * i + 1]]).positions[stage];
    out[2 * i] = pos[0];
    out[2 * i + 1] = pos[1];
  }
  return out;
}
