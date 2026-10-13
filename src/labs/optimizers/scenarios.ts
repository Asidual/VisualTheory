import type { GuidedPromptData, ScenarioData, ScenarioId } from '../types';
import type { Hyper, OptimizerId, SurfaceId, Vec2 } from './model';
import { optimizerIds } from './model';

export interface RaceParams extends Hyper {
  surface: SurfaceId;
  start: Vec2;
  /** Budget of steps of the race. */
  steps: number;
  /** Racers shown on the chart (the status and the readout only look at these). */
  enabled: readonly OptimizerId[];
}

/** What running a prompt must produce; checked by scenarios.test.ts. */
export interface RaceExpect {
  /** Must reach the minimum within the budget. */
  reached?: OptimizerId[];
  /** Must NOT reach it within the budget. */
  notReached?: OptimizerId[];
  /** Must be stopped for divergence. */
  diverged?: OptimizerId[];
  /** The first to arrive (alone). */
  winner?: OptimizerId;
  /** Same trajectory, step by step. */
  identical?: [OptimizerId, OptimizerId][];
  /** [a, b]: a arrives strictly before b (b may never arrive). */
  earlier?: [OptimizerId, OptimizerId][];
  /** Nobody arrives. */
  nobody?: boolean;
  /** Exact arrival steps quoted in the explanation. */
  at?: Partial<Record<OptimizerId, number>>;
}

export interface RacePrompt extends GuidedPromptData<RaceParams> {
  expect: RaceExpect;
}

export type RaceScenario = ScenarioData<RaceParams, RacePrompt>;

export const LR_RANGE = { min: 0.001, max: 0.5 } as const;
export const LR_ADAPTIVE_RANGE = { min: 0.002, max: 0.5 } as const;
export const BETA_RANGE = { min: 0, max: 0.99, step: 0.01 } as const;
export const BETA1_RANGE = { min: 0, max: 0.99, step: 0.01 } as const;
export const BETA2_RANGE = { min: 0.9, max: 0.999, step: 0.001 } as const;

const ALL: readonly OptimizerId[] = optimizerIds;

export const scenarios: RaceScenario[] = [
  {
    id: 'easy',
    title: { it: 'La valle allungata', en: 'The elongated valley' },
    description: {
      it: 'f(x, y) = ½(x² + 25y²): una valle ripida lungo y (curvatura 25) e piatta lungo x (curvatura 1). SGD deve tenere η piccolo per non rimbalzare tra le pareti, e così avanza piano sul fondo.',
      en: 'f(x, y) = ½(x² + 25y²): steep along y (curvature 25), flat along x (curvature 1). SGD has to keep η small so it does not bounce between the walls, and so it creeps along the floor.',
    },
    params: {
      surface: 'valley',
      start: [2, 0.8],
      steps: 100,
      lr: 0.05,
      lrAdaptive: 0.05,
      beta: 0.8,
      beta1: 0.9,
      beta2: 0.999,
      enabled: ALL,
    },
    // With these values: Nesterov 24, Momentum 40, SGD 75, Adam 87, RMSProp 96.
    prompts: [
      {
        text: {
          it: 'Spegni il momentum: porta β a 0.',
          en: 'Switch momentum off: set β to 0.',
        },
        apply: { beta: 0 },
        explanation: {
          it: 'Con β = 0 la velocità è solo l’ultimo gradiente: Momentum e Nesterov diventano SGD e le tre curve coincidono, tutte al traguardo al passo 75. Tutto il vantaggio veniva dal termine βv.',
          en: 'With β = 0 the velocity is just the latest gradient: Momentum and Nesterov turn into SGD and the three curves coincide, all at the finish line at step 75. The whole advantage came from the βv term.',
        },
        expect: {
          identical: [
            ['sgd', 'momentum'],
            ['sgd', 'nesterov'],
          ],
          reached: ['sgd', 'momentum', 'nesterov'],
          at: { sgd: 75, momentum: 75, nesterov: 75 },
        },
      },
      {
        text: {
          it: 'Porta η (SGD, Momentum, Nesterov) a 0.08.',
          en: 'Set η (SGD, Momentum, Nesterov) to 0.08.',
        },
        apply: { lr: 0.08 },
        explanation: {
          it: 'Il limite di SGD è 2/λmax = 2/25 = 0.08: lungo y il fattore è 1 − 25·0.08 = −1 e il punto rimbalza per sempre. Il momentum con β = 0.8 regge fino a 2(1+β)/25 = 0.144 e arriva al passo 42. Nesterov ha un limite più stretto, 2(1+β)/((1+2β)·25) ≈ 0.055, e con 0.08 diverge.',
          en: 'SGD’s limit is 2/λmax = 2/25 = 0.08: along y the factor is 1 − 25·0.08 = −1 and the point bounces forever. Momentum with β = 0.8 holds up to 2(1+β)/25 = 0.144 and arrives at step 42. Nesterov has a tighter limit, 2(1+β)/((1+2β)·25) ≈ 0.055, and at 0.08 it diverges.',
        },
        expect: { reached: ['momentum'], notReached: ['sgd', 'nesterov'], diverged: ['nesterov'], at: { momentum: 42 } },
      },
      {
        text: {
          it: 'Prova la coppia ottimale della teoria: η = 0.111 e β = 0.44.',
          en: 'Try the optimal pair from the theory: η = 0.111 and β = 0.44.',
        },
        apply: { lr: 0.111, beta: 0.44 },
        explanation: {
          it: 'Per curvature 1 e 25 la teoria dà η* = 4/(√1+√25)² = 1/9 e β* = ((5−1)/(5+1))² = 4/9: ogni direzione si contrae di √β* = 2/3 a passo. Momentum arriva al passo 22, mentre SGD e Nesterov, con questo η, sono oltre i loro limiti e divergono.',
          en: 'For curvatures 1 and 25 the theory gives η* = 4/(√1+√25)² = 1/9 and β* = ((5−1)/(5+1))² = 4/9: every direction shrinks by √β* = 2/3 per step. Momentum arrives at step 22, while SGD and Nesterov, at this η, are past their limits and diverge.',
        },
        expect: { winner: 'momentum', diverged: ['sgd', 'nesterov'], at: { momentum: 22 } },
      },
      {
        text: {
          it: 'Esagera con l’inerzia: β = 0.95.',
          en: 'Overdo the inertia: β = 0.95.',
        },
        apply: { beta: 0.95 },
        explanation: {
          it: 'Troppa inerzia: Momentum si lancia oltre il fondo e oscilla a lungo, e dopo 100 passi non è ancora al traguardo. Nesterov, che misura il gradiente nel punto dove l’inerzia lo sta portando, frena un po’ prima, ma ci mette comunque 73 passi: quasi quanto SGD (75). L’inerzia non è gratis.',
          en: 'Too much inertia: Momentum shoots past the floor and oscillates for a long time, and after 100 steps it is still not at the finish line. Nesterov, which measures the gradient where the inertia is taking it, brakes a bit earlier, but still takes 73 steps: almost as many as SGD (75). Inertia is not free.',
        },
        expect: { notReached: ['momentum'], reached: ['nesterov'], earlier: [['nesterov', 'sgd']], at: { nesterov: 73, sgd: 75 } },
      },
    ],
  },
  {
    id: 'medium',
    title: { it: 'La valle a banana', en: 'The banana valley' },
    description: {
      it: 'f(x, y) = (1−x)² + 10(y−x²)²: una versione di Rosenbrock. Il fondo valle è la parabola y = x², il minimo è in (1, 1). Le pareti sono ripide e il fondo quasi piatto, e la valle curva.',
      en: 'f(x, y) = (1−x)² + 10(y−x²)²: a version of Rosenbrock. The valley floor is the parabola y = x², the minimum is at (1, 1). The walls are steep, the floor almost flat, and the valley bends.',
    },
    params: {
      surface: 'banana',
      start: [-1, 1],
      steps: 200,
      lr: 0.006,
      lrAdaptive: 0.05,
      beta: 0.9,
      beta1: 0.9,
      beta2: 0.999,
      enabled: ALL,
    },
    // With these values: Nesterov 60, Momentum 81, Adam 107; SGD and RMSProp do not arrive.
    prompts: [
      {
        text: {
          it: 'Spegni il momentum: porta β a 0.',
          en: 'Switch momentum off: set β to 0.',
        },
        apply: { beta: 0 },
        explanation: {
          it: 'Senza inerzia Momentum e Nesterov tornano SGD: con questo η strisciano lungo il fondo e dopo 200 passi sono ancora lontani. Solo Adam, che adatta il passo a ogni coordinata, arriva (passo 107).',
          en: 'Without inertia Momentum and Nesterov are back to SGD: at this η they crawl along the floor and after 200 steps they are still far. Only Adam, which adapts the step to each coordinate, arrives (step 107).',
        },
        expect: {
          identical: [
            ['sgd', 'momentum'],
            ['sgd', 'nesterov'],
          ],
          reached: ['adam'],
          notReached: ['sgd', 'momentum', 'nesterov'],
          winner: 'adam',
          at: { adam: 107 },
        },
      },
      {
        text: {
          it: 'Alza η (SGD, Momentum, Nesterov) a 0.02.',
          en: 'Raise η (SGD, Momentum, Nesterov) to 0.02.',
        },
        apply: { lr: 0.02 },
        explanation: {
          it: 'Con un passo più grande SGD si avvicina ma non arriva, Momentum arriva al passo 83. Nesterov, con β = 0.9, ha il limite di stabilità più stretto e le pareti ripide lo fanno esplodere (passo 28).',
          en: 'With a larger step SGD gets closer but does not arrive, Momentum arrives at step 83. Nesterov, with β = 0.9, has the tighter stability limit and the steep walls blow it up (step 28).',
        },
        expect: { reached: ['momentum'], notReached: ['sgd', 'nesterov'], diverged: ['nesterov'], at: { momentum: 83 } },
      },
      {
        text: {
          it: 'Porta β1 di Adam a 0.',
          en: 'Set Adam’s β1 to 0.',
        },
        apply: { beta1: 0 },
        explanation: {
          it: 'Senza la media mobile del gradiente (β1 = 0) Adam diventa una variante di RMSProp: il suo passo ha sempre taglia ≈ η e sul fondo stretto della valle rimbalza da una parete all’altra, senza assestarsi entro 200 passi. È la media mobile a smorzare i rimbalzi.',
          en: 'Without the moving average of the gradient (β1 = 0) Adam becomes a variant of RMSProp: its step always has size ≈ η and on the narrow valley floor it bounces from wall to wall, without settling within 200 steps. The moving average is what damps the bounces.',
        },
        expect: { notReached: ['adam'] },
      },
      {
        text: {
          it: 'Alza η di RMSProp e Adam a 0.2.',
          en: 'Raise η of RMSProp and Adam to 0.2.',
        },
        apply: { lrAdaptive: 0.2 },
        explanation: {
          it: 'Adam, con la media del gradiente a smorzare i rimbalzi, accelera e arriva al passo 85 invece di 107. RMSProp non ha questa media: il suo passo ha sempre taglia ≈ η, e con η grande salta da una parete all’altra senza fermarsi.',
          en: 'Adam, with the gradient average smoothing the bounces, speeds up and arrives at step 85 instead of 107. RMSProp lacks that average: its step always has size ≈ η, and with a large η it jumps from wall to wall without settling.',
        },
        expect: { reached: ['adam'], notReached: ['rmsprop'], at: { adam: 85 } },
      },
    ],
  },
  {
    id: 'hard',
    title: { it: 'Il punto di sella', en: 'The saddle point' },
    description: {
      it: 'f(x, y) = ½x² + ¼y⁴ − ½y²: due minimi in (0, ±1) e una sella in (0, 0), che sale lungo x e scende lungo y. Si parte quasi esattamente sulla cresta (y₀ = 10⁻⁴): il gradiente lungo y è minuscolo.',
      en: 'f(x, y) = ½x² + ¼y⁴ − ½y²: two minima at (0, ±1) and a saddle at (0, 0), rising along x and falling along y. We start almost exactly on the ridge (y₀ = 10⁻⁴): the gradient along y is tiny.',
    },
    params: {
      surface: 'saddle',
      start: [1.2, 0.0001],
      steps: 120,
      lr: 0.05,
      lrAdaptive: 0.05,
      beta: 0.9,
      beta1: 0.9,
      beta2: 0.999,
      enabled: ALL,
    },
    // With these values: Adam 60, Nesterov 67, Momentum 99, RMSProp 110; SGD does not arrive within the budget (it needs 215 steps).
    prompts: [
      {
        text: {
          it: 'Spegni il momentum: porta β a 0.',
          en: 'Switch momentum off: set β to 0.',
        },
        apply: { beta: 0 },
        explanation: {
          it: 'Senza inerzia anche Momentum e Nesterov restano incollati alla sella come SGD: lungo y la distanza dalla sella cresce solo del 5% a passo (1 + η), e partendo da 10⁻⁴ ci vogliono 215 passi (SGD ne ha solo 120). RMSProp e Adam non dipendono da β e partono lo stesso.',
          en: 'Without inertia Momentum and Nesterov also stay glued to the saddle like SGD: along y the distance from the saddle grows only 5% per step (1 + η), and starting from 10⁻⁴ it takes 215 steps (SGD only has 120). RMSProp and Adam do not depend on β and take off anyway.',
        },
        expect: {
          identical: [
            ['sgd', 'momentum'],
            ['sgd', 'nesterov'],
          ],
          notReached: ['sgd', 'momentum', 'nesterov'],
          reached: ['rmsprop', 'adam'],
          at: { rmsprop: 110, adam: 60 },
        },
      },
      {
        text: {
          it: 'Quadruplica η (SGD, Momentum, Nesterov): 0.2.',
          en: 'Quadruple η (SGD, Momentum, Nesterov): 0.2.',
        },
        apply: { lr: 0.2 },
        explanation: {
          it: 'Con η = 0.2 la crescita lungo y è del 20% a passo: SGD lascia la sella e arriva al passo 56. Basta un passo più grande per scappare, ma sulla valle a banana lo stesso η avrebbe fatto esplodere SGD, Momentum e Nesterov: la sella premia il coraggio, le pareti ripide no.',
          en: 'With η = 0.2 the growth along y is 20% per step: SGD leaves the saddle and arrives at step 56. A larger step is enough to escape, but on the banana valley the same η would have blown up SGD, Momentum and Nesterov: the saddle rewards boldness, steep walls do not.',
        },
        expect: { reached: ['sgd', 'momentum', 'nesterov'], earlier: [['nesterov', 'sgd']], at: { sgd: 56, nesterov: 25 } },
      },
      {
        text: {
          it: 'Parti esattamente da y = 0.',
          en: 'Start exactly at y = 0.',
        },
        apply: { start: [1.2, 0] },
        explanation: {
          it: 'Su y = 0 il gradiente lungo y è esattamente 0 in ogni punto, e ogni ottimizzatore, anche Adam, vede 0: tutti scivolano lungo x fino alla sella e si fermano lì. L’inerzia e la normalizzazione amplificano una spinta, ma non la inventano. Serve rumore (lezione 2.4) o una piccola perturbazione.',
          en: 'On y = 0 the gradient along y is exactly 0 everywhere, and every optimizer, Adam included, sees 0: they all slide along x down to the saddle and stop there. Inertia and normalization amplify a push, but they do not invent one. You need noise (lesson 2.4) or a small perturbation.',
        },
        expect: { nobody: true },
      },
    ],
  },
];

export function getScenario(id: ScenarioId): RaceScenario {
  const found = scenarios.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown scenario: ${id}`);
  return found;
}
