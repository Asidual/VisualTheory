/**
 * What the two views show for a given set of parameters. The Lab, the tests of the guided examples and the numbers quoted
 * in the lesson all go through these functions, so they can never disagree.
 */
import { makeCopy, type AugmentSettings, type Copy } from './augment';
import { trackEarlyStopping, trainRun, type Run, type Tracking } from './early';
import { COPIES_SHOWN, type LabParams } from './scenarios';
import { tally, verdictOf, type Tally, type Verdict } from './validity';

export function augmentSettings(p: LabParams): AugmentSettings {
  return {
    rotation: p.rotation,
    shift: p.shift,
    scale: p.scale / 100,
    flip: p.flip,
    halfTurn: p.halfTurn,
    noise: p.noise,
    cutout: p.cutout,
  };
}

export interface ShownCopy extends Copy {
  verdict: Verdict;
}

export interface Gallery {
  /** Label of the picture. */
  digit: number;
  copies: ShownCopy[];
  tally: Tally;
}

/** The COPIES_SHOWN copies of picture `p.picture` for draw `p.seed`, each with the verdict of the rules. */
export function gallery(pictures: readonly Float64Array[], pictureLabels: readonly number[], p: LabParams): Gallery {
  const index = Math.min(pictures.length - 1, Math.max(0, p.picture));
  const digit = pictureLabels[index];
  const settings = augmentSettings(p);
  const copies = Array.from({ length: COPIES_SHOWN }, (_, i) => {
    const copy = makeCopy(pictures[index], settings, p.seed, i);
    return { ...copy, verdict: verdictOf(digit, copy.transform, copy.inkKept) };
  });
  return { digit, copies, tally: tally(copies.map((c) => c.verdict)) };
}

export type AugBadge = 'all' | 'some' | 'most';

/** The badge of the gallery: every copy valid, some invalid, or a strict majority invalid (swapped or lost). */
export function augBadge(t: Tally): AugBadge {
  const bad = t.swap + t.lost;
  return bad === 0 ? 'all' : bad > COPIES_SHOWN / 2 ? 'most' : 'some';
}

export interface EarlyResult {
  run: Run;
  tracking: Tracking;
}

const runCache = new Map<string, Run>();

/** The training run of the early-stopping view (memoized: patience and min_delta do not change it). */
export function runFor(data: { n: number; seed: number }, p: Pick<LabParams, 'sigma' | 'copies' | 'eta'>): Run {
  const key = `${data.n}|${data.seed}|${p.sigma}|${p.copies}|${p.eta}`;
  let run = runCache.get(key);
  if (!run) {
    run = trainRun({ n: data.n, dataSeed: data.seed, sigma: p.sigma, copies: p.copies, eta: p.eta });
    if (runCache.size > 64) runCache.clear();
    runCache.set(key, run);
  }
  return run;
}

/** The run and its early-stopping outcome. */
export function earlyResult(data: { n: number; seed: number }, p: LabParams): EarlyResult {
  const run = runFor(data, p);
  return { run, tracking: trackEarlyStopping(run.valLoss, p.patience, p.minDelta) };
}
