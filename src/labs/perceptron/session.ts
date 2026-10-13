import { misclassified, trainStep, type Params, type Sample } from './model';

/** What the lab remembers about the training the learner is running. Pure data, so it can be tested. */
export interface Session {
  params: Params;
  /** Where the next scan for a misclassified sample starts. */
  cursor: number;
  /** Updates made since the weights were last set by hand. */
  updates: number;
  /** Sample used by the last update. */
  last: number | null;
  /** Earlier positions of the line, oldest first. */
  trail: Params[];
  /** True when automatic training gave up with errors left. */
  stuck: boolean;
}

export const TRAIL_MAX = 8;

export function freshSession(params: Params): Session {
  return { params, cursor: 0, updates: 0, last: null, trail: [], stuck: false };
}

/** One perceptron update, or null when every sample is already classified correctly. */
export function advance(s: Session, samples: readonly Sample[], eta: number): Session | null {
  const r = trainStep(s.params, samples, eta, s.cursor);
  if (r.updated === null) return null;
  return {
    params: r.params,
    cursor: r.cursor,
    updates: s.updates + 1,
    last: r.updated,
    trail: [...s.trail, s.params].slice(-TRAIL_MAX),
    stuck: false,
  };
}

/** Trains until nothing is misclassified or `limit` updates were made (then `stuck` tells which). */
export function runToEnd(s: Session, samples: readonly Sample[], eta: number, limit: number): Session {
  let current = s;
  while (current.updates < limit) {
    const next = advance(current, samples, eta);
    if (!next) break;
    current = next;
  }
  return { ...current, stuck: misclassified(current.params, samples).length > 0 };
}
