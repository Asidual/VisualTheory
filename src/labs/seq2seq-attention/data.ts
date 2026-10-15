/**
 * Hand-built numbers of the lab. Nothing here is trained: the vectors are small invented numbers chosen so that the
 * attention weights can be read and checked by hand (the lab says so on screen).
 */

export interface SentencePair {
  id: 'cat' | 'car';
  source: readonly string[];
  target: readonly string[];
  /** Encoder states h_j, one per source word (d = 4 invented features per word). */
  h: readonly (readonly number[])[];
  /** Decoder state that asks for each target word (the query of that step). */
  s: readonly (readonly number[])[];
  /** Index of the source word that the best weight must point to, for each target word. */
  gold: readonly number[];
}

export const PAIRS: readonly SentencePair[] = [
  {
    id: 'cat',
    source: ['il', 'gatto', 'nero', 'dorme'],
    target: ['the', 'black', 'cat', 'sleeps'],
    // features: [function word, noun, adjective, verb]
    h: [
      [1.0, 0.1, 0.0, 0.0],
      [0.1, 1.0, 0.3, 0.0],
      [0.0, 0.3, 1.0, 0.0],
      [0.0, 0.0, 0.1, 1.0],
    ],
    s: [
      [2.0, 0.4, 0.0, 0.0],
      [0.0, 0.6, 2.0, 0.2],
      [0.2, 2.0, 0.4, 0.0],
      [0.0, 0.2, 0.4, 2.0],
    ],
    gold: [0, 2, 1, 3],
  },
  {
    id: 'car',
    source: ['la', 'macchina', 'rossa', 'di', 'Maria'],
    target: ["Maria's", 'red', 'car'],
    // features: [function word, noun, adjective, name]
    h: [
      [1.0, 0.1, 0.0, 0.0],
      [0.1, 1.0, 0.3, 0.0],
      [0.0, 0.3, 1.0, 0.0],
      [0.8, 0.0, 0.0, 0.6],
      [0.0, 0.0, 0.0, 1.0],
    ],
    s: [
      [0.8, 0.0, 0.0, 2.0],
      [0.0, 0.6, 2.0, 0.0],
      [0.2, 2.0, 0.6, 0.0],
    ],
    gold: [4, 2, 1],
  },
];

/** Encoder states of the 2D toy (scenario "medium"): four invented points of the plane. */
export const ENCODER_2D: readonly (readonly [number, number])[] = [
  [2.0, 0.5],
  [0.8, 1.0],
  [-1.0, 1.4],
  [-0.3, -1.5],
];

/**
 * A hand-set additive scorer e = vᵀ tanh(W_s s + W_h h + b) with four hidden units, two for each coordinate k:
 * unit 1 computes tanh(h_k − s_k + δ), unit 2 tanh(h_k − s_k − δ), and v subtracts the second from the first. Their
 * difference is a bump around h_k = s_k: the score rewards states that are close to s, and never exceeds 4·κ·tanh(δ).
 * A trained network would find its own weights; this choice only shows what a tanh layer can do and a dot product cannot.
 */
export const ADDITIVE = {
  Wh: [
    [1, 0],
    [1, 0],
    [0, 1],
    [0, 1],
  ],
  Ws: [
    [-1, 0],
    [-1, 0],
    [0, -1],
    [0, -1],
  ],
  b: [1, -1, 1, -1],
  v: [2, -2, 2, -2],
} as const;
