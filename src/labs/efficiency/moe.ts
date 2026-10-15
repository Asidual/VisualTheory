/**
 * Mixture-of-experts part of the lab: seeded 2D tokens, a linear softmax router, top-k selection, expert capacity, the
 * Switch Transformer load-balancing loss and a few gradient steps on the router bias that even out the load.
 *
 * Sources: Shazeer et al. 2017 (sparsely-gated MoE, top-k gating), Fedus, Zoph and Shazeer 2021 (Switch Transformer:
 * capacity factor, auxiliary loss α·N·Σ f_i·P_i with α = 10⁻²) and Jiang et al. 2024 (Mixtral 8x7B: 8 experts, top-2,
 * 47B total and 13B active parameters; architecture table).
 */
import { gaussian, mulberry32 } from './rng';

export const EXPERTS = 4;
export const TOKENS = 48;
export const TOKEN_SEED = 5;
/** α of the Switch Transformer paper. */
export const ALPHA = 0.01;

export type Point = readonly [number, number];

/** Cluster centres, spreads and sizes of the seeded tokens: the first cluster is much larger than the others. */
const CLUSTERS: readonly { centre: Point; size: number }[] = [
  { centre: [1.2, 0.9], size: 22 },
  { centre: [-1.1, 0.8], size: 10 },
  { centre: [-0.9, -1.1], size: 9 },
  { centre: [1.0, -1.0], size: 7 },
];
const SPREAD = 0.55;

export function makeTokens(seed = TOKEN_SEED): Point[] {
  const random = mulberry32(seed);
  const points: Point[] = [];
  for (const cluster of CLUSTERS) {
    for (let i = 0; i < cluster.size; i++) {
      const x = cluster.centre[0] + SPREAD * gaussian(random);
      const y = cluster.centre[1] + SPREAD * gaussian(random);
      points.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
    }
  }
  // Deterministic shuffle so that the order of the tokens (which decides who is dropped at capacity) is not by cluster.
  for (let i = points.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [points[i], points[j]] = [points[j], points[i]];
  }
  return points;
}

/** One gate vector per expert: expert e scores a token x with w_e · x + b_e. */
export const GATES: readonly Point[] = [
  [1.3, 0.9],
  [-1.2, 0.8],
  [-0.9, -1.2],
  [1.0, -1.1],
];

export const softmax = (z: readonly number[]): number[] => {
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
};

export interface Routing {
  /** probs[t][e]: router probability of expert e for token t (softmax over all experts). */
  probs: number[][];
  /** chosen[t]: the k experts of token t, most probable first. */
  chosen: number[][];
}

export function route(tokens: readonly Point[], bias: readonly number[], k: number): Routing {
  const probs = tokens.map(([x, y]) => softmax(GATES.map((g, e) => g[0] * x + g[1] * y + bias[e])));
  const chosen = probs.map((p) =>
    p
      .map((v, e) => [v, e] as const)
      .sort((a, b) => b[0] - a[0] || a[1] - b[1])
      .slice(0, k)
      .map(([, e]) => e),
  );
  return { probs, chosen };
}

/** Expert capacity: ceil(capacity factor · k · tokens / experts) token slots per expert. */
export const capacityOf = (factor: number, k: number, tokens: number, experts: number): number => Math.ceil((factor * k * tokens) / experts - 1e-9);

export interface Dispatch {
  capacity: number;
  /** Assignments (token, slot) sent to each expert before the capacity cut. */
  load: number[];
  /** Assignments each expert actually processes (at most `capacity`). */
  processed: number[];
  /** kept[t][s]: whether the s-th choice of token t was processed. */
  kept: boolean[][];
  /** Number of dropped assignments. */
  dropped: number;
  /** Number of tokens none of whose choices was processed. */
  droppedTokens: number;
}

/** First choices are served before second choices, each in token order; an expert that is full drops the rest. */
export function dispatch(chosen: readonly number[][], experts: number, capacity: number): Dispatch {
  const load = new Array<number>(experts).fill(0);
  const processed = new Array<number>(experts).fill(0);
  const kept = chosen.map((c) => c.map(() => false));
  const k = chosen[0]?.length ?? 0;
  for (let slot = 0; slot < k; slot++) {
    for (let t = 0; t < chosen.length; t++) {
      const e = chosen[t][slot];
      load[e] += 1;
      if (processed[e] < capacity) {
        processed[e] += 1;
        kept[t][slot] = true;
      }
    }
  }
  const dropped = kept.reduce((s, row) => s + row.filter((v) => !v).length, 0);
  const droppedTokens = kept.filter((row) => row.every((v) => !v)).length;
  return { capacity, load, processed, kept, dropped, droppedTokens };
}

export interface BalanceStats {
  /** f_i: fraction of the assignments sent to expert i. */
  f: number[];
  /** P_i: mean router probability of expert i. */
  P: number[];
  /** E · Σ f_i P_i (1 when routing is uniform). */
  scaled: number;
  /** α · E · Σ f_i P_i. */
  loss: number;
}

export function balanceStats(routing: Routing, experts: number, alpha = ALPHA): BalanceStats {
  const n = routing.probs.length;
  const k = routing.chosen[0]?.length ?? 1;
  const f = new Array<number>(experts).fill(0);
  for (const c of routing.chosen) for (const e of c) f[e] += 1 / (n * k);
  const P = new Array<number>(experts).fill(0);
  for (const p of routing.probs) for (let e = 0; e < experts; e++) P[e] += p[e] / n;
  const scaled = experts * f.reduce((s, fi, i) => s + fi * P[i], 0);
  return { f, P, scaled, loss: alpha * scaled };
}

export const BALANCE_STEPS = 80;
export const BALANCE_RATE = 4;

/**
 * Gradient descent on the router bias b with the auxiliary loss E·Σ f_i P_i, where f is treated as a constant at each
 * step (as in the Switch Transformer: only P is differentiable): ∂/∂b_j = (E/n) Σ_x p_j(x) (f_j − Σ_i f_i p_i(x)).
 */
export function balancedBias(tokens: readonly Point[], k: number, steps = BALANCE_STEPS, rate = BALANCE_RATE): number[] {
  const bias = new Array<number>(EXPERTS).fill(0);
  for (let s = 0; s < steps; s++) {
    const routing = route(tokens, bias, k);
    const { f } = balanceStats(routing, EXPERTS);
    const grad = new Array<number>(EXPERTS).fill(0);
    for (const p of routing.probs) {
      const fp = f.reduce((acc, fi, i) => acc + fi * p[i], 0);
      for (let j = 0; j < EXPERTS; j++) grad[j] += (EXPERTS / routing.probs.length) * p[j] * (f[j] - fp);
    }
    for (let j = 0; j < EXPERTS; j++) bias[j] -= rate * grad[j];
  }
  return bias;
}

export interface MoeSettings {
  topK: number;
  capacity: number;
  balance: boolean;
}

export function simulate(settings: MoeSettings, tokens: readonly Point[] = TOKENS_FIXED) {
  const bias = settings.balance ? balancedBias(tokens, settings.topK) : new Array<number>(EXPERTS).fill(0);
  const routing = route(tokens, bias, settings.topK);
  const cap = capacityOf(settings.capacity, settings.topK, tokens.length, EXPERTS);
  const dispatched = dispatch(routing.chosen, EXPERTS, cap);
  const stats = balanceStats(routing, EXPERTS);
  const ideal = (tokens.length * settings.topK) / EXPERTS;
  const peak = Math.max(...dispatched.load);
  return { bias, routing, dispatched, stats, ideal, peakRatio: peak / ideal };
}

const TOKENS_FIXED: readonly Point[] = makeTokens();
export const TOKEN_LIST = TOKENS_FIXED;

export type MoeRegime = 'balanced' | 'uneven' | 'dropping';
/** Dropping if any assignment is dropped; balanced if the busiest expert has at most 25% more than the ideal load. */
export function moeRegime(dropped: number, peakRatio: number): MoeRegime {
  return dropped > 0 ? 'dropping' : peakRatio <= 1.25 ? 'balanced' : 'uneven';
}

/** Mixtral 8x7B (Jiang et al. 2024, Table 1) with the SwiGLU experts of its architecture. */
export const MIXTRAL = { dim: 4096, layers: 32, hiddenDim: 14336, heads: 32, kvHeads: 8, headDim: 128, vocab: 32000, experts: 8, topK: 2 } as const;

/**
 * Parameter counts of a Mixtral-like model with `experts` experts of which `topK` are active per token, counted from
 * the architecture table: SwiGLU expert = 3 matrices d × d_ff; attention with h_kv key/value heads; router d × E per
 * layer; separate input and output embeddings; two RMSNorm vectors per layer plus the final one; no biases.
 */
export function mixtralParams(experts: number = MIXTRAL.experts, topK: number = MIXTRAL.topK) {
  const m = MIXTRAL;
  const expert = 3 * m.dim * m.hiddenDim;
  const attention = 2 * m.dim * m.dim + 2 * m.dim * (m.kvHeads * m.headDim);
  const router = m.dim * experts;
  const shared = m.layers * (attention + router + 2 * m.dim) + 2 * m.vocab * m.dim + m.dim;
  return {
    perExpertPerLayer: expert,
    shared,
    total: shared + m.layers * experts * expert,
    active: shared + m.layers * topK * expert,
  };
}
