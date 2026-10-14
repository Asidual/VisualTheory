import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { STACK_INPUT, convSize, fieldCells, middleCell, receptiveField, stackSizes } from './model';
import { getScenario, scenarios, type Claim, type PsrParams } from './scenarios';

/** Whether the promise of a guided prompt holds for the parameters it produces. */
function holds(params: PsrParams, claim: Claim): boolean {
  switch (claim.kind) {
    case 'size':
      return params.view === 'single' && convSize(params.conv).size === claim.value;
    case 'empty': {
      const size = convSize(params.conv);
      return params.view === 'single' && size.size === 0 && size.raw <= 0 && size.status === 'empty';
    }
    case 'lost': {
      const size = convSize(params.conv);
      return params.view === 'single' && size.size === claim.size && size.lostReal === claim.lost && size.status === 'lost';
    }
    case 'field': {
      if (params.view !== 'stack') return false;
      const { r, j } = receptiveField(params.layers);
      const L = params.layers.length;
      if (r[L] !== claim.r || j[L] !== claim.jump) return false;
      const cells = fieldCells(STACK_INPUT, params.layers, middleCell(STACK_INPUT, params.layers));
      return (claim.seen === undefined || cells.seen === claim.seen) && (claim.holes === undefined || cells.holes === claim.holes);
    }
  }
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
        for (const prompt of s.prompts) {
          expect(prompt.text[lang].trim()).not.toBe('');
          expect(prompt.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('start from valid parameters: a stack of 2 to 5 odd-kernel layers and a convolution that fits', () => {
    for (const s of scenarios) {
      expect(s.params.layers.length).toBeGreaterThanOrEqual(2);
      expect(s.params.layers.length).toBeLessThanOrEqual(5);
      for (const l of s.params.layers) expect(l.k % 2).toBe(1);
      expect(convSize(s.params.conv).size).toBeGreaterThan(0);
    }
  });

  it('start in the view that matches the lesson: single for easy and medium, stack for hard', () => {
    expect(scenarios.map((s) => s.params.view)).toEqual(['single', 'single', 'stack']);
  });

  it('easy: the starting point is "same" padding (k=3, p=1, s=1 keeps the size)', () => {
    const { conv } = getScenario('easy').params;
    expect(conv).toMatchObject({ k: 3, p: 1, s: 1 });
    expect(convSize(conv).size).toBe(conv.n);
  });

  it('medium: stride 2 halves the size and the receptive field grows faster than with stride 1', () => {
    const start = getScenario('medium').params;
    expect(convSize({ ...start.conv, s: 2 }).size).toBe(start.conv.n / 2);
    const plain = receptiveField(start.layers).r[3];
    const strided = receptiveField([{ k: 3, s: 2, d: 1 }, ...start.layers.slice(1)]).r[3];
    expect(strided).toBeGreaterThan(plain);
  });

  it('hard: dilation enlarges the field with the same number of weights, and can leave holes', () => {
    const plain = getScenario('hard').params.layers;
    const dilated = [1, 2, 4].map((d) => ({ k: 3, s: 1, d }));
    expect(dilated.map((l) => l.k)).toEqual(plain.map((l) => l.k));
    expect(receptiveField(dilated).r[3]).toBeGreaterThan(receptiveField(plain).r[3]);
    expect(fieldCells(STACK_INPUT, plain, 12).holes).toBe(0);
    expect(fieldCells(STACK_INPUT, [2, 2, 2].map((d) => ({ k: 3, s: 1, d })), 12).holes).toBeGreaterThan(0);
  });

  for (const scenario of scenarios) {
    describe(`${scenario.id} guided prompts`, () => {
      scenario.prompts.forEach((prompt, index) => {
        it(`prompt ${index + 1} produces the outcome it promises`, () => {
          const params: PsrParams = { ...scenario.params, ...prompt.apply };
          expect(holds(params, prompt.expect), prompt.explanation.en).toBe(true);
        });

        it(`prompt ${index + 1} would fail if the promise were different`, () => {
          const params: PsrParams = { ...scenario.params, ...prompt.apply };
          const e = prompt.expect;
          const wrong: Claim =
            e.kind === 'size'
              ? { kind: 'size', value: e.value + 1 }
              : e.kind === 'empty'
                ? { kind: 'size', value: 1 }
                : e.kind === 'lost'
                  ? { kind: 'lost', size: e.size, lost: e.lost + 1 }
                  : { kind: 'field', r: e.r + 2, jump: e.jump };
          expect(holds(params, wrong)).toBe(false);
        });

        it(`prompt ${index + 1} only uses values the controls can reach`, () => {
          const params: PsrParams = { ...scenario.params, ...prompt.apply };
          const { n, k, p, s, d } = params.conv;
          expect(n).toBeGreaterThanOrEqual(3);
          expect(n).toBeLessThanOrEqual(12);
          expect([k, p, s, d].every((v) => Number.isInteger(v))).toBe(true);
          expect(k).toBeLessThanOrEqual(7);
          expect(p).toBeLessThanOrEqual(4);
          expect(s).toBeLessThanOrEqual(4);
          expect(d).toBeLessThanOrEqual(3);
          expect(params.layers.length).toBeGreaterThanOrEqual(2);
          expect(params.layers.length).toBeLessThanOrEqual(5);
          for (const l of params.layers) {
            expect(l.k % 2).toBe(1);
            expect(l.k).toBeLessThanOrEqual(7);
            expect(l.s).toBeLessThanOrEqual(3);
            expect(l.d).toBeLessThanOrEqual(4);
          }
          expect(stackSizes(STACK_INPUT, params.layers).every((v) => v >= 1)).toBe(true);
        });
      });
    });
  }
});
