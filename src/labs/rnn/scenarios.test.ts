import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { CLIP_RANGE, LENGTH_RANGE, SCALE_RANGE, compute, vecNorm } from './model';
import {
  BASE_BITS,
  alternatingBits,
  exampleBits,
  getScenario,
  pulseBits,
  resizeBits,
  scenarios,
  type RnnParams,
} from './scenarios';

const merged = (s: (typeof scenarios)[number], index: number): RnnParams => ({ ...s.params, ...s.prompts[index].apply });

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
      const all = [s.params, ...s.prompts.map((_, i) => merged(s, i))];
      for (const p of all) {
        expect(p.rho).toBeGreaterThanOrEqual(SCALE_RANGE.min);
        expect(p.rho).toBeLessThanOrEqual(SCALE_RANGE.max);
        expect(p.bits.length).toBeGreaterThanOrEqual(LENGTH_RANGE.min);
        expect(p.bits.length).toBeLessThanOrEqual(LENGTH_RANGE.max);
        expect(p.threshold).toBeGreaterThanOrEqual(CLIP_RANGE.min);
        expect(p.threshold).toBeLessThanOrEqual(CLIP_RANGE.max);
      }
    }
  });

  it('the base parameters give the regime each scenario is named after', () => {
    expect(compute(getScenario('easy').params).regime).toBe('stable');
    expect(compute(getScenario('medium').params).regime).toBe('vanishing');
    expect(compute(getScenario('hard').params).regime).toBe('exploding');
  });

  it('have lengths 8, 24 and 30', () => {
    expect(scenarios.map((s) => s.params.bits.length)).toEqual([8, 24, 30]);
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced regime`, () => {
        const result = compute(merged(s, index));
        expect(result.regime).toBe(prompt.expect.regime);
        if (prompt.expect.clipped !== undefined) expect(result.clipped).toBe(prompt.expect.clipped);
      });
    });
  }
});

describe('numbers quoted in the guided examples', () => {
  const run = (id: 'easy' | 'medium' | 'hard', index: number) => compute(merged(getScenario(id), index));
  const near = (value: number, expected: number, relative = 0.01) => expect(Math.abs(value - expected)).toBeLessThanOrEqual(Math.abs(expected) * relative);

  it('easy 1: the pulse keeps an echo of x₁ up to h₈', () => {
    const r = run('easy', 0);
    expect(r.flip[7]).toBeCloseTo(0.457, 3);
    expect(r.influence[7]).toBeCloseTo(0.909, 3);
    expect(vecNorm(r.h[8])).toBeGreaterThan(0.4); // the state is still moving long after the pulse
  });

  it('easy 2: with ρ = 0.5 the echo is below 0.5⁷ ≈ 0.0078', () => {
    const r = run('easy', 1);
    expect(r.influence[7]).toBeCloseTo(0.0076, 4);
    expect(r.influence[7]).toBeLessThanOrEqual(0.5 ** 7);
    expect(r.flip[7]).toBeCloseTo(0.0057, 4);
  });

  it('easy 3: with ρ = 2 the influence grows to 11.4, far under the bound 2⁷ = 128', () => {
    const r = run('easy', 2);
    near(r.influence[7], 11.4);
    expect(r.influence[7]).toBeLessThan(2 ** 7);
    expect(r.influence[7]).toBeGreaterThan(1);
  });

  it('medium base: factor ≈ 0.66 per step and 7·10⁻⁵ after 24 steps', () => {
    const r = compute(getScenario('medium').params);
    expect(r.perStep).toBeCloseTo(0.66, 2);
    near(r.ratio, 6.9e-5, 0.02);
  });

  it('medium 1: 8 steps leave 0.065, about 1000 times more than 24 steps', () => {
    const r = run('medium', 0);
    near(r.ratio, 0.065, 0.02);
    const ratio = r.ratio / compute(getScenario('medium').params).ratio;
    expect(ratio).toBeGreaterThan(800);
    expect(ratio).toBeLessThan(1100);
  });

  it('medium 2: ρ = 1 gives 0.149, about 2000 times the base', () => {
    const r = run('medium', 1);
    near(r.ratio, 0.149, 0.02);
    const ratio = r.ratio / compute(getScenario('medium').params).ratio;
    expect(ratio).toBeGreaterThan(1800);
    expect(ratio).toBeLessThan(2400);
  });

  it('medium 3: ρ = 0.4 gives 2.3·10⁻¹⁰, under the bound 0.4²³ ≈ 7·10⁻¹⁰', () => {
    const r = run('medium', 2);
    near(r.ratio, 2.3e-10, 0.03);
    near(r.boundRatio, 7.0e-10, 0.03);
    expect(r.ratio).toBeLessThanOrEqual(r.boundRatio);
  });

  it('hard base: ‖∂h₃₀/∂h₁‖ ≈ 5·10³ and gradient norm 320', () => {
    const r = compute(getScenario('hard').params);
    near(r.ratio, 5.1e3, 0.02);
    near(r.gradNorm, 320, 0.01);
  });

  it('hard 1: clipping with τ = 5 scales by 5/320 ≈ 0.016 and leaves the influence untouched', () => {
    const r = run('hard', 0);
    expect(r.clipped).toBe(true);
    expect(r.gradNormClipped).toBeCloseTo(5, 10);
    near(r.factor, 0.0156, 0.01);
    near(r.ratio, compute(getScenario('hard').params).ratio, 1e-12);
  });

  it('hard 2: ρ = 1.2 gives an influence of about 2 and a gradient of norm 6.25', () => {
    const r = run('hard', 1);
    expect(r.ratio).toBeGreaterThan(1.9);
    expect(r.ratio).toBeLessThan(2.2);
    near(r.gradNorm, 6.25, 0.01);
  });

  it('hard 3: 10 steps are already enough, ‖∂h₁₀/∂h₁‖ = 287', () => {
    const r = run('hard', 2);
    near(r.ratio, 287, 0.01);
    expect(r.steps).toBe(10);
  });
});

describe('sequence helpers', () => {
  it('BASE_BITS has 30 zeros and ones and the scenarios are prefixes of it', () => {
    expect(BASE_BITS).toHaveLength(30);
    expect(BASE_BITS.every((b) => b === 0 || b === 1)).toBe(true);
    for (const n of [8, 24, 30]) expect(exampleBits(n)).toEqual(BASE_BITS.slice(0, n));
  });

  it('pulse and alternating sequences have the requested length', () => {
    expect(pulseBits(5)).toEqual([1, 0, 0, 0, 0]);
    expect(alternatingBits(5)).toEqual([1, 0, 1, 0, 1]);
  });

  it('resizeBits cuts, keeps the typed values and extends with the base sequence', () => {
    expect(resizeBits([1, 1, 1], 2)).toEqual([1, 1]);
    expect(resizeBits([1, 1, 1], 5)).toEqual([1, 1, 1, BASE_BITS[3], BASE_BITS[4]]);
    expect(resizeBits(pulseBits(4), 4)).toEqual(pulseBits(4));
  });
});
