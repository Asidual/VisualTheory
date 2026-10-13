import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DatasetId } from './data';
import type { Regime } from './model';

export interface SaParams {
  dataset: DatasetId;
  /** Index of the selected (query) token. */
  query: number;
  /** true: scores are divided by sqrt(d). */
  scaled: boolean;
  /** Number of dimensions used (first d columns of Q, K, V). */
  d: number;
}

export interface SaPrompt extends GuidedPromptData<SaParams> {
  /** What the prompt must produce; checked by scenarios.test.ts. */
  expect: {
    regime: Regime;
    /** Index of the key with the largest weight in the selected row. */
    top?: number;
    maxWeightAtLeast?: number;
    maxWeightAtMost?: number;
  };
}

export type SaScenario = ScenarioData<SaParams, SaPrompt>;

export const scenarios: SaScenario[] = [
  {
    id: 'easy',
    title: { it: 'Cinque parole, due numeri', en: 'Five words, two numbers' },
    description: {
      it: 'Ogni parola ha un vettore Q (cosa cerca), K (cosa offre) e V (cosa porta) con soli d = 2 numeri, scelti a mano: puoi vederli come frecce nel piano. Clicca una parola e guarda a chi presta attenzione.',
      en: 'Every word has a Q (what it looks for), K (what it offers) and V (what it carries) vector with just d = 2 numbers, chosen by hand: you can see them as arrows in the plane. Click a word and see whom it attends to.',
    },
    params: { dataset: 'toy2', query: 0, scaled: true, d: 2 },
    prompts: [
      {
        text: { it: 'Seleziona «gatto»: a chi guarda?', en: 'Select “cat”: whom does it look at?' },
        apply: { query: 1 },
        explanation: {
          it: 'Il suo Q punta verso le «azioni» e il K di «beve» è la freccia più allineata: il prodotto scalare è il più alto (3.25 prima della divisione per √2) e «beve» prende circa il 65% del peso. Il soggetto va a cercare il proprio verbo.',
          en: 'Its Q points toward “actions” and the K of “drinks” is the best-aligned arrow: the dot product is the largest (3.25 before dividing by √2) and “drinks” takes about 65% of the weight. The subject goes looking for its verb.',
        },
        expect: { regime: 'selective', top: 2, maxWeightAtLeast: 0.6, maxWeightAtMost: 0.7 },
      },
      {
        text: { it: 'Seleziona «beve»: il peso va tutto su una parola?', en: 'Select “drinks”: does all the weight go to one word?' },
        apply: { query: 2 },
        explanation: {
          it: 'No: «beve» cerca «cose» e ne trova due, «gatto» (circa 45%) e «latte» (circa 27%). La softmax non sceglie una sola parola: distribuisce il peso in modo continuo, e l’output è un miscuglio dei loro V.',
          en: 'No: “drinks” looks for “things” and finds two, “cat” (about 45%) and “milk” (about 27%). Softmax does not pick a single word: it spreads the weight continuously, and the output is a blend of their V vectors.',
        },
        expect: { regime: 'selective', top: 1, maxWeightAtLeast: 0.4, maxWeightAtMost: 0.5 },
      },
      {
        text: { it: 'Seleziona il secondo «il»: quale sostantivo sceglie?', en: 'Select the second “the”: which noun does it pick?' },
        apply: { query: 3 },
        explanation: {
          it: 'Il suo Q cerca una cosa che non compie azioni: «latte» (circa 41%) batte «gatto» (25%). Nei modelli veri questa preferenza per il sostantivo vicino arriva dalla codifica posizionale (lezione 7.3); qui l’abbiamo scritta a mano nei numeri.',
          en: 'Its Q looks for a thing that does not perform actions: “milk” (about 41%) beats “cat” (25%). In real models this preference for the nearby noun comes from positional encoding (lesson 7.3); here we wrote it by hand into the numbers.',
        },
        expect: { regime: 'selective', top: 4, maxWeightAtLeast: 0.38, maxWeightAtMost: 0.45 },
      },
      {
        text: { it: 'Seleziona «gatto» e togli la divisione per √d.', en: 'Select “cat” and remove the division by √d.' },
        apply: { query: 1, scaled: false },
        explanation: {
          it: 'Il peso su «beve» sale da circa 0.65 a circa 0.78: gli stessi punteggi, non divisi per √2 ≈ 1.41, vengono “stirati” e la softmax diventa più decisa. Con d = 2 la differenza è piccola; nei livelli seguenti vedrai che cresce con d.',
          en: 'The weight on “drinks” rises from about 0.65 to about 0.78: the same scores, not divided by √2 ≈ 1.41, get “stretched” and the softmax becomes more decisive. With d = 2 the difference is small; in the next levels you will see it grow with d.',
        },
        expect: { regime: 'selective', top: 2, maxWeightAtLeast: 0.75, maxWeightAtMost: 0.8 },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Più dimensioni, punteggi più grandi', en: 'More dimensions, bigger scores' },
    description: {
      it: 'Stesse cinque parole, ma vettori con d = 8 componenti casuali (media 0, varianza 1): non hanno significato, servono a vedere i numeri. Attiva e disattiva la divisione per √d e guarda come cambiano deviazione standard dei punteggi e pesi.',
      en: 'Same five words, but vectors with d = 8 random components (mean 0, variance 1): they have no meaning, they just let you watch the numbers. Switch the division by √d on and off and see how the standard deviation of the scores and the weights change.',
    },
    params: { dataset: 'random64', query: 2, scaled: true, d: 8 },
    prompts: [
      {
        text: { it: 'Togli la divisione per √d.', en: 'Remove the division by √d.' },
        apply: { scaled: false },
        explanation: {
          it: 'La deviazione standard dei punteggi passa da circa 1 a circa √8 ≈ 2.8 e il peso massimo da circa 0.51 a circa 0.89: la softmax si concentra su una sola parola. Senza la divisione, a parità di vettori, l’attenzione è molto più “appuntita”.',
          en: 'The standard deviation of the scores goes from about 1 to about √8 ≈ 2.8 and the largest weight from about 0.51 to about 0.89: the softmax concentrates on a single word. Without the division, with the very same vectors, attention is much “sharper”.',
        },
        expect: { regime: 'selective', top: 0, maxWeightAtLeast: 0.85, maxWeightAtMost: 0.93 },
      },
      {
        text: { it: 'Senza scaling, scendi a d = 2.', en: 'Without scaling, go down to d = 2.' },
        apply: { scaled: false, d: 2 },
        explanation: {
          it: 'Con poche dimensioni i punteggi sono piccoli e la differenza tra “con” e “senza” divisione quasi sparisce: √2 ≈ 1.4 cambia poco. Il problema nasce quando d è grande.',
          en: 'With few dimensions the scores are small and the difference between “with” and “without” the division almost vanishes: √2 ≈ 1.4 changes little. The problem appears when d is large.',
        },
        expect: { regime: 'selective', maxWeightAtLeast: 0.4, maxWeightAtMost: 0.55 },
      },
      {
        text: { it: 'Senza scaling, sali a d = 32.', en: 'Without scaling, go up to d = 32.' },
        apply: { scaled: false, d: 32 },
        explanation: {
          it: 'I punteggi hanno ora deviazione standard attorno a √32 ≈ 5.7 e un solo valore domina: circa 0.76 del peso su una parola. Con la divisione (riattivala) lo stesso d dà circa 0.33, molto più distribuito.',
          en: 'The scores now have a standard deviation around √32 ≈ 5.7 and a single value dominates: about 0.76 of the weight on one word. With the division switched back on, the same d gives about 0.33, much more spread out.',
        },
        expect: { regime: 'selective', top: 4, maxWeightAtLeast: 0.7, maxWeightAtMost: 0.8 },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Saturazione della softmax', en: 'Softmax saturation' },
    description: {
      it: 'Vettori casuali a d = 64 (varianza 1): con la divisione per √d l’attenzione resta “morbida”, senza divisione la softmax satura e diventa quasi one-hot. Fai scendere d con il cursore per vedere il problema svanire.',
      en: 'Random vectors with d = 64 (variance 1): with the division by √d attention stays “soft”, without it the softmax saturates and becomes almost one-hot. Lower d with the slider to see the problem fade.',
    },
    params: { dataset: 'random64', query: 2, scaled: true, d: 64 },
    prompts: [
      {
        text: { it: 'Togli la divisione per √d (d = 64).', en: 'Remove the division by √d (d = 64).' },
        apply: { scaled: false },
        explanation: {
          it: 'I punteggi hanno deviazione standard circa √64 = 8: una parola prende il 100% del peso e le altre quasi 0 (regime “saturo”). La norma della Jacobiana della softmax crolla da circa 0.36 a circa 0.0001: durante l’addestramento il gradiente non passa più.',
          en: 'The scores have a standard deviation of about √64 = 8: one word takes 100% of the weight and the others almost 0 (“saturated” regime). The norm of the softmax Jacobian collapses from about 0.36 to about 0.0001: during training the gradient no longer flows.',
        },
        expect: { regime: 'saturated', top: 0, maxWeightAtLeast: 0.99 },
      },
      {
        text: { it: 'Senza scaling, porta d giù a 4.', en: 'Without scaling, bring d down to 4.' },
        apply: { scaled: false, d: 4 },
        explanation: {
          it: 'Con d = 4 i punteggi non scalati hanno deviazione standard teorica √4 = 2 e la softmax non è satura (peso massimo circa 0.58): il problema dipende proprio da d, ed è per questo che la divisione usa √d e non una costante.',
          en: 'With d = 4 the unscaled scores have a theoretical standard deviation √4 = 2 and the softmax is not saturated (largest weight about 0.58): the problem really depends on d, which is why the division uses √d and not a constant.',
        },
        expect: { regime: 'selective', maxWeightAtLeast: 0.5, maxWeightAtMost: 0.65 },
      },
      {
        text: { it: 'Seleziona «latte» e togli lo scaling: succede anche lì?', en: 'Select “milk” and remove the scaling: does it happen there too?' },
        apply: { query: 4, scaled: false },
        explanation: {
          it: 'Sì: la riga di «latte» è quasi one-hot come quella di «beve» (qui su sé stessa). Non è un caso fortunato: in quattro righe su cinque il peso massimo supera 0.95. È una proprietà della varianza dei prodotti scalari, non dei vettori scelti.',
          en: 'Yes: the “milk” row is almost one-hot like the “drinks” one (here on itself). It is not a lucky pick: in four rows out of five the largest weight exceeds 0.95. It is a property of the variance of dot products, not of the chosen vectors.',
        },
        expect: { regime: 'saturated', top: 4, maxWeightAtLeast: 0.99 },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): SaScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
