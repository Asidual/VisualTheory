import { TOY_HEADS, D_MODEL_TOY, getSentence, runToy, type SentenceId } from './data';
import { isValidSplit, shapeSummary, type MultiHeadResult, type ShapeSummary } from './model';

/** 'all' shows every head side by side; a number shows one head (0-based) with its numbers. */
export type HeadView = 'all' | number;

export interface MhaParams {
  sentence: SentenceId;
  /** Number of heads. */
  h: number;
  dModel: number;
  head: HeadView;
  /** Index of the selected token (the query row). */
  query: number;
}

export const H_CHOICES: readonly number[] = [1, 2, 4, 8, 16];
export const D_CHOICES: readonly number[] = [8, 64, 512];

/** Head counts that split d_model evenly (with d_model = 8, h = 16 would leave less than one column per head). */
export function hChoices(dModel: number): number[] {
  return H_CHOICES.filter((h) => h <= dModel && isValidSplit(dModel, h));
}

/** The maps come from the hand-made toy model: d_model = 8 and 1, 2 or 4 heads. */
export function toyAvailable(p: Pick<MhaParams, 'dModel' | 'h'>): boolean {
  return p.dModel === D_MODEL_TOY && TOY_HEADS.includes(p.h);
}

export type Regime = 'single' | 'parallel' | 'shapes';

export function regimeOf(p: Pick<MhaParams, 'dModel' | 'h'>): Regime {
  if (!toyAvailable(p)) return 'shapes';
  return p.h === 1 ? 'single' : 'parallel';
}

/** Keeps the parameters consistent: a valid h for d_model, a valid head, a token inside the sentence. */
export function normalize(p: MhaParams): MhaParams {
  const choices = hChoices(p.dModel);
  const h = choices.includes(p.h) ? p.h : (choices.filter((c) => c <= p.h).pop() ?? 1);
  const n = getSentence(p.sentence).tokens.length;
  const query = Math.min(Math.max(0, Math.round(p.query)), n - 1);
  let head: HeadView = p.head;
  if (h === 1) head = 0;
  else if (head !== 'all' && head >= h) head = 'all';
  return { ...p, h, query, head };
}

export interface View {
  params: MhaParams;
  n: number;
  summary: ShapeSummary;
  /** The toy model's attention, only when the maps are available. */
  toy: MultiHeadResult | null;
  regime: Regime;
}

export function compute(raw: MhaParams): View {
  const params = normalize(raw);
  const n = getSentence(params.sentence).tokens.length;
  return {
    params,
    n,
    summary: shapeSummary(n, params.dModel, params.h),
    toy: toyAvailable(params) ? runToy(params.sentence, params.h) : null,
    regime: regimeOf(params),
  };
}
