import type { Lang, LangText } from '../../i18n';
import { multiHeadAttention, type Matrix, type MultiHeadResult } from './model';

/**
 * The toy model: d_model = 8, with weights WRITTEN BY HAND (nothing is trained).
 * The input X (n x 8) is also hand-built: every token row has four pairs of numbers,
 *   columns 0-1: a position code (cos, sin of i * STEP),
 *   columns 2-3: a word code (cos, sin of an angle that depends on the word),
 *   columns 4-5: "is this the first token or a punctuation mark?" and a constant 1,
 *   columns 6-7: two small arbitrary numbers.
 * The projections are block-wise: columns 2m, 2m+1 of W_Q, W_K, W_V belong to pattern m, so that with h = 4 each head
 * holds one pattern, with h = 2 each head holds two, and with h = 1 the single head holds all four.
 */
export const D_MODEL_TOY = 8;
export const PATTERN_COUNT = 4;
export type PatternId = 'previous' | 'same' | 'first' | 'diffuse';
export const PATTERNS: readonly PatternId[] = ['previous', 'same', 'first', 'diffuse'];

export const PATTERN_NAMES: Record<PatternId, LangText> = {
  previous: { it: 'parola precedente', en: 'previous token' },
  same: { it: 'stessa parola', en: 'same word' },
  first: { it: 'prima parola / punteggiatura', en: 'first token / punctuation' },
  diffuse: { it: 'diffusa', en: 'diffuse' },
};

/** Angle between the position codes of two neighboring tokens (radians). */
export const POSITION_STEP = 0.55;
/** Gain of W_Q and W_K for the previous-token pattern: the pattern's score range is about 4.7^2 = 22. */
export const GAIN_PREVIOUS = 4.7;
export const GAIN_SAME = 3;
/** Query and key gains of the first-token pattern: the score gap of a sink token is 2 * 3 = 6. */
export const GAIN_SINK_Q = 2;
export const GAIN_SINK_K = 3;
export const GAIN_DIFFUSE = 0.5;

export type SentenceId = 0 | 1 | 2;

export interface Sentence {
  id: SentenceId;
  tokens: LangText[];
  /** Word identity (the same number = the same word), shared by the two languages. */
  words: number[];
  /** 1 for the first token and for punctuation marks. */
  sink: number[];
}

function tokens(it: string, en: string): LangText[] {
  const a = it.split(' ');
  const b = en.split(' ');
  if (a.length !== b.length) throw new Error('The two versions of a sentence need the same number of tokens');
  return a.map((word, i) => ({ it: word, en: b[i] }));
}

export const SENTENCES: readonly Sentence[] = [
  {
    id: 0,
    tokens: tokens('il gatto beve il latte e il cane beve', 'the cat drinks the milk and the dog drinks'),
    words: [0, 1, 2, 0, 3, 4, 0, 5, 2],
    sink: [1, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: 1,
    tokens: tokens('il gatto dorme , il cane dorme .', 'the cat sleeps , the dog sleeps .'),
    words: [0, 1, 2, 3, 0, 4, 2, 5],
    sink: [1, 0, 0, 1, 0, 0, 0, 1],
  },
  {
    id: 2,
    tokens: tokens('il vecchio cane e il vecchio gatto dormono', 'the old dog and the old cat sleep'),
    words: [0, 1, 2, 3, 0, 1, 4, 5],
    sink: [1, 0, 0, 0, 0, 0, 0, 0],
  },
];

export function getSentence(id: SentenceId): Sentence {
  return SENTENCES[id];
}

/** Written form of the sentence ("the cat sleeps, the dog sleeps.") for a language. */
export function sentenceText(sentence: Sentence, lang: Lang): string {
  return sentence.tokens
    .map((t) => t[lang])
    .join(' ')
    .replace(/ ([,.])/g, '$1');
}

const SUBSCRIPTS = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];

/** Token labels for a language; a repeated word gets a subscript (the₁, the₂) so that the copies can be told apart. */
export function tokenLabels(sentence: Sentence, lang: Lang): string[] {
  const words = sentence.tokens.map((t) => t[lang]);
  return words.map((word, i) => {
    const same = words.filter((w) => w === word).length;
    if (same === 1) return word;
    return word + SUBSCRIPTS[words.slice(0, i + 1).filter((w) => w === word).length - 1];
  });
}

const DIFFUSE_A = [0.3, -0.2, 0.5, 0.1, -0.4, 0.2, -0.3, 0.4, 0.0];
const DIFFUSE_B = [-0.1, 0.4, 0.2, -0.3, 0.1, 0.5, -0.2, 0.0, 0.3];

/** The hand-built input matrix X (n x 8) of a sentence. */
export function buildInput(sentence: Sentence): Matrix {
  const kinds = Math.max(...sentence.words) + 1;
  return sentence.words.map((word, i) => {
    const angle = (word * 2 * Math.PI) / kinds;
    return [
      Math.cos(i * POSITION_STEP),
      Math.sin(i * POSITION_STEP),
      Math.cos(angle),
      Math.sin(angle),
      sentence.sink[i],
      1,
      DIFFUSE_A[i],
      DIFFUSE_B[i],
    ];
  });
}

export interface ToyWeights {
  WQ: Matrix;
  WK: Matrix;
  WV: Matrix;
  WO: Matrix;
}

function zeros(rows: number, cols: number): Matrix {
  return Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
}

/**
 * Previous token: q_i is the position code of token i rotated back by one step, k_j is the position code of token j,
 * so q_i . k_j is largest when j = i - 1. Same word: q = k = word code, so the score is largest for the same word
 * (the token itself included). First token: every query carries the constant 1, only the first token and the
 * punctuation marks carry a 1 in their key. Diffuse: tiny weights, so all scores are close to 0.
 */
export function buildWeights(): ToyWeights {
  const WQ = zeros(8, 8);
  const WK = zeros(8, 8);
  const c = Math.cos(POSITION_STEP);
  const s = Math.sin(POSITION_STEP);
  WQ[0][0] = GAIN_PREVIOUS * c;
  WQ[0][1] = -GAIN_PREVIOUS * s;
  WQ[1][0] = GAIN_PREVIOUS * s;
  WQ[1][1] = GAIN_PREVIOUS * c;
  WK[0][0] = GAIN_PREVIOUS;
  WK[1][1] = GAIN_PREVIOUS;
  for (const i of [2, 3]) {
    WQ[i][i] = GAIN_SAME;
    WK[i][i] = GAIN_SAME;
  }
  WQ[5][4] = GAIN_SINK_Q;
  WK[4][4] = GAIN_SINK_K;
  for (const i of [6, 7]) {
    WQ[i][i] = GAIN_DIFFUSE;
    WK[i][i] = GAIN_DIFFUSE;
  }
  const WV = zeros(8, 8).map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
  // W_O keeps 80% of each column and sends 20% to the column two places further: it mixes the heads' outputs.
  const WO = zeros(8, 8);
  for (let r = 0; r < 8; r++) {
    WO[r][r] = 0.8;
    WO[r][(r + 2) % 8] += 0.2;
  }
  return { WQ, WK, WV, WO };
}

export const TOY: ToyWeights = buildWeights();

/** Toy head counts: d_model = 8 split in 1, 2 or 4 heads of 8, 4 or 2 columns. */
export const TOY_HEADS: readonly number[] = [1, 2, 4];

/** Which of the four patterns each head of a toy model holds (h = 4: one each; h = 2: two each; h = 1: all four). */
export function headPatterns(h: number): PatternId[][] {
  const per = PATTERN_COUNT / h;
  return Array.from({ length: h }, (_, t) => PATTERNS.slice(t * per, (t + 1) * per));
}

export function runToy(sentenceId: SentenceId, h: number): MultiHeadResult {
  return multiHeadAttention(buildInput(getSentence(sentenceId)), TOY.WQ, TOY.WK, TOY.WV, TOY.WO, h);
}
