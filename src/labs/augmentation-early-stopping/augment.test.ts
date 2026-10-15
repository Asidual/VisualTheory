import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NO_AUGMENTATION, PIXELS, SIDE, bilinear, inkInFrame, makeCopy, sampleTransform, warp, type AugmentSettings, type Transform } from './augment';
import { DIGITS_FILE, parseDigits } from './digits';
import { verdictOf } from './validity';

const digits = parseDigits(JSON.parse(readFileSync(`public/${DIGITS_FILE}`, 'utf8')))!;
const six = digits.pictures[60];
const S = (changes: Partial<AugmentSettings>): AugmentSettings => ({ ...NO_AUGMENTATION, ...changes });
const IDENTITY: Transform = { angle: 0, turned: false, dx: 0, dy: 0, zoom: 1, flipped: false, cutoutAt: null };

const at = (image: ArrayLike<number>, row: number, col: number) => image[row * SIDE + col];
const sum = (image: ArrayLike<number>) => Array.from(image).reduce((a, b) => a + b, 0);

describe('bilinear', () => {
  it('returns the pixel at integer coordinates, the average at the middle of two pixels, and 0 outside', () => {
    expect(bilinear(six, 14, 14)).toBe(at(six, 14, 14));
    expect(bilinear(six, 14.5, 14)).toBeCloseTo((at(six, 14, 14) + at(six, 14, 15)) / 2, 12);
    expect(bilinear(six, 14, 14.5)).toBeCloseTo((at(six, 14, 14) + at(six, 15, 14)) / 2, 12);
    expect(bilinear(six, -3, 5)).toBe(0);
    expect(bilinear(six, 40, 40)).toBe(0);
  });
});

describe('warp', () => {
  it('the identity transform returns the same picture', () => {
    const out = warp(six, IDENTITY);
    for (let i = 0; i < PIXELS; i++) expect(out[i]).toBeCloseTo(six[i], 12);
  });

  it('a mirror sends column c to column 27 - c', () => {
    const out = warp(six, { ...IDENTITY, flipped: true });
    for (let row = 0; row < SIDE; row++) for (let col = 0; col < SIDE; col++) expect(at(out, row, col)).toBeCloseTo(at(six, row, SIDE - 1 - col), 9);
  });

  it('a half turn sends pixel (r, c) to (27 - r, 27 - c)', () => {
    const out = warp(six, { ...IDENTITY, angle: 180 });
    for (let row = 0; row < SIDE; row++) for (let col = 0; col < SIDE; col++) expect(at(out, row, col)).toBeCloseTo(at(six, SIDE - 1 - row, SIDE - 1 - col), 9);
  });

  it('two half turns are the identity, and a mirror applied twice too', () => {
    const twice = warp(warp(six, { ...IDENTITY, angle: 180 }), { ...IDENTITY, angle: 180 });
    const mirrored = warp(warp(six, { ...IDENTITY, flipped: true }), { ...IDENTITY, flipped: true });
    for (let i = 0; i < PIXELS; i++) {
      expect(twice[i]).toBeCloseTo(six[i], 8);
      expect(mirrored[i]).toBeCloseTo(six[i], 8);
    }
  });

  it('a shift of one pixel moves the ink by one pixel', () => {
    const out = warp(six, { ...IDENTITY, dx: 1 });
    for (let row = 0; row < SIDE; row++) for (let col = 1; col < SIDE; col++) expect(at(out, row, col)).toBeCloseTo(at(six, row, col - 1), 9);
  });

  it('a zoom of 1/2 keeps about a quarter of the ink (the area), all of it inside the frame', () => {
    const t = { ...IDENTITY, zoom: 0.5 };
    expect(inkInFrame(six, t)).toBe(1);
    expect(sum(warp(six, t)) / sum(six)).toBeGreaterThan(0.2);
    expect(sum(warp(six, t)) / sum(six)).toBeLessThan(0.3);
  });
});

describe('sampleTransform and makeCopy', () => {
  it('are deterministic and depend on (seed, index)', () => {
    const s = S({ rotation: 30, shift: 3, scale: 0.2, flip: true, halfTurn: true, cutout: 6 });
    expect(sampleTransform(s, 1, 4)).toEqual(sampleTransform(s, 1, 4));
    expect(sampleTransform(s, 1, 4)).not.toEqual(sampleTransform(s, 2, 4));
    expect(sampleTransform(s, 1, 4)).not.toEqual(sampleTransform(s, 1, 5));
    expect(Array.from(makeCopy(six, s, 1, 4).image)).toEqual(Array.from(makeCopy(six, s, 1, 4).image));
  });

  it('with no augmentation the copy is the picture', () => {
    const copy = makeCopy(six, NO_AUGMENTATION, 1, 0);
    for (let i = 0; i < PIXELS; i++) expect(copy.image[i]).toBeCloseTo(six[i], 12);
    expect(copy.inkKept).toBe(1);
  });

  it('a slider rescales the same random number: doubling the rotation doubles every angle', () => {
    for (let index = 0; index < 12; index++) {
      const a = sampleTransform(S({ rotation: 20 }), 3, index).angle;
      const b = sampleTransform(S({ rotation: 40 }), 3, index).angle;
      expect(b).toBeCloseTo(2 * a, 2);
    }
  });

  it('the angles stay inside the slider range; the mirror and the half turn happen to about half of the copies', () => {
    const s = S({ rotation: 25, flip: true, halfTurn: true });
    const transforms = Array.from({ length: 400 }, (_, i) => sampleTransform(s, 5, i));
    for (const t of transforms) {
      const tilt = t.turned ? 180 - Math.abs(t.angle) : Math.abs(t.angle);
      expect(tilt).toBeLessThanOrEqual(25.001);
    }
    const flipped = transforms.filter((t) => t.flipped).length;
    const turned = transforms.filter((t) => t.turned).length;
    expect(flipped).toBeGreaterThan(160);
    expect(flipped).toBeLessThan(240);
    expect(turned).toBeGreaterThan(160);
    expect(turned).toBeLessThan(240);
  });

  it('noise: pixels stay in [0, 1] and the standard deviation on a flat grey picture is about sigma', () => {
    const grey = new Float64Array(PIXELS).fill(0.5);
    const { image } = makeCopy(grey, S({ noise: 0.1 }), 1, 0);
    const mean = sum(image) / PIXELS;
    const sd = Math.sqrt(Array.from(image).reduce((a, v) => a + (v - mean) ** 2, 0) / PIXELS);
    expect(Math.min(...image)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...image)).toBeLessThanOrEqual(1);
    expect(mean).toBeCloseTo(0.5, 1);
    expect(sd).toBeGreaterThan(0.085);
    expect(sd).toBeLessThan(0.115);
  });

  it('cutout: a square of the given side is black and the ink it hides is reported', () => {
    const white = new Float64Array(PIXELS).fill(1);
    const copy = makeCopy(white, S({ cutout: 10 }), 1, 0);
    const black = Array.from(copy.image).filter((v) => v === 0).length;
    const [cx, cy] = copy.transform.cutoutAt!;
    const side = 10;
    const left = Math.round(cx - side / 2);
    const top = Math.round(cy - side / 2);
    const visibleCols = Math.min(SIDE, left + side) - Math.max(0, left);
    const visibleRows = Math.min(SIDE, top + side) - Math.max(0, top);
    expect(black).toBe(visibleCols * visibleRows);
    expect(copy.inkKept).toBeCloseTo(1 - black / PIXELS, 9);
  });
});

describe('inkInFrame', () => {
  it('is 1 for the identity, 0 when everything is pushed out of the frame, and between for a partial shift', () => {
    expect(inkInFrame(six, IDENTITY)).toBe(1);
    expect(inkInFrame(six, { ...IDENTITY, dx: 40 })).toBe(0);
    const partial = inkInFrame(six, { ...IDENTITY, dx: 9 });
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(1);
  });
});

describe('extreme slider values', () => {
  it('every pixel stays finite and in [0, 1], the ink fraction in [0, 1] and every copy gets a verdict (all 100 pictures)', () => {
    const extreme = S({ rotation: 180, shift: 8, scale: 0.5, flip: true, halfTurn: true, noise: 0.5, cutout: 20 });
    digits.pictures.forEach((picture, p) => {
      for (let index = 0; index < 12; index++) {
        const copy = makeCopy(picture, extreme, 1 + (p % 3), index);
        const valid = copy.image.every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
        expect(valid, `picture ${p}, copy ${index}`).toBe(true);
        expect(copy.inkKept).toBeGreaterThanOrEqual(0);
        expect(copy.inkKept).toBeLessThanOrEqual(1 + 1e-9);
        expect(['same', 'swap', 'lost']).toContain(verdictOf(digits.pictureLabels[p], copy.transform, copy.inkKept).kind);
      }
    });
  });
});
