import { ALPHA, BASE_RESOLUTION, BETA, EFFICIENTNET_CONF, GAMMA, MODELS, getModel, type ModelEntry, type ModelId } from './data';

export type AxisId = 'year' | 'params' | 'gflops';
export const AXES: readonly AxisId[] = ['year', 'params', 'gflops'];

/** Everything the learner can change; each scenario starts from one full state. */
export interface ArchState {
  /** x axis of the scatter plot. */
  axis: AxisId;
  /** Selected model (timeline, readout, block diagram). */
  model: ModelId;
  /** Draw the efficiency frontier (only on the parameters and GFLOPs axes). */
  frontier: boolean;
  /** Channels in and out of the convolutions of the calculator (C_in = C_out = C, except in the separable part). */
  C: number;
  /** Kernel size of the single convolution and of the separable comparison. */
  k: number;
  /** Number of stacked 3×3 convolutions. */
  n: number;
  /** Reduction of the bottleneck: C → C/r → C/r → C. */
  r: number;
  /** Output channels of the separable comparison. */
  cout: number;
  /** Count the biases. */
  bias: boolean;
  /** Compound scaling coefficient φ. */
  phi: number;
}

export const CHANNEL_RANGE = { min: 8, max: 512, step: 8 } as const;
export const KERNEL_RANGE = { min: 3, max: 11, step: 2 } as const;
export const STACK_RANGE = { min: 1, max: 6, step: 1 } as const;
export const PHI_RANGE = { min: 0, max: 7, step: 1 } as const;
/** Reductions of the bottleneck: they divide every C that is a multiple of 8. */
export const REDUCTIONS: readonly number[] = [2, 4, 8];

// ---------------------------------------------------------------------------------------------------------------
// Parameter counts and receptive fields
// ---------------------------------------------------------------------------------------------------------------

/** Parameters of a k×k convolution from cIn to cOut channels: k²·cIn·cOut weights, plus one bias per output channel. */
export function convParams(k: number, cIn: number, cOut: number, bias: boolean): number {
  return k * k * cIn * cOut + (bias ? cOut : 0);
}

/** n stacked 3×3 convolutions, C channels in and out at every layer. */
export function stackParams(n: number, c: number, bias: boolean): number {
  return n * convParams(3, c, c, bias);
}

/** Receptive field (pixels per axis) of one k×k convolution. */
export const singleReceptiveField = (k: number): number => k;

/** Receptive field of n stacked 3×3 convolutions with stride 1: 1 + 2n. */
export const stackedReceptiveField = (n: number): number => 2 * n + 1;

/** r_L = 1 + Σ (k_l − 1)·j_{l−1}, with the jump j_l = s_1···s_l (lesson 4.2, no dilation). */
export function receptiveField(kernels: readonly number[], strides: readonly number[]): number {
  let r = 1;
  let jump = 1;
  kernels.forEach((k, l) => {
    r += (k - 1) * jump;
    jump *= strides[l] ?? 1;
  });
  return r;
}

/** Two 3×3 convolutions at C channels (the ResNet-18/34 "basic" block, without the skip). */
export const basicParams = (c: number, bias: boolean): number => 2 * convParams(3, c, c, bias);

/** Bottleneck C → C/r (1×1) → C/r (3×3) → C (1×1). */
export function bottleneckParams(c: number, r: number, bias: boolean): number {
  const mid = Math.round(c / r);
  return convParams(1, c, mid, bias) + convParams(3, mid, mid, bias) + convParams(1, mid, c, bias);
}

/** Depthwise k×k (one filter per input channel) followed by a 1×1 pointwise convolution. */
export function separableParams(k: number, cIn: number, cOut: number, bias: boolean): number {
  return k * k * cIn + (bias ? cIn : 0) + convParams(1, cIn, cOut, bias);
}

/** Ratio of weights (biases ignored) separable / standard: 1/C_out + 1/k². */
export const separableRatio = (k: number, cOut: number): number => 1 / cOut + 1 / (k * k);

// ---------------------------------------------------------------------------------------------------------------
// Efficiency frontier and compound scaling
// ---------------------------------------------------------------------------------------------------------------

export type CostKey = 'gflops' | 'paramsM';

export const costOf = (m: ModelEntry, key: CostKey): number | null => (key === 'gflops' ? m.gflops : m.paramsM);

/**
 * Models on the accuracy–cost frontier: no other model has a lower (or equal) cost and a higher (or equal) accuracy.
 * Returned in order of increasing cost. Models without ImageNet accuracy or without that cost are ignored.
 */
export function paretoFrontier(key: CostKey, models: readonly ModelEntry[] = MODELS): ModelId[] {
  const usable = models
    .filter((m) => m.acc1 !== null && costOf(m, key) !== null)
    .sort((a, b) => (costOf(a, key) as number) - (costOf(b, key) as number) || (b.acc1 as number) - (a.acc1 as number));
  const result: ModelId[] = [];
  let best = -Infinity;
  for (const m of usable) {
    if ((m.acc1 as number) > best) {
      result.push(m.id);
      best = m.acc1 as number;
    }
  }
  return result;
}

export const axisCost = (axis: AxisId): CostKey | null => (axis === 'gflops' ? 'gflops' : axis === 'params' ? 'paramsM' : null);

export const frontierFor = (axis: AxisId): ModelId[] => {
  const key = axisCost(axis);
  return key ? paretoFrontier(key) : [];
};

/** α·β²·γ²: the factor by which the FLOPs grow when φ goes up by one. */
export const FLOPS_PER_PHI = ALPHA * BETA * BETA * GAMMA * GAMMA;

export interface Compound {
  depth: number;
  width: number;
  /** Resolution multiplier γ^φ and the resulting input side in pixels. */
  resolution: number;
  pixels: number;
  /** (α β² γ²)^φ, and the nominal 2^φ of the paper's constraint. */
  flops: number;
  nominal: number;
}

export function compound(phi: number): Compound {
  return {
    depth: ALPHA ** phi,
    width: BETA ** phi,
    resolution: GAMMA ** phi,
    pixels: Math.round(BASE_RESOLUTION * GAMMA ** phi),
    flops: FLOPS_PER_PHI ** phi,
    nominal: 2 ** phi,
  };
}

/** The φ whose compound FLOPs growth equals that of a real EfficientNet w.r.t. B0 (null when the model has no GFLOPs). */
export function equivalentPhi(id: ModelId): number | null {
  const model = getModel(id);
  const base = getModel('efficientnet_b0').gflops;
  if (!id.startsWith('efficientnet') || model.gflops === null || base === null) return null;
  return Math.log(model.gflops / base) / Math.log(FLOPS_PER_PHI);
}

/** FLOPs growth predicted by the real multipliers of a torchvision EfficientNet: depth · width² · (resolution/224)². */
export function conf(id: ModelId): { depth: number; width: number; resolution: number; predicted: number } | null {
  const c = EFFICIENTNET_CONF[id as keyof typeof EFFICIENTNET_CONF];
  if (!c) return null;
  return { ...c, predicted: c.depth * c.width ** 2 * (c.resolution / BASE_RESOLUTION) ** 2 };
}

// ---------------------------------------------------------------------------------------------------------------
// Derived values of a state (what the readout shows and what the guided prompts promise)
// ---------------------------------------------------------------------------------------------------------------

export interface Calc {
  single: number;
  stack: number;
  stackOverSingle: number;
  singleRF: number;
  stackRF: number;
  basic: number;
  bottleneck: number;
  basicOverBottleneck: number;
  standard: number;
  separable: number;
  standardOverSeparable: number;
  formulaRatio: number;
}

export function calc(s: ArchState): Calc {
  const single = convParams(s.k, s.C, s.C, s.bias);
  const stack = stackParams(s.n, s.C, s.bias);
  const basic = basicParams(s.C, s.bias);
  const bottleneck = bottleneckParams(s.C, s.r, s.bias);
  const standard = convParams(s.k, s.C, s.cout, s.bias);
  const separable = separableParams(s.k, s.C, s.cout, s.bias);
  return {
    single,
    stack,
    stackOverSingle: stack / single,
    singleRF: singleReceptiveField(s.k),
    stackRF: stackedReceptiveField(s.n),
    basic,
    bottleneck,
    basicOverBottleneck: basic / bottleneck,
    standard,
    separable,
    standardOverSeparable: standard / separable,
    formulaRatio: separableRatio(s.k, s.cout),
  };
}

/** Round a value for display/tests: `digits` decimals. */
export const round = (v: number, digits: number): number => Math.round(v * 10 ** digits) / 10 ** digits;

/** Integer with narrow no-break spaces between thousands: 1 179 648 (same in both languages, no locale needed). */
export function groupDigits(value: number): string {
  const text = String(Math.round(value));
  return text.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Number of facts a guided prompt can promise; see `facts`. */
export type Facts = Record<string, number | string | boolean | null>;

export function facts(s: ArchState): Facts {
  const m = getModel(s.model);
  const c = calc(s);
  const phi = compound(s.phi);
  const frontierGflops = paretoFrontier('gflops');
  const frontierParams = paretoFrontier('paramsM');
  return {
    acc1: m.acc1,
    acc5: m.acc5,
    paramsM: m.paramsM,
    gflops: m.gflops,
    year: m.year,
    layers: m.layers,
    onFrontier: s.axis === 'year' ? null : frontierFor(s.axis).includes(s.model),
    frontierGflops: frontierGflops.join(','),
    frontierParams: frontierParams.join(','),
    ...c,
    depth: phi.depth,
    width: phi.width,
    pixels: phi.pixels,
    flops: phi.flops,
    nominal: phi.nominal,
    phiEq: equivalentPhi(s.model),
  };
}

export function clampState(s: ArchState): ArchState {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return {
    ...s,
    C: clamp(s.C, CHANNEL_RANGE.min, CHANNEL_RANGE.max),
    cout: clamp(s.cout, CHANNEL_RANGE.min, CHANNEL_RANGE.max),
    k: clamp(s.k, KERNEL_RANGE.min, KERNEL_RANGE.max),
    n: clamp(s.n, STACK_RANGE.min, STACK_RANGE.max),
    phi: clamp(s.phi, PHI_RANGE.min, PHI_RANGE.max),
    r: REDUCTIONS.includes(s.r) ? s.r : 4,
  };
}
