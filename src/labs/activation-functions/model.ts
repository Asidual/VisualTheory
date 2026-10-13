export type ActivationId = 'sigmoid' | 'tanh' | 'relu' | 'leakyRelu' | 'gelu';

export interface Activation {
  id: ActivationId;
  f(x: number): number;
  /** Derivative in closed form. At the kink x = 0 we follow common frameworks: 0 for ReLU, α for Leaky ReLU. */
  df(x: number): number;
  /** TeX of the definition. */
  tex: string;
  /** TeX of the name used in the readout, e.g. `\sigma`. */
  nameTex: string;
}

/** Slope of Leaky ReLU on the negative side. */
export const LEAKY_ALPHA = 0.01;

/** Error function, Abramowitz & Stegun 7.1.26 (absolute error below 1.5e-7). */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return sign * (1 - poly * Math.exp(-a * a));
}

/** Standard normal cumulative distribution function Φ. */
export function normalCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

/** Standard normal density φ. */
export function normalPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/** Logistic function, written so that it never overflows for large |x|. */
export function sigmoid(x: number): number {
  return x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x));
}

export const activations: Record<ActivationId, Activation> = {
  sigmoid: {
    id: 'sigmoid',
    f: sigmoid,
    df: (x) => {
      const s = sigmoid(x);
      return s * (1 - s);
    },
    tex: String.raw`\sigma(x) = \frac{1}{1 + e^{-x}}`,
    nameTex: String.raw`\sigma`,
  },
  tanh: {
    id: 'tanh',
    f: (x) => Math.tanh(x),
    df: (x) => 1 - Math.tanh(x) ** 2,
    tex: String.raw`\tanh(x) = \frac{e^{x} - e^{-x}}{e^{x} + e^{-x}}`,
    nameTex: String.raw`\tanh`,
  },
  relu: {
    id: 'relu',
    f: (x) => Math.max(0, x),
    df: (x) => (x > 0 ? 1 : 0),
    tex: String.raw`\mathrm{ReLU}(x) = \max(0,\, x)`,
    nameTex: String.raw`\mathrm{ReLU}`,
  },
  leakyRelu: {
    id: 'leakyRelu',
    f: (x) => (x > 0 ? x : LEAKY_ALPHA * x),
    df: (x) => (x > 0 ? 1 : LEAKY_ALPHA),
    tex: String.raw`\mathrm{LReLU}(x) = \max(\alpha x,\, x),\ \alpha = 0.01`,
    nameTex: String.raw`\mathrm{LReLU}`,
  },
  gelu: {
    id: 'gelu',
    f: (x) => x * normalCdf(x),
    df: (x) => normalCdf(x) + x * normalPdf(x),
    tex: String.raw`\mathrm{GELU}(x) = x\,\Phi(x)`,
    nameTex: String.raw`\mathrm{GELU}`,
  },
};

export const activationIds = Object.keys(activations) as ActivationId[];

/** Softmax of logits divided by a temperature: exp(z_i / T) / Σ_j exp(z_j / T), computed after subtracting the maximum. */
export function softmax(z: readonly number[], temperature = 1): number[] {
  if (z.length === 0) return [];
  const scaled = z.map((v) => v / temperature);
  const max = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/** Jacobian of softmax: ∂p_i/∂z_j = p_i (δ_ij − p_j). */
export function softmaxJacobian(p: readonly number[]): number[][] {
  return p.map((pi, i) => p.map((pj, j) => pi * ((i === j ? 1 : 0) - pj)));
}

export function sampleCurve(fn: (x: number) => number, x0: number, x1: number, n = 241): [number, number][] {
  return Array.from({ length: n }, (_, k) => {
    const x = x0 + ((x1 - x0) * k) / (n - 1);
    return [x, fn(x)] as [number, number];
  });
}

/** Largest |f'| on the domain, sampled: the reference "full speed" of the activation. */
export function maxSlope(a: Activation, domain: readonly [number, number], samples = 2401): number {
  let best = 0;
  for (let k = 0; k < samples; k++) {
    best = Math.max(best, Math.abs(a.df(domain[0] + ((domain[1] - domain[0]) * k) / (samples - 1))));
  }
  return best;
}

/** A function is "saturated" where its slope falls below this fraction of its maximum slope. */
export const SATURATION_FRACTION = 0.1;

/**
 * Saturation zones: the tails of the domain where |f'| stays below `fraction` of its maximum, as [from, to] intervals.
 * Only the tails count, so the isolated point where GELU's slope crosses zero is not a "saturation".
 * A tail that reaches the end of the domain is returned up to that end.
 */
export function saturationZones(
  a: Activation,
  domain: readonly [number, number],
  fraction = SATURATION_FRACTION,
  samples = 2401,
): [number, number][] {
  const limit = fraction * maxSlope(a, domain, samples);
  const xs = Array.from({ length: samples }, (_, k) => domain[0] + ((domain[1] - domain[0]) * k) / (samples - 1));
  const low = xs.map((x) => Math.abs(a.df(x)) < limit);
  const zones: [number, number][] = [];
  // Left tail: from the left end up to the last sample of the initial run of low slopes.
  if (low[0]) {
    let k = 0;
    while (k + 1 < samples && low[k + 1]) k++;
    zones.push([xs[0], xs[k]]);
  }
  // Right tail: from the first sample of the final run of low slopes to the right end.
  if (low[samples - 1]) {
    let k = samples - 1;
    while (k - 1 >= 0 && low[k - 1]) k--;
    // Avoid reporting the whole domain twice when the function is flat everywhere.
    if (!(zones.length > 0 && zones[0][1] >= xs[k])) zones.push([xs[k], xs[samples - 1]]);
  }
  return zones;
}

export function isSaturated(a: Activation, x: number, domain: readonly [number, number], fraction = SATURATION_FRACTION): boolean {
  return saturationZones(a, domain, fraction).some(([from, to]) => x >= from && x <= to);
}

/**
 * Product of the slopes of `depth` identical layers whose pre-activation is x: f'(x)^depth.
 * It is the factor by which backpropagation scales the gradient through those layers if the weights were 1.
 */
export function slopeProduct(a: Activation, x: number, depth: number): number {
  return a.df(x) ** depth;
}

export type Triple = readonly [number, number, number];
