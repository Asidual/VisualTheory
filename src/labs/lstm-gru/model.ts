/**
 * Model of the lab: one memory cell (a single unit) with hand-set weights, run on the "remember the flag" task.
 *
 * Every step the cell reads x_t = (v, s, a):
 *   v  a value (a flag of +1 or -1, or a noise value in [-1, 1]),
 *   s  1 when the step carries a flag ("store this"), 0 for noise,
 *   a  1 only at the last step ("report what you remember").
 * Task: after the last step the output h_T must carry the sign of the LAST flag, whatever noise came in between.
 *
 * Weights are set by hand so that every number can be followed (see the lesson): no gate looks at h_{t-1}
 * (zero recurrent weights in the gates), so the derivative of the cell state is exactly the forget gate.
 * Pure functions, no DOM, no React.
 */

export type CellKind = 'lstm' | 'gru';
/** One step of the sequence: +1 / -1 = flag with that value, 0 = noise. */
export type Mark = -1 | 0 | 1;

export const T_RANGE = { min: 5, max: 30 } as const;
export const BETA_RANGE = { min: -6, max: 8 } as const;
export const RNN_W_RANGE = { min: 0.1, max: 2 } as const;

/** Fixed noise values (no randomness: the lab is reproducible). Step t uses NOISE[t - 1]. */
export const NOISE: readonly number[] = [
  0.62, -0.81, 0.37, 0.94, -0.55, 0.18, -0.9, 0.71, -0.33, 0.48, -0.67, 0.86, -0.12, 0.59, -0.98, 0.27, 0.76, -0.44, 0.91, -0.29,
  0.53, -0.72, 0.05, -0.84, 0.66, -0.38, 0.97, -0.61, 0.23, -0.77,
];

/** Hand-set weights. Gate j reads [h_{t-1}, v, s, a]; the first weight (on h_{t-1}) is zero for every gate. */
export const WEIGHTS = {
  /** LSTM input gate: opens on flags only. i = sigmoid(12 s - 6). */
  inputGate: { s: 12, bias: -6 },
  /** LSTM output gate: opens at the "report" step only. o = sigmoid(12 a - 6). */
  outputGate: { a: 12, bias: -6 },
  /** LSTM forget gate: bias beta (the slider), minus 8 on flags so that a new flag overwrites the old one. */
  forgetGate: { s: -8 },
  /** Candidate cell value: tanh(2 v). */
  candidate: { v: 2 },
  /** GRU update gate: z = sigmoid(16 s - beta); the share kept is 1 - z = sigmoid(beta - 16 s). */
  updateGate: { s: 16 },
  /** GRU reset gate: r = sigmoid(6 - 12 s): closes on flags, so a new flag is built from scratch. */
  resetGate: { s: -12, bias: 6 },
  /** GRU candidate: tanh(1 * (r h_{t-1}) + 2 v). */
  gruCandidate: { h: 1, v: 2 },
  /** Plain RNN used for comparison: h_t = tanh(w h_{t-1} + 2 v_t). */
  rnnInput: 2,
} as const;

export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

export interface StepInput {
  v: number;
  s: 0 | 1;
  a: 0 | 1;
}

/** Clamps a requested length into the supported range. */
export function clampLength(n: number): number {
  return Math.min(T_RANGE.max, Math.max(T_RANGE.min, Math.round(n)));
}

/** Inputs x_1..x_T. The last step is always the "report" step and never carries a flag. */
export function stepInputs(seq: readonly Mark[]): StepInput[] {
  const T = seq.length;
  return seq.map((mark, index) => {
    const isLast = index === T - 1;
    const flag = isLast ? 0 : mark;
    return {
      v: flag !== 0 ? flag : NOISE[index % NOISE.length],
      s: flag !== 0 ? 1 : 0,
      a: isLast ? 1 : 0,
    };
  });
}

export interface LstmStep {
  f: number;
  i: number;
  o: number;
  candidate: number;
  /** c_{t-1}, f * c_{t-1} and c_t: the three pieces of the cell-state line. */
  cPrev: number;
  kept: number;
  c: number;
  hPrev: number;
  h: number;
}

export interface GruStep {
  z: number;
  r: number;
  /** 1 - z: the share of the old state that is kept. */
  keep: number;
  candidate: number;
  hPrev: number;
  /** (1 - z) * h_{t-1}. */
  kept: number;
  h: number;
}

/** LSTM trace: element k - 1 is the state after step k. beta is the bias of the forget gate. */
export function runLstm(inputs: readonly StepInput[], beta: number): LstmStep[] {
  let c = 0;
  let h = 0;
  return inputs.map(({ v, s, a }) => {
    const f = sigmoid(beta + WEIGHTS.forgetGate.s * s);
    const i = sigmoid(WEIGHTS.inputGate.s * s + WEIGHTS.inputGate.bias);
    const o = sigmoid(WEIGHTS.outputGate.a * a + WEIGHTS.outputGate.bias);
    const candidate = Math.tanh(WEIGHTS.candidate.v * v);
    const cPrev = c;
    const hPrev = h;
    const kept = f * cPrev;
    c = kept + i * candidate;
    h = o * Math.tanh(c);
    return { f, i, o, candidate, cPrev, kept, c, hPrev, h };
  });
}

/** GRU trace; beta is the "keep bias": the share kept on a noise step is sigmoid(beta), as for the LSTM forget gate. */
export function runGru(inputs: readonly StepInput[], beta: number): GruStep[] {
  let h = 0;
  return inputs.map(({ v, s }) => {
    const z = sigmoid(WEIGHTS.updateGate.s * s - beta);
    const r = sigmoid(WEIGHTS.resetGate.s * s + WEIGHTS.resetGate.bias);
    const candidate = Math.tanh(WEIGHTS.gruCandidate.h * r * h + WEIGHTS.gruCandidate.v * v);
    const hPrev = h;
    const keep = 1 - z;
    const kept = keep * hPrev;
    h = kept + z * candidate;
    return { z, r, keep, candidate, hPrev, kept, h };
  });
}

/** Plain RNN states h_1..h_T on the value channel only. */
export function runRnn(inputs: readonly StepInput[], w: number): number[] {
  let h = 0;
  return inputs.map(({ v }) => {
    h = Math.tanh(w * h + WEIGHTS.rnnInput * v);
    return h;
  });
}

export interface Sensitivity {
  /** Index k - 1 holds |d state_k / d state_1| (1 for k = 1). */
  rnn: number[];
  lstm: number[];
  gru: number[];
}

/**
 * How much the state at step 1 still influences the state at step k, as the product of the one-step derivatives.
 *  RNN:  d h_t / d h_{t-1} = w (1 - h_t^2)
 *  LSTM: d c_t / d c_{t-1} = f_t                       (exact here: the gates do not read h_{t-1})
 *  GRU:  d h_t / d h_{t-1} = (1 - z_t) + z_t (1 - h~_t^2) r_t
 */
export function sensitivity(inputs: readonly StepInput[], beta: number, w: number): Sensitivity {
  const lstm = runLstm(inputs, beta);
  const gru = runGru(inputs, beta);
  const rnn = runRnn(inputs, w);
  const out: Sensitivity = { rnn: [1], lstm: [1], gru: [1] };
  for (let k = 1; k < inputs.length; k++) {
    out.rnn.push(out.rnn[k - 1] * Math.abs(w * (1 - rnn[k] * rnn[k])));
    out.lstm.push(out.lstm[k - 1] * lstm[k].f);
    const g = gru[k];
    out.gru.push(out.gru[k - 1] * Math.abs(g.keep + g.z * (1 - g.candidate * g.candidate) * g.r));
  }
  return out;
}

/** Index (0-based) of the last flag before the report step, or -1 when the sequence has none. */
export function lastFlagIndex(seq: readonly Mark[]): number {
  for (let k = seq.length - 2; k >= 0; k--) if (seq[k] !== 0) return k;
  return -1;
}

export type Outcome = 'remembered' | 'fading' | 'forgotten' | 'noflag';

/** Influence at or above this: the flag is clearly remembered. */
export const REMEMBERED_AT = 0.5;
/** Influence below this: the flag is gone. */
export const FORGOTTEN_BELOW = 0.1;

export function classify(influence: number | null): Outcome {
  if (influence === null) return 'noflag';
  if (influence >= REMEMBERED_AT) return 'remembered';
  if (influence >= FORGOTTEN_BELOW) return 'fading';
  return 'forgotten';
}

export interface Params {
  cell: CellKind;
  /** Bias that sets how much memory is kept on a noise step: the forget gate is sigmoid(beta). */
  beta: number;
  /** Recurrent weight of the plain RNN of the comparison chart. */
  rnnW: number;
  seq: Mark[];
}

export interface Result {
  T: number;
  inputs: StepInput[];
  lstm: LstmStep[];
  gru: GruStep[];
  sens: Sensitivity;
  /** The output h_T of the selected cell. */
  output: number;
  /**
   * Half the change of h_T when the last flag is flipped: how much the flag still moves the output
   * (signed so that a positive value means "points the right way"). null when there is no flag.
   */
  influence: number | null;
  /** Sign of the last flag (+1 / -1), 0 when there is none. */
  target: number;
  outcome: Outcome;
}

function finalOutput(cell: CellKind, seq: readonly Mark[], beta: number): number {
  const inputs = stepInputs(seq);
  return cell === 'lstm' ? runLstm(inputs, beta)[inputs.length - 1].h : runGru(inputs, beta)[inputs.length - 1].h;
}

export function compute(params: Params): Result {
  const { cell, beta, rnnW, seq } = params;
  const inputs = stepInputs(seq);
  const T = inputs.length;
  const lstm = runLstm(inputs, beta);
  const gru = runGru(inputs, beta);
  const output = cell === 'lstm' ? lstm[T - 1].h : gru[T - 1].h;

  const k = lastFlagIndex(seq);
  let influence: number | null = null;
  let target = 0;
  if (k >= 0) {
    target = seq[k];
    const flipped = seq.slice();
    flipped[k] = (-seq[k]) as Mark;
    influence = (target * (output - finalOutput(cell, flipped, beta))) / 2;
  }
  return {
    T,
    inputs,
    lstm,
    gru,
    sens: sensitivity(inputs, beta, rnnW),
    output,
    influence,
    target,
    outcome: classify(influence),
  };
}

/** A sequence of length T with the given flags (0-based index -> mark); everything else is noise. */
export function makeSeq(T: number, flags: Record<number, Mark> = {}): Mark[] {
  const seq: Mark[] = Array.from({ length: T }, () => 0 as Mark);
  for (const [index, mark] of Object.entries(flags)) {
    const i = Number(index);
    if (i >= 0 && i < T - 1) seq[i] = mark;
  }
  return seq;
}

/** Changes the length keeping the marks that still fit; the new last step is always noise (the report step). */
export function resizeSeq(seq: readonly Mark[], T: number): Mark[] {
  const n = clampLength(T);
  const next: Mark[] = Array.from({ length: n }, (_, i) => (i < seq.length ? seq[i] : (0 as Mark)));
  next[n - 1] = 0;
  return next;
}

/** Click on a step: noise -> flag +1 -> flag -1 -> noise. */
export function cycleMark(mark: Mark): Mark {
  return mark === 0 ? 1 : mark === 1 ? -1 : 0;
}
