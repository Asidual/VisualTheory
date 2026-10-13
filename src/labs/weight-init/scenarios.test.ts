import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { GAIN_RANGE, MAX_DEPTH, MIN_DEPTH, activationIds, classifyRegime, forward, initIds, type InitParams } from './model';
import { getScenario, scenarios } from './scenarios';

function evaluate(p: InitParams) {
  const result = forward(p);
  const last = result.layers[result.layers.length - 1];
  return { result, last, regime: classifyRegime(result, p.activation) };
}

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
  it('keep every parameter inside its control range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(initIds).toContain(p.init);
        expect(activationIds).toContain(p.activation);
        expect(p.depth).toBeGreaterThanOrEqual(MIN_DEPTH);
        expect(p.depth).toBeLessThanOrEqual(MAX_DEPTH);
        expect(Number.isInteger(p.depth)).toBe(true);
        expect(p.gain).toBeGreaterThanOrEqual(GAIN_RANGE.min);
        expect(p.gain).toBeLessThanOrEqual(GAIN_RANGE.max);
      }
    }
  });
  it('start with the gain at 1, so the initialization name is the whole story', () => {
    for (const s of scenarios) expect(s.params.gain).toBe(1);
  });
  it('start in the situations they describe', () => {
    expect(evaluate(getScenario('easy').params).regime).toBe('stable');
    expect(evaluate(getScenario('medium').params).regime).toBe('vanishing');
    expect(evaluate(getScenario('hard').params).regime).toBe('vanishing');
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const { last, regime, result } = evaluate({ ...s.params, ...prompt.apply });
        expect(regime).toBe(prompt.expect.regime);
        if (prompt.expect.lastStd) {
          expect(last.std).toBeGreaterThanOrEqual(prompt.expect.lastStd[0]);
          expect(last.std).toBeLessThanOrEqual(prompt.expect.lastStd[1]);
        }
        if (prompt.expect.flagged) {
          expect(last.flagged).toBeGreaterThanOrEqual(prompt.expect.flagged[0]);
          expect(last.flagged).toBeLessThanOrEqual(prompt.expect.flagged[1]);
        }
        if (prompt.expect.distinct) {
          expect(result.distinctUnits).toBeGreaterThanOrEqual(prompt.expect.distinct[0]);
          expect(result.distinctUnits).toBeLessThanOrEqual(prompt.expect.distinct[1]);
        }
      });
    });
  }
});

describe('claims quoted in the scenario texts', () => {
  const stdsOf = (p: InitParams) => forward(p).layers.map((l) => l.std);
  const easy = getScenario('easy').params;
  const medium = getScenario('medium').params;
  const hard = getScenario('hard').params;

  it('easy: tanh + Xavier goes from 0.63 (layer 1) to 0.21 (layer 10) and 0.25 at layer 8', () => {
    const s = stdsOf({ ...easy, depth: 10 });
    expect(s[0]).toBeCloseTo(0.63, 2);
    expect(s[9]).toBeCloseTo(0.21, 2);
    expect(s[7]).toBeCloseTo(0.245, 2);
  });
  it('easy: with N(0, 1) about 78% of the activations are saturated in every layer', () => {
    for (const layer of forward({ ...easy, init: 'normal' }).layers) {
      expect(layer.flagged).toBeGreaterThan(0.75);
      expect(layer.flagged).toBeLessThan(0.82);
    }
  });
  it('easy: with He the last layer has std ~0.55', () => {
    expect(stdsOf({ ...easy, init: 'he' })[7]).toBeCloseTo(0.55, 2);
  });
  it('medium: the std is 0.10, 0.010, ~0.001 in the first three layers and ~1e-8 after eight', () => {
    const s = stdsOf(medium);
    expect(s[0]).toBeCloseTo(0.1, 2);
    expect(s[1]).toBeCloseTo(0.01, 3);
    expect(s[2]).toBeCloseTo(0.001, 4);
    expect(s[7]).toBeLessThan(1e-8);
    expect(s[7]).toBeGreaterThan(1e-9);
  });
  it('medium: with constant weights the tanh outputs are all +1 or -1 in the last layer', () => {
    const last = forward({ ...medium, init: 'constant' }).layers[7];
    expect(last.flagged).toBe(1);
  });
  it('hard: ReLU + Xavier shrinks from 0.60 to 0.020 in ten layers; He stays between 0.65 and 0.88', () => {
    const x = stdsOf(hard);
    expect(x[0]).toBeCloseTo(0.6, 1);
    expect(x[9]).toBeCloseTo(0.02, 2);
    const he = stdsOf({ ...hard, init: 'he' });
    expect(Math.min(...he)).toBeGreaterThan(0.65);
    expect(Math.max(...he)).toBeLessThan(0.88);
  });
  it('hard: with N(0, 1) almost every positive activation of the last layer is off the chart (above 4)', () => {
    const last = forward({ ...hard, init: 'normal' }).layers[9];
    expect(last.overflow).toBeGreaterThan(0.4);
    expect(last.overflow + last.flagged).toBeGreaterThan(0.99);
  });
  it('hard: a gain of 1.41 on Xavier is He within 1%', () => {
    expect(Math.abs(1.41 / Math.SQRT2 - 1)).toBeLessThan(0.01);
  });
  it('hard: with depth 4 the std falls from 0.60 to 0.22', () => {
    const s = stdsOf({ ...hard, depth: 4 });
    expect(s[0]).toBeCloseTo(0.6, 1);
    expect(s[3]).toBeCloseTo(0.22, 2);
  });
});
