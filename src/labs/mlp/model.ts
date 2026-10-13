export type NetworkId = 'xor' | 'classifier' | 'deep';
export type HiddenActivation = 'relu' | 'tanh';
export type OutputActivation = 'identity' | 'softmax';

/** A feedforward network in the column-vector convention of the lesson: z⁽ˡ⁾ = W⁽ˡ⁾ a⁽ˡ⁻¹⁾ + b⁽ˡ⁾. */
export interface Network {
  id: NetworkId;
  /** Layer sizes [n₀, n₁, …, n_L]: n₀ inputs, then the hidden layers, then the outputs. */
  sizes: number[];
  /** weights[l − 1] is W⁽ˡ⁾ with shape n_l × n_{l−1} (rows = neurons of layer l). */
  weights: number[][][];
  /** biases[l − 1] is b⁽ˡ⁾ with n_l entries. */
  biases: number[][];
  hidden: HiddenActivation;
  output: OutputActivation;
}

export type Matrix = number[][];

/** Matrix product A (r×k) · B (k×c). */
export function matMul(a: Matrix, b: Matrix): Matrix {
  const inner = b.length;
  const cols = b[0]?.length ?? 0;
  return a.map((row) => {
    if (row.length !== inner) throw new Error(`Shape mismatch: ${row.length} columns times ${inner} rows`);
    return Array.from({ length: cols }, (_, j) => row.reduce((sum, v, k) => sum + v * b[k][j], 0));
  });
}

export function matVec(w: Matrix, v: readonly number[]): number[] {
  return matMul(w, v.map((x) => [x])).map((row) => row[0]);
}

export function transpose(m: Matrix): Matrix {
  return (m[0] ?? []).map((_, j) => m.map((row) => row[j]));
}

export function relu(z: number): number {
  return z > 0 ? z : 0;
}

export function softmax(z: readonly number[]): number[] {
  const max = Math.max(...z);
  const e = z.map((v) => Math.exp(v - max));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

export interface LayerTrace {
  /** Pre-activation z⁽ˡ⁾. */
  z: number[];
  /** Activation a⁽ˡ⁾. */
  a: number[];
}

export interface ForwardResult {
  input: number[];
  /** layers[l − 1] is the trace of layer l, for l = 1 … L. */
  layers: LayerTrace[];
  output: number[];
}

function activate(net: Network, layer: number, z: number[]): number[] {
  const isLast = layer === net.sizes.length - 1;
  if (isLast) return net.output === 'softmax' ? softmax(z) : z.slice();
  return net.hidden === 'relu' ? z.map(relu) : z.map(Math.tanh);
}

/** Forward pass of one example, keeping every pre-activation and activation. */
export function forward(net: Network, x: readonly number[]): ForwardResult {
  if (x.length !== net.sizes[0]) throw new Error(`Expected ${net.sizes[0]} inputs, got ${x.length}`);
  const layers: LayerTrace[] = [];
  let a: number[] = x.slice();
  for (let l = 1; l < net.sizes.length; l++) {
    const z = matVec(net.weights[l - 1], a).map((v, j) => v + net.biases[l - 1][j]);
    a = activate(net, l, z);
    layers.push({ z, a });
  }
  return { input: x.slice(), layers, output: a };
}

/**
 * Forward pass of a whole batch at once, as matrix products: A⁽⁰⁾ is n₀ × B (one column per example),
 * Z⁽ˡ⁾ = W⁽ˡ⁾ A⁽ˡ⁻¹⁾ + b⁽ˡ⁾ 1ᵀ is n_l × B. Returns the output matrix n_L × B.
 */
export function forwardBatch(net: Network, columns: Matrix): Matrix {
  let a = columns;
  for (let l = 1; l < net.sizes.length; l++) {
    const z = matMul(net.weights[l - 1], a).map((row, j) => row.map((v) => v + net.biases[l - 1][j]));
    const isLast = l === net.sizes.length - 1;
    if (isLast && net.output === 'softmax') {
      // softmax acts on each column separately
      const cols = transpose(z).map(softmax);
      a = transpose(cols);
    } else if (isLast) {
      a = z;
    } else {
      a = z.map((row) => row.map(net.hidden === 'relu' ? relu : Math.tanh));
    }
  }
  return a;
}

/** Number of parameters of layer l: n_l · n_{l−1} weights plus n_l biases. */
export function layerParamCount(sizes: readonly number[], l: number): number {
  return sizes[l] * sizes[l - 1] + sizes[l];
}

export function paramCount(sizes: readonly number[]): number {
  let total = 0;
  for (let l = 1; l < sizes.length; l++) total += layerParamCount(sizes, l);
  return total;
}

export type Shape = readonly [rows: number, cols: number];

export interface LayerShapes {
  /** W⁽ˡ⁾ */
  W: Shape;
  /** A⁽ˡ⁻¹⁾, the input of the layer */
  A: Shape;
  /** b⁽ˡ⁾ (before broadcasting) */
  b: Shape;
  /** Z⁽ˡ⁾ = A⁽ˡ⁾ before the activation */
  Z: Shape;
}

/** Shapes of the matrices of layer l for a batch of B examples. */
export function layerShapes(sizes: readonly number[], l: number, batch: number): LayerShapes {
  return {
    W: [sizes[l], sizes[l - 1]],
    A: [sizes[l - 1], batch],
    b: [sizes[l], 1],
    Z: [sizes[l], batch],
  };
}

export const formatShape = (s: Shape): string => `${s[0]}×${s[1]}`;

/** Number of neurons of layer l (1 … L − 1) whose activation is exactly 0: "switched off" ReLUs. */
export function inactiveCount(trace: ForwardResult, l: number): number {
  return trace.layers[l - 1].a.filter((v) => v === 0).length;
}

export interface NeuronTerm {
  weight: number;
  input: number;
  product: number;
}

export interface NeuronBreakdown {
  terms: NeuronTerm[];
  bias: number;
  z: number;
  a: number;
}

/** Everything that happens inside neuron j of layer l: the products w·a, their sum with the bias, and the activation. */
export function neuronBreakdown(net: Network, trace: ForwardResult, l: number, j: number): NeuronBreakdown {
  const prev = l === 1 ? trace.input : trace.layers[l - 2].a;
  const terms = prev.map((input, k) => {
    const weight = net.weights[l - 1][j][k];
    return { weight, input, product: weight * input };
  });
  return { terms, bias: net.biases[l - 1][j], z: trace.layers[l - 1].z[j], a: trace.layers[l - 1].a[j] };
}

/** mulberry32: a tiny deterministic generator, so the "deep" network is the same in every build. */
function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Weights in {−1.0, −0.9, …, 1.0}, one decimal, from a seeded generator. */
function seededMatrix(rand: () => number, rows: number, cols: number): Matrix {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => Math.round((rand() * 2 - 1) * 10) / 10));
}

/** Biases in {0.0, 0.1, …, 0.5}: positive, so that fewer ReLUs start switched off. */
function seededVector(rand: () => number, n: number): number[] {
  return Array.from({ length: n }, () => Math.round(rand() * 5) / 10);
}

function seededNetwork(id: NetworkId, sizes: number[], seed: number, hidden: HiddenActivation, output: OutputActivation): Network {
  const rand = mulberry32(seed);
  const weights: Matrix[] = [];
  const biases: number[][] = [];
  for (let l = 1; l < sizes.length; l++) {
    weights.push(seededMatrix(rand, sizes[l], sizes[l - 1]));
    biases.push(seededVector(rand, sizes[l]));
  }
  return { id, sizes, weights, biases, hidden, output };
}

export const networks: Record<NetworkId, Network> = {
  // The XOR network of the lesson: h₁ = ReLU(x₁ + x₂), h₂ = ReLU(x₁ + x₂ − 1), y = h₁ − 2 h₂.
  xor: {
    id: 'xor',
    sizes: [2, 2, 1],
    weights: [
      [
        [1, 1],
        [1, 1],
      ],
      [[1, -2]],
    ],
    biases: [[0, -1], [0]],
    hidden: 'relu',
    output: 'identity',
  },
  classifier: {
    id: 'classifier',
    sizes: [3, 4, 2],
    // h₁ looks at x₁, h₂ at x₃, h₃ at x₂ alone, h₄ at "x₁ and x₃ together"; the two outputs are class A (x₁ wins) and B (x₃ wins).
    weights: [
      [
        [1, -0.5, 0],
        [0, -0.5, 1],
        [-0.5, 1, -0.5],
        [1, 0, 1],
      ],
      [
        [2, -1, -0.5, 0.5],
        [-1, 2, -0.5, 0.5],
      ],
    ],
    biases: [[0, 0, -0.2, -1], [0, 0]],
    hidden: 'relu',
    output: 'softmax',
  },
  deep: seededNetwork('deep', [4, 5, 4, 3], 899, 'relu', 'softmax'),
};
