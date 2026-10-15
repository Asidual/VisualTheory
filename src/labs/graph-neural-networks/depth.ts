import { DEGREE, EDGES, N, gaussian, mulberry32, type Graph } from './data';
import { A_HAT, matMul, normalizedAdjacency, transpose, type Matrix } from './gcn';

/* ------------------------------------------------------------------------------------------------------------------ *
 * Hard scenario, part 1: oversmoothing. Â^k x for seeded random features x (one number per node).
 * ------------------------------------------------------------------------------------------------------------------ */

export const MAX_DEPTH = 64;
export const FEATURE_SEED = 3;

/** d̃ᵢ = degree + 1 (the self-loop counts). */
const D_TILDE: readonly number[] = DEGREE.map((d) => d + 1);

export function randomFeatures(seed: number = FEATURE_SEED): number[] {
  const normal = gaussian(mulberry32(seed));
  return Array.from({ length: N }, () => normal());
}

export interface SmoothFrame {
  /** Degree-corrected value uᵢ = (Âᵏx)ᵢ / √d̃ᵢ: what the colours show. Âᵏ x ends up proportional to √d̃, so u becomes constant. */
  u: number[];
  /** Dirichlet energy over the squared norm, hᵀ(I − Â)h / hᵀh, with h = Âᵏx. 0 means "perfectly smooth". */
  energy: number;
  /** Mean of |uᵢ − uⱼ| over all pairs of nodes. */
  spread: number;
}

function frameOfFeatures(h: readonly number[]): SmoothFrame {
  const u = h.map((x, i) => x / Math.sqrt(D_TILDE[i]));
  const norm2 = h.reduce((s, x) => s + x * x, 0);
  // hᵀ(I − Â)h = Σ over the edges of (uᵢ − uⱼ)²: written this way it never goes negative through rounding.
  const dirichlet = EDGES.reduce((s, [i, j]) => s + (u[i] - u[j]) ** 2, 0);
  let pairs = 0;
  let total = 0;
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      total += Math.abs(u[i] - u[j]);
      pairs++;
    }
  }
  return { u, energy: dirichlet / norm2, spread: total / pairs };
}

let smoothingCache: SmoothFrame[] | null = null;

/** Frames for k = 0 … MAX_DEPTH. */
export function smoothingFrames(): SmoothFrame[] {
  if (smoothingCache) return smoothingCache;
  const frames: SmoothFrame[] = [];
  let h = randomFeatures();
  frames.push(frameOfFeatures(h));
  for (let k = 1; k <= MAX_DEPTH; k++) {
    h = A_HAT.map((row) => row.reduce((s, a, j) => s + a * h[j], 0));
    frames.push(frameOfFeatures(h));
  }
  smoothingCache = frames;
  return frames;
}

/** Largest |u| at k = 0: the fixed colour range of the oversmoothing picture. */
export const colorRange = (): number => Math.max(...smoothingFrames()[0].u.map(Math.abs));

/* ------------------------------------------------------------------------------------------------------------------ *
 * Hard scenario, part 2: 1-WL colour refinement on two graphs, and a message-passing network that follows it.
 * ------------------------------------------------------------------------------------------------------------------ */

export interface SmallGraph extends Graph {
  layout: readonly (readonly [number, number])[];
  name: { it: string; en: string };
}

const hexagon = (cx: number, cy: number, r: number): [number, number][] =>
  Array.from({ length: 6 }, (_, k) => [Math.round((cx + r * Math.cos((Math.PI / 3) * k - Math.PI / 2)) * 1000) / 1000, Math.round((cy + r * Math.sin((Math.PI / 3) * k - Math.PI / 2)) * 1000) / 1000]);

export const TWO_TRIANGLES: SmallGraph = {
  n: 6,
  edges: [[0, 1], [1, 2], [0, 2], [3, 4], [4, 5], [3, 5]],
  layout: [[0.2, 0.2], [0.05, 0.8], [0.35, 0.8], [0.7, 0.2], [0.55, 0.8], [0.85, 0.8]],
  name: { it: 'due triangoli', en: 'two triangles' },
};

export const HEXAGON: SmallGraph = {
  n: 6,
  edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 5]],
  layout: hexagon(0.5, 0.5, 0.42),
  name: { it: 'esagono', en: 'hexagon' },
};

export const PATH4: SmallGraph = {
  n: 4,
  edges: [[0, 1], [1, 2], [2, 3]],
  layout: [[0.1, 0.5], [0.37, 0.5], [0.63, 0.5], [0.9, 0.5]],
  name: { it: 'cammino di 4 nodi', en: 'path of 4 nodes' },
};

export const STAR4: SmallGraph = {
  n: 4,
  edges: [[0, 1], [0, 2], [0, 3]],
  layout: [[0.5, 0.5], [0.5, 0.1], [0.12, 0.8], [0.88, 0.8]],
  name: { it: 'stella a 4 nodi', en: 'star of 4 nodes' },
};

export type PairId = 'cycles' | 'trees';
export const PAIRS: Record<PairId, readonly [SmallGraph, SmallGraph]> = {
  cycles: [TWO_TRIANGLES, HEXAGON],
  trees: [PATH4, STAR4],
};

export const MAX_WL_ROUNDS = 3;

export interface WlRound {
  /** Colour id of each node, for each of the two graphs. Ids are shared: the same id means the same colour in both graphs. */
  colors: [number[], number[]];
  /** Number of nodes of each colour, for each graph. */
  histograms: [number[], number[]];
  /** True when the two colour histograms differ: then 1-WL (and any message-passing GNN) tells the graphs apart. */
  distinguished: boolean;
}

const neighborLists = (graph: Graph): number[][] => {
  const lists: number[][] = Array.from({ length: graph.n }, () => []);
  for (const [u, v] of graph.edges) {
    lists[u].push(v);
    lists[v].push(u);
  }
  return lists;
};

function histogramOf(colors: readonly number[], size: number): number[] {
  const h = new Array<number>(size).fill(0);
  for (const c of colors) h[c]++;
  return h;
}

/** 1-WL colour refinement run on both graphs together (shared colour ids), rounds 0 … `rounds`. */
export function wlRounds(pair: PairId, rounds: number = MAX_WL_ROUNDS): WlRound[] {
  const graphs = PAIRS[pair];
  const lists = graphs.map(neighborLists);
  let colors: [number[], number[]] = [new Array<number>(graphs[0].n).fill(0), new Array<number>(graphs[1].n).fill(0)];
  const out: WlRound[] = [];
  const record = (c: [number[], number[]]) => {
    const size = Math.max(...c.flat()) + 1;
    const histograms: [number[], number[]] = [histogramOf(c[0], size), histogramOf(c[1], size)];
    out.push({ colors: c, histograms, distinguished: histograms[0].join(',') !== histograms[1].join(',') });
  };
  record(colors);
  for (let r = 1; r <= rounds; r++) {
    const signatures = colors.map((cs, g) =>
      cs.map((c, i) => `${c}|${lists[g][i].map((j) => cs[j]).sort((a, b) => a - b).join(',')}`),
    ) as [string[], string[]];
    const names = [...new Set(signatures.flat())].sort();
    colors = [signatures[0].map((s) => names.indexOf(s)), signatures[1].map((s) => names.indexOf(s))];
    record(colors);
  }
  return out;
}

/** A tiny message-passing network with fixed weights: hᵢ ← tanh(0.7·hᵢ + 0.5·Σⱼ∈N(i) hⱼ + 0.1), all inputs 1. */
export const TOY = { self: 0.7, neigh: 0.5, bias: 0.1 } as const;

/** Graph-level readout (mean over the nodes) of the toy network after `rounds` layers, for both graphs of a pair. */
export function toyReadouts(pair: PairId, rounds: number): [number, number] {
  const results = PAIRS[pair].map((graph) => {
    const lists = neighborLists(graph);
    let h = new Array<number>(graph.n).fill(1);
    for (let r = 0; r < rounds; r++) {
      h = h.map((own, i) => Math.tanh(TOY.self * own + TOY.neigh * lists[i].reduce((s, j) => s + h[j], 0) + TOY.bias));
    }
    return h.reduce((s, x) => s + x, 0) / graph.n;
  });
  return [results[0], results[1]];
}

/* ------------------------------------------------------------------------------------------------------------------ *
 * Hard scenario, part 3: permutation invariance of a graph-level readout (a 2-layer GCN on the karate club).
 * ------------------------------------------------------------------------------------------------------------------ */

export type ReadoutKind = 'sum' | 'max' | 'flatten';
export const READOUTS: readonly ReadoutKind[] = ['sum', 'max', 'flatten'];

const PERM_FEATURES = 3;
const PERM_HIDDEN = 4;
const PERM_WEIGHT_SEED = 5;
const PERM_FEATURE_SEED = 6;

interface PermNet {
  x: Matrix;
  w1: Matrix;
  w2: Matrix;
}

let permNetCache: PermNet | null = null;

function permNet(): PermNet {
  if (permNetCache) return permNetCache;
  const weights = mulberry32(PERM_WEIGHT_SEED);
  const glorot = (rows: number, cols: number): Matrix => {
    const limit = Math.sqrt(6 / (rows + cols));
    return Array.from({ length: rows }, () => Array.from({ length: cols }, () => (weights() * 2 - 1) * limit));
  };
  const normal = gaussian(mulberry32(PERM_FEATURE_SEED));
  const x = Array.from({ length: N }, () => Array.from({ length: PERM_FEATURES }, () => normal()));
  permNetCache = { x, w1: glorot(PERM_FEATURES, PERM_HIDDEN), w2: glorot(PERM_HIDDEN, PERM_FEATURES) };
  return permNetCache;
}

/** New position of each node: `perm[i]` is where node i sits after the shuffle. 0 shuffles = the original order. */
export function permutationOf(shuffles: number): number[] {
  const order = Array.from({ length: N }, (_, i) => i);
  if (shuffles <= 0) return order;
  const rand = mulberry32(1000 + shuffles);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Per-node output of the 2-layer network when node i is stored at row perm[i] (edges and features are relabelled too). */
export function nodeOutputs(perm: readonly number[]): Matrix {
  const net = permNet();
  const edges = EDGES.map(([u, v]) => [perm[u], perm[v]] as const);
  const aHat = normalizedAdjacency(N, edges);
  const x: Matrix = Array.from({ length: N }, () => new Array<number>(PERM_FEATURES).fill(0));
  net.x.forEach((row, i) => (x[perm[i]] = row));
  const h1 = matMul(matMul(aHat, x), net.w1).map((row) => row.map(Math.tanh));
  return matMul(matMul(aHat, h1), net.w2).map((row) => row.map(Math.tanh));
}

/** Graph-level vector from the per-node outputs: sum or max over the nodes, or the rows written one after the other. */
export function readoutOf(rows: Matrix, kind: ReadoutKind): number[] {
  if (kind === 'flatten') return rows.flat();
  const cols = transpose(rows);
  return cols.map((col) => (kind === 'sum' ? col.reduce((s, x) => s + x, 0) : Math.max(...col)));
}

export interface PermutationReport {
  /** First three entries of the readout before and after the shuffle (the whole vector for sum and max). */
  before: number[];
  after: number[];
  /** Largest |difference| over the entire readout vector. */
  maxDiff: number;
  /** Row of the original order where node 0 now sits, and how much its output vector moved (equivariance). */
  node0Row: number;
  node0Diff: number;
}

export function permutationReport(shuffles: number, kind: ReadoutKind): PermutationReport {
  const identity = permutationOf(0);
  const perm = permutationOf(shuffles);
  const rowsBefore = nodeOutputs(identity);
  const rowsAfter = nodeOutputs(perm);
  const before = readoutOf(rowsBefore, kind);
  const after = readoutOf(rowsAfter, kind);
  const maxDiff = Math.max(...before.map((v, i) => Math.abs(v - after[i])));
  const node0Row = perm[0];
  const node0Diff = Math.max(...rowsBefore[0].map((v, c) => Math.abs(v - rowsAfter[node0Row][c])));
  return { before: before.slice(0, PERM_FEATURES), after: after.slice(0, PERM_FEATURES), maxDiff, node0Row, node0Diff };
}
