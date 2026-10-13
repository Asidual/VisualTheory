import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { backward, forward, gradientStep, graphs, leaves, lossOf } from './model';
import { ETA_RANGE, LEAF_SLIDERS, getScenario, promptParams, scenarios } from './scenarios';

/** The explanations quote rounded numbers: allow 0.5% relative error (and exact zeros). */
const close = (actual: number, expected: number): boolean => Math.abs(actual - expected) <= Math.max(1e-9, 5e-3 * Math.abs(expected));

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('use three different graphs, from simple to shared weights', () => {
    expect(scenarios.map((s) => s.graph)).toEqual(['linear', 'neuron', 'shared']);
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

  for (const s of scenarios) {
    const graph = graphs[s.graph];

    it(`${s.id}: every leaf has a value and a slider inside its range, in the base params and in every prompt`, () => {
      const all = [s.params, ...s.prompts.map((_, i) => promptParams(s, i))];
      for (const params of all) {
        expect(params.eta).toBeGreaterThanOrEqual(ETA_RANGE.min);
        expect(params.eta).toBeLessThanOrEqual(ETA_RANGE.max);
        for (const leaf of leaves(graph)) {
          const value = params.leaves[leaf.id];
          const spec = LEAF_SLIDERS[leaf.id];
          expect(value, `${leaf.id} has no value`).toBeDefined();
          expect(spec, `${leaf.id} has no slider range`).toBeDefined();
          expect(value).toBeGreaterThanOrEqual(spec.min);
          expect(value).toBeLessThanOrEqual(spec.max);
        }
        expect(Object.keys(params.leaves).sort()).toEqual(leaves(graph).map((l) => l.id).sort());
      }
    });

    it(`${s.id}: the starting point has a non-zero loss and non-zero gradients to learn from`, () => {
      const values = forward(graph, s.params.leaves);
      expect(values[graph.output]).toBeGreaterThan(0.1);
      const { grads } = backward(graph, values);
      for (const leaf of leaves(graph).filter((l) => l.param)) expect(Math.abs(grads[leaf.id])).toBeGreaterThan(1e-3);
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the numbers its explanation quotes`, () => {
        const params = promptParams(s, index);
        const values = forward(graph, params.leaves);
        const { grads } = backward(graph, values);
        const { expect: expected } = prompt;
        expect(Object.keys(expected).length).toBeGreaterThan(0);
        for (const [id, value] of Object.entries(expected.values ?? {})) {
          expect(close(values[id], value), `value of ${id}: got ${values[id]}, expected ${value}`).toBe(true);
        }
        for (const [id, value] of Object.entries(expected.grads ?? {})) {
          expect(close(grads[id], value), `∂L/∂${id}: got ${grads[id]}, expected ${value}`).toBe(true);
        }
        if (expected.updatedLoss !== undefined) {
          const next = gradientStep(graph, params.leaves, grads, params.eta);
          const updated = lossOf(graph, next);
          expect(close(updated, expected.updatedLoss), `loss after the step: got ${updated}, expected ${expected.updatedLoss}`).toBe(true);
          expect(updated).toBeLessThan(values[graph.output]);
        }
      });
    });
  }
});
