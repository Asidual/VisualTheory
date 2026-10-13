import { describe, expect, it } from 'vitest';
import type { WarpLayer } from './data.schema';
import {
  accuracyOf,
  boundarySegments,
  bestLineAccuracy,
  collapseLinear,
  describeStage,
  gridLines,
  hiddenLayerCount,
  logit,
  mapPoint,
  probability,
  readoutLine,
  squareBounds,
  stageCount,
  stages,
  zeroContour,
  type Vec2,
} from './model';

// A tiny 2-2-1 network with easy numbers: z = W x + b, h = tanh(z), logit = w·h + c.
const net: WarpLayer[] = [
  {
    W: [
      [1, 2],
      [-1, 1],
    ],
    b: [0.5, -0.5],
  },
  { W: [[1, -1]], b: [0.25] },
];

// A deeper one: two hidden layers.
const deep: WarpLayer[] = [
  { W: [[1, 0.5], [-0.5, 1]], b: [0, 0.1] },
  { W: [[0.8, -0.3], [0.2, 0.9]], b: [-0.1, 0] },
  { W: [[1.5, -1]], b: [0] },
];

describe('stages', () => {
  it('counts 2H + 1 stages for H hidden layers', () => {
    expect(hiddenLayerCount(net)).toBe(1);
    expect(stageCount(net)).toBe(2);
    expect(stageCount(deep)).toBe(4);
    expect(stages(net, [0, 0])).toHaveLength(3);
    expect(stages(deep, [0, 0])).toHaveLength(5);
  });

  it('stage 0 is the input, odd stages are affine, even stages are tanh of the previous one', () => {
    const p: Vec2 = [0.4, -0.2];
    const [s0, s1, s2] = stages(net, p);
    expect(s0).toEqual(p);
    expect(s1[0]).toBeCloseTo(1 * 0.4 + 2 * -0.2 + 0.5, 12);
    expect(s1[1]).toBeCloseTo(-1 * 0.4 + 1 * -0.2 - 0.5, 12);
    expect(s2[0]).toBeCloseTo(Math.tanh(s1[0]), 12);
    expect(s2[1]).toBeCloseTo(Math.tanh(s1[1]), 12);
  });

  it('with linear = true the "tanh" stage equals the affine stage', () => {
    const all = stages(deep, [0.3, 0.7], true);
    expect(all[2]).toEqual(all[1]);
    expect(all[4]).toEqual(all[3]);
  });

  it('every tanh stage stays inside (−1, 1)²', () => {
    for (const p of [[3, -4], [10, 10], [-0.1, 0.2]] as Vec2[]) {
      const all = stages(deep, p);
      for (const s of [2, 4]) {
        expect(Math.abs(all[s][0])).toBeLessThanOrEqual(1);
        expect(Math.abs(all[s][1])).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('mapPoint (interpolation between stages)', () => {
  const p: Vec2 = [0.4, -0.2];

  it('hits the stages at integer t', () => {
    const all = stages(net, p);
    for (let t = 0; t <= 2; t++) expect(mapPoint(net, p, t)).toEqual(all[t]);
  });

  it('is linear between two stages', () => {
    const all = stages(net, p);
    const mid = mapPoint(net, p, 1.25);
    expect(mid[0]).toBeCloseTo(all[1][0] * 0.75 + all[2][0] * 0.25, 12);
    expect(mid[1]).toBeCloseTo(all[1][1] * 0.75 + all[2][1] * 0.25, 12);
  });

  it('clamps t to [0, 2H]', () => {
    expect(mapPoint(net, p, -3)).toEqual(p);
    expect(mapPoint(net, p, 99)).toEqual(stages(net, p)[2]);
  });
});

describe('output', () => {
  it('the logit is the last affine layer applied to the last hidden representation', () => {
    const p: Vec2 = [0.4, -0.2];
    const h = stages(net, p)[2];
    expect(logit(net, p)).toBeCloseTo(h[0] - h[1] + 0.25, 12);
  });

  it('the probability is the sigmoid of the logit, and never overflows', () => {
    const p: Vec2 = [0.4, -0.2];
    expect(probability(net, p)).toBeCloseTo(1 / (1 + Math.exp(-logit(net, p))), 12);
    const huge: WarpLayer[] = [{ W: [[1e4, 0], [0, 1e4]], b: [0, 0] }, { W: [[1e4, 1e4]], b: [0] }];
    expect(Number.isFinite(probability(huge, [1, 1]))).toBe(true);
    expect(Number.isFinite(probability(huge, [-1, -1]))).toBe(true);
  });

  it('accuracy counts the points on the right side of the logit', () => {
    const points = [
      { x: 1, y: 1, label: 1 as const },
      { x: -1, y: -1, label: 0 as const },
      { x: 0.5, y: 0.5, label: 0 as const },
    ];
    const hits = points.filter((q) => (logit(net, [q.x, q.y]) > 0) === (q.label === 1)).length;
    expect(accuracyOf(net, points)).toBeCloseTo(hits / 3, 12);
    expect(accuracyOf(net, [])).toBe(1);
  });
});

describe('without non-linearity the network collapses to one affine map', () => {
  it('collapseLinear(layers) reproduces the chain of affine stages exactly', () => {
    const { W, b } = collapseLinear(deep);
    for (const p of [[0, 0], [1, -1], [0.3, 0.8], [-2, 1.5]] as Vec2[]) {
      const last = stages(deep, p, true)[stageCount(deep)];
      expect(last[0]).toBeCloseTo(W[0][0] * p[0] + W[0][1] * p[1] + b[0], 10);
      expect(last[1]).toBeCloseTo(W[1][0] * p[0] + W[1][1] * p[1] + b[1], 10);
    }
  });

  it('with a single hidden layer it is just W and b of that layer', () => {
    const { W, b } = collapseLinear(net);
    expect(W).toEqual([[1, 2], [-1, 1]]);
    expect(b).toEqual([0.5, -0.5]);
  });

  it('with tanh the same chain is NOT affine: the midpoint of two points does not map to the midpoint', () => {
    const a: Vec2 = [-1, 0.5];
    const c: Vec2 = [1.5, -0.5];
    const mid: Vec2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    const mapped = (p: Vec2, linear: boolean) => stages(deep, p, linear)[4];
    for (const linear of [true, false]) {
      const ma = mapped(a, linear);
      const mc = mapped(c, linear);
      const mm = mapped(mid, linear);
      const gap = Math.hypot(mm[0] - (ma[0] + mc[0]) / 2, mm[1] - (ma[1] + mc[1]) / 2);
      if (linear) expect(gap).toBeLessThan(1e-12);
      else expect(gap).toBeGreaterThan(1e-3);
    }
  });
});

describe('grid', () => {
  it('has (lines + 1) vertical and (lines + 1) horizontal lines with the requested number of points', () => {
    const lines = gridLines(1.4, 12, 40);
    expect(lines).toHaveLength(26);
    expect(lines.filter((l) => l.axis === 'x')).toHaveLength(13);
    for (const l of lines) expect(l.points).toHaveLength(40);
  });

  it('marks exactly the two coordinate axes', () => {
    const lines = gridLines(1.4, 12, 5);
    expect(lines.filter((l) => l.isAxis).map((l) => `${l.axis}=${l.value}`).sort()).toEqual(['x=0', 'y=0']);
  });

  it('covers [−domain, domain]', () => {
    const lines = gridLines(2, 4, 3);
    const xs = lines.filter((l) => l.axis === 'x').map((l) => l.value);
    expect(xs).toEqual([-2, -1, 0, 1, 2]);
    expect(lines[0].points[0]).toEqual([-2, -2]);
    expect(lines[0].points[2]).toEqual([-2, 2]);
  });
});

describe('boundary (marching squares)', () => {
  it('finds the straight line x = 0.3 for a linear logit', () => {
    const linearNet: WarpLayer[] = [{ W: [[1, 0], [0, 1]], b: [-0.3, 0] }, { W: [[1, 0]], b: [0] }];
    // with linear = true the "tanh" is the identity, so logit = x − 0.3
    const segments = boundarySegments(linearNet, 1.4, 40, true);
    expect(segments.length).toBeGreaterThanOrEqual(40);
    for (const [a, b] of segments) {
      expect(a[0]).toBeCloseTo(0.3, 9);
      expect(b[0]).toBeCloseTo(0.3, 9);
    }
  });

  it('every end point of a segment has a logit close to 0', () => {
    for (const [a, b] of boundarySegments(net, 1.4, 60)) {
      expect(Math.abs(logit(net, a))).toBeLessThan(0.05);
      expect(Math.abs(logit(net, b))).toBeLessThan(0.05);
    }
  });

  it('returns nothing when the logit never changes sign', () => {
    const constant: WarpLayer[] = [{ W: [[0, 0], [0, 0]], b: [0, 0] }, { W: [[0, 0]], b: [1] }];
    expect(boundarySegments(constant, 1.4, 20)).toEqual([]);
  });

  it('joins the right corners in a saddle cell: f = x·y gives the two coordinate axes', () => {
    const n = 20;
    const domain = 1;
    const step = (2 * domain) / n;
    const values: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) values.push((-domain + i * step + 0.013) * (-domain + j * step - 0.021));
    const segments = zeroContour(values, n, domain);
    // The zero set of (x + 0.013)(y − 0.021) is a cross. Away from the crossing every segment lies on one branch; in the single
    // saddle cell the two segments cut two opposite corners (the usual marching-squares choice) and stay within one cell.
    const onBranch = ([a, b]: readonly [Vec2, Vec2]) =>
      (Math.abs(a[0] + 0.013) < 1e-9 && Math.abs(b[0] + 0.013) < 1e-9) || (Math.abs(a[1] - 0.021) < 1e-9 && Math.abs(b[1] - 0.021) < 1e-9);
    const off = segments.filter((seg) => !onBranch(seg));
    expect(off).toHaveLength(2);
    for (const [a, b] of off) {
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThanOrEqual(Math.SQRT2 * step + 1e-9);
      expect(Math.abs(a[0] + 0.013)).toBeLessThanOrEqual(step);
      expect(Math.abs(a[1] - 0.021)).toBeLessThanOrEqual(step);
    }
    expect(segments.length).toBeGreaterThanOrEqual(2 * n - 2);
  });
});

describe('best line accuracy', () => {
  const pts = (list: [number, number, 0 | 1][]) => list.map(([x, y, label]) => ({ p: [x, y] as Vec2, label }));

  it('is 1 for linearly separable points', () => {
    const data = pts([
      [-1, -1, 0],
      [-0.5, -1, 0],
      [-1, -0.2, 0],
      [1, 1, 1],
      [0.5, 1.2, 1],
      [1.2, 0.3, 1],
    ]);
    expect(bestLineAccuracy(data)).toBe(1);
  });

  it('is 3/4 for the four XOR corners', () => {
    const xor = pts([
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
      [1, 0, 1],
    ]);
    expect(bestLineAccuracy(xor)).toBe(0.75);
  });

  it('never goes below 1/2 (flip the polarity)', () => {
    const data = pts([
      [0, 0, 1],
      [1, 0, 0],
      [2, 0, 1],
      [3, 0, 0],
      [4, 0, 1],
      [5, 0, 0],
    ]);
    expect(bestLineAccuracy(data)).toBeGreaterThanOrEqual(0.5);
  });

  it('works when all points share one class', () => {
    expect(bestLineAccuracy(pts([[0, 0, 1], [1, 1, 1]]))).toBe(1);
  });
});

describe('view helpers', () => {
  it('squareBounds is centred on the points, square, and never smaller than minHalf', () => {
    const b = squareBounds([[0, 0], [4, 1]], 0, 0.5);
    expect(b.cx).toBe(2);
    expect(b.cy).toBe(0.5);
    expect(b.half).toBe(2);
    expect(squareBounds([[0, 0]], 0.1, 1).half).toBe(1);
    expect(squareBounds([], 0.1, 1).half).toBe(1);
  });

  it('squareBounds ignores non-finite values', () => {
    expect(squareBounds([[Number.NaN, 0], [1, 1], [-1, -1]], 0, 0.1).half).toBe(1);
  });

  it('describeStage names the step', () => {
    expect(describeStage(0, 2)).toEqual({ kind: 'input', layer: 0 });
    expect(describeStage(1, 2)).toEqual({ kind: 'affine', layer: 1 });
    expect(describeStage(2, 2)).toEqual({ kind: 'activation', layer: 1 });
    expect(describeStage(3, 2)).toEqual({ kind: 'affine', layer: 2 });
    expect(describeStage(4, 2)).toEqual({ kind: 'activation', layer: 2 });
    expect(describeStage(2.4, 2).kind).toBe('activation');
  });
});

describe('the hand-built XOR network of the lesson', () => {
  // h₁ = tanh(2x − 2y − 1.2), h₂ = tanh(−2x + 2y − 1.2), logit = h₁ + h₂ + 1; class 1 when x·y < 0.
  const handmade: WarpLayer[] = [
    { W: [[2, -2], [-2, 2]], b: [-1.2, -1.2] },
    { W: [[1, 1]], b: [1] },
  ];
  const centers: { p: Vec2; label: 0 | 1 }[] = [
    { p: [0.6, -0.6], label: 1 },
    { p: [-0.6, 0.6], label: 1 },
    { p: [0.6, 0.6], label: 0 },
    { p: [-0.6, -0.6], label: 0 },
  ];

  it('maps the four centres to the points computed by hand', () => {
    const images = centers.map(({ p }) => stages(handmade, p)[2]);
    expect(images[0][0]).toBeCloseTo(Math.tanh(1.2), 12);
    expect(images[0][1]).toBeCloseTo(Math.tanh(-3.6), 12);
    expect(images[1][0]).toBeCloseTo(Math.tanh(-3.6), 12);
    expect(images[1][1]).toBeCloseTo(Math.tanh(1.2), 12);
    // both class-0 centres fold onto the same point
    expect(images[2][0]).toBeCloseTo(-Math.tanh(1.2), 12);
    expect(images[2][1]).toBeCloseTo(-Math.tanh(1.2), 12);
    expect(images[3]).toEqual(images[2]);
  });

  it('classifies the four centres correctly, with logits 0.835 and −0.667', () => {
    expect(accuracyOf(handmade, centers.map(({ p, label }) => ({ x: p[0], y: p[1], label })))).toBe(1);
    expect(logit(handmade, [0.6, -0.6])).toBeCloseTo(Math.tanh(1.2) + Math.tanh(-3.6) + 1, 12);
    expect(logit(handmade, [0.6, -0.6])).toBeCloseTo(0.8352, 3);
    expect(logit(handmade, [0.6, 0.6])).toBeCloseTo(-0.6674, 3);
  });

  it('without the tanh the same weights cannot separate them: the best a line can do on XOR is 3/4', () => {
    const lin = centers.map(({ p, label }) => ({ x: p[0], y: p[1], label }));
    expect(accuracyOf(handmade, lin, true)).toBeLessThanOrEqual(0.75);
  });

  it('pointwise tanh bends the line y = 2x but not the line y = x', () => {
    const along = (slope: number) => [-1, 0, 1, 2].map((t) => [Math.tanh(t), Math.tanh(slope * t)] as const);
    const bend = (pts: readonly (readonly [number, number])[]) => {
      const [a, , , d] = pts;
      const L = Math.hypot(d[0] - a[0], d[1] - a[1]);
      return Math.max(...pts.map(([x, y]) => Math.abs((d[0] - a[0]) * (a[1] - y) - (a[0] - x) * (d[1] - a[1])) / L));
    };
    expect(bend(along(1))).toBeLessThan(1e-12);
    expect(bend(along(2))).toBeGreaterThan(0.02);
    expect(along(2)[1][0]).toBeCloseTo(0, 12);
    expect(along(2)[2][1] / along(2)[2][0]).toBeCloseTo(Math.tanh(2) / Math.tanh(1), 12);
  });
});

describe('boundary refinement and readout line', () => {
  // Very steep first layer: the logit jumps from about −1.5 to +1.5 inside a single coarse cell.
  const steep: WarpLayer[] = [{ W: [[40, 0], [0, 40]], b: [0.3, 0] }, { W: [[1.5, 0]], b: [0] }];

  it('puts every end point exactly on the logit = 0 contour, even on a coarse grid', () => {
    const segments = boundarySegments(steep, 1.4, 9);
    expect(segments.length).toBeGreaterThan(0);
    for (const [a, b] of segments) {
      expect(Math.abs(logit(steep, a))).toBeLessThan(1e-6);
      expect(Math.abs(logit(steep, b))).toBeLessThan(1e-6);
    }
  });

  it('after the last stage the carried boundary lies on the straight readout line', () => {
    const last = stageCount(net);
    for (const [a, b] of boundarySegments(net, 1.4, 20)) {
      for (const p of [a, b]) {
        const h = mapPoint(net, p, last);
        expect(Math.abs(net[1].W[0][0] * h[0] + net[1].W[0][1] * h[1] + net[1].b[0])).toBeLessThan(1e-6);
      }
    }
  });

  it('readoutLine spans the view and satisfies w·h + b = 0', () => {
    const seg = readoutLine(net, { cx: 0, cy: 0, half: 1.15 });
    expect(seg).not.toBeNull();
    for (const [x, y] of seg as readonly [Vec2, Vec2]) {
      expect(Math.abs(x) <= 1.15 + 1e-9 && Math.abs(y) <= 1.15 + 1e-9).toBe(true);
      expect(net[1].W[0][0] * x + net[1].W[0][1] * y + net[1].b[0]).toBeCloseTo(0, 9);
    }
    const [a, b] = seg as readonly [Vec2, Vec2];
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(1);
  });

  it('readoutLine is null when the line misses the view', () => {
    const far: WarpLayer[] = [net[0], { W: [[1, 0]], b: [-50] }];
    expect(readoutLine(far, { cx: 0, cy: 0, half: 1 })).toBeNull();
  });
});
