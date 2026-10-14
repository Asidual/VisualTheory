import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { BETA_RANGE, RNN_W_RANGE, T_RANGE, compute, cycleMark, type Params } from './model';
import { getScenario, scenarios } from './scenarios';

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in every language', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('easy prompt 1 and 3 name the right number of taps on the flag cycle (0 -> +1 -> -1 -> 0)', () => {
    const easy = getScenario('easy');
    const taps = (from: number, to: number): number => {
      let n = 0;
      let m = from as -1 | 0 | 1;
      while (m !== to && n < 3) {
        m = cycleMark(m);
        n++;
      }
      return n;
    };
    // prompt 1: step 1 goes from +1 to -1 -> one tap
    expect(taps(easy.params.seq[0], easy.prompts[0].apply.seq![0])).toBe(1);
    expect(easy.prompts[0].text.it).toContain('una volta');
    expect(easy.prompts[0].text.en).toContain('once');
    // prompt 3: step 5 goes from noise (0) to -1 -> two taps
    expect(taps(easy.params.seq[4], easy.prompts[2].apply.seq![4])).toBe(2);
  });

  it('keep every parameter inside its slider range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
        expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
        expect(p.rnnW).toBeGreaterThanOrEqual(RNN_W_RANGE.min);
        expect(p.rnnW).toBeLessThanOrEqual(RNN_W_RANGE.max);
        expect(p.seq.length).toBeGreaterThanOrEqual(T_RANGE.min);
        expect(p.seq.length).toBeLessThanOrEqual(T_RANGE.max);
        expect(p.seq[p.seq.length - 1]).toBe(0); // the report step carries no flag
      }
    }
  });

  it('have the sequence lengths announced in the descriptions', () => {
    expect(getScenario('easy').params.seq).toHaveLength(8);
    expect(getScenario('medium').params.seq).toHaveLength(8);
    expect(getScenario('hard').params.seq).toHaveLength(30);
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters remember the flag`, () => {
      expect(compute(s.params).outcome).toBe('remembered');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: Params = { ...s.params, ...prompt.apply };
        const result = compute(merged);
        const expected = prompt.expect;
        expect(result.outcome).toBe(expected.outcome);
        if (expected.outputSign !== undefined) expect(Math.sign(result.output)).toBe(expected.outputSign);
        const cellEnd = (merged.cell === 'lstm' ? result.sens.lstm : result.sens.gru)[result.T - 1];
        if (expected.rnnEndBelow !== undefined) expect(result.sens.rnn[result.T - 1]).toBeLessThan(expected.rnnEndBelow);
        if (expected.cellEndAbove !== undefined) expect(cellEnd).toBeGreaterThan(expected.cellEndAbove);
        if (expected.cellEndBelow !== undefined) expect(cellEnd).toBeLessThan(expected.cellEndBelow);
        if (expected.outputAbove !== undefined) expect(Math.abs(result.output)).toBeGreaterThan(expected.outputAbove);
      });
    });
  }

  it('the numbers quoted in the explanations are right', () => {
    const at = (id: 'easy' | 'medium' | 'hard', i: number) => compute({ ...getScenario(id).params, ...getScenario(id).prompts[i].apply });
    // easy, flag -1: output about -0.74
    expect(at('easy', 0).output).toBeCloseTo(-0.736, 2);
    // medium, beta 2: 0.88^7 = 0.41 of the memory, output about 0.38
    expect(at('medium', 0).sens.lstm[7]).toBeCloseTo(0.41, 2);
    expect(at('medium', 0).output).toBeCloseTo(0.376, 2);
    // medium, beta -2 on the GRU: the state follows recent noise, about 0.41
    expect(at('medium', 2).output).toBeCloseTo(0.41, 2);
    // hard: 93% for the LSTM, about 3e-12 for the RNN, about 1e-6 with w = 1.5
    expect(at('hard', 0).sens.lstm[29]).toBeCloseTo(0.93, 2);
    expect(at('hard', 0).sens.rnn[29]).toBeGreaterThan(2e-12);
    expect(at('hard', 0).sens.rnn[29]).toBeLessThan(4e-12);
    expect(at('hard', 1).sens.rnn[29]).toBeGreaterThan(5e-7);
    expect(at('hard', 1).sens.rnn[29]).toBeLessThan(2e-6);
    // hard, beta 3: 0.95^29 = 0.24, output about 0.23; beta 1: about 1e-4
    expect(at('hard', 2).sens.lstm[29]).toBeCloseTo(0.244, 2);
    expect(at('hard', 2).output).toBeCloseTo(0.229, 2);
    expect(at('hard', 3).sens.lstm[29]).toBeGreaterThan(5e-5);
    expect(at('hard', 3).sens.lstm[29]).toBeLessThan(2e-4);
  });
});
