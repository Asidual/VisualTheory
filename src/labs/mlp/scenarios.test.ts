import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { forward, inactiveCount, layerShapes, networks, paramCount } from './model';
import { BATCH_RANGE, INPUT_RANGE, getScenario, scenarios, type MlpCheck, type MlpParams } from './scenarios';

function verify(check: MlpCheck, p: MlpParams): void {
  const net = networks[p.network];
  const trace = forward(net, p.x);
  const close = (got: readonly number[], want: readonly number[], tolerance = 1e-9) => {
    expect(got).toHaveLength(want.length);
    want.forEach((v, i) => expect(Math.abs(got[i] - v), `${JSON.stringify(check)} got ${JSON.stringify(got)}`).toBeLessThanOrEqual(tolerance));
  };
  switch (check.kind) {
    case 'output':
      close(trace.output, check.values, check.tolerance);
      break;
    case 'activation':
      close(trace.layers[check.layer - 1].a, check.values, check.tolerance);
      break;
    case 'inactive':
      expect(inactiveCount(trace, check.layer)).toBe(check.count);
      break;
    case 'params':
      expect(paramCount(net.sizes)).toBe(check.total);
      break;
    case 'shape': {
      const s = layerShapes(net.sizes, check.layer, p.batch);
      expect(s[check.name]).toEqual(check.shape);
      break;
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

  it('use the three networks, from the smallest to the deepest', () => {
    expect(scenarios.map((s) => s.params.network)).toEqual(['xor', 'classifier', 'deep']);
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

  it('keep inputs, batch and step inside their ranges', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        const net = networks[p.network];
        expect(p.x).toHaveLength(net.sizes[0]);
        for (const v of p.x) {
          expect(v).toBeGreaterThanOrEqual(INPUT_RANGE.min);
          expect(v).toBeLessThanOrEqual(INPUT_RANGE.max);
        }
        expect(p.batch).toBeGreaterThanOrEqual(BATCH_RANGE.min);
        expect(p.batch).toBeLessThanOrEqual(BATCH_RANGE.max);
        expect(p.step).toBeGreaterThanOrEqual(0);
        expect(p.step).toBeLessThanOrEqual(net.sizes.length - 1);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced values`, () => {
        const merged: MlpParams = { ...s.params, ...prompt.apply };
        expect(prompt.expect.length).toBeGreaterThan(0);
        for (const check of prompt.expect) verify(check, merged);
      });
    });
  }
});
