import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { DatasetSpec, Outcome } from './model';

/** What the learner controls; the dataset is the same in every scenario so the three surfaces are comparable. */
export interface SgdParams {
  batch: number;
  lr: number;
  /** Which shuffling stream is used (the "new shuffle" button picks the next one). */
  shuffle: number;
}

export interface SgdPrompt extends GuidedPromptData<SgdParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: { outcome: Outcome; sameAsFull?: boolean };
}

export type SgdScenario = ScenarioData<SgdParams, SgdPrompt> & {
  /** Outcome of the three runs with the base parameters, checked by scenarios.test.ts. */
  baseline: { full: Outcome; mini: Outcome; single: Outcome };
};

export const DATASET: DatasetSpec = { seed: 7, n: 100, noise: 0.8, wTrue: 1.5, bTrue: 0.5 };

export const LR_RANGE = { min: 0.005, max: 1.2 } as const;

export const scenarios: SgdScenario[] = [
  {
    id: 'easy',
    title: { it: 'Dati ben condizionati', en: 'Well-conditioned data' },
    description: {
      it: 'Regressione lineare su 100 punti: la loss ha curve di livello circolari, quindi il batch intero scende dritto verso il minimo. Con un batch moderato (B = 16) e η = 0.1 anche il mini-batch arriva, con un tragitto appena più nervoso.',
      en: 'Linear regression on 100 points: the loss has circular contour lines, so the full batch goes straight to the minimum. With a moderate batch (B = 16) and η = 0.1 the mini-batch gets there too, on a slightly jumpier route.',
    },
    params: { batch: 16, lr: 0.1, shuffle: 0 },
    baseline: { full: 'converged', mini: 'converged', single: 'noisy' },
    prompts: [
      {
        text: { it: 'Porta B a 100, cioè all’intero dataset.', en: 'Set B to 100, the whole dataset.' },
        apply: { batch: 100 },
        explanation: {
          it: 'Con B = N non c’è più nulla da campionare: g_k è il gradiente esatto, un’epoca è una sola iterazione (⌈100/100⌉ = 1) e il percorso del tuo mini-batch si sovrappone a quello del batch intero.',
          en: 'With B = N there is nothing left to sample: g_k is the exact gradient, an epoch is a single iteration (⌈100/100⌉ = 1) and your mini-batch path lies exactly on the full-batch one.',
        },
        expect: { outcome: 'converged', sameAsFull: true },
      },
      {
        text: { it: 'Porta B a 1 (SGD puro), lasciando η = 0.1.', en: 'Set B to 1 (pure SGD), keeping η = 0.1.' },
        apply: { batch: 1 },
        explanation: {
          it: 'Ogni gradiente è calcolato su un solo esempio, quindi il suo rumore è il massimo possibile: il punto non si ferma e gira attorno al minimo con ℒ − ℒ* di circa 0.1–0.3 (la teoria stima 2ηℒ*/(B(1−η)) ≈ 0.14). In compenso un’epoca sono 100 aggiornamenti invece di 7.',
          en: 'Each gradient comes from a single example, so its noise is the largest possible: the point never stops and circles the minimum with ℒ − ℒ* of about 0.1–0.3 (the theory estimates 2ηℒ*/(B(1−η)) ≈ 0.14). In exchange an epoch is 100 updates instead of 7.',
        },
        expect: { outcome: 'noisy' },
      },
      {
        text: { it: 'Prova un altro mescolamento degli esempi.', en: 'Try another shuffle of the examples.' },
        apply: { shuffle: 3 },
        explanation: {
          it: 'Cambia l’ordine in cui gli esempi finiscono nei batch, quindi i dettagli del tragitto, ma non il punto d’arrivo: con B = 16 e η = 0.1 il mini-batch si assesta comunque sul minimo.',
          en: 'It changes the order in which examples fall into batches, hence the details of the route, but not where it ends: with B = 16 and η = 0.1 the mini-batch settles at the minimum anyway.',
        },
        expect: { outcome: 'converged' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Il rumore del batch piccolo', en: 'The noise of a small batch' },
    description: {
      it: 'Stessi dati, ma con B = 4 e η = 0.2. Il batch intero converge in pochi passi; il tuo percorso invece arriva vicino al minimo e poi ci gira attorno: è il livello di rumore (noise floor), che dipende da η e da B.',
      en: 'Same data, but with B = 4 and η = 0.2. The full batch converges in a few steps; your path instead gets close to the minimum and then circles around it: this is the noise floor, which depends on η and B.',
    },
    params: { batch: 4, lr: 0.2, shuffle: 0 },
    baseline: { full: 'converged', mini: 'noisy', single: 'noisy' },
    prompts: [
      {
        text: { it: 'Aumenta B da 4 a 64.', en: 'Raise B from 4 to 64.' },
        apply: { batch: 64 },
        explanation: {
          it: 'Un gradiente stimato su 64 esempi ha molto meno rumore: lo scarto ℒ − ℒ* passa da circa 0.08 a circa 0.002 (la varianza scala come 1/B e, pescando senza reinserimento, 64 esempi su 100 sono quasi tutto il dataset). Il costo è che ogni iterazione legge 16 volte più esempi.',
          en: 'A gradient estimated on 64 examples is much quieter: the gap ℒ − ℒ* drops from about 0.08 to about 0.002 (the variance scales as 1/B and, drawing without replacement, 64 of 100 examples are almost the whole dataset). The cost is that every iteration reads 16 times more examples.',
        },
        expect: { outcome: 'converged' },
      },
      {
        text: { it: 'Lascia B = 4 e abbassa η a 0.05.', en: 'Keep B = 4 and lower η to 0.05.' },
        apply: { lr: 0.05 },
        explanation: {
          it: 'Il livello di rumore è proporzionale a η: con un learning rate quattro volte più piccolo il giro attorno al minimo si stringe fino a ℒ − ℒ* < 0.02. Il prezzo è la velocità, perché i passi sono più corti (è il motivo per cui si fa decadere η durante l’addestramento).',
          en: 'The noise level is proportional to η: with a learning rate four times smaller the circling tightens to ℒ − ℒ* < 0.02. The price is speed, because the steps are shorter (this is why η is decayed during training).',
        },
        expect: { outcome: 'converged' },
      },
      {
        text: { it: 'Chiedi un nuovo mescolamento (mescolamento n. 2).', en: 'Ask for a new shuffle (shuffle no. 2).' },
        apply: { shuffle: 2 },
        explanation: {
          it: 'Il percorso è diverso, ma il giro attorno al minimo ha lo stesso raggio: il rumore è casuale, la sua intensità è fissata da η e B.',
          en: 'The path is different, but the circling has the same radius: the noise is random, its strength is fixed by η and B.',
        },
        expect: { outcome: 'noisy' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Learning rate alto e B = 1', en: 'High learning rate and B = 1' },
    description: {
      it: 'Con η = 0.6 il batch intero converge ancora (il fattore 1 − 2η vale −0.2), ma l’SGD puro non ce la fa: il rumore del gradiente, moltiplicato per un passo così lungo, lo fa rimbalzare e poi esplodere. Il tuo mini-batch (B = 8) resta a metà strada.',
      en: 'With η = 0.6 the full batch still converges (the factor 1 − 2η is −0.2), but pure SGD cannot cope: the gradient noise, multiplied by such a long step, makes it bounce and then blow up. Your mini-batch (B = 8) sits in between.',
    },
    params: { batch: 8, lr: 0.6, shuffle: 0 },
    baseline: { full: 'converged', mini: 'noisy', single: 'diverged' },
    prompts: [
      {
        text: { it: 'Porta B a 1 con η = 0.6.', en: 'Set B to 1 with η = 0.6.' },
        apply: { batch: 1 },
        explanation: {
          it: 'Un singolo esempio con x = 1 ha una curvatura propria 2(x² + 1) = 4, quindi η·4 = 2.4 supera il limite 2 della lezione 2.2: sul suo gradiente quel passo scavalca il minimo di più di quanto lo avvicina. Nel gradiente medio le correzioni si compensano (curvatura 2, limite η < 1), in un solo esempio no. Il percorso esce dal grafico.',
          en: 'A single example with x = 1 has its own curvature 2(x² + 1) = 4, so η·4 = 2.4 exceeds the limit 2 of lesson 2.2: on its own gradient that step overshoots the minimum by more than it approaches it. In the average gradient the corrections compensate (curvature 2, limit η < 1), in a single example they do not. The path leaves the chart.',
        },
        expect: { outcome: 'diverged' },
      },
      {
        text: { it: 'Tieni B = 1 e abbassa η a 0.1.', en: 'Keep B = 1 and lower η to 0.1.' },
        apply: { batch: 1, lr: 0.1 },
        explanation: {
          it: 'Con η = 0.1 il passo di un singolo esempio con x = 1 vale 0.1·4 = 0.4 < 2: niente più esplosione. Resta il rumore: il punto gira attorno al minimo, e a questa distanza di sicurezza serve poi far decadere η per stringere il giro.',
          en: 'With η = 0.1 the step on a single example with x = 1 is 0.1·4 = 0.4 < 2: no more blow-up. The noise remains: the point circles the minimum, and at this safe distance η must then be decayed to tighten the circle.',
        },
        expect: { outcome: 'noisy' },
      },
      {
        text: { it: 'Con η = 0.6, porta B a 32.', en: 'With η = 0.6, set B to 32.' },
        apply: { batch: 32 },
        explanation: {
          it: 'La curvatura media di 32 esempi è vicina a quella del dataset (circa 2), per cui il passo 0.6 non fa esplodere nulla. Il rumore però resta alto, con ℒ − ℒ* attorno a 0.1–0.25, perché η è alto.',
          en: 'The average curvature of 32 examples is close to that of the dataset (about 2), so the step 0.6 blows nothing up. The noise stays high though, with ℒ − ℒ* around 0.1–0.25, because η is high.',
        },
        expect: { outcome: 'noisy' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): SgdScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
