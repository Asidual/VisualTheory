/**
 * Does a copy still carry the label of its picture? This is NOT something a computer can read off the pixels: it is a
 * decision about the task, taken by a person who knows what a digit is. The lab writes that decision down as a few
 * explicit rules (the same ones the lesson states) and applies them to every copy:
 *
 *  - mirror: only 0, 1 and 8 look the same in a mirror; any other mirrored digit is not a digit any more;
 *  - rotation: up to SAFE_TILT degrees a digit is still upright; around a half turn 0, 1 and 8 look the same, 6 and 9
 *    swap, the others are no longer digits; in between the digit lies on its side;
 *  - ink: if more than 30 % of the ink was pushed out of the frame or erased, the digit is cropped.
 */
import type { Transform } from './augment';

export const MIRROR_SAFE: readonly number[] = [0, 1, 8];
/** Largest tilt (degrees) that keeps a digit upright. */
export const SAFE_TILT = 30;
/** From this angle (degrees) to 180 the digit is upside down. */
export const HALF_TURN_FROM = 150;
/** Smallest fraction of the ink that must survive. */
export const MIN_INK = 0.7;

export type LostWhy = 'mirror' | 'tilt' | 'upside' | 'ink';
export type Verdict = { kind: 'same' } | { kind: 'swap'; digit: number } | { kind: 'lost'; why: LostWhy };

/** The label of a copy of `digit` made with `transform` (`inkKept` comes from `makeCopy`). */
export function verdictOf(digit: number, transform: Transform, inkKept: number): Verdict {
  if (transform.flipped && !MIRROR_SAFE.includes(digit)) return { kind: 'lost', why: 'mirror' };
  const tilt = Math.abs(transform.angle);
  if (tilt >= HALF_TURN_FROM) {
    if (digit === 6) return inkKept >= MIN_INK ? { kind: 'swap', digit: 9 } : { kind: 'lost', why: 'ink' };
    if (digit === 9) return inkKept >= MIN_INK ? { kind: 'swap', digit: 6 } : { kind: 'lost', why: 'ink' };
    if (!MIRROR_SAFE.includes(digit)) return { kind: 'lost', why: 'upside' };
  } else if (tilt > SAFE_TILT) {
    return { kind: 'lost', why: 'tilt' };
  }
  return inkKept >= MIN_INK ? { kind: 'same' } : { kind: 'lost', why: 'ink' };
}

export interface Tally {
  same: number;
  swap: number;
  lost: number;
}

export const tally = (verdicts: readonly Verdict[]): Tally => ({
  same: verdicts.filter((v) => v.kind === 'same').length,
  swap: verdicts.filter((v) => v.kind === 'swap').length,
  lost: verdicts.filter((v) => v.kind === 'lost').length,
});
