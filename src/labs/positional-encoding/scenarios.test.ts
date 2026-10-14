import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { BASE_CHOICES, D_CHOICES, POSITIONS, ROPE_MAX, compare, dotOfPositions, isPermutation, pairCount, period, ropeScore } from './model';
import { DEFAULTS, getScenario, scenarios, type PeParams } from './scenarios';

const resolve = (id: 'easy' | 'medium' | 'hard', index: number): PeParams => {
  const scenario = getScenario(id);
  return { ...scenario.params, ...scenario.prompts[index].apply };
};

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('have bilingual texts, at least one prompt each and at least three prompts in total', () => {
    let total = 0;
    for (const scenario of scenarios) {
      expect(scenario.prompts.length).toBeGreaterThanOrEqual(1);
      total += scenario.prompts.length;
      for (const lang of langs) {
        expect(scenario.title[lang].length).toBeGreaterThan(0);
        expect(scenario.description[lang].length).toBeGreaterThan(20);
        for (const prompt of scenario.prompts) {
          expect(prompt.text[lang].length).toBeGreaterThan(5);
          expect(prompt.explanation[lang].length).toBeGreaterThan(20);
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(3);
  });

  it('keep every parameter in range, with a valid permutation', () => {
    for (const scenario of scenarios) {
      for (const params of [scenario.params, ...scenario.prompts.map((p) => ({ ...scenario.params, ...p.apply }))]) {
        expect(params.dIndex).toBeLessThan(D_CHOICES.length);
        expect(params.baseIndex).toBeLessThan(BASE_CHOICES.length);
        expect(params.pair).toBeLessThan(pairCount(D_CHOICES[params.dIndex]));
        expect(params.pos).toBeLessThan(POSITIONS);
        expect(isPermutation(params.order)).toBe(true);
        for (const v of [params.m, params.n]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(ROPE_MAX);
        }
      }
    }
  });

  it('start from a state different from the one every prompt produces (a click always changes something)', () => {
    for (const scenario of scenarios) {
      for (const prompt of scenario.prompts) {
        const after = { ...scenario.params, ...prompt.apply };
        expect(JSON.stringify(after), prompt.text.en).not.toBe(JSON.stringify(scenario.params));
      }
    }
    expect(DEFAULTS.order).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('easy prompts', () => {
  const easy = getScenario('easy');
  it('produce the period they announce', () => {
    easy.prompts.forEach((prompt, index) => {
      if (prompt.expect.period === undefined) return;
      const p = resolve('easy', index);
      const d = D_CHOICES[p.dIndex];
      const base = BASE_CHOICES[p.baseIndex];
      expect(period(p.pair, d, base)).toBeCloseTo(prompt.expect.period, prompt.expect.period > 100 ? 0 : 1);
    });
  });

  it('moving to m = 40 leaves the dot product with the next position at 7.485', () => {
    const index = easy.prompts.findIndex((p) => p.expect.dotNext !== undefined);
    expect(index).toBeGreaterThanOrEqual(0);
    const p = resolve('easy', index);
    const d = D_CHOICES[p.dIndex];
    const base = BASE_CHOICES[p.baseIndex];
    const before = dotOfPositions(easy.params.pos, easy.params.pos + 1, d, base);
    const after = dotOfPositions(p.pos, p.pos + 1, d, base);
    expect(p.pos).toBe(40);
    expect(after).toBeCloseTo(easy.prompts[index].expect.dotNext ?? NaN, 3);
    expect(after).toBeCloseTo(before, 9);
  });

  it('the slowest pair of the default size really is the one the prompt picks (k = 7)', () => {
    expect(pairCount(D_CHOICES[easy.params.dIndex]) - 1).toBe(7);
    expect(D_CHOICES[easy.params.dIndex]).toBe(16);
    expect(BASE_CHOICES[easy.params.baseIndex]).toBe(10000);
  });
});

describe('medium prompts', () => {
  const medium = getScenario('medium');
  it('produce the change they announce', () => {
    medium.prompts.forEach((prompt, index) => {
      const p = resolve('medium', index);
      const c = compare(p.order, p.positions);
      if (prompt.expect.maxDelta !== undefined) {
        if (prompt.expect.maxDelta === 0) expect(c.maxDelta).toBeLessThan(1e-12);
        else expect(c.maxDelta).toBeCloseTo(prompt.expect.maxDelta, 2);
      }
      if (prompt.expect.twinGap !== undefined) {
        if (prompt.expect.twinGap === 0) expect(c.twinGap).toBeLessThan(1e-12);
        else expect(c.twinGap).toBeCloseTo(prompt.expect.twinGap, 2);
      }
    });
  });

  it('the first two prompts show the two sides of the same shuffle', () => {
    const off = resolve('medium', 0);
    const on = resolve('medium', 1);
    expect(off.order).toEqual(on.order);
    expect(off.positions).toBe(false);
    expect(on.positions).toBe(true);
  });
});

describe('hard prompts', () => {
  const hard = getScenario('hard');
  it('produce the score they announce', () => {
    hard.prompts.forEach((prompt, index) => {
      const p = resolve('hard', index);
      expect(ropeScore(p.m, p.n)).toBeCloseTo(prompt.expect.score ?? NaN, 3);
    });
  });

  it('the first two prompts have the same offset and the same score', () => {
    const a = resolve('hard', 0);
    const b = resolve('hard', 1);
    expect(a.m - a.n).toBe(3);
    expect(b.m - b.n).toBe(3);
    expect(b.m).toBe(a.m + 20);
    expect(ropeScore(a.m, a.n)).toBeCloseTo(ropeScore(b.m, b.n), 9);
  });

  it('the third prompt swaps m and n of the first and gives a different score', () => {
    const a = resolve('hard', 0);
    const c = resolve('hard', 2);
    expect([c.m, c.n]).toEqual([a.n, a.m]);
    expect(Math.abs(ropeScore(c.m, c.n) - ropeScore(a.m, a.n))).toBeGreaterThan(0.5);
  });
});
