import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { ObjectiveId, Outcome, Vec2 } from './model';

export interface GdParams {
  objective: ObjectiveId;
  lr: number;
  start: Vec2;
}

export interface GdPrompt extends GuidedPromptData<GdParams> {
  /** What running the prompt must produce; checked by scenarios.test.ts. */
  expect: { outcome: Outcome; end?: Vec2 };
}

export type GdScenario = ScenarioData<GdParams, GdPrompt>;

export const LR_RANGE = { min: 0.001, max: 2 } as const;

export const scenarios: GdScenario[] = [
  {
    id: 'easy',
    title: { it: 'La ciotola', en: 'The bowl' },
    description: {
      it: 'f(x, y) = x² + y²: una sola valle rotonda. Il gradiente punta sempre via dal centro, quindi il passo, che va in direzione opposta, porta verso il centro.',
      en: 'f(x, y) = x² + y²: a single round valley. The gradient always points away from the center, so the step, which goes the opposite way, leads toward it.',
    },
    params: { objective: 'bowl', lr: 0.1, start: [1.6, 1.2] },
    prompts: [
      {
        text: {
          it: 'Abbassa il learning rate a 0.01: quanti passi servono adesso?',
          en: 'Lower the learning rate to 0.01: how many steps does it take now?',
        },
        apply: { lr: 0.01 },
        explanation: {
          it: 'Ogni passo moltiplica la distanza dal minimo per 1 − 2η = 0.98. Dopo 500 passi il punto sta ancora scendendo: un η troppo piccolo è sicuro ma lentissimo.',
          en: 'Each step multiplies the distance from the minimum by 1 − 2η = 0.98. After 500 steps the point is still descending: a learning rate that is too small is safe but very slow.',
        },
        expect: { outcome: 'slow' },
      },
      {
        text: {
          it: 'Imposta il learning rate a 0.5: quanti passi servono?',
          en: 'Set the learning rate to 0.5: how many steps does it take?',
        },
        apply: { lr: 0.5 },
        explanation: {
          it: 'Il fattore 1 − 2η vale 0: il primo passo porta (x, y) esattamente in (0, 0), il minimo. Per questa funzione η = 1/λ = 0.5 è il passo perfetto, ma in generale non conosci λ.',
          en: 'The factor 1 − 2η equals 0: the first step lands (x, y) exactly on (0, 0), the minimum. For this function η = 1/λ = 0.5 is the perfect step, but in general you do not know λ.',
        },
        expect: { outcome: 'converged', end: [0, 0] },
      },
      {
        text: {
          it: 'Porta il learning rate esattamente a 1.0.',
          en: 'Set the learning rate to exactly 1.0.',
        },
        apply: { lr: 1.0 },
        explanation: {
          it: 'Il fattore 1 − 2η vale −1: a ogni passo (x, y) diventa (−x, −y). Il punto rimbalza all’infinito tra due posizioni simmetriche senza mai avvicinarsi.',
          en: 'The factor 1 − 2η equals −1: every step sends (x, y) to (−x, −y). The point bounces forever between two symmetric positions and never gets closer.',
        },
        expect: { outcome: 'oscillating' },
      },
      {
        text: {
          it: 'Ora prova 1.05, appena sopra il limite.',
          en: 'Now try 1.05, just above the limit.',
        },
        apply: { lr: 1.05 },
        explanation: {
          it: 'Il fattore diventa −1.1: la distanza cresce del 10% a ogni passo e la loss esplode. Per x² + y² serve η < 2/λ = 2/2 = 1.',
          en: 'The factor becomes −1.1: the distance grows by 10% per step and the loss blows up. For x² + y² we need η < 2/λ = 2/2 = 1.',
        },
        expect: { outcome: 'diverged' },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La valle allungata', en: 'The elongated valley' },
    description: {
      it: 'f(x, y) = x² + 10y²: la valle è 10 volte più ripida lungo y che lungo x. Un solo η deve funzionare in entrambe le direzioni.',
      en: 'f(x, y) = x² + 10y²: the valley is 10 times steeper along y than along x. A single η has to work in both directions.',
    },
    params: { objective: 'valley', lr: 0.05, start: [1.8, 0.8] },
    prompts: [
      {
        text: { it: 'Aumenta η a 0.09.', en: 'Raise η to 0.09.' },
        apply: { lr: 0.09 },
        explanation: {
          it: 'Lungo y il fattore è 1 − 20η = −0.8: zig-zag tra le pareti, ma ogni rimbalzo è più piccolo del precedente. Lungo x si scende più in fretta: 77 passi invece di 144.',
          en: 'Along y the factor is 1 − 20η = −0.8: it zig-zags between the walls, but each bounce is smaller than the last. Along x it descends faster: 77 steps instead of 144.',
        },
        expect: { outcome: 'converged' },
      },
      {
        text: { it: 'Prova η = 0.1.', en: 'Try η = 0.1.' },
        apply: { lr: 0.1 },
        explanation: {
          it: 'Lungo y il fattore vale −1: y rimbalza tra +0.8 e −0.8 mentre x arriva a 0. La direzione più ripida impone il limite η < 2/20 = 0.1.',
          en: 'Along y the factor is −1: y bounces between +0.8 and −0.8 while x reaches 0. The steepest direction sets the limit η < 2/20 = 0.1.',
        },
        expect: { outcome: 'oscillating' },
      },
      {
        text: { it: 'E con η = 0.11?', en: 'And with η = 0.11?' },
        apply: { lr: 0.11 },
        explanation: {
          it: 'Il fattore lungo y è −1.2: esplode, anche se per x andrebbe benissimo. È il cattivo condizionamento: il rapporto tra le curvature (10) limita la velocità.',
          en: 'The factor along y is −1.2: it explodes even though x would be fine. This is ill-conditioning: the ratio of the curvatures (10) limits the speed.',
        },
        expect: { outcome: 'diverged' },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Due valli e un passo di montagna', en: 'Two valleys and a mountain pass' },
    description: {
      it: 'f(x, y) = (x² − 1)² + y²: due minimi in (±1, 0) e un punto di sella in (0, 0). Dove si arriva dipende da dove si parte.',
      en: 'f(x, y) = (x² − 1)² + y²: two minima at (±1, 0) and a saddle point at (0, 0). Where you end up depends on where you start.',
    },
    params: { objective: 'twoWells', lr: 0.05, start: [0.1, 1.5] },
    prompts: [
      {
        text: {
          it: 'Sposta il punto di partenza a x = −0.1.',
          en: 'Move the starting point to x = −0.1.',
        },
        apply: { start: [-0.1, 1.5] },
        explanation: {
          it: 'Bastano 0.2 di spostamento per finire nell’altra valle: la discesa del gradiente è locale, vede solo la pendenza sotto i piedi.',
          en: 'A shift of 0.2 is enough to land in the other valley: gradient descent is local, it only sees the slope under its feet.',
        },
        expect: { outcome: 'converged', end: [-1, 0] },
      },
      {
        text: {
          it: 'Parti esattamente da x = 0.',
          en: 'Start exactly at x = 0.',
        },
        apply: { start: [0, 1.5] },
        explanation: {
          it: 'Su x = 0 la derivata in x è sempre 0: il punto scivola solo lungo y e si ferma nella sella. Il gradiente è nullo ma non è un minimo; basta una minima perturbazione (o il rumore dell’SGD) per farlo uscire.',
          en: 'On x = 0 the derivative in x is always 0: the point slides along y only and stops at the saddle. The gradient is zero, but it is not a minimum; any tiny perturbation (or noise, like SGD’s) gets it out.',
        },
        expect: { outcome: 'converged', end: [0, 0] },
      },
      {
        text: {
          it: 'Riparti da x = 0.1 con η = 0.3.',
          en: 'Restart from x = 0.1 with η = 0.3.',
        },
        apply: { start: [0.1, 1.5], lr: 0.3 },
        explanation: {
          it: 'Vicino ai minimi la curvatura lungo x è f″ = 12x² − 4 = 8, quindi serve η < 2/8 = 0.25. Con 0.3 il punto non si assesta mai e salta tra x ≈ 0.73 e x ≈ 1.14.',
          en: 'Near the minima the curvature along x is f″ = 12x² − 4 = 8, so we need η < 2/8 = 0.25. With 0.3 the point never settles and keeps jumping between x ≈ 0.73 and x ≈ 1.14.',
        },
        expect: { outcome: 'oscillating' },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): GdScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
