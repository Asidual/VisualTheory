import { describe, expect, it } from 'vitest';
import { datasets, accuracy, train } from './model';
import { TRAIL_MAX, advance, freshSession, runToEnd } from './session';

const zero = { w1: 0, w2: 0, b: 0 };

describe('session', () => {
  it('starts with no updates', () => {
    expect(freshSession(zero)).toEqual({ params: zero, cursor: 0, updates: 0, last: null, trail: [], stuck: false });
  });

  it('advance applies one perceptron update and remembers the previous line', () => {
    const next = advance(freshSession(zero), datasets.and.samples, 1);
    expect(next).not.toBeNull();
    expect(next?.updates).toBe(1);
    expect(next?.last).toBe(0);
    expect(next?.trail).toEqual([zero]);
    expect(next?.params).toEqual({ w1: 0, w2: 0, b: -1 });
  });

  it('advance returns null when everything is already correct', () => {
    expect(advance(freshSession({ w1: 1, w2: 1, b: -1.5 }), datasets.and.samples, 1)).toBeNull();
  });

  it('runToEnd matches the pure training run on AND', () => {
    const end = runToEnd(freshSession(zero), datasets.and.samples, 1, 100);
    const reference = train(zero, datasets.and.samples, 1, 100);
    expect(end.updates).toBe(reference.updates);
    expect(end.params).toEqual(reference.states[reference.states.length - 1]);
    expect(end.stuck).toBe(false);
    expect(accuracy(end.params, datasets.and.samples)).toBe(1);
  });

  it('runToEnd gives up on XOR after the limit and says it is stuck', () => {
    const end = runToEnd(freshSession(zero), datasets.xor.samples, 1, 100);
    expect(end.updates).toBe(100);
    expect(end.stuck).toBe(true);
  });

  it('keeps only the last TRAIL_MAX positions of the line', () => {
    const end = runToEnd(freshSession(zero), datasets.xor.samples, 1, 50);
    expect(end.trail).toHaveLength(TRAIL_MAX);
  });
});
