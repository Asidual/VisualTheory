import { EDGES, FACTION, LEADERS, N, mulberry32 } from './data';

/**
 * Medium scenario: a 2-layer GCN (Kipf & Welling 2017) trained on the karate club with two labelled nodes.
 *   Z = softmax( Â · tanh(Â X W⁽¹⁾) · W⁽²⁾ ),   Â = D̃^(-1/2) (A + I) D̃^(-1/2),   X = I (one-hot node features).
 * The hidden layer has 2 units (so that the embedding can be plotted) and uses tanh, which never "dies" with so few units.
 * The comparison model ignores the edges: Â is replaced by the identity.
 */
export type Matrix = number[][];

export const EPOCHS = 200;
export const HIDDEN = 2;
export const CLASSES = 2;
export const SEED = 2;
export const LR_RANGE = { min: 0.02, max: 2 } as const;

export type ModelKind = 'gcn' | 'mlp';

export interface GcnParams {
  model: ModelKind;
  /** Learning rate η of plain gradient descent. */
  lr: number;
}

/** Labelled nodes and their classes. */
export const LABELLED: readonly number[] = LEADERS;
export const LABELS: readonly number[] = LEADERS.map((i) => FACTION[i]);
export const UNLABELLED: readonly number[] = Array.from({ length: N }, (_, i) => i).filter((i) => !LABELLED.includes(i));

export const zeros = (rows: number, cols: number): Matrix => Array.from({ length: rows }, () => new Array<number>(cols).fill(0));

export function matMul(a: Matrix, b: Matrix): Matrix {
  const rows = a.length;
  const inner = b.length;
  const cols = b[0].length;
  const out = zeros(rows, cols);
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < inner; k++) {
      const aik = a[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < cols; j++) out[i][j] += aik * b[k][j];
    }
  }
  return out;
}

export const transpose = (a: Matrix): Matrix => a[0].map((_, j) => a.map((row) => row[j]));

/** Â = D̃^(-1/2) (A + I) D̃^(-1/2) for an undirected edge list (each edge listed once). */
export function normalizedAdjacency(n: number, edges: readonly (readonly [number, number])[]): Matrix {
  const a = zeros(n, n);
  for (let i = 0; i < n; i++) a[i][i] = 1;
  for (const [u, v] of edges) {
    a[u][v] = 1;
    a[v][u] = 1;
  }
  const d = a.map((row) => row.reduce((s, x) => s + x, 0));
  return a.map((row, i) => row.map((x, j) => x / Math.sqrt(d[i] * d[j])));
}

export const A_HAT: Matrix = normalizedAdjacency(N, EDGES);
export const IDENTITY: Matrix = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => (i === j ? 1 : 0)));

export interface Weights {
  w1: Matrix; // N × HIDDEN  (X = I, so W⁽¹⁾ has one row per node)
  w2: Matrix; // HIDDEN × CLASSES
}

/** Glorot-uniform initial weights from the lab seed. */
export function initialWeights(seed: number = SEED): Weights {
  const rand = mulberry32(seed);
  const glorot = (rows: number, cols: number): Matrix => {
    const limit = Math.sqrt(6 / (rows + cols));
    return Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rand() * 2 - 1) * limit));
  };
  return { w1: glorot(N, HIDDEN), w2: glorot(HIDDEN, CLASSES) };
}

export interface Forward {
  hidden: Matrix; // N × HIDDEN, the embedding
  probs: Matrix; // N × CLASSES
  ah: Matrix; // S · hidden
}

export function forward(w: Weights, s: Matrix): Forward {
  const hidden = matMul(s, w.w1).map((row) => row.map(Math.tanh));
  const ah = matMul(s, hidden);
  const logits = matMul(ah, w.w2);
  const probs = logits.map((row) => {
    const m = Math.max(...row);
    const e = row.map((x) => Math.exp(x - m));
    const z = e.reduce((a, b) => a + b, 0);
    return e.map((x) => x / z);
  });
  return { hidden, probs, ah };
}

/** Mean cross-entropy over the labelled nodes. */
export function lossOf(probs: Matrix): number {
  return -LABELLED.reduce((sum, node, k) => sum + Math.log(Math.max(probs[node][LABELS[k]], 1e-12)), 0) / LABELLED.length;
}

/** Loss and gradients of the loss with respect to both weight matrices (backpropagation by hand). */
export function lossAndGradients(w: Weights, s: Matrix): { loss: number; g1: Matrix; g2: Matrix; fwd: Forward } {
  const fwd = forward(w, s);
  const loss = lossOf(fwd.probs);
  // dL/dlogits: (p − y) / |labelled| on the labelled rows, 0 elsewhere.
  const gLogits = zeros(N, CLASSES);
  LABELLED.forEach((node, k) => {
    for (let c = 0; c < CLASSES; c++) gLogits[node][c] = (fwd.probs[node][c] - (c === LABELS[k] ? 1 : 0)) / LABELLED.length;
  });
  const g2 = matMul(transpose(fwd.ah), gLogits);
  const gAh = matMul(gLogits, transpose(w.w2));
  const gHidden = matMul(transpose(s), gAh);
  const gPre = gHidden.map((row, i) => row.map((g, j) => g * (1 - fwd.hidden[i][j] ** 2)));
  const g1 = matMul(transpose(s), gPre);
  return { loss, g1, g2, fwd };
}

export interface Frame {
  loss: number;
  /** Accuracy on the unlabelled nodes against the true factions. */
  accuracy: number;
  /** Accuracy on the two labelled nodes. */
  trainAccuracy: number;
  hidden: Matrix;
  predicted: number[];
}

const argmax = (row: readonly number[]): number => (row[1] > row[0] ? 1 : 0);

function frameOf(fwd: Forward): Frame {
  const predicted = fwd.probs.map(argmax);
  const hits = (nodes: readonly number[]) => nodes.filter((i) => predicted[i] === FACTION[i]).length / nodes.length;
  return { loss: lossOf(fwd.probs), accuracy: hits(UNLABELLED), trainAccuracy: hits(LABELLED), hidden: fwd.hidden, predicted };
}

/** Full-batch gradient descent from the seeded initialisation: frames[k] is the state after k updates (frames[0] = untrained). */
export function train(params: GcnParams, epochs: number = EPOCHS): Frame[] {
  const s = params.model === 'gcn' ? A_HAT : IDENTITY;
  const w = initialWeights();
  const frames: Frame[] = [frameOf(forward(w, s))];
  for (let epoch = 1; epoch <= epochs; epoch++) {
    const { g1, g2 } = lossAndGradients(w, s);
    for (let i = 0; i < N; i++) for (let j = 0; j < HIDDEN; j++) w.w1[i][j] -= params.lr * g1[i][j];
    for (let i = 0; i < HIDDEN; i++) for (let j = 0; j < CLASSES; j++) w.w2[i][j] -= params.lr * g2[i][j];
    frames.push(frameOf(forward(w, s)));
  }
  return frames;
}

export type Regime = 'untrained' | 'learning' | 'generalizes' | 'memorizes';

/** Qualitative state of a training run at a given epoch (epoch 0 = before the first update). */
export function regimeOf(frame: Frame, epoch: number): Regime {
  if (epoch === 0) return 'untrained';
  if (frame.trainAccuracy === 1 && frame.accuracy >= 0.9) return 'generalizes';
  if (frame.trainAccuracy === 1 && frame.loss < 0.1 && frame.accuracy < 0.7) return 'memorizes';
  return 'learning';
}
