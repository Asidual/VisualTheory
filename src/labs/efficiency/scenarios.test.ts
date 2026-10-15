import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { BATCH_EXP, CAPACITY, CONTEXT_EXP, GROUP_EXP, RANK, evalLora, evalMemory, evalMoe, evalQuant, evalSteps, type EffParams } from './derive';
import { BASE, getScenario, scenarios } from './scenarios';

const within = (value: number, range: [number, number]) => {
  expect(value).toBeGreaterThanOrEqual(range[0] - 1e-9);
  expect(value).toBeLessThanOrEqual(range[1] + 1e-9);
};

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
  it('keep every parameter inside its slider range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.contextExp).toBeGreaterThanOrEqual(CONTEXT_EXP.min);
        expect(p.contextExp).toBeLessThanOrEqual(CONTEXT_EXP.max);
        expect(p.batchExp).toBeGreaterThanOrEqual(BATCH_EXP.min);
        expect(p.batchExp).toBeLessThanOrEqual(BATCH_EXP.max);
        expect(p.groupExp).toBeGreaterThanOrEqual(GROUP_EXP.min);
        expect(p.groupExp).toBeLessThanOrEqual(GROUP_EXP.max);
        expect(p.rank).toBeGreaterThanOrEqual(RANK.min);
        expect(p.rank).toBeLessThanOrEqual(RANK.max);
        expect(p.capacity).toBeGreaterThanOrEqual(CAPACITY.min);
        expect(p.capacity).toBeLessThanOrEqual(CAPACITY.max);
        expect(Number.isInteger(p.capacity / CAPACITY.step)).toBe(true);
        expect([1, 2]).toContain(p.topK);
        expect([4, 8]).toContain(p.quantBits);
        expect([4, 8, 16]).toContain(p.bits);
        expect(p.step).toBeGreaterThanOrEqual(0);
        expect(p.step).toBeLessThanOrEqual(8);
      }
    }
  });
  it('start every scenario from the shared base settings', () => {
    for (const s of scenarios) expect(Object.keys(s.params).sort()).toEqual(Object.keys(BASE).sort());
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: EffParams = { ...s.params, ...prompt.apply };
        const e = prompt.expect;
        if (e.rowsNoCache !== undefined) expect(evalSteps(merged).rowsNoCache).toBe(e.rowsNoCache);
        if (e.rowsCache !== undefined) expect(evalSteps(merged).rowsCache).toBe(e.rowsCache);
        if (e.cacheGiB || e.savingVsMha || e.memoryRegime || e.ratioToWeights) {
          const m = evalMemory(merged);
          if (e.cacheGiB) within(m.cacheGiB, e.cacheGiB);
          if (e.savingVsMha) within(m.savingVsMha, e.savingVsMha);
          if (e.ratioToWeights) within(m.ratioToWeights, e.ratioToWeights);
          if (e.memoryRegime) expect(m.regime).toBe(e.memoryRegime);
        }
        if (e.loraError || e.loraParams !== undefined || e.loraRegime) {
          const l = evalLora(merged);
          if (e.loraError) within(l.relativeError, e.loraError);
          if (e.loraParams !== undefined) expect(l.counts.lora).toBe(e.loraParams);
          if (e.loraRegime) expect(l.regime).toBe(e.loraRegime);
        }
        if (e.zeroFraction || e.bulkError || e.quantRegime) {
          const q = evalQuant(merged);
          if (e.zeroFraction) within(q.stats.zeroFraction, e.zeroFraction);
          if (e.bulkError) within(q.stats.bulkRelativeRmse, e.bulkError);
          if (e.quantRegime) expect(q.regime).toBe(e.quantRegime);
        }
        if (e.dropped || e.peakRatio || e.utilization || e.scaled || e.moeRegime) {
          const m = evalMoe(merged);
          if (e.dropped) within(m.dispatched.dropped, e.dropped);
          if (e.peakRatio) within(m.peakRatio, e.peakRatio);
          if (e.utilization) within(m.utilization, e.utilization);
          if (e.scaled) within(m.stats.scaled, e.scaled);
          if (e.moeRegime) expect(m.regime).toBe(e.moeRegime);
        }
      });
    });
  }
});

describe('claims quoted in the guided-prompt explanations', () => {
  it('easy: 36 versus 8 rows, ratio 4.5; 2 GiB, 64 GiB and 10 GiB caches', () => {
    expect(evalSteps({ ...BASE, step: 8 }).rowsNoCache / evalSteps({ ...BASE, step: 8 }).rowsCache).toBe(4.5);
    expect(evalMemory(BASE).cacheGiB).toBe(2);
    expect(evalMemory({ ...BASE, batchExp: 5 }).cacheGiB).toBe(64);
    const big = evalMemory({ ...BASE, preset: 'llama2-70b', attention: 'mha' });
    expect(big.cacheGiB).toBe(10);
    expect(big.perAttentionGiB.gqa).toBe(1.25);
    expect(big.perAttentionGiB.mqa).toBeCloseTo(0.15625, 10);
  });
  it('easy: the nominal weights of the 7B model are about 13 GiB', () => {
    expect(evalMemory(BASE).weightsGiB).toBeCloseTo(13.04, 2);
  });
  it('medium: the error is about 59% at r = 1, 9.7% at r = 4 and 6.7% at r = 16; the counts are 128, 512', () => {
    expect(evalLora({ ...BASE, rank: 1 }).relativeError).toBeCloseTo(0.593, 2);
    expect(evalLora({ ...BASE, rank: 4 }).relativeError).toBeCloseTo(0.097, 2);
    expect(evalLora({ ...BASE, rank: 16 }).relativeError).toBeCloseTo(0.067, 2);
    expect(evalLora({ ...BASE, rank: 1 }).counts.fraction).toBeCloseTo(0.03125, 5);
    expect(evalLora({ ...BASE, rank: 4 }).counts.fraction).toBe(0.125);
  });
  it('medium: the largest outlier is 1.1, so the int8 per-tensor scale is 1.1/127 and the int4 one is 1.1/7', () => {
    const int8 = evalQuant({ ...BASE, quantBits: 8, quantMode: 'tensor' });
    expect(int8.result.scales).toHaveLength(1);
    expect(int8.result.scales[0]).toBeCloseTo(1.1 / 127, 10);
    expect(evalQuant({ ...BASE, quantBits: 4, quantMode: 'tensor' }).result.scales[0]).toBeCloseTo(1.1 / 7, 10);
  });
  it('medium: groups of 16 give 16 scales; only 3 of them are large', () => {
    const q = evalQuant({ ...BASE, quantMode: 'group', groupExp: 4 });
    expect(q.result.scales).toHaveLength(16);
    expect(q.result.scales.filter((s) => s > 0.003)).toHaveLength(3);
  });
  it('medium: without outliers the largest ordinary weight is about 0.06', () => {
    const w = evalQuant({ ...BASE, outliers: false }).weights;
    const m = Math.max(...w.map(Math.abs));
    expect(m).toBeGreaterThan(0.055);
    expect(m).toBeLessThan(0.065);
  });
  it('medium: with outliers, the ordinary weights stay below the int4 half-step 0.078', () => {
    const w = evalQuant({ ...BASE, outliers: true }).weights.filter((x) => Math.abs(x) < 0.5);
    expect(w).toHaveLength(253);
    expect(Math.max(...w.map(Math.abs))).toBeLessThan(0.078);
  });
  it('hard: the top-1 loads are 22, 9, 10, 7 against a capacity of 12; top-2 loads reach 35 against a capacity of 36 at 1.5', () => {
    const top1 = evalMoe({ ...BASE, topK: 1, capacity: 1 });
    expect(top1.dispatched.load).toEqual([22, 9, 10, 7]);
    expect(top1.dispatched.capacity).toBe(12);
    const top2 = evalMoe({ ...BASE, topK: 2, capacity: 1.5 });
    expect(Math.max(...top2.dispatched.load)).toBe(35);
    expect(top2.dispatched.capacity).toBe(36);
    expect(evalMoe({ ...BASE, topK: 2, capacity: 1 }).dispatched.dropped).toBe(16);
  });
  it('hard: 144 slots reserved and 96 used at capacity 1.5', () => {
    const m = evalMoe({ ...BASE, topK: 2, capacity: 1.5 });
    expect(m.slots).toBe(144);
    expect(m.dispatched.processed.reduce((a, b) => a + b, 0)).toBe(96);
  });
  it('hard: balancing lowers E·Σ f·P', () => {
    const before = evalMoe({ ...BASE, topK: 1, capacity: 1.25, balance: false }).stats.scaled;
    const after = evalMoe({ ...BASE, topK: 1, capacity: 1.25, balance: true }).stats.scaled;
    expect(before).toBeGreaterThan(1.1);
    expect(after).toBeLessThan(before);
  });
});
