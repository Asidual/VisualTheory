/**
 * Parameter count of a decoder-only Transformer (d = d_model, feed-forward width 4d).
 *
 * Convention (the same as the lesson): every linear layer has a bias and every LayerNorm has both γ and β.
 *   attention: W_Q, W_K, W_V, W_O (d × d each) + 4 biases of length d      → 4d² + 4d
 *   MLP:       d → 4d and 4d → d, + biases of length 4d and d              → 8d² + 5d
 *   two LayerNorms (γ and β each)                                          → 4d
 *   one block                                                              → 12d² + 13d
 * Without biases (all biases and both β removed): 4d² + 8d² + 2d = 12d² + 2d.
 */

export type CountBase = 'toy' | 'gpt2';

export interface CountParams {
  /** Where the vocabulary size and the position table come from: the toy model or GPT-2 small. */
  base: CountBase;
  d: number;
  blocks: number;
  bias: boolean;
}

export const BASES: Record<CountBase, { vocab: number; positions: number }> = {
  // The toy model has 7 words and sinusoidal positions (no parameters).
  toy: { vocab: 7, positions: 0 },
  // GPT-2 small: 50 257 tokens and 1 024 learned positions.
  gpt2: { vocab: 50257, positions: 1024 },
};

export const PRESETS: Record<CountBase, CountParams> = {
  toy: { base: 'toy', d: 8, blocks: 2, bias: true },
  gpt2: { base: 'gpt2', d: 768, blocks: 12, bias: true },
};

/** Values of the d_model slider (its first and 8th entries are the two presets). */
export const D_CHOICES: readonly number[] = [8, 16, 32, 64, 128, 256, 512, 768, 1024, 1536, 2048, 4096, 8192, 12288];
export const BLOCKS_RANGE = { min: 1, max: 96 } as const;

export interface BlockCount {
  attention: number;
  mlp: number;
  layerNorm: number;
  total: number;
}

export function blockParams(d: number, bias: boolean): BlockCount {
  const dff = 4 * d;
  const attention = 4 * d * d + (bias ? 4 * d : 0);
  const mlp = 2 * d * dff + (bias ? dff + d : 0);
  const layerNorm = bias ? 4 * d : 2 * d;
  return { attention, mlp, layerNorm, total: attention + mlp + layerNorm };
}

export interface ModelCount {
  block: BlockCount;
  blocks: number;
  embedding: number;
  positions: number;
  finalNorm: number;
  /** Everything outside the stack of blocks. */
  outside: number;
  total: number;
}

export function modelParams(c: CountParams): ModelCount {
  const { vocab, positions } = BASES[c.base];
  const block = blockParams(c.d, c.bias);
  const blocks = c.blocks * block.total;
  const embedding = vocab * c.d; // shared with the output layer (tied weights): counted once
  const positionTable = positions * c.d;
  const finalNorm = c.bias ? 2 * c.d : c.d;
  const outside = embedding + positionTable + finalNorm;
  return { block, blocks, embedding, positions: positionTable, finalNorm, outside, total: blocks + outside };
}

/** Share in [0, 1]; 0 for an empty total, never NaN. */
export function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

/** The preset a configuration is equal to, or null for a custom one. */
export function matchingPreset(c: CountParams): CountBase | null {
  for (const key of ['toy', 'gpt2'] as const) {
    const p = PRESETS[key];
    if (p.base === c.base && p.d === c.d && p.blocks === c.blocks) return key;
  }
  return null;
}
