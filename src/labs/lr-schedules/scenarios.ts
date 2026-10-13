import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { CompareMode, Outcome, Problem, ScheduleParams } from './model';

export interface LrParams extends ScheduleParams {
  compare: CompareMode;
}

export interface LrPrompt extends GuidedPromptData<LrParams> {
  /** What the run must produce (for every noise seed offered by the lab); checked by scenarios.test.ts. */
  expect: {
    outcome?: Outcome;
    /**
     * Final loss relative to a reference run on the same noise: `lower` means at least `factor` times lower,
     * `higher` at least `factor` times higher. The reference is the comparison curve of the lab or the scenario's own starting schedule.
     */
    final?: { relation: 'lower' | 'higher'; factor: number; than: 'compare' | 'scenarioStart' };
  };
}

export interface LrScenario extends ScenarioData<LrParams, LrPrompt> {
  /** The toy problem is part of the scenario: the learner does not edit it. */
  problem: Problem;
}

/** Ranges of the sliders. */
export const RANGES = {
  etaMax: { min: 0.01, max: 3 },
  warmup: { min: 0, max: 60 },
  gamma: { min: 0.1, max: 0.95 },
  interval: { min: 2, max: 100 },
} as const;

/** Noise draws offered by the "new noise" button. Every prompt outcome holds for each of them. */
export const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const plain: Problem = { a: 0.1, b: 0, theta0: 6, sigma: 0.5 };
const sharpStart: Problem = { a: 0.1, b: 0.1, theta0: 6, sigma: 0.5 };

const common = { etaMax: 1, warmup: 0, gamma: 0.5, interval: 40, etaMin: 0 } as const;

export const scenarios: LrScenario[] = [
  {
    id: 'easy',
    title: { it: 'Il fondo rumoroso', en: 'The noise floor' },
    description: {
      it: 'Dieci parametri con loss ½·0.1·θ² ciascuno e gradienti disturbati da rumore. Con η costante la loss scende veloce ma si ferma a un fondo rumoroso; con un decadimento a gradini il fondo si abbassa.',
      en: 'Ten parameters with loss ½·0.1·θ² each and noisy gradients. With a constant η the loss drops fast but stops at a noise floor; with step decay the floor goes down.',
    },
    problem: plain,
    params: { ...common, kind: 'step', compare: 'constant' },
    prompts: [
      {
        text: {
          it: 'Spegni il decadimento: scegli lo schedule Costante.',
          en: 'Switch the decay off: choose the Constant schedule.',
        },
        apply: { kind: 'constant' },
        explanation: {
          it: 'Con η costante la loss arriva presto a un fondo e ci resta: in media η·σ²/(2(2 − η·a)) = 1·0.25/(2·1.9) ≈ 0.066. Il rumore del gradiente spinge i parametri a ogni passo e un passo grande non lo smorza.',
          en: 'With a constant η the loss soon reaches a floor and stays there: on average η·σ²/(2(2 − η·a)) = 1·0.25/(2·1.9) ≈ 0.066. The gradient noise kicks the parameters at every step and a large step does not damp it.',
        },
        expect: { outcome: 'noisy', final: { relation: 'higher', factor: 3, than: 'scenarioStart' } },
      },
      {
        text: {
          it: 'Prova un η costante piccolo: Costante con η = 0.1.',
          en: 'Try a small constant η: Constant with η = 0.1.',
        },
        apply: { kind: 'constant', etaMax: 0.1 },
        explanation: {
          it: 'Il fondo scende a circa 0.006, ma in 200 passi i parametri non fanno abbastanza strada: l’area sotto lo schedule è 0.1·200 = 20, quindi la parte deterministica della loss si moltiplica solo per e^(−2·0.1·20) ≈ 0.018. Restano circa 0.03: troppo lento.',
          en: 'The floor drops to about 0.006, but in 200 steps the parameters do not travel far enough: the area under the schedule is 0.1·200 = 20, so the deterministic part of the loss is only multiplied by e^(−2·0.1·20) ≈ 0.018. About 0.03 is left: too slow.',
        },
        expect: { outcome: 'noisy', final: { relation: 'higher', factor: 2, than: 'scenarioStart' } },
      },
      {
        text: {
          it: 'Torna al decadimento a gradini, ma fai scendere η ogni 3 passi invece che ogni 40.',
          en: 'Back to step decay, but drop η every 3 steps instead of every 40.',
        },
        apply: { interval: 3 },
        explanation: {
          it: 'Dopo pochi passi η è già minuscolo e i parametri si fermano a metà strada: l’area totale sotto lo schedule è 3·(1 + ½ + ¼ + …) = 6, quindi la loss si moltiplica solo per e^(−2·0.1·6) ≈ 0.30 (da 1.8 a circa 0.5). Decadere troppo presto equivale a un learning rate troppo piccolo.',
          en: 'After a few steps η is already tiny and the parameters stop halfway: the total area under the schedule is 3·(1 + ½ + ¼ + …) = 6, so the loss is only multiplied by e^(−2·0.1·6) ≈ 0.30 (from 1.8 to about 0.5). Decaying too early is the same as using a learning rate that is too small.',
        },
        expect: { outcome: 'noisy', final: { relation: 'higher', factor: 10, than: 'scenarioStart' } },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'Il coseno', en: 'The cosine' },
    description: {
      it: 'Stesso problema, ma ora lo schedule è un coseno che porta η da 1 a 0 in 200 passi. Non ci sono istanti di caduta da scegliere: confrontalo con η costante e con un solo gradino.',
      en: 'Same problem, but now the schedule is a cosine taking η from 1 to 0 in 200 steps. There are no drop times to choose: compare it with a constant η and with a single step.',
    },
    problem: plain,
    params: { ...common, kind: 'cosine', compare: 'constant' },
    prompts: [
      {
        text: {
          it: 'Raddoppia il picco: ηₘₐₓ = 2.',
          en: 'Double the peak: ηₘₐₓ = 2.',
        },
        apply: { etaMax: 2 },
        explanation: {
          it: 'Con η costante = 2 il fondo sale a circa 0.14 (η·σ²/(2(2 − η·a)) = 0.5/3.6). Il coseno parte con lo stesso passo grande, che porta in fretta i parametri vicino al minimo, e poi lo riduce fino a 0: la loss finale è molto più bassa.',
          en: 'With a constant η = 2 the floor rises to about 0.14 (η·σ²/(2(2 − η·a)) = 0.5/3.6). The cosine starts with the same large step, which quickly brings the parameters near the minimum, and then shrinks it to 0: the final loss is much lower.',
        },
        expect: { final: { relation: 'lower', factor: 5, than: 'compare' } },
      },
      {
        text: {
          it: 'Sostituisci il coseno con un solo gradino: scegli A gradini con γ = 0.5 e un gradino ogni 100 passi.',
          en: 'Replace the cosine with a single step: choose Step with γ = 0.5 and a drop every 100 steps.',
        },
        apply: { kind: 'step', gamma: 0.5, interval: 100 },
        explanation: {
          it: 'Dopo il gradino η resta fermo a 0.5 per tutta la seconda metà, e il suo fondo (tipicamente 0.02 o più) è più alto di quello del coseno, che continua a scendere fino all’ultimo passo.',
          en: 'After the drop η stays at 0.5 for the whole second half, and its floor (typically 0.02 or more) is higher than the cosine’s, which keeps going down to the last step.',
        },
        expect: { final: { relation: 'higher', factor: 1.3, than: 'scenarioStart' } },
      },
      {
        text: {
          it: 'Prova il decadimento esponenziale: ×0.5 ogni 40 passi.',
          en: 'Try exponential decay: ×0.5 every 40 steps.',
        },
        apply: { kind: 'exponential', gamma: 0.5, interval: 40 },
        explanation: {
          it: 'Una curva liscia e senza gradini, come il coseno, e si arriva in una zona simile: sotto 0.015. Cambiano la forma e il numero di manopole da regolare (γ e S contro nessuna), non il principio: η grande all’inizio, piccolo alla fine.',
          en: 'A smooth curve with no steps, like the cosine, and it ends in a similar region: below 0.015. What changes is the shape and the number of knobs (γ and S against none), not the principle: large η at the start, small at the end.',
        },
        expect: { outcome: 'converged' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il warmup', en: 'The warmup' },
    description: {
      it: 'Qui la loss, ½·0.1·θ² + ¼·0.1·θ⁴, è molto più ripida lontano dal minimo, come all’inizio di un vero addestramento. Il picco ηₘₐₓ = 1 è sicuro vicino al minimo, ma al primo passo è troppo grande.',
      en: 'Here the loss, ½·0.1·θ² + ¼·0.1·θ⁴, is much steeper far from the minimum, like at the start of a real training run. The peak ηₘₐₓ = 1 is safe near the minimum, but at the first step it is too large.',
    },
    problem: sharpStart,
    params: { ...common, kind: 'cosine', compare: 'noWarmup' },
    prompts: [
      {
        text: {
          it: 'Aggiungi un warmup di 20 passi.',
          en: 'Add a warmup of 20 steps.',
        },
        apply: { warmup: 20 },
        explanation: {
          it: 'All’inizio la curvatura è 0.1 + 3·0.1·6² = 10.9 e il passo è stabile solo per η < 2/10.9 ≈ 0.18. Con il warmup η parte da 0.05 e sale piano: nel frattempo i parametri scendono in una zona più piatta (curvatura 0.1, limite 2/0.1 = 20), dove η = 1 non dà più problemi.',
          en: 'At the start the curvature is 0.1 + 3·0.1·6² = 10.9 and a step is stable only for η < 2/10.9 ≈ 0.18. With the warmup η starts at 0.05 and rises slowly: meanwhile the parameters move into a flatter region (curvature 0.1, limit 2/0.1 = 20), where η = 1 is no longer a problem.',
        },
        expect: { outcome: 'converged', final: { relation: 'lower', factor: 1e3, than: 'compare' } },
      },
      {
        text: {
          it: 'Accorcia il warmup a 2 passi.',
          en: 'Shorten the warmup to 2 steps.',
        },
        apply: { warmup: 2 },
        explanation: {
          it: 'Con W = 2 il secondo passo usa già η = 1, ma |θ| è sceso solo da 6 a circa 5.1: là la curvatura è ancora 0.1 + 3·0.1·5.1² ≈ 7.9, il limite è 2/7.9 ≈ 0.25 e il passo lo supera di quattro volte. Il warmup deve durare abbastanza perché i parametri escano dalla zona ripida prima che η cresca (qui bastano 3 passi, ma in una rete vera servono centinaia o migliaia).',
          en: 'With W = 2 the second step already uses η = 1, but |θ| has only fallen from 6 to about 5.1: there the curvature is still 0.1 + 3·0.1·5.1² ≈ 7.9, the limit is 2/7.9 ≈ 0.25 and the step exceeds it four times over. The warmup must last long enough for the parameters to leave the steep region before η grows (here 3 steps are enough, but in a real network it takes hundreds or thousands).',
        },
        expect: { outcome: 'diverged' },
      },
      {
        text: {
          it: 'Tieni il warmup di 20 passi ma togli il decadimento: scegli Costante.',
          en: 'Keep the 20-step warmup but remove the decay: choose Constant.',
        },
        apply: { warmup: 20, kind: 'constant' },
        explanation: {
          it: 'Il warmup evita l’esplosione iniziale, ma non abbassa il fondo rumoroso: dopo i primi passi η resta 1 e la loss si ferma intorno a 0.05. Il warmup e il decadimento risolvono problemi diversi e di solito si usano insieme.',
          en: 'The warmup avoids the initial explosion, but it does not lower the noise floor: after the first steps η stays at 1 and the loss stops around 0.05. Warmup and decay solve different problems and are usually used together.',
        },
        expect: { outcome: 'noisy' },
      },
      {
        text: {
          it: 'Con il warmup di 20 passi, alza il picco a ηₘₐₓ = 2.',
          en: 'With the 20-step warmup, raise the peak to ηₘₐₓ = 2.',
        },
        apply: { warmup: 20, etaMax: 2 },
        explanation: {
          it: 'Il warmup non è magico: quando η arriva a valori alti il rumore può ancora spingere un parametro nella zona ripida (θ oltre circa 3 con η = 2) e il passo successivo lo lancia lontano. Un picco troppo alto va ridotto, non solo «scaldato».',
          en: 'Warmup is not magic: when η gets high, noise can still push a parameter into the steep region (θ beyond about 3 with η = 2) and the next step throws it far away. A peak that is too high must be lowered, not just “warmed up”.',
        },
        expect: { outcome: 'diverged' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): LrScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
