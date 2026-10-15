import { DEGREE, N, NEIGHBORS, hopDistances } from './data';

/** Easy scenario: message passing on the karate club, one round at a time. */
export type Agg = 'sum' | 'mean' | 'max';
export const AGGS: readonly Agg[] = ['sum', 'mean', 'max'];

export const MAX_ROUNDS = 6;

export interface PassParams {
  /** Node that starts with the signal 1 (every other node starts with 0). */
  source: number;
  /** Node whose value and receptive field are read. */
  observed: number;
  agg: Agg;
  selfLoop: boolean;
  /** Round shown, 0..MAX_ROUNDS. */
  round: number;
}

/** One round: every node combines the values of its neighbours (and its own, with a self-loop). */
export function propagate(values: readonly number[], agg: Agg, selfLoop: boolean): number[] {
  return values.map((own, i) => {
    const gathered = NEIGHBORS[i].map((j) => values[j]);
    if (selfLoop) gathered.push(own);
    if (gathered.length === 0) return 0;
    if (agg === 'max') return Math.max(...gathered);
    const total = gathered.reduce((a, b) => a + b, 0);
    return agg === 'sum' ? total : total / gathered.length;
  });
}

/** Snapshots h⁽⁰⁾ … h⁽ʳ⁾ of the signal that starts as one-hot on `source`. */
export function runRounds(source: number, agg: Agg, selfLoop: boolean, rounds: number = MAX_ROUNDS): number[][] {
  const snapshots: number[][] = [Array.from({ length: N }, (_, i) => (i === source ? 1 : 0))];
  for (let r = 1; r <= rounds; r++) snapshots.push(propagate(snapshots[r - 1], agg, selfLoop));
  return snapshots;
}

export interface PassState {
  values: number[];
  maxValue: number;
  /** Nodes holding a non-zero value. */
  reached: number;
  /** Nodes within `round` hops of the observed node: its receptive field after `round` layers. */
  field: boolean[];
  fieldSize: number;
  /** Value at the observed node. */
  observedValue: number;
  /** Hop distance from the signal node to the observed one. */
  distance: number;
}

const TINY = 1e-12;

export function passState(params: PassParams): PassState {
  const snapshots = runRounds(params.source, params.agg, params.selfLoop, params.round);
  const values = snapshots[params.round];
  const dist = hopDistances(params.observed);
  const field = dist.map((d) => d <= params.round);
  return {
    values,
    maxValue: Math.max(...values),
    reached: values.filter((v) => v > TINY).length,
    field,
    fieldSize: field.filter(Boolean).length,
    observedValue: values[params.observed],
    distance: hopDistances(params.source)[params.observed],
  };
}

export const degreeOf = (node: number): number => DEGREE[node];
