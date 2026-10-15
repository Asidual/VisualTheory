import type { VitData, Sample } from './data';
import {
  GRID,
  IMAGE,
  N_PATCH,
  PATCH_SIZES,
  argmax,
  attentionEntries,
  clsAttention,
  forward,
  patchify,
  ranking,
  shuffleImage,
  tokenCount,
  type ForwardResult,
  type PatchSize,
} from './model';

/** Everything the learner can change. Each scenario starts from a full set of values; prompts override some of them. */
export interface VitParams {
  /** id of a sample digit: 'd0'..'d9' (clean) or 'a1'..'a6' (ambiguous). */
  sample: string;
  /** Patch side of the first view. */
  patch: PatchSize;
  /** Selected token of the first view: 0 is [CLS], 1..n-1 are the patches in row-major order. */
  token: number;
  /** Layer (0-based) and head (0-based) shown in the second view. */
  layer: number;
  head: number;
  /** Patch (0-based) whose position embedding is highlighted in the third view. */
  position: number;
  /** Third view: shuffle the patches (keeping the position embeddings in place) with permutation number `shuffleRun`. */
  shuffle: boolean;
  shuffleRun: number;
}

export const DEFAULT_PARAMS: VitParams = { sample: 'd7', patch: 7, token: 0, layer: 1, head: 0, position: 5, shuffle: false, shuffleRun: 0 };

/** Pixel values in [0, 1] of a sample. */
export function samplePixels(sample: Sample): Float64Array {
  return Float64Array.from(sample.pixels, (v) => v / 255);
}

export function findSample(data: VitData, id: string): Sample {
  return data.samples.find((s) => s.id === id) ?? data.samples[0];
}

export function patchIndexOfToken(token: number): number | null {
  return token >= 1 ? token - 1 : null;
}

// ---- First view: from image to tokens ---------------------------------------------------------------

export interface TokenStats {
  patch: number;
  patches: number;
  tokens: number;
  attentionEntries: number;
  patchLength: number;
  /** Parameters of the patch embedding of the lab's model (d = 32), had it been trained with this patch size. */
  embeddingParams: number;
}

export function tokenStats(patch: number, dModel = 32): TokenStats {
  const tokens = tokenCount(IMAGE, patch, true);
  return {
    patch,
    patches: tokens - 1,
    tokens,
    attentionEntries: attentionEntries(tokens),
    patchLength: patch * patch,
    embeddingParams: patch * patch * dModel + dModel,
  };
}

export function allTokenStats(): TokenStats[] {
  return PATCH_SIZES.map((p) => tokenStats(p));
}

export function cutPatches(sample: Sample, patch: number): Float64Array[] {
  return patchify(samplePixels(sample), patch);
}

// ---- Second view: inside the trained model ---------------------------------------------------------------

export interface InsideView {
  result: ForwardResult;
  /** Weight of [CLS] on the 16 patches for every (layer, head). */
  cls: Float64Array[][];
  /** Largest weight over the four maps, to give them a common scale. */
  sharedMax: number;
  top: number[];
}

export function insideView(data: VitData, sample: Sample): InsideView {
  const result = forward(data.model, samplePixels(sample));
  const cls = result.attention.map((layer, l) => layer.map((_, h) => clsAttention(result, l, h)));
  const sharedMax = Math.max(...cls.flat().map((row) => Math.max(...row)));
  return { result, cls, sharedMax, top: ranking(result.probabilities) };
}

/** Patch (0-based) that [CLS] looks at most, and its weight. */
export function peak(row: ArrayLike<number>): { patch: number; weight: number } {
  const patch = argmax(row);
  return { patch, weight: row[patch] };
}

/** Patches of the 2 x 2 centre of the 4 x 4 grid (0-based, row-major). */
export const CENTRE_PATCHES: readonly number[] = [5, 6, 9, 10];

export function centreShare(row: ArrayLike<number>): number {
  return CENTRE_PATCHES.reduce((s, k) => s + row[k], 0);
}

// ---- Third view: position and shuffling -------------------------------------------------------------------

export interface HardView {
  original: ForwardResult;
  shown: ForwardResult;
  shownPixels: Float64Array;
  permutation: readonly number[];
}

export function hardView(data: VitData, sample: Sample, params: Pick<VitParams, 'shuffle' | 'shuffleRun'>): HardView {
  const permutation = data.stats.shuffle.runs[Math.min(params.shuffleRun, data.stats.shuffle.runs.length - 1)].permutation;
  const pixels = samplePixels(sample);
  const original = forward(data.model, pixels);
  if (!params.shuffle) return { original, shown: original, shownPixels: pixels, permutation };
  // Shuffling the patches of the image and running the model is the same as permuting the patches before the embedding.
  const shownPixels = shuffleImage(pixels, permutation);
  return { original, shown: forward(data.model, pixels, { perm: permutation }), shownPixels, permutation };
}

export function nearFar(data: VitData): { near: number; far: number; initialNear: number; initialFar: number } {
  const s = data.stats.positionSimilarity;
  return { near: s.trainedByDistance.distance1, far: s.trainedByDistance.distance4plus, initialNear: s.initialByDistance.distance1, initialFar: s.initialByDistance.distance4plus };
}

/** Mean similarity of one patch with its grid neighbours (distance 1) and with the patches at distance 4 or more. */
export function patchNearFar(similarity: readonly (readonly number[])[], patch: number): { near: number; far: number } {
  const row = similarity[patch];
  const r = Math.floor(patch / GRID);
  const c = patch % GRID;
  const near: number[] = [];
  const far: number[] = [];
  for (let j = 0; j < N_PATCH; j++) {
    if (j === patch) continue;
    const dist = Math.abs(Math.floor(j / GRID) - r) + Math.abs((j % GRID) - c);
    if (dist === 1) near.push(row[j]);
    if (dist >= 4) far.push(row[j]);
  }
  const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
  return { near: mean(near), far: mean(far) };
}
