import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { blockParams, modelParams, share } from './count';
import { analyzeEdit, forward, norm, readoutAt, stagesFor, N_BLOCKS } from './model';
import { applyPrompt, getScenario, scenarios, stageIndex } from './scenarios';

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

  it('never say how many clicks a prompt needs (one press of the button applies everything)', () => {
    for (const s of scenarios) {
      for (const p of s.prompts) for (const lang of langs) expect(p.text[lang]).not.toMatch(/Provalo|Try it|click|clicca/i);
    }
  });

  it('keep every stage, token and slider value inside its range', () => {
    const count = stagesFor(N_BLOCKS).length;
    for (const s of scenarios) {
      for (const base of [s.params, ...s.prompts.map((p) => applyPrompt(s.params, p.apply))]) {
        expect(base.stage).toBeGreaterThanOrEqual(0);
        expect(base.stage).toBeLessThan(count);
        expect(base.tokens).toHaveLength(5);
        expect(base.selected).toBeGreaterThanOrEqual(0);
        expect(base.selected).toBeLessThan(5);
        expect(base.block).toBeGreaterThanOrEqual(1);
        expect(base.block).toBeLessThanOrEqual(N_BLOCKS);
      }
    }
  });

  it('the stage helper finds the stages used in the prompts', () => {
    expect(stageIndex('ln1', 1)).toBe(1);
    expect(stageIndex('attn', 1)).toBe(2);
    expect(stageIndex('res2', 2)).toBe(12);
    expect(stageIndex('lnf')).toBe(13);
  });

  it('applyPrompt moves the attention view to the block of the new stage', () => {
    const base = getScenario('easy').params;
    expect(applyPrompt(base, { stage: 8 }).block).toBe(2);
    expect(applyPrompt(base, { stage: 13 }).block).toBe(1);
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const params = applyPrompt(s.params, prompt.apply);
        const expected = prompt.expect;
        if (expected.kind === 'stage') {
          const trace = forward(params.tokens, { masked: params.masked });
          const read = readoutAt(trace, params.stage, params.selected);
          expect(read.norm as number).toBeCloseTo(expected.norm, 2);
          if (expected.mean !== undefined) expect(read.mean as number).toBeCloseTo(expected.mean, 6);
          if (expected.std !== undefined) expect(read.std as number).toBeCloseTo(expected.std, 2);
          if (expected.stream !== undefined) expect(read.stream).toBeCloseTo(expected.stream, 2);
          if (expected.added !== undefined) expect(read.added as number).toBeCloseTo(expected.added, 2);
        } else if (expected.kind === 'edit') {
          const analysis = analyzeEdit(params.tokens, params.masked);
          expect(analysis.status).toBe(expected.status);
          expect(analysis.identical).toBe(expected.identical);
          expect(analysis.changed).toBe(expected.changed);
        } else {
          const model = modelParams(params.count);
          if (expected.block !== undefined) expect(model.block.total).toBe(expected.block);
          if (expected.mlpShare !== undefined) expect(share(model.block.mlp, model.block.total)).toBeCloseTo(expected.mlpShare, 3);
          if (expected.embedShare !== undefined) expect(share(model.embedding + model.positions, model.total)).toBeCloseTo(expected.embedShare, 3);
          if (expected.total !== undefined) expect(model.total).toBe(expected.total);
        }
      });
    });
  }

  it('easy: the numbers quoted in the explanations are the ones the model computes', () => {
    const trace = forward(getScenario('easy').params.tokens);
    // “cat”: stream 1.63 → attention output 2.01 → stream 2.22 → … → 5.31 at the end of the second block
    expect(norm(trace.vectors[0][1])).toBeCloseTo(1.63, 2);
    expect(norm(trace.vectors[2][1])).toBeCloseTo(2.01, 2);
    expect(norm(trace.vectors[3][1])).toBeCloseTo(2.22, 2);
    expect(norm(trace.vectors[12][1])).toBeCloseTo(5.31, 2);
    expect(norm(trace.vectors[12][1]) / norm(trace.vectors[0][1])).toBeCloseTo(3.3, 1);
  });

  it('easy: the first scenario starts at the embedding and does not edit the sentence', () => {
    const p = getScenario('easy').params;
    expect(p.stage).toBe(0);
    expect(analyzeEdit(p.tokens, p.masked).status).toBe('original');
  });

  it('medium: the three prompts cover edit at the end, edit near the start and no mask', () => {
    const statuses = getScenario('medium').prompts.map((p) => {
      const params = applyPrompt(getScenario('medium').params, p.apply);
      return analyzeEdit(params.tokens, params.masked);
    });
    expect(statuses.map((a) => a.status)).toEqual(['causal', 'causal', 'leak']);
    expect(statuses.map((a) => a.firstEdit)).toEqual([4, 1, 4]);
  });

  it('hard: toy block 872 parameters, GPT-2 block 7,087,872', () => {
    const toy = getScenario('hard').params.count;
    expect(blockParams(toy.d, toy.bias).total).toBe(872);
    expect(modelParams(getScenario('hard').prompts[0].apply.count!).block.total).toBe(7087872);
  });
});
