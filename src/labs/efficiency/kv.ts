/**
 * KV cache part of the lab: how many K/V projections a generation needs with and without a cache, and how large the
 * cache is for the Llama 2 configurations.
 *
 * Sources: Touvron et al. 2023 (Llama 2: Table 1 and Appendix A.2.1 give the 7B and 70B sizes, the 4k context and the
 * GQA with 8 KV projections of the larger models) and the config.json of the Llama 2 checkpoints (hidden_size,
 * num_hidden_layers, num_attention_heads, num_key_value_heads; the official repositories are gated, so a public
 * mirror of the same files was checked).
 */

/** 1 GiB = 2^30 bytes. */
export const GIB = 2 ** 30;

export type PresetId = 'llama2-7b' | 'llama2-70b';
export type AttentionKind = 'mha' | 'gqa' | 'mqa';
export type KvBits = 16 | 8 | 4;

export interface KvPreset {
  id: PresetId;
  name: string;
  /** L: number of Transformer blocks. */
  layers: number;
  /** d_model. */
  dModel: number;
  /** h: number of query heads. */
  heads: number;
  /** Number of key/value heads of the released model. */
  kvHeads: number;
  /** Nominal parameter count, from the model name in the paper (7B, 70B). */
  nominalParams: number;
  /** Context length the model was trained with. */
  contextLength: number;
}

export const KV_PRESETS: Record<PresetId, KvPreset> = {
  'llama2-7b': { id: 'llama2-7b', name: 'Llama 2 7B', layers: 32, dModel: 4096, heads: 32, kvHeads: 32, nominalParams: 7e9, contextLength: 4096 },
  'llama2-70b': { id: 'llama2-70b', name: 'Llama 2 70B', layers: 80, dModel: 8192, heads: 64, kvHeads: 8, nominalParams: 70e9, contextLength: 4096 },
};

/** Number of key/value groups of the GQA variant of the lab (the value used by Llama 2 70B). */
export const GQA_GROUPS = 8;

export const dHeadOf = (p: KvPreset): number => p.dModel / p.heads;

export function kvHeadsOf(p: KvPreset, kind: AttentionKind): number {
  return kind === 'mha' ? p.heads : kind === 'mqa' ? 1 : GQA_GROUPS;
}

export function nativeAttention(p: KvPreset): AttentionKind {
  return p.kvHeads === p.heads ? 'mha' : p.kvHeads === 1 ? 'mqa' : 'gqa';
}

export interface CacheShape {
  layers: number;
  kvHeads: number;
  dHead: number;
  /** n: tokens in the cache. */
  tokens: number;
  batch: number;
  bytesPerValue: number;
}

/** Bytes of the KV cache: 2 (K and V) · L · h_kv · d_head · n · B · bytes per value. */
export function kvCacheBytes(s: CacheShape): number {
  return 2 * s.layers * s.kvHeads * s.dHead * s.tokens * s.batch * s.bytesPerValue;
}

export interface MemorySettings {
  preset: PresetId;
  attention: AttentionKind;
  /** The context length is 2^contextExp tokens. */
  contextExp: number;
  /** The batch is 2^batchExp sequences. */
  batchExp: number;
  bits: KvBits;
}

export function memoryOf(s: MemorySettings) {
  const preset = KV_PRESETS[s.preset];
  const tokens = 2 ** s.contextExp;
  const batch = 2 ** s.batchExp;
  const bytesPerValue = s.bits / 8;
  const gib = (attention: AttentionKind) =>
    kvCacheBytes({ layers: preset.layers, kvHeads: kvHeadsOf(preset, attention), dHead: dHeadOf(preset), tokens, batch, bytesPerValue }) / GIB;
  const cacheGiB = gib(s.attention);
  // Weights at 16 bits per parameter, with the nominal parameter count: an order of magnitude, not an exact size.
  const weightsGiB = (preset.nominalParams * 2) / GIB;
  return {
    preset,
    tokens,
    batch,
    kvHeads: kvHeadsOf(preset, s.attention),
    cacheGiB,
    perAttentionGiB: { mha: gib('mha'), gqa: gib('gqa'), mqa: gib('mqa') },
    weightsGiB,
    ratioToWeights: cacheGiB / weightsGiB,
  };
}

export type MemoryRegime = 'small' | 'large' | 'dominant';

/** The cache is "small" below a quarter of the nominal weights, "dominant" once it reaches them. */
export function memoryRegime(ratioToWeights: number): MemoryRegime {
  return ratioToWeights >= 1 ? 'dominant' : ratioToWeights >= 0.25 ? 'large' : 'small';
}

/** The sentence of the step-by-step demo (8 tokens). */
export const SENTENCE = {
  it: ['Il', 'gatto', 'beve', 'il', 'latte', 'caldo', 'ogni', 'giorno'],
  en: ['The', 'cat', 'drinks', 'the', 'warm', 'milk', 'every', 'day'],
} as const;
export const STEPS = SENTENCE.en.length;

/** K/V rows computed by step `t` (1-based): all t rows without a cache, only the newest one with it. */
export const rowsAtStep = (t: number, cache: boolean): number => (t <= 0 ? 0 : cache ? 1 : t);

/** Cumulative number of K/V row computations after `t` steps: t(t + 1)/2 without a cache, t with it. */
export const cumulativeRows = (t: number, cache: boolean): number => (t <= 0 ? 0 : cache ? t : (t * (t + 1)) / 2);

/** State of row `row` (1-based) of the grid at step `t`. */
export type CellState = 'future' | 'computed' | 'cached';
export function cellState(row: number, t: number, cache: boolean): CellState {
  if (row > t) return 'future';
  if (!cache) return 'computed';
  return row === t ? 'computed' : 'cached';
}
