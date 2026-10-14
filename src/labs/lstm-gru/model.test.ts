import { describe, expect, it } from 'vitest';
import {
  BETA_RANGE,
  FORGOTTEN_BELOW,
  NOISE,
  REMEMBERED_AT,
  RNN_W_RANGE,
  T_RANGE,
  classify,
  clampLength,
  compute,
  cycleMark,
  lastFlagIndex,
  makeSeq,
  resizeSeq,
  runGru,
  runLstm,
  runRnn,
  sensitivity,
  sigmoid,
  stepInputs,
  type Mark,
  type Params,
} from './model';

// Reference values come from an independent Python implementation of the same equations.
const easy = (overrides: Partial<Params> = {}): Params => ({ cell: 'lstm', beta: 6, rnnW: 0.9, seq: makeSeq(8, { 0: 1 }), ...overrides });
const hard = (overrides: Partial<Params> = {}): Params => easy({ seq: makeSeq(30, { 0: 1 }), ...overrides });

describe('inputs', () => {
  it('turns marks into (v, s, a) and makes the last step the report step', () => {
    const inputs = stepInputs(makeSeq(6, { 0: -1, 2: 1 }));
    expect(inputs[0]).toEqual({ v: -1, s: 1, a: 0 });
    expect(inputs[1]).toEqual({ v: NOISE[1], s: 0, a: 0 });
    expect(inputs[2]).toEqual({ v: 1, s: 1, a: 0 });
    expect(inputs[5]).toEqual({ v: NOISE[5], s: 0, a: 1 });
  });

  it('ignores a flag placed on the report step', () => {
    const seq: Mark[] = [1, 0, 0, 0, 1];
    expect(stepInputs(seq)[4]).toEqual({ v: NOISE[4], s: 0, a: 1 });
    expect(lastFlagIndex(seq)).toBe(0);
  });

  it('finds the last flag, or -1', () => {
    expect(lastFlagIndex(makeSeq(8, { 0: 1, 4: -1 }))).toBe(4);
    expect(lastFlagIndex(makeSeq(8))).toBe(-1);
  });
});

describe('LSTM trace', () => {
  const trace = runLstm(stepInputs(makeSeq(8, { 0: 1 })), 6);

  it('writes the flag at step 1 (forget gate is closed there, but there is nothing to forget)', () => {
    const first = trace[0];
    expect(first.f).toBeCloseTo(sigmoid(-2), 4); // 0.1192
    expect(first.i).toBeCloseTo(0.9975, 4);
    expect(first.o).toBeCloseTo(0.0025, 4);
    expect(first.candidate).toBeCloseTo(Math.tanh(2), 4); // 0.9640
    expect(first.c).toBeCloseTo(0.9616, 4);
    expect(first.h).toBeCloseTo(0.0018, 4);
  });

  it('keeps the memory on noise steps and reveals it at the report step', () => {
    expect(trace[1].f).toBeCloseTo(0.9975, 4);
    expect(trace[1].i).toBeCloseTo(0.0025, 4);
    expect(trace[7].c).toBeCloseTo(0.9455, 4);
    expect(trace[7].o).toBeCloseTo(0.9975, 4);
    expect(trace[7].h).toBeCloseTo(0.7359, 4);
    // before the report the output gate hides the memory
    for (const step of trace.slice(0, 7)) expect(Math.abs(step.h)).toBeLessThan(0.01);
  });

  it('exposes the pieces of the cell-state line consistently', () => {
    for (const step of trace) {
      expect(step.kept).toBeCloseTo(step.f * step.cPrev, 12);
      expect(step.c).toBeCloseTo(step.kept + step.i * step.candidate, 12);
    }
    expect(trace[3].cPrev).toBe(trace[2].c);
  });
});

describe('GRU trace', () => {
  const trace = runGru(stepInputs(makeSeq(8, { 0: 1 })), 6);

  it('replaces the state on the flag step and keeps it afterwards', () => {
    expect(trace[0].z).toBeCloseTo(1, 4);
    expect(trace[0].r).toBeCloseTo(0.0025, 4);
    expect(trace[0].h).toBeCloseTo(0.964, 3);
    expect(trace[1].keep).toBeCloseTo(0.9975, 4);
    expect(trace[7].h).toBeCloseTo(0.9532, 4);
  });

  it('keep + write share add up to 1', () => {
    for (const step of trace) expect(step.keep + step.z).toBeCloseTo(1, 12);
  });
});

describe('plain RNN', () => {
  it('is overwritten by the input: h_t = tanh(w h_{t-1} + 2 v_t)', () => {
    const states = runRnn(stepInputs(makeSeq(5, { 0: 1 })), 0.9);
    expect(states[0]).toBeCloseTo(Math.tanh(2), 12);
    expect(states[1]).toBeCloseTo(Math.tanh(0.9 * states[0] + 2 * NOISE[1]), 12);
  });
});

describe('sensitivity', () => {
  it('starts at 1 for every model', () => {
    const s = sensitivity(stepInputs(makeSeq(8, { 0: 1 })), 6, 0.9);
    expect([s.rnn[0], s.lstm[0], s.gru[0]]).toEqual([1, 1, 1]);
  });

  it('matches the reference at the end of the easy sequence', () => {
    const s = sensitivity(stepInputs(makeSeq(8, { 0: 1 })), 6, 0.9);
    expect(s.lstm[7]).toBeCloseTo(0.9828, 4);
    expect(s.gru[7]).toBeCloseTo(0.9891, 4);
    expect(s.rnn[7]).toBeCloseTo(1.669e-3, 6);
  });

  it('matches the reference on 30 steps: the RNN vanishes, the LSTM and GRU do not', () => {
    const s = sensitivity(stepInputs(makeSeq(30, { 0: 1 })), 6, 0.9);
    expect(s.lstm[29]).toBeCloseTo(0.9307, 4);
    expect(s.gru[29]).toBeCloseTo(0.9597, 4);
    expect(s.rnn[29] / 3.105e-12).toBeCloseTo(1, 2);
  });

  it('no recurrent weight of the slider range rescues the plain RNN on 30 steps (best is about 1.3e-6)', () => {
    const inputs = stepInputs(makeSeq(30, { 0: 1 }));
    let best = 0;
    let bestW = 0;
    for (let k = 0; k <= 38; k++) {
      const w = RNN_W_RANGE.min + (k * (RNN_W_RANGE.max - RNN_W_RANGE.min)) / 38;
      const end = sensitivity(inputs, 6, w).rnn[29];
      if (end > best) {
        best = end;
        bestW = w;
      }
    }
    expect(best).toBeGreaterThan(1e-6);
    expect(best).toBeLessThan(2e-6);
    expect(bestW).toBeGreaterThan(1.3);
    expect(bestW).toBeLessThan(1.6);
  });

  it('the LSTM value is the product of the forget gates (exact for these weights)', () => {
    const inputs = stepInputs(makeSeq(10, { 0: 1, 4: -1 }));
    const trace = runLstm(inputs, 2.5);
    const s = sensitivity(inputs, 2.5, 0.9);
    let product = 1;
    for (let k = 1; k < 10; k++) {
      product *= trace[k].f;
      expect(s.lstm[k]).toBeCloseTo(product, 12);
    }
  });

  it('agrees with a numerical derivative of the LSTM cell state', () => {
    // Change the state after step 1 by a small amount and see how c_T moves; the gates do not read h, so d c_T / d c_1 = prod f.
    const inputs = stepInputs(makeSeq(8, { 0: 1 }));
    const beta = 3;
    const trace = runLstm(inputs, beta);
    const run = (c1: number) => {
      let c = c1;
      for (let k = 1; k < inputs.length; k++) c = trace[k].f * c + trace[k].i * trace[k].candidate;
      return c;
    };
    const eps = 1e-6;
    const numeric = (run(trace[0].c + eps) - run(trace[0].c - eps)) / (2 * eps);
    expect(numeric).toBeCloseTo(sensitivity(inputs, beta, 0.9).lstm[7], 6);
  });

  it('agrees with a numerical derivative of the GRU state', () => {
    const inputs = stepInputs(makeSeq(8, { 0: 1 }));
    const beta = 1;
    const run = (h1: number) => {
      let h = h1;
      for (let k = 1; k < inputs.length; k++) {
        const { v, s } = inputs[k];
        const z = sigmoid(16 * s - beta);
        const r = sigmoid(6 - 12 * s);
        h = (1 - z) * h + z * Math.tanh(r * h + 2 * v);
      }
      return h;
    };
    const h1 = runGru(inputs, beta)[0].h;
    const eps = 1e-6;
    const numeric = (run(h1 + eps) - run(h1 - eps)) / (2 * eps);
    expect(numeric).toBeCloseTo(sensitivity(inputs, beta, 0.9).gru[7], 6);
  });

  it('agrees with a numerical derivative of the plain RNN', () => {
    const inputs = stepInputs(makeSeq(8, { 0: 1 }));
    const w = 1.3;
    const run = (h1: number) => {
      let h = h1;
      for (let k = 1; k < inputs.length; k++) h = Math.tanh(w * h + 2 * inputs[k].v);
      return h;
    };
    const h1 = runRnn(inputs, w)[0];
    const eps = 1e-6;
    const numeric = (run(h1 + eps) - run(h1 - eps)) / (2 * eps);
    expect(Math.abs(numeric)).toBeCloseTo(sensitivity(inputs, 6, w).rnn[7], 8);
  });
});

describe('outcome', () => {
  it('classifies by thresholds', () => {
    expect(classify(null)).toBe('noflag');
    expect(classify(REMEMBERED_AT)).toBe('remembered');
    expect(classify(REMEMBERED_AT - 1e-9)).toBe('fading');
    expect(classify(FORGOTTEN_BELOW)).toBe('fading');
    expect(classify(FORGOTTEN_BELOW - 1e-9)).toBe('forgotten');
    expect(classify(-0.3)).toBe('forgotten');
  });

  it('the influence is half the output change when the last flag is flipped', () => {
    const r = compute(easy());
    expect(r.target).toBe(1);
    expect(r.influence).toBeCloseTo(0.7357, 4);
    const plus = compute(easy()).output;
    const minus = compute(easy({ seq: makeSeq(8, { 0: -1 }) })).output;
    expect(r.influence).toBeCloseTo((plus - minus) / 2, 12);
  });

  it('measures influence, not the raw output: a forgetting GRU still outputs something', () => {
    const gru = compute(easy({ cell: 'gru', beta: -2 }));
    expect(Math.abs(gru.output)).toBeGreaterThan(0.2);
    expect(gru.outcome).toBe('forgotten');
    const lstm = compute(easy({ beta: -2 }));
    expect(Math.abs(lstm.output)).toBeLessThan(0.01);
    expect(lstm.outcome).toBe('forgotten');
  });

  it('reports no flag when the sequence is all noise', () => {
    const r = compute(easy({ seq: makeSeq(8) }));
    expect(r.influence).toBeNull();
    expect(r.outcome).toBe('noflag');
    expect(r.target).toBe(0);
  });

  it('the last flag wins', () => {
    const r = compute(easy({ seq: makeSeq(8, { 0: 1, 4: -1 }) }));
    expect(r.target).toBe(-1);
    expect(r.output).toBeLessThan(-0.5);
    expect(r.outcome).toBe('remembered');
  });

  it('the forget bias orders the outcomes on the 8-step sequence', () => {
    expect(compute(easy({ beta: 4 })).outcome).toBe('remembered');
    expect(compute(easy({ beta: 2 })).outcome).toBe('fading');
    expect(compute(easy({ beta: 0 })).outcome).toBe('forgotten');
  });

  it('does not change the sequence it is given', () => {
    const params = easy({ seq: makeSeq(8, { 0: 1, 4: -1 }) });
    const before = params.seq.slice();
    compute(params);
    expect(params.seq).toEqual(before);
  });

  it('is antisymmetric in the flag sign for the output', () => {
    const plus = compute(hard()).output;
    const minus = compute(hard({ seq: makeSeq(30, { 0: -1 }) })).output;
    expect(plus).toBeGreaterThan(0.5);
    expect(minus).toBeLessThan(-0.5);
    expect(Math.abs(plus + minus)).toBeLessThan(0.02);
  });
});

describe('extreme settings stay finite', () => {
  for (const cell of ['lstm', 'gru'] as const) {
    for (const beta of [BETA_RANGE.min, BETA_RANGE.max]) {
      for (const rnnW of [RNN_W_RANGE.min, RNN_W_RANGE.max]) {
        for (const T of [T_RANGE.min, T_RANGE.max]) {
          it(`${cell}, beta ${beta}, w ${rnnW}, T ${T}`, () => {
            const r = compute({ cell, beta, rnnW, seq: makeSeq(T, { 0: 1, 2: -1 }) });
            const numbers = [r.output, r.influence ?? 0, ...r.sens.rnn, ...r.sens.lstm, ...r.sens.gru];
            for (const x of numbers) expect(Number.isFinite(x)).toBe(true);
            for (const s of [...r.sens.rnn, ...r.sens.lstm, ...r.sens.gru]) expect(s).toBeGreaterThanOrEqual(0);
          });
        }
      }
    }
  }
});

describe('sequence editing helpers', () => {
  it('cycles noise -> +1 -> -1 -> noise', () => {
    expect(cycleMark(0)).toBe(1);
    expect(cycleMark(1)).toBe(-1);
    expect(cycleMark(-1)).toBe(0);
  });

  it('resizes keeping marks that fit and forcing the last step to be noise', () => {
    const seq = makeSeq(8, { 0: 1, 6: -1 });
    expect(resizeSeq(seq, 12)).toEqual(makeSeq(12, { 0: 1, 6: -1 }));
    const shorter = resizeSeq(seq, 7);
    expect(shorter).toHaveLength(7);
    expect(shorter[6]).toBe(0);
    expect(shorter[0]).toBe(1);
  });

  it('clamps the length', () => {
    expect(clampLength(1)).toBe(T_RANGE.min);
    expect(clampLength(99)).toBe(T_RANGE.max);
    expect(resizeSeq(makeSeq(8), 100)).toHaveLength(T_RANGE.max);
  });

  it('makeSeq never puts a flag on the report step', () => {
    expect(makeSeq(5, { 4: 1 })[4]).toBe(0);
  });
});
