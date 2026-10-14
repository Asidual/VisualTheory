import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import { IDENTITY_ORDER } from './model';

export interface PeParams {
  // ---- easy: sinusoidal encoding
  /** Position m whose row is highlighted (0 ... 63). */
  pos: number;
  /** Index k of the selected pair of dimensions (clamped to the number of pairs of the current d). */
  pair: number;
  /** Index into D_CHOICES. */
  dIndex: number;
  /** Index into BASE_CHOICES. */
  baseIndex: number;
  // ---- medium: permutation
  /** order[r] = index of the word placed in slot r. */
  order: number[];
  /** true: the vector p_r of the slot is added to the embedding. */
  positions: boolean;
  // ---- hard: RoPE
  /** Position of the query. */
  m: number;
  /** Position of the key. */
  n: number;
}

export interface PePrompt extends GuidedPromptData<PeParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    /** easy: period (positions per turn) of the selected pair. */
    period?: number;
    /** easy: p_m . p_(m+1) (the same number for every m). */
    dotNext?: number;
    /** medium: largest change of a word's output with respect to the original order. */
    maxDelta?: number;
    /** medium: distance between the outputs of the two "the". */
    twinGap?: number;
    /** hard: rotated score. */
    score?: number;
  };
}

export type PeScenario = ScenarioData<PeParams, PePrompt>;

export const DEFAULTS: PeParams = {
  pos: 5,
  pair: 0,
  dIndex: 2,
  baseIndex: 3,
  order: [...IDENTITY_ORDER],
  positions: false,
  m: 5,
  n: 2,
};

export const scenarios: PeScenario[] = [
  {
    id: 'easy',
    title: { it: 'Le onde sinusoidali', en: 'The sinusoidal waves' },
    description: {
      it: 'Ogni posizione riceve un vettore fatto di coppie (seno, coseno): ogni coppia è una lancetta che gira alla propria velocità. Le lancette veloci distinguono posizioni vicine, quelle lente posizioni lontane. Clicca una colonna della mappa, o usa i cursori, per scegliere la coppia.',
      en: 'Every position gets a vector made of (sine, cosine) pairs: each pair is a clock hand turning at its own speed. Fast hands tell near positions apart, slow hands tell far ones apart. Click a column of the map, or use the sliders, to pick the pair.',
    },
    params: { ...DEFAULTS, pair: 2 },
    prompts: [
      {
        text: { it: 'Scegli la coppia 0, la più veloce.', en: 'Pick pair 0, the fastest.' },
        apply: { pair: 0 },
        explanation: {
          it: 'La coppia 0 gira di 1 radiante per posizione: un giro completo ogni 2π ≈ 6.28 posizioni. Distingue bene 5 da 6, ma dopo poche posizioni la lancetta è già tornata vicino al punto di partenza.',
          en: 'Pair 0 turns by 1 radian per position: one full turn every 2π ≈ 6.28 positions. It tells 5 from 6 well, but after a few positions the hand is already back near where it started.',
        },
        expect: { period: 6.283 },
      },
      {
        text: { it: 'Scegli l’ultima coppia (k = 7), la più lenta.', en: 'Pick the last pair (k = 7), the slowest.' },
        apply: { pair: 7 },
        explanation: {
          it: 'Con d = 16 e base 10000 la coppia 7 gira di appena 3.16e−4 radianti per posizione: un giro ogni circa 19 869 posizioni. Nelle 64 posizioni del grafico si muove di 0.02 radianti, quindi non separa 5 da 6, ma separerebbe posizioni lontane migliaia di token.',
          en: 'With d = 16 and base 10000 pair 7 turns by only 3.16e−4 radians per position: one turn every about 19,869 positions. Over the 64 positions of the chart it moves by 0.02 radians, so it does not separate 5 from 6, but it would separate positions thousands of tokens apart.',
        },
        expect: { period: 19869 },
      },
      {
        text: { it: 'Abbassa la base a 100 e guarda l’ultima coppia.', en: 'Lower the base to 100 and look at the last pair.' },
        apply: { pair: 7, baseIndex: 1 },
        explanation: {
          it: 'Con base 100 tutte le lancette sono più veloci: la coppia 7 ha ora periodo 353 posizioni invece di 19 869. La base regola quanto è lungo il «contesto» che la lancetta più lenta riesce ancora a distinguere.',
          en: 'With base 100 every hand is faster: pair 7 now has a period of 353 positions instead of 19,869. The base sets how long a “context” the slowest hand can still tell apart.',
        },
        expect: { period: 353.3 },
      },
      {
        text: { it: 'Sposta la posizione m a 40: il prodotto scalare p·p con la posizione successiva cambia?', en: 'Move the position m to 40: does the dot product with the next position change?' },
        apply: { pos: 40 },
        explanation: {
          it: 'No: il prodotto scalare tra il vettore della posizione m e quello della posizione m + 1 resta 7.485 per ogni m. È una somma di coseni della sola differenza di posizione, e infatti i pallini (calcolati con i vettori veri) cadono sulla curva.',
          en: 'No: the dot product between the vector of position m and that of position m + 1 stays 7.485 for every m. It is a sum of cosines of the position difference alone, and indeed the dots (computed from the actual vectors) fall on the curve.',
        },
        expect: { dotNext: 7.485 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Senza posizione non si vede l’ordine', en: 'Without positions, order is invisible' },
    description: {
      it: 'La frase «il gatto beve il latte» con embedding a due numeri. Rimescola le parole: senza posizioni ogni parola ottiene esattamente lo stesso output di prima (cambia solo la riga in cui si trova). Con le posizioni sommate agli embedding, gli output cambiano.',
      en: 'The sentence “the cat drinks the milk” with two-number embeddings. Shuffle the words: without positions every word gets exactly the same output as before (only the row it sits in changes). With positions added to the embeddings, the outputs change.',
    },
    params: { ...DEFAULTS, order: [1, 0, 2, 3, 4], positions: false },
    prompts: [
      {
        text: { it: 'Inverti la frase, senza posizioni.', en: 'Reverse the sentence, without positions.' },
        apply: { order: [4, 3, 2, 1, 0], positions: false },
        explanation: {
          it: 'Ogni parola ha lo stesso output di prima, al decimale: la differenza massima è 0. L’uscita è la stessa, solo rimescolata come l’ingresso: la self-attention è equivariante alla permutazione e non può sapere in che ordine sono le parole.',
          en: 'Every word has the same output as before, to the last decimal: the largest difference is 0. The output is the same, just shuffled like the input: self-attention is permutation equivariant and cannot know the order of the words.',
        },
        expect: { maxDelta: 0 },
      },
      {
        text: { it: 'Inverti la frase, con le posizioni.', en: 'Reverse the sentence, with positions.' },
        apply: { order: [4, 3, 2, 1, 0], positions: true },
        explanation: {
          it: 'Ora gli output cambiano: la parola che cambia di più si sposta di circa 1.46 (distanza tra i due output). Ogni parola ha ricevuto un vettore di posizione diverso, quindi il modello può distinguere l’ordine.',
          en: 'Now the outputs change: the word that changes most moves by about 1.46 (distance between the two outputs). Every word received a different position vector, so the model can tell the order.',
        },
        expect: { maxDelta: 1.456 },
      },
      {
        text: { it: 'Torna all’ordine originale, senza posizioni: i due «il» hanno lo stesso output?', en: 'Go back to the original order, without positions: do the two “the” have the same output?' },
        apply: { order: [0, 1, 2, 3, 4], positions: false },
        explanation: {
          it: 'Sì, identico: i due «il» hanno lo stesso embedding e senza posizioni il modello non ha nessun modo di distinguere chi sta all’inizio e chi in mezzo alla frase.',
          en: 'Yes, identical: the two “the” share the same embedding and without positions the model has no way to tell which one is at the start and which one is in the middle.',
        },
        expect: { twinGap: 0 },
      },
      {
        text: { it: 'Ordine originale, con le posizioni: e ora?', en: 'Original order, with positions: and now?' },
        apply: { order: [0, 1, 2, 3, 4], positions: true },
        explanation: {
          it: 'I due «il» hanno output diversi (distanza circa 1.56): il primo si trova in posizione 0 e il secondo in posizione 3, e il vettore di posizione li rende distinguibili.',
          en: 'The two “the” now have different outputs (distance about 1.56): one is at position 0 and the other at position 3, and the position vector makes them distinguishable.',
        },
        expect: { twinGap: 1.558 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'RoPE: la posizione come rotazione', en: 'RoPE: position as a rotation' },
    description: {
      it: 'Con RoPE la posizione non si somma: ruota query e key. La query in posizione m è ruotata di m·ω, la key in posizione n di n·ω, e ogni coppia ha la propria frequenza ω. Il punteggio dipende solo da m − n: sposta m e n della stessa quantità e non cambia.',
      en: 'With RoPE the position is not added: it rotates the query and the key. The query at position m is rotated by m·ω, the key at position n by n·ω, and every pair has its own frequency ω. The score depends only on m − n: move m and n by the same amount and it does not change.',
    },
    params: { ...DEFAULTS, m: 8, n: 6 },
    prompts: [
      {
        text: { it: 'Parti da m = 5 e n = 2 (distanza 3) e annota il punteggio.', en: 'Start from m = 5 and n = 2 (offset 3) and note the score.' },
        apply: { m: 5, n: 2 },
        explanation: {
          it: 'Il punteggio vale 2.77. Senza posizioni sarebbe 6, perciò con una distanza di 3 le coppie veloci hanno già «ruotato via» parte dell’allineamento tra q e k.',
          en: 'The score is 2.77. Without positions it would be 6, so at an offset of 3 the fast pairs have already “rotated away” part of the alignment between q and k.',
        },
        expect: { score: 2.771 },
      },
      {
        text: { it: 'Sposta entrambe di 20: m = 25 e n = 22.', en: 'Move both by 20: m = 25 and n = 22.' },
        apply: { m: 25, n: 22 },
        explanation: {
          it: 'Le frecce sono ruotate di angoli molto diversi, ma la differenza m − n è ancora 3 e il punteggio vale ancora 2.77, e anche ogni singola coppia dà lo stesso contributo di prima. Conta solo la posizione relativa.',
          en: 'The arrows are rotated by very different angles, but m − n is still 3 and the score is still 2.77, and every single pair gives the same contribution as before. Only the relative position matters.',
        },
        expect: { score: 2.771 },
      },
      {
        text: { it: 'Scambia le posizioni: m = 2 e n = 5.', en: 'Swap the positions: m = 2 and n = 5.' },
        apply: { m: 2, n: 5 },
        explanation: {
          it: 'La distanza è −3 e il punteggio sale a 3.83: RoPE distingue «la key è 3 posizioni prima» da «la key è 3 posizioni dopo», perché il segno di m − n entra nel coseno.',
          en: 'The offset is −3 and the score rises to 3.83: RoPE tells “the key is 3 positions before” from “the key is 3 positions after”, because the sign of m − n enters the cosine.',
        },
        expect: { score: 3.825 },
      },
      {
        text: { it: 'Metti la query e la key nella stessa posizione: m = n = 12.', en: 'Put the query and the key at the same position: m = n = 12.' },
        apply: { m: 12, n: 12 },
        explanation: {
          it: 'Con m = n le due rotazioni sono uguali e si annullano nel prodotto scalare: il punteggio è 6, esattamente q·k senza posizioni, qualunque sia la posizione comune m = n.',
          en: 'With m = n the two rotations are equal and cancel in the dot product: the score is 6, exactly q·k without positions, whatever the common position m = n is.',
        },
        expect: { score: 6 },
      },
      {
        text: { it: 'Allontanale al massimo: m = 31 e n = 0.', en: 'Move them as far apart as possible: m = 31 and n = 0.' },
        apply: { m: 31, n: 0 },
        explanation: {
          it: 'A distanza 31 il punteggio è negativo (−0.669): senza posizioni query e key erano ben allineate (6), ma le coppie 1 e 2 contribuiscono ora −1.209 e −1.759, più delle altre due insieme (+2.299). La softmax darebbe poco peso a questa key.',
          en: 'At offset 31 the score is negative (−0.669): without positions query and key were well aligned (6), but pairs 1 and 2 now contribute −1.209 and −1.759, more than the other two together (+2.299). The softmax would give this key little weight.',
        },
        expect: { score: -0.669 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): PeScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}

