import { describe, expect, it } from 'vitest';
import {
  BOX,
  CELL,
  DRAW,
  INPUT,
  MASS_CENTRE,
  forward,
  inkBox,
  parseNetwork,
  preprocess,
  ranking,
  renderDrawing,
  resampleArea,
  softmax,
  stampSegment,
  touchesEdge,
  verdict,
  type Stroke,
} from './model';

const diagonal: Stroke = {
  r: 8,
  points: [
    [90, 70],
    [190, 210],
  ],
};
const bar: Stroke = {
  r: 6,
  points: [
    [100, 140],
    [180, 140],
  ],
};

describe('softmax', () => {
  it('sums to one and keeps the order of the scores', () => {
    const p = softmax([1, 2, 3]);
    expect(Array.from(p).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(p[2]).toBeGreaterThan(p[1]);
    expect(p[1]).toBeGreaterThan(p[0]);
  });

  it('three scores 2, 1, 0 give 66.5%, 24.5%, 9.0%', () => {
    const p = softmax([2, 1, 0]);
    expect(p[0]).toBeCloseTo(0.66524, 4);
    expect(p[1]).toBeCloseTo(0.24473, 4);
    expect(p[2]).toBeCloseTo(0.09003, 4);
  });

  it('does not overflow with huge scores', () => {
    const p = softmax([1000, 999, -1000]);
    expect(Array.from(p).every(Number.isFinite)).toBe(true);
    expect(p[0] + p[1]).toBeCloseTo(1, 12);
  });
});

describe('parseNetwork', () => {
  const rows = (n: number, m: number) => Array.from({ length: n }, () => Array.from({ length: m }, () => 0));
  const valid = {
    conv1: { w: rows(8, 25), b: Array(8).fill(0) },
    conv2: { w: rows(16, 200), b: Array(16).fill(0) },
    dense: { w: rows(10, 256), b: Array(10).fill(0) },
  };

  it('accepts the expected shapes and has 5994 parameters', () => {
    const net = parseNetwork(valid);
    expect(net).not.toBeNull();
    const total = [net!.w1, net!.b1, net!.w2, net!.b2, net!.wd, net!.bd].reduce((s, a) => s + a.length, 0);
    expect(total).toBe(5994);
  });

  it('rejects wrong shapes, missing parts and non-finite numbers', () => {
    expect(parseNetwork(null)).toBeNull();
    expect(parseNetwork({})).toBeNull();
    expect(parseNetwork({ ...valid, conv1: { w: rows(8, 24), b: Array(8).fill(0) } })).toBeNull();
    expect(parseNetwork({ ...valid, dense: { w: rows(10, 256), b: [...Array(9).fill(0), null] } })).toBeNull();
  });

  it('an all-zero network answers 10% to every digit', () => {
    const net = parseNetwork(valid)!;
    const a = forward(net, new Float64Array(INPUT * INPUT).fill(0.5));
    expect(Array.from(a.probabilities).every((p) => Math.abs(p - 0.1) < 1e-12)).toBe(true);
  });
});

describe('verdict', () => {
  it('is confident from 90%, competing when the runner-up has 25%, unsure otherwise', () => {
    expect(verdict([0.9, 0.05, 0.05])).toBe('confident');
    expect(verdict([0.85, 0.1, 0.05])).toBe('unsure');
    expect(verdict([0.6, 0.3, 0.1])).toBe('competing');
    expect(verdict([0.25, 0.25, 0.25, 0.25])).toBe('competing');
    expect(verdict([0.5, 0.2, 0.2, 0.1])).toBe('unsure');
    expect(verdict([1, 0], true)).toBe('empty');
  });

  it('ranking breaks ties towards the lower digit', () => {
    expect(ranking([0.2, 0.4, 0.4])).toEqual([1, 2, 0]);
  });
});

describe('brush and drawing', () => {
  it('stamps a round, anti-aliased dot', () => {
    const raster = new Float32Array(40 * 40);
    stampSegment(raster, 40, 20, 20, 20, 20, 5);
    expect(raster[20 * 40 + 20]).toBe(1);
    expect(raster[0]).toBe(0);
    const area = raster.reduce((s, v) => s + v, 0);
    expect(area).toBeGreaterThan(Math.PI * 25 * 0.9);
    expect(area).toBeLessThan(Math.PI * 25 * 1.2);
  });

  it('keeps the maximum when strokes overlap', () => {
    const raster = new Float32Array(40 * 40);
    stampSegment(raster, 40, 10, 20, 30, 20, 3);
    const before = raster.slice();
    stampSegment(raster, 40, 10, 20, 30, 20, 3);
    expect(Array.from(raster)).toEqual(Array.from(before));
  });

  it('shifts the whole picture by whole network pixels (CELL canvas pixels each)', () => {
    const a = renderDrawing(null, [bar]);
    const b = renderDrawing(null, [bar], { dx: 3, dy: -2 });
    const boxA = inkBox(a, DRAW)!;
    const boxB = inkBox(b, DRAW)!;
    expect(boxB.x0 - boxA.x0).toBe(3 * CELL);
    expect(boxB.y0 - boxA.y0).toBe(-2 * CELL);
  });

  it('enlarges a 28 x 28 base without smoothing and cuts what leaves the square', () => {
    const base = new Array(INPUT * INPUT).fill(0);
    base[14 * INPUT + 27] = 255;
    const plain = renderDrawing(base, []);
    expect(plain[14 * CELL * DRAW + 27 * CELL]).toBe(1);
    expect(plain.reduce((s, v) => s + v, 0)).toBe(CELL * CELL);
    const gone = renderDrawing(base, [], { dx: 1, dy: 0 });
    expect(gone.reduce((s, v) => s + v, 0)).toBe(0);
    expect(touchesEdge(plain, DRAW)).toBe(true);
    expect(touchesEdge(renderDrawing(null, [bar]), DRAW)).toBe(false);
  });
});

describe('resampleArea', () => {
  it('preserves the mean of the picture in both directions', () => {
    const src = Float64Array.from({ length: 7 * 5 }, (_, i) => ((i * 37) % 11) / 10);
    const mean = (a: ArrayLike<number>) => Array.from(a as ArrayLike<number> & Iterable<number>).reduce((s, v) => s + v, 0) / a.length;
    for (const [w, h] of [[3, 2], [14, 10], [7, 5], [4, 9]] as const) {
      expect(mean(resampleArea(src, 7, 5, w, h))).toBeCloseTo(mean(src), 10);
    }
  });

  it('averages whole blocks when the ratio is an integer', () => {
    const src = Float64Array.from([1, 3, 5, 7, 2, 4, 6, 8]); // 4 x 2
    expect(Array.from(resampleArea(src, 4, 2, 2, 1))).toEqual([2.5, 6.5]);
  });
});

describe('preprocess (the MNIST recipe)', () => {
  it('says "empty" for a blank drawing', () => {
    const r = preprocess(new Float32Array(DRAW * DRAW), DRAW, true);
    expect(r.empty).toBe(true);
    expect(r.box).toBeNull();
    expect(r.mass).toBeNull();
    expect(Array.from(r.image).every((v) => v === 0)).toBe(true);
  });

  it('fits the ink in a 20-pixel box and puts its centre of mass at 14', () => {
    const raster = renderDrawing(null, [diagonal, bar]);
    const { image, mass } = preprocess(raster, DRAW, true);
    const box = inkBox(image, INPUT, 0.05)!;
    expect(Math.max(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1)).toBeGreaterThanOrEqual(BOX - 1);
    expect(Math.max(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1)).toBeLessThanOrEqual(BOX + 1);
    // Rounded to whole pixels, so the centre of mass is within half a pixel of the target.
    expect(Math.abs(mass!.x - MASS_CENTRE)).toBeLessThanOrEqual(0.55);
    expect(Math.abs(mass!.y - MASS_CENTRE)).toBeLessThanOrEqual(0.55);
    expect(Array.from(image).every((v) => v >= 0 && v <= 1 + 1e-9)).toBe(true);
  });

  it('gives exactly the same input wherever the drawing sits (translation invariance)', () => {
    const a = preprocess(renderDrawing(null, [diagonal, bar]), DRAW, true).image;
    const b = preprocess(renderDrawing(null, [diagonal, bar], { dx: -4, dy: 3 }), DRAW, true).image;
    expect(Array.from(b)).toEqual(Array.from(a));
  });

  it('scales a small drawing up so that its longer side is 20 pixels as well', () => {
    const small: Stroke = { r: 4, points: diagonal.points.map(([x, y]) => [140 + (x - 140) * 0.4, 140 + (y - 140) * 0.4] as const) };
    const { image } = preprocess(renderDrawing(null, [small]), DRAW, true);
    const box = inkBox(image, INPUT, 0.05)!;
    expect(Math.max(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1)).toBeGreaterThanOrEqual(BOX - 1);
    expect(Math.max(box.x1 - box.x0 + 1, box.y1 - box.y0 + 1)).toBeLessThanOrEqual(BOX + 1);
  });

  it('without preprocessing the drawing is only reduced to 28 x 28, so a shift moves the input', () => {
    const a = preprocess(renderDrawing(null, [bar]), DRAW, false);
    const b = preprocess(renderDrawing(null, [bar], { dx: 5, dy: 0 }), DRAW, false);
    expect(b.mass!.x - a.mass!.x).toBeCloseTo(5, 6);
    expect(b.mass!.y).toBeCloseTo(a.mass!.y, 6);
    expect(a.box).not.toBeNull();
  });

  it('leaves a 28 x 28 MNIST-like digit unchanged (its 20-pixel box is already centred)', () => {
    const base = new Array(INPUT * INPUT).fill(0);
    // A plus sign whose arms are 20 pixels long, centre of mass at (14, 14) in pixel-index coordinates.
    for (let i = 4; i < 24; i++) {
      base[14 * INPUT + i] = 255;
      base[i * INPUT + 14] = 255;
    }
    const raster = renderDrawing(base, []);
    const on = preprocess(raster, DRAW, true).image;
    const off = preprocess(raster, DRAW, false).image;
    for (let i = 0; i < INPUT * INPUT; i++) expect(on[i]).toBeCloseTo(off[i], 12);
  });
});
