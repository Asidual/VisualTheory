import { describe, expect, it } from 'vitest';
import { hopDistances } from './data';
import { MAX_ROUNDS, passState, propagate, runRounds } from './passing';

describe('propagate', () => {
  const ones = Array.from({ length: 34 }, () => 1);

  it('sum of all-ones counts the neighbours, plus one with a self-loop', () => {
    expect(propagate(ones, 'sum', false)[0]).toBe(16);
    expect(propagate(ones, 'sum', true)[0]).toBe(17);
    expect(propagate(ones, 'sum', false)[11]).toBe(1);
  });

  it('mean and max of all-ones are 1', () => {
    expect(propagate(ones, 'mean', true).every((v) => v === 1)).toBe(true);
    expect(propagate(ones, 'max', false).every((v) => v === 1)).toBe(true);
  });

  it('one-hot on node 0: one round gives 1 to the neighbours, and to node 0 only with the self-loop', () => {
    const start = runRounds(0, 'sum', true, 0)[0];
    const withLoop = propagate(start, 'sum', true);
    const without = propagate(start, 'sum', false);
    expect(withLoop[0]).toBe(1);
    expect(without[0]).toBe(0);
    expect(withLoop.filter((v) => v > 0)).toHaveLength(17);
    expect(without.filter((v) => v > 0)).toHaveLength(16);
  });

  it('mean divides by the number of values combined (neighbours + self)', () => {
    const start = runRounds(0, 'mean', true, 0)[0];
    const next = propagate(start, 'mean', true);
    expect(next[0]).toBeCloseTo(1 / 17, 12);
    expect(next[11]).toBeCloseTo(1 / 2, 12);
  });
});

describe('passState', () => {
  it('reaches the observed node exactly when the round reaches its distance (self-loop on)', () => {
    for (const [source, observed] of [[0, 33], [11, 33], [16, 0], [12, 29]] as const) {
      const d = hopDistances(source)[observed];
      for (let round = 0; round <= MAX_ROUNDS; round++) {
        const state = passState({ source, observed, agg: 'max', selfLoop: true, round });
        expect(state.observedValue > 0).toBe(round >= d);
      }
    }
  });

  it('the reached set equals the receptive field of the source (self-loop on)', () => {
    for (let round = 0; round <= 4; round++) {
      const state = passState({ source: 0, observed: 0, agg: 'sum', selfLoop: true, round });
      expect(state.reached).toBe(state.fieldSize);
    }
  });

  it('counts walks with the sum aggregation', () => {
    const state = passState({ source: 0, observed: 33, agg: 'sum', selfLoop: true, round: 2 });
    expect(state.observedValue).toBe(4);
    expect(state.reached).toBe(26);
  });
});
