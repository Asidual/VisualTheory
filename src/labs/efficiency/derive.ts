/**
 * Everything the three views and the guided-prompt tests compute from the parameters of the lab. No React.
 */
import { cumulativeRows, memoryOf, memoryRegime, type AttentionKind, type KvBits, type PresetId } from './kv';
import { loraAt, loraParams, loraProblem, loraRegime, LORA_SIZE } from './lora';
import { EXPERTS, simulate, moeRegime, mixtralParams } from './moe';
import { makeWeights, quantize, quantRegime, quantStats } from './quant';

export type Part = 'lora' | 'quant';
export type QuantMode = 'tensor' | 'group';

/** All the settings of the lab; each scenario uses the ones it needs. */
export interface EffParams {
  /** Easy: step of the K/V demo requested by a guided prompt (the buttons move the real step). */
  step: number;
  preset: PresetId;
  attention: AttentionKind;
  /** The context length is 2^contextExp tokens. */
  contextExp: number;
  /** The batch is 2^batchExp sequences. */
  batchExp: number;
  bits: KvBits;
  /** Medium: LoRA or quantization. */
  part: Part;
  rank: number;
  quantBits: 8 | 4;
  quantMode: QuantMode;
  /** The group size is 2^groupExp weights. */
  groupExp: number;
  outliers: boolean;
  /** Hard. */
  topK: 1 | 2;
  capacity: number;
  balance: boolean;
}

export const CONTEXT_EXP = { min: 7, max: 15 } as const;
export const BATCH_EXP = { min: 0, max: 6 } as const;
export const GROUP_EXP = { min: 3, max: 8 } as const;
export const RANK = { min: 1, max: 16 } as const;
export const CAPACITY = { min: 0.5, max: 2, step: 0.25 } as const;

export const evalSteps = (p: EffParams) => ({
  step: p.step,
  rowsNoCache: cumulativeRows(p.step, false),
  rowsCache: cumulativeRows(p.step, true),
});

export function evalMemory(p: EffParams) {
  const m = memoryOf(p);
  return { ...m, regime: memoryRegime(m.ratioToWeights), savingVsMha: m.perAttentionGiB.mha / m.cacheGiB };
}

export function evalLora(p: EffParams) {
  const result = loraAt(p.rank);
  const counts = loraParams(LORA_SIZE, LORA_SIZE, p.rank);
  const sigma = loraProblem().decomposition.sigma;
  return { ...result, counts, sigma, regime: loraRegime(result.relativeError) };
}

export function evalQuant(p: EffParams) {
  const weights = makeWeights(p.outliers);
  const groupSize = p.quantMode === 'group' ? 2 ** p.groupExp : null;
  const result = quantize(weights, p.quantBits, groupSize);
  const stats = quantStats(weights, result);
  return { weights, result, stats, regime: quantRegime(stats.bulkRelativeRmse) };
}

export function evalMoe(p: EffParams) {
  const sim = simulate({ topK: p.topK, capacity: p.capacity, balance: p.balance });
  const slots = sim.dispatched.capacity * EXPERTS;
  const processed = sim.dispatched.processed.reduce((s, v) => s + v, 0);
  const assignments = sim.routing.chosen.length * p.topK;
  const params = mixtralParams(8, p.topK);
  return {
    ...sim,
    utilization: processed / slots,
    slots,
    droppedShare: sim.dispatched.dropped / assignments,
    regime: moeRegime(sim.dispatched.dropped, sim.peakRatio),
    params,
  };
}
