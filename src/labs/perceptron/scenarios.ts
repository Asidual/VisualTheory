import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DatasetId } from './model';

export interface PerceptronParams {
  dataset: DatasetId;
  w1: number;
  w2: number;
  b: number;
  eta: number;
}

export interface PerceptronPrompt extends GuidedPromptData<PerceptronParams> {
  /** What the parameters produce; checked by scenarios.test.ts. */
  expect: {
    /** Accuracy of the applied weights (before any training). */
    accuracy?: number;
    /** Result of pressing "train until it stops" from the applied weights (at most AUTO_LIMIT updates). */
    train?: { converges: boolean; updates?: number; maxAccuracy?: number };
  };
}

export type PerceptronScenario = ScenarioData<PerceptronParams, PerceptronPrompt>;

/** "Train until it stops" gives up after this many updates (the perceptron on XOR never stops by itself). */
export const AUTO_LIMIT = 100;

export const RANGES = {
  w: { min: -3, max: 3, step: 0.05 },
  b: { min: -3, max: 3, step: 0.05 },
  eta: { min: 0.05, max: 1, step: 0.05 },
} as const;

export const scenarios: PerceptronScenario[] = [
  {
    id: 'easy',
    title: { it: 'AND: una retta basta', en: 'AND: one line is enough' },
    description: {
      it: 'Quattro punti: solo (1, 1) è di classe 1, gli altri tre di classe 0. Sposta la retta con gli slider (o trascinandola sul grafico) finché tutti i punti sono dalla parte giusta, poi lascia che sia la regola del percettrone a trovarla.',
      en: 'Four points: only (1, 1) is in class 1, the other three are class 0. Move the line with the sliders (or by dragging it on the chart) until every point is on the right side, then let the perceptron rule find it.',
    },
    params: { dataset: 'and', w1: -1, w2: 1, b: 0.5, eta: 0.5 },
    prompts: [
      {
        text: {
          it: 'Imposta w₁ = 1, w₂ = 1, b = −1.5: come sono classificati i punti?',
          en: 'Set w₁ = 1, w₂ = 1, b = −1.5: how are the points classified?',
        },
        apply: { w1: 1, w2: 1, b: -1.5 },
        explanation: {
          it: 'Tutti e quattro corretti. La somma pesata vale x₁ + x₂ − 1.5: è non negativa solo in (1, 1), dove vale 0.5. Negli altri punti vale −1.5, −0.5, −0.5: neurone spento.',
          en: 'All four are correct. The weighted sum is x₁ + x₂ − 1.5: it is non-negative only at (1, 1), where it equals 0.5. At the other points it is −1.5, −0.5, −0.5: the neuron stays off.',
        },
        expect: { accuracy: 1 },
      },
      {
        text: {
          it: 'Ora alza il bias a b = −0.5, lasciando w₁ = w₂ = 1.',
          en: 'Now raise the bias to b = −0.5, keeping w₁ = w₂ = 1.',
        },
        apply: { w1: 1, w2: 1, b: -0.5 },
        explanation: {
          it: 'La retta si è spostata parallela a se stessa verso l’origine e ora lascia dalla parte "1" anche (0, 1) e (1, 0): due errori su quattro. Il bias è la soglia: più è alto, più è facile accendere il neurone. Questa retta realizza la funzione OR, non AND.',
          en: 'The line moved parallel to itself toward the origin and now also puts (0, 1) and (1, 0) on the "1" side: two errors out of four. The bias is the threshold: the higher it is, the easier it is to switch the neuron on. This line computes OR, not AND.',
        },
        expect: { accuracy: 0.5 },
      },
      {
        text: {
          it: 'Azzera tutto (w₁ = w₂ = b = 0) e premi "Allena fino alla fine".',
          en: 'Reset everything (w₁ = w₂ = b = 0) and press "Train until it stops".',
        },
        apply: { w1: 0, w2: 0, b: 0 },
        explanation: {
          it: 'La regola del percettrone corregge un punto sbagliato alla volta e si ferma dopo 11 aggiornamenti, con w proporzionale a (2, 1) e b proporzionale a −3 (esattamente (2, 1) e −3 per η = 1). Il teorema di convergenza lo garantiva: i dati sono separabili.',
          en: 'The perceptron rule fixes one misclassified point at a time and stops after 11 updates, with w proportional to (2, 1) and b proportional to −3 (exactly (2, 1) and −3 for η = 1). The convergence theorem guaranteed it: the data are separable.',
        },
        expect: { train: { converges: true, updates: 11 } },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'OR con rumore', en: 'OR with noise' },
    description: {
      it: 'Dodici punti sparsi attorno ai quattro angoli: la classe 1 è "almeno uno dei due ingressi è acceso". Sono ancora separabili da una retta, ma ora il margine è stretto e il percorso di apprendimento conta.',
      en: 'Twelve points scattered around the four corners: class 1 means "at least one of the two inputs is on". A line still separates them, but the margin is narrow and the learning path matters.',
    },
    params: { dataset: 'orNoisy', w1: 1, w2: -1, b: 0, eta: 0.5 },
    prompts: [
      {
        text: {
          it: 'Prova w₁ = 1, w₂ = 1, b = −0.55.',
          en: 'Try w₁ = 1, w₂ = 1, b = −0.55.',
        },
        apply: { w1: 1, w2: 1, b: -0.55 },
        explanation: {
          it: 'Tutti i 12 punti sono corretti. La retta x₁ + x₂ = 0.55 passa nello spazio libero tra il gruppo di classe 0 (dove x₁ + x₂ ≤ 0.35) e gli altri (dove x₁ + x₂ ≥ 0.85).',
          en: 'All 12 points are correct. The line x₁ + x₂ = 0.55 runs through the gap between the class-0 group (where x₁ + x₂ ≤ 0.35) and the others (where x₁ + x₂ ≥ 0.85).',
        },
        expect: { accuracy: 1 },
      },
      {
        text: {
          it: 'Parti da w = (−1, 1), b = 1 con η = 1 e premi "Allena fino alla fine".',
          en: 'Start from w = (−1, 1), b = 1 with η = 1 and press "Train until it stops".',
        },
        apply: { w1: -1, w2: 1, b: 1, eta: 1 },
        explanation: {
          it: 'Il percettrone converge dopo 8 aggiornamenti. I dati sono separabili, quindi la regola si ferma sempre: il numero di passi dipende però dal punto di partenza e dall’ordine in cui vede gli errori.',
          en: 'The perceptron converges after 8 updates. The data are separable, so the rule always stops: how many steps it takes depends on the starting point and on the order in which it meets the errors.',
        },
        expect: { train: { converges: true, updates: 8 } },
      },
      {
        text: {
          it: 'Stessa partenza, ma con η = 0.1.',
          en: 'Same start, but with η = 0.1.',
        },
        apply: { w1: -1, w2: 1, b: 1, eta: 0.1 },
        explanation: {
          it: 'Ora servono 40 aggiornamenti invece di 8. Con pesi iniziali diversi da zero, η decide quanto pesa ogni correzione rispetto al punto di partenza: correzioni piccole impiegano più tempo a "scalzare" i pesi iniziali. (Partendo da zero, invece, η moltiplicherebbe tutto per lo stesso fattore e non cambierebbe nulla.)',
          en: 'Now it takes 40 updates instead of 8. With non-zero initial weights, η decides how much each correction weighs against the starting point: small corrections take longer to override the initial weights. (Starting from zero, instead, η would scale everything by the same factor and change nothing.)',
        },
        expect: { train: { converges: true, updates: 40 } },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'XOR: nessuna retta funziona', en: 'XOR: no line works' },
    description: {
      it: 'Gli angoli (0, 1) e (1, 0) sono di classe 1, gli angoli (0, 0) e (1, 1) di classe 0: le due classi stanno sulle due diagonali. Prova a trovare una retta che li separi tutti e quattro: non esiste, e il percettrone lo scopre a sue spese.',
      en: 'The corners (0, 1) and (1, 0) are class 1, the corners (0, 0) and (1, 1) are class 0: the two classes sit on the two diagonals. Try to find a line that separates all four: none exists, and the perceptron finds that out the hard way.',
    },
    params: { dataset: 'xor', w1: 1, w2: -1, b: 0.25, eta: 0.5 },
    prompts: [
      {
        text: {
          it: 'Prova la retta di OR: w₁ = 1, w₂ = 1, b = −0.5.',
          en: 'Try the OR line: w₁ = 1, w₂ = 1, b = −0.5.',
        },
        apply: { w1: 1, w2: 1, b: -0.5 },
        explanation: {
          it: 'Tre punti su quattro sono corretti: sbaglia solo (1, 1). Non puoi fare meglio con una sola retta: nessuna scelta di (w₁, w₂, b) classifica correttamente tutti e quattro i punti (lo dimostra la sezione Derivazione).',
          en: 'Three points out of four are correct: only (1, 1) is wrong. One line cannot do better: no choice of (w₁, w₂, b) classifies all four points correctly (the Derivation section proves it).',
        },
        expect: { accuracy: 0.75 },
      },
      {
        text: {
          it: 'Azzera i pesi, imposta η = 1 e premi "Allena fino alla fine".',
          en: 'Reset the weights, set η = 1 and press "Train until it stops".',
        },
        apply: { w1: 0, w2: 0, b: 0, eta: 1 },
        explanation: {
          it: 'Dopo 100 aggiornamenti il percettrone continua a sbagliare: la retta gira all’infinito senza fermarsi, perché ogni correzione ne rompe un’altra. Il teorema di convergenza non si applica: i dati non sono separabili.',
          en: 'After 100 updates the perceptron is still making mistakes: the line keeps turning without ever settling, because every fix breaks another point. The convergence theorem does not apply: the data are not separable.',
        },
        expect: { train: { converges: false } },
      },
      {
        text: {
          it: 'Parti dalla retta di OR (w = (1, 1), b = −0.5) e allena.',
          en: 'Start from the OR line (w = (1, 1), b = −0.5) and train.',
        },
        apply: { w1: 1, w2: 1, b: -0.5, eta: 0.5 },
        explanation: {
          it: 'Partire dalla soluzione migliore non aiuta: la regola vede l’errore su (1, 1), lo "corregge" rompendo un altro punto, e così via. L’accuratezza non supera mai 3/4, e il suo massimo è proprio il punto di partenza.',
          en: 'Starting from the best possible line does not help: the rule sees the error on (1, 1), "fixes" it by breaking another point, and so on. Accuracy never exceeds 3/4, and its maximum is the starting point itself.',
        },
        expect: { train: { converges: false, maxAccuracy: 0.75 } },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): PerceptronScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
