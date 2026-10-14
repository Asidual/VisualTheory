import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  MAX_KERNELS,
  MAX_SHIFT,
  MIN_KERNELS,
  POOLED_SIZE,
  classIds,
  clampCell,
  compareShift,
  lenetSplit,
  maxOf,
  paramSplit,
  run,
  stageRange,
  windowValues,
  type NetParams,
} from './model';
import { getScenario, scenarios, type PoolParams } from './scenarios';

const net = (p: PoolParams): NetParams => ({ image: p.image, pool: p.pool, kernels: p.kernels, dx: p.dx, dy: p.dy });
const round = (v: number, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;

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

  it('keep every parameter inside the range of its control', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.kernels).toBeGreaterThanOrEqual(MIN_KERNELS);
        expect(p.kernels).toBeLessThanOrEqual(MAX_KERNELS);
        expect(p.channel).toBeLessThan(p.kernels);
        for (const shift of [p.dx, p.dy]) {
          expect(shift).toBeGreaterThanOrEqual(0);
          expect(shift).toBeLessThanOrEqual(MAX_SHIFT);
        }
        expect(clampCell(p.pick, p.pool)).toEqual(p.pick);
        expect(p.stage).toBeGreaterThanOrEqual(0);
        expect(p.stage).toBeLessThanOrEqual(5);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: PoolParams = { ...s.params, ...prompt.apply };
        const result = run(net(merged));
        const claim = prompt.expect;
        switch (claim.kind) {
          case 'pooled-peak':
            expect(round(maxOf(result.pooled[merged.channel].flat()), 6)).toBeCloseTo(claim.value, 6);
            break;
          case 'cell': {
            const [r, c] = merged.pick;
            expect(result.pooled[merged.channel][r][c]).toBeCloseTo(claim.value, 6);
            const w = windowValues(result.act[merged.channel], r, c);
            w.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(claim.window[i][j], 6)));
            break;
          }
          case 'range': {
            const first = stageRange(result, merged.stage, merged.channel);
            expect([round(first.min, 6), round(first.max, 6)]).toEqual(claim.first);
            const second = stageRange(result, merged.stage + 1, merged.channel);
            expect([round(second.min, 6), round(second.max, 6)]).toEqual(claim.second);
            break;
          }
          case 'stable': {
            const c = compareShift(net(merged));
            expect([c.map.same, c.map.active]).toEqual(claim.map);
            expect([c.pool.same, c.pool.active]).toEqual(claim.pool);
            break;
          }
          case 'class':
            expect(result.predicted).toBe(claim.predicted);
            expect(round(result.probs[classIds.indexOf(claim.predicted)])).toBe(claim.prob);
            break;
          case 'moves-one-cell': {
            const original = run({ ...net(merged), dx: 0, dy: 0 });
            expect(merged.dx).toBe(2);
            for (let ch = 0; ch < merged.kernels; ch++) {
              for (let i = 0; i < POOLED_SIZE; i++) {
                for (let j = 0; j + 1 < POOLED_SIZE; j++) {
                  expect(result.pooled[ch][i][j + 1]).toBeCloseTo(original.pooled[ch][i][j], 9);
                }
              }
            }
            // ... but cell by cell the maps are no longer the same, which is what the prompt says.
            const c = compareShift(net(merged));
            expect([c.pool.same, c.pool.active]).toEqual([13, 51]);
            break;
          }
          case 'params': {
            const split = paramSplit(merged.kernels, merged.pool);
            expect([split.conv, split.fc, split.total]).toEqual([claim.conv, claim.fc, claim.total]);
            break;
          }
          case 'fc-share':
            expect(round(paramSplit(merged.kernels, merged.pool).fcShare * 100, 1)).toBe(claim.own);
            expect(round(lenetSplit().fcShare * 100, 1)).toBe(claim.lenet);
            break;
        }
      });
    });
  }

  it('the claims quoted in the medium explanations also hold for the other pooling modes', () => {
    // "0.95 without the shift" (IT/EN text of the diagonal prompt) and "the same happens with no pooling at all".
    const start = scenarios[1].params;
    const straight = run({ ...net(start), image: 'slash', dx: 0, dy: 0 });
    expect(round(straight.probs[classIds.indexOf('slash')])).toBe(0.95);
    const none = run({ ...net(start), image: 'slash', dx: 1, dy: 1, pool: 'none' });
    expect(none.predicted).toBe('one');
  });

  it('easy scenario: the vertical channel keeps its strongest edge (3.2) with max pooling and loses it with the average', () => {
    const easy = scenarios[0].params;
    const max = run(net(easy));
    const avg = run({ ...net(easy), pool: 'avg' });
    expect(maxOf(max.pooled[0].flat())).toBeCloseTo(3.2, 6);
    expect(maxOf(avg.pooled[0].flat())).toBeLessThan(maxOf(max.pooled[0].flat()));
  });
});
