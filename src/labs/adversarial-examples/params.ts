import { ranking, type Sample } from './model';
import type { TrainAttack } from './toy';

export type Toy = 'linear' | 'train';

/** Everything the learner can set; each scenario and each guided prompt is a (partial) set of these. */
export interface AdvParams {
  /** Id of the test digit attacked in the easy and medium scenarios (d0..d9, a1..a6). */
  sample: string;
  /** Size ε of the perturbation, on the pixel scale [0, 1]. */
  eps: number;
  /** Easy: random signs instead of the sign of the gradient. */
  noise: boolean;
  /** Medium: PGD step size α. */
  alpha: number;
  /** Medium: number of PGD steps K. */
  steps: number;
  /** Medium: targeted attack. */
  targeted: boolean;
  target: number;
  /** Hard: which toy is shown. */
  toy: Toy;
  /** Hard, linear toy: input dimension n and perturbation size. */
  dim: number;
  epsLinear: number;
  /** Hard, training toy: radius ε of the adversarial training and of the attack that measures robustness. */
  epsTrain: number;
  attack: TrainAttack;
  squares: boolean;
}

export const EPS_MAX = 0.3;
export const EPS_STEP = 0.01;
export const ALPHA_RANGE = { min: 0.005, max: 0.3 } as const;
export const STEPS_RANGE = { min: 1, max: 40 } as const;
export const EPS_TRAIN_MAX = 0.5;

export const defaultParams: AdvParams = {
  sample: 'd9',
  eps: 0.1,
  noise: false,
  alpha: 0.04,
  steps: 10,
  targeted: false,
  target: 8,
  toy: 'linear',
  dim: 784,
  epsLinear: 0.02,
  epsTrain: 0.3,
  attack: 'pgd',
  squares: true,
};

export const makeParams = (changes: Partial<AdvParams> = {}): AdvParams => ({ ...defaultParams, ...changes });

export const findSampleIndex = (samples: readonly Sample[], id: string): number => Math.max(0, samples.findIndex((s) => s.id === id));

/** The digit the network confuses a sample with: the most probable class that is not the label. */
export function rival(sample: Sample): number {
  return ranking(sample.probabilities).find((c) => c !== sample.label) ?? 0;
}
