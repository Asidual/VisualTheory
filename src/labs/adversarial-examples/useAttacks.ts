import { useMemo } from 'react';
import type { MnistData } from '../mnist-live/data';
import {
  difference,
  evaluate,
  fgsm,
  lossGradient,
  noisy,
  noiseSeed,
  norms,
  pgd,
  randomSigns,
  sampleImage,
  type AttackStep,
  type Evaluation,
  type Norms,
  type PgdParams,
} from './model';
import { findSampleIndex, type AdvParams } from './params';

export type Outcome = 'robust' | 'fooled' | 'wrong';

/** What happened to a sample: recognized after the attack, fooled by it, or not recognized even before. */
export function outcomeOf(clean: Evaluation, adv: Evaluation, label: number, targeted?: { target: number }): Outcome {
  if (clean.prediction !== label) return 'wrong';
  if (targeted) return adv.prediction === targeted.target ? 'fooled' : 'robust';
  return adv.prediction === label ? 'robust' : 'fooled';
}

export interface Attacked {
  label: number;
  x: Float64Array;
  clean: Evaluation;
  adv: Evaluation;
  xAdv: Float64Array;
  /** x_adv − x (after clipping), 784 numbers. */
  delta: Float64Array;
  norms: Norms;
}

/** Easy scenario: FGSM (sign of the loss gradient) or random signs of the same size, on one test digit. */
export function useFgsm(data: MnistData | null, params: Pick<AdvParams, 'sample' | 'eps' | 'noise'>): Attacked | null {
  const index = data ? findSampleIndex(data.samples, params.sample) : -1;
  const sample = data && index >= 0 ? data.samples[index] : null;
  const network = data?.network ?? null;
  const x = useMemo(() => (sample ? sampleImage(sample) : null), [sample]);
  // the gradient depends on the digit only: moving ε does not recompute it
  const base = useMemo(() => (network && sample && x ? lossGradient(network, x, sample.label) : null), [network, sample, x]);
  const signs = useMemo(() => randomSigns(noiseSeed(index)), [index]);
  return useMemo(() => {
    if (!network || !sample || !x || !base) return null;
    const xAdv = params.noise ? noisy(x, signs, params.eps) : fgsm(x, base.grad, params.eps);
    return { label: sample.label, x, clean: base.evaluation, xAdv, adv: evaluate(network, xAdv, sample.label), delta: difference(xAdv, x), norms: norms(xAdv, x) };
  }, [network, sample, x, base, signs, params.noise, params.eps]);
}

export interface PgdRun extends Pick<Attacked, 'label' | 'x' | 'clean'> {
  steps: AttackStep[];
  pgd: PgdParams;
}

/** Medium scenario: the whole PGD run (K + 1 images), computed at once; the stepper only chooses which one to show. */
export function usePgd(data: MnistData | null, params: Pick<AdvParams, 'sample' | 'eps' | 'alpha' | 'steps' | 'targeted' | 'target'>): PgdRun | null {
  const index = data ? findSampleIndex(data.samples, params.sample) : -1;
  const sample = data && index >= 0 ? data.samples[index] : null;
  const network = data?.network ?? null;
  const x = useMemo(() => (sample ? sampleImage(sample) : null), [sample]);
  return useMemo(() => {
    if (!network || !sample || !x) return null;
    const settings: PgdParams = { eps: params.eps, alpha: params.alpha, steps: params.steps, targeted: params.targeted, target: params.target };
    const steps = pgd(network, x, sample.label, settings);
    // `clean` is the evaluation against the true label, whatever the attack optimizes
    return { label: sample.label, x, clean: evaluate(network, x, sample.label), steps, pgd: settings };
  }, [network, sample, x, params.eps, params.alpha, params.steps, params.targeted, params.target]);
}
