import type { LangText } from '../../i18n';
import { gaussian, mulberry32, randomMatrix, type Matrix } from './model';

export type DatasetId = 'toy2' | 'random64';

export interface Dataset {
  id: DatasetId;
  /** The sentence, one entry per token. */
  tokens: LangText[];
  Q: Matrix;
  K: Matrix;
  V: Matrix;
  /** Largest usable dimension d (the lab can use the first d columns). */
  maxDim: number;
}

/** The same five-token sentence in both languages: determiner, noun, verb, determiner, noun. */
export const SENTENCE: LangText[] = [
  { it: 'il', en: 'the' },
  { it: 'gatto', en: 'cat' },
  { it: 'beve', en: 'drinks' },
  { it: 'il', en: 'the' },
  { it: 'latte', en: 'milk' },
];

/**
 * Hand-made vectors with d = 2. Reading the plane: the first coordinate is "thing-ness", the second "action-ness".
 * K says what a token offers, Q what it looks for, V the content it hands over.
 *  - the (1st) looks for a thing, slightly action-flavoured: it finds "cat";
 *  - cat looks for an action: it finds "drinks";
 *  - drinks looks for things: it splits its attention between "cat" (subject) and "milk" (object);
 *  - the (2nd) looks for a thing that is not an action-doer: it finds "milk";
 *  - milk looks for an action: it finds "drinks".
 */
export const TOY2: Dataset = {
  id: 'toy2',
  tokens: SENTENCE,
  Q: [
    [1.0, 0.5],
    [0.5, 1.5],
    [1.5, 0.0],
    [1.0, -0.8],
    [0.0, 1.5],
  ],
  K: [
    [0.5, -0.5],
    [2.0, 0.5],
    [0.5, 2.0],
    [0.5, -0.5],
    [1.5, -1.0],
  ],
  V: [
    [0.1, 0.1],
    [1.0, 0.0],
    [0.0, 1.0],
    [0.1, 0.1],
    [0.9, 0.2],
  ],
  maxDim: 2,
};

/** Seed of the random dataset: fixed so that every learner sees the same numbers (checked by the tests). */
export const RANDOM_SEED = 14;
export const RANDOM_DIM = 64;

function buildRandom(): Dataset {
  const normal = gaussian(mulberry32(RANDOM_SEED));
  const n = SENTENCE.length;
  return {
    id: 'random64',
    tokens: SENTENCE,
    Q: randomMatrix(n, RANDOM_DIM, normal),
    K: randomMatrix(n, RANDOM_DIM, normal),
    V: randomMatrix(n, RANDOM_DIM, normal),
    maxDim: RANDOM_DIM,
  };
}

/** Independent N(0, 1) entries: the situation assumed by the variance argument for dividing by sqrt(d). */
export const RANDOM64: Dataset = buildRandom();

export const datasets: Record<DatasetId, Dataset> = { toy2: TOY2, random64: RANDOM64 };

/** Dimensions offered by the slider for the random dataset. */
export const DIM_CHOICES = [2, 4, 8, 16, 32, 64] as const;
