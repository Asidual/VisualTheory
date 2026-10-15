import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  BETA_RANGE,
  COORD_RANGE,
  DIM_EXPONENT_RANGE,
  LENGTH_RANGE,
  alignment,
  bottleneck,
  bottleneckRegime,
  orderKind,
  plane,
  stepsOf,
  type Params,
} from './model';
import { getScenario, previewParams, scenarios } from './scenarios';

const merged = (s: (typeof scenarios)[number], index: number): Params => ({ ...s.params, ...s.prompts[index].apply });
const inRange = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;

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

  it('keep every parameter inside the control ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((_, i) => merged(s, i))]) {
        expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
        expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
        for (const v of [p.sx, p.sy]) {
          expect(v).toBeGreaterThanOrEqual(COORD_RANGE.min);
          expect(v).toBeLessThanOrEqual(COORD_RANGE.max);
        }
        expect(p.dimExp).toBeGreaterThanOrEqual(DIM_EXPONENT_RANGE.min);
        expect(p.dimExp).toBeLessThanOrEqual(DIM_EXPONENT_RANGE.max);
        expect(Number.isInteger(p.dimExp)).toBe(true);
        expect(p.n).toBeGreaterThanOrEqual(LENGTH_RANGE.min);
        expect(p.n).toBeLessThanOrEqual(LENGTH_RANGE.max);
        expect(p.step).toBeGreaterThanOrEqual(0);
        expect(p.step).toBeLessThanOrEqual(stepsOf(p.pair));
      }
    }
  });

  it('the slider grid contains every value a prompt sets (steps of 0.1 for the plane)', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((_, i) => merged(s, i))]) {
        for (const v of [p.sx, p.sy]) expect(Math.abs(v * 10 - Math.round(v * 10))).toBeLessThan(1e-9);
      }
    }
  });

  it('start from a state where the first slider changes the readout', () => {
    const easy = getScenario('easy').params;
    expect(easy.step).toBe(stepsOf(easy.pair)); // the matrix is complete, the readouts show the last word
    const a = alignment(easy.pair, easy.beta).steps[easy.step - 1].alpha;
    const b = alignment(easy.pair, 4).steps[easy.step - 1].alpha;
    expect(Math.max(...a)).not.toBe(Math.max(...b));
    expect(previewParams.step).toBeGreaterThanOrEqual(1);
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const p = merged(s, index);
        const e = prompt.expect;
        if (s.id === 'easy') {
          const a = alignment(p.pair, p.beta);
          expect(p.step).toBeGreaterThanOrEqual(1);
          expect(a.best[p.step - 1]).toBe(e.best);
          expect(orderKind(a.best, p.step)).toBe(e.order);
          if (e.maxAlpha) expect(inRange(Math.max(...a.matrix[p.step - 1]), e.maxAlpha)).toBe(true);
        } else if (s.id === 'medium') {
          const r = plane(p.score, p.sx, p.sy, p.beta);
          expect(p.score).toBe(e.score);
          expect(r.best).toBe(e.best);
          expect(inRange(r.maxAlpha, e.maxAlpha as readonly [number, number])).toBe(true);
        } else {
          const r = bottleneck(p.dimExp, p.n);
          expect(bottleneckRegime(r.accSingle)).toBe(e.regime);
          expect(inRange(r.accSingle, e.accSingle as readonly [number, number])).toBe(true);
          expect(inRange(r.accAttention, e.accAttention as readonly [number, number])).toBe(true);
        }
      });
    });
  }
});

describe('numbers quoted in the guided examples', () => {
  const near = (value: number, expected: number, digits = 2) => expect(value).toBeCloseTo(expected, digits);

  it('easy 1: "black" gives 0.60 to "nero" and 0.23 to "gatto"', () => {
    const row = alignment(0, 1).matrix[1];
    near(row[2], 0.6);
    near(row[1], 0.23);
  });

  it('easy 2: "cat" gives 0.62 to "gatto"', () => {
    near(alignment(0, 1).matrix[2][1], 0.62);
  });

  it('easy 3: "Maria\'s" gives 0.41 to "Maria" and 0.35 to "di" (0.76 together); "la" gets little', () => {
    const row = alignment(1, 1).matrix[0];
    near(row[4], 0.41);
    near(row[3], 0.35);
    near(row[3] + row[4], 0.76);
    expect(row[0]).toBeLessThan(0.15);
  });

  it('easy 4: with β = 4 "nero" gets 0.98; with β = 0.25 the best weight is 0.33, just above 0.25', () => {
    near(Math.max(...alignment(0, 4).matrix[1]), 0.98);
    near(Math.max(...alignment(0, 0.25).matrix[1]), 0.33);
  });

  it('medium 1: s on h₂ gives h₁ 0.53 and h₂ 0.34; norms 2.06 and 1.28; scores 2.1 and 1.64', () => {
    const r = plane('dot', 0.8, 1, 1);
    near(r.alpha[0], 0.53);
    near(r.alpha[1], 0.34);
    near(Math.hypot(2, 0.5), 2.06);
    near(Math.hypot(0.8, 1), 1.28);
    near(r.e[0], 2.1);
    near(r.e[1], 1.64);
  });

  it('medium 2: additive with s on h₂ gives h₂ 0.80', () => {
    near(plane('additive', 0.8, 1, 1).alpha[1], 0.8);
  });

  it('medium 3: doubling s raises the weight of h₁ from 0.53 to 0.69, like doubling β', () => {
    near(plane('dot', 1.6, 2, 1).alpha[0], 0.69);
    near(plane('dot', 0.8, 1, 2).alpha[0], plane('dot', 1.6, 2, 1).alpha[0], 12);
  });

  it('medium 4: additive with s = (1.6, 2.0) gives the best weight 0.50 (h₂), against 0.80', () => {
    const r = plane('additive', 1.6, 2, 1);
    near(r.alpha[1], 0.5);
    expect(r.best).toBe(1);
  });

  it('hard 1: d = 64, n = 4 gives 99% and 100%', () => {
    const r = bottleneck(6, 4);
    near(r.accSingle, 0.99);
    near(r.accAttention, 1);
  });

  it('hard 2: d = 64, n = 32 gives 37% against 100%; chance is 1/16; attention keeps 32·64 = 2048 numbers', () => {
    const r = bottleneck(6, 32);
    near(r.accSingle, 0.37);
    near(r.accAttention, 1);
    expect(r.storedAttention).toBe(2048);
    expect(1 / 16).toBeCloseTo(0.0625, 10);
  });

  it('hard 3: (d, n) = (64, 8) and (128, 16) both give about 0.85', () => {
    near(bottleneck(6, 8).accSingle, 0.85);
    near(bottleneck(7, 16).accSingle, 0.85);
  });

  it('theory table: accuracy of the single vector for d = 64 against z = sqrt(d / (2n − 1))', () => {
    const rows = [
      [4, 3.02, 0.99],
      [8, 2.07, 0.85],
      [16, 1.44, 0.6],
      [32, 1.01, 0.37],
    ] as const;
    for (const [n, z, acc] of rows) {
      near(Math.sqrt(64 / (2 * n - 1)), z);
      near(bottleneck(6, n).accSingle, acc);
    }
  });
});
