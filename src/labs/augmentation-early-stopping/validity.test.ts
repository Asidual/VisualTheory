import { describe, expect, it } from 'vitest';
import type { Transform } from './augment';
import { HALF_TURN_FROM, MIN_INK, SAFE_TILT, tally, verdictOf } from './validity';

const t = (changes: Partial<Transform>): Transform => ({ angle: 0, turned: false, dx: 0, dy: 0, zoom: 1, flipped: false, cutoutAt: null, ...changes });

describe('verdictOf: the rules written in the lesson', () => {
  it('a small tilt keeps every digit', () => {
    for (let digit = 0; digit < 10; digit++) expect(verdictOf(digit, t({ angle: SAFE_TILT }), 1)).toEqual({ kind: 'same' });
  });

  it('a mirror keeps only 0, 1 and 8', () => {
    for (let digit = 0; digit < 10; digit++) {
      const verdict = verdictOf(digit, t({ flipped: true }), 1);
      expect(verdict.kind).toBe([0, 1, 8].includes(digit) ? 'same' : 'lost');
    }
  });

  it('a half turn: 6 and 9 swap, 0 1 8 stay, the others are lost', () => {
    expect(verdictOf(6, t({ angle: 180 }), 1)).toEqual({ kind: 'swap', digit: 9 });
    expect(verdictOf(9, t({ angle: -HALF_TURN_FROM }), 1)).toEqual({ kind: 'swap', digit: 6 });
    for (const digit of [0, 1, 8]) expect(verdictOf(digit, t({ angle: 175 }), 1)).toEqual({ kind: 'same' });
    for (const digit of [2, 3, 4, 5, 7]) expect(verdictOf(digit, t({ angle: 180 }), 1)).toEqual({ kind: 'lost', why: 'upside' });
  });

  it('between the upright zone and the half turn the digit lies on its side', () => {
    expect(verdictOf(3, t({ angle: 90 }), 1)).toEqual({ kind: 'lost', why: 'tilt' });
    expect(verdictOf(6, t({ angle: SAFE_TILT + 1 }), 1)).toEqual({ kind: 'lost', why: 'tilt' });
  });

  it('too little ink: cropped, whatever else happened', () => {
    expect(verdictOf(3, t({}), MIN_INK - 0.01)).toEqual({ kind: 'lost', why: 'ink' });
    expect(verdictOf(3, t({}), MIN_INK)).toEqual({ kind: 'same' });
    expect(verdictOf(6, t({ angle: 180 }), 0.1)).toEqual({ kind: 'lost', why: 'ink' });
  });

  it('tally counts the three kinds', () => {
    expect(tally([{ kind: 'same' }, { kind: 'swap', digit: 9 }, { kind: 'lost', why: 'mirror' }, { kind: 'same' }])).toEqual({ same: 2, swap: 1, lost: 1 });
  });
});
