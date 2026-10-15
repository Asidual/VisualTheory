import { useEffect, useState } from 'react';
import type { MnistData } from '../mnist-live/data';
import { ATTACKS, CURVE_EPS, survives, type AttackKind, type Network, type Sample } from './model';

/** Number of correct samples per attack and per ε of CURVE_EPS; null while that point is still being computed. */
export type CurveCounts = Record<AttackKind, (number | null)[]>;

interface Progress {
  /** counts[kind][epsIndex] so far. */
  counts: Record<AttackKind, number[]>;
  /** Index of the next job; a job is one (attack, ε, sample) triple. */
  next: number;
}

const cache = new WeakMap<Network, Progress>();
const WORK_MS = 10;

const emptyCounts = (): Record<AttackKind, number[]> => ({ random: CURVE_EPS.map(() => 0), fgsm: CURVE_EPS.map(() => 0), pgd: CURVE_EPS.map(() => 0) });

/** (attack, ε index, sample index) of job number `job`: attacks in order, then ε, then samples. */
export function jobAt(job: number, samples: number): { kind: AttackKind; epsIndex: number; sample: number } {
  const perAttack = CURVE_EPS.length * samples;
  return { kind: ATTACKS[Math.floor(job / perAttack)], epsIndex: Math.floor((job % perAttack) / samples), sample: job % samples };
}

export const totalJobs = (samples: number): number => ATTACKS.length * CURVE_EPS.length * samples;

function view(progress: Progress, samples: number): CurveCounts {
  const out = {} as CurveCounts;
  ATTACKS.forEach((kind, a) => {
    out[kind] = CURVE_EPS.map((_, e) => (progress.next >= (a * CURVE_EPS.length + e + 1) * samples ? progress.counts[kind][e] : null));
  });
  return out;
}

/**
 * Accuracy of the network on the samples under random noise, FGSM and PGD at every ε of CURVE_EPS, computed in the
 * browser in small slices (about 10 ms each, so the page stays responsive) and kept between renders. `enabled` starts
 * the computation; the result is partial until `done === total`.
 */
export function useCurve(data: MnistData | null, enabled: boolean): { counts: CurveCounts; done: number; total: number } {
  const [, setTick] = useState(0);
  const network = data?.network ?? null;
  const samples: readonly Sample[] = data?.samples ?? [];

  useEffect(() => {
    if (!enabled || !network || samples.length === 0) return;
    let progress = cache.get(network);
    if (!progress) {
      progress = { counts: emptyCounts(), next: 0 };
      cache.set(network, progress);
    }
    const state = progress;
    const total = totalJobs(samples.length);
    if (state.next >= total) return;
    let timer = 0;
    const slice = () => {
      const start = performance.now();
      while (state.next < total && performance.now() - start < WORK_MS) {
        const { kind, epsIndex, sample } = jobAt(state.next, samples.length);
        if (survives(network, samples[sample], sample, kind, CURVE_EPS[epsIndex])) state.counts[kind][epsIndex] += 1;
        state.next += 1;
      }
      setTick((t) => t + 1);
      if (state.next < total) timer = window.setTimeout(slice, 0);
    };
    timer = window.setTimeout(slice, 0);
    return () => window.clearTimeout(timer);
  }, [enabled, network, samples.length]);

  const progress = network ? cache.get(network) : undefined;
  const total = totalJobs(samples.length);
  if (!network || !progress) {
    const nothing = { random: CURVE_EPS.map(() => null), fgsm: CURVE_EPS.map(() => null), pgd: CURVE_EPS.map(() => null) } as CurveCounts;
    return { counts: nothing, done: 0, total };
  }
  return { counts: view(progress, samples.length), done: progress.next, total };
}
