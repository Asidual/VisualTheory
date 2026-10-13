import { describe, expect, it } from 'vitest';
import {
  DOMAIN,
  accuracy,
  bestAccuracy,
  bestAccuracyOnGrid,
  biasThrough,
  datasets,
  decisionLine,
  misclassified,
  novikoffBound,
  predict,
  positiveRegion,
  preactivation,
  signedDistance,
  train,
  trainStep,
  updateOn,
  type Params,
} from './model';

const zero: Params = { w1: 0, w2: 0, b: 0 };
const andLine: Params = { w1: 1, w2: 1, b: -1.5 };

describe('predict and accuracy', () => {
  it('computes the pre-activation w·x + b', () => {
    expect(preactivation({ w1: 2, w2: -1, b: 0.5 }, [1, 3])).toBeCloseTo(2 - 3 + 0.5, 12);
  });

  it('is a step function: 1 when z ≥ 0, 0 otherwise', () => {
    expect(predict(andLine, [1, 1])).toBe(1);
    expect(predict(andLine, [1, 0])).toBe(0);
    expect(predict(andLine, [0, 0])).toBe(0);
  });

  it('counts a point exactly on the line as positive, even with float rounding noise', () => {
    // 0.1 + 0.2 − 0.3 is about 5.5e-17, but 0.1 * 3 − 0.3 style sums can be slightly negative.
    expect(predict({ w1: 0.1, w2: 0.2, b: -0.3 }, [1, 1])).toBe(1);
    expect(predict(zero, [5, 5])).toBe(1);
  });

  it('classifies AND perfectly with w = (1, 1), b = −1.5', () => {
    expect(accuracy(andLine, datasets.and.samples)).toBe(1);
    expect(misclassified(andLine, datasets.and.samples)).toEqual([]);
  });

  it('gets OR right with w = (1, 1), b = −0.5 and AND half right', () => {
    const or: Params = { w1: 1, w2: 1, b: -0.5 };
    expect(accuracy(or, datasets.and.samples)).toBe(0.5);
    expect(accuracy(or, datasets.orNoisy.samples)).toBe(1);
  });

  it('every dataset has both classes', () => {
    for (const d of Object.values(datasets)) {
      expect(new Set(d.samples.map((s) => s.y)).size).toBe(2);
    }
  });
});

describe('perceptron rule', () => {
  it('leaves the weights unchanged on a correctly classified sample', () => {
    expect(updateOn(andLine, { x: [1, 1], y: 1 }, 0.5)).toBe(andLine);
  });

  it('adds η·x to w and η to b on a false negative', () => {
    // w = 0 predicts 1 everywhere, so a class-0 sample is a false positive: w ← w − η x.
    const afterFalsePositive = updateOn(zero, { x: [1, 0], y: 0 }, 0.5);
    expect(afterFalsePositive).toEqual({ w1: -0.5, w2: 0, b: -0.5 });
    const afterFalseNegative = updateOn({ w1: 0, w2: 0, b: -1 }, { x: [1, 1], y: 1 }, 0.5);
    expect(afterFalseNegative).toEqual({ w1: 0.5, w2: 0.5, b: -0.5 });
  });

  it('an update on a misclassified point moves its pre-activation toward the right sign', () => {
    const sample = { x: [0.5, 0.8] as const, y: 1 as const };
    const start: Params = { w1: -1, w2: -1, b: -1 };
    const next = updateOn(start, sample, 0.3);
    expect(preactivation(next, sample.x)).toBeGreaterThan(preactivation(start, sample.x));
    // The increase is exactly η (‖x‖² + 1), the key identity in the convergence proof.
    expect(preactivation(next, sample.x) - preactivation(start, sample.x)).toBeCloseTo(0.3 * (0.25 + 0.64 + 1), 12);
  });

  it('trainStep scans cyclically from the cursor and reports the sample it used', () => {
    const s = datasets.and.samples;
    const first = trainStep(zero, s, 1, 0);
    expect(first.updated).toBe(0); // (0, 0) is class 0 but w = 0 predicts 1
    expect(first.cursor).toBe(1);
    const fromThree = trainStep(zero, s, 1, 3); // (1, 1) is class 1: correct for w = 0, so skip to index 0
    expect(fromThree.updated).toBe(0);
  });

  it('trainStep reports no update when everything is correct', () => {
    const r = trainStep(andLine, datasets.and.samples, 1, 2);
    expect(r.updated).toBeNull();
    expect(r.params).toBe(andLine);
    expect(r.cursor).toBe(2);
  });
});

describe('training runs', () => {
  it('converges on AND from zero in 11 updates, to w = (2, 1), b = −3 for η = 1', () => {
    const run = train(zero, datasets.and.samples, 1);
    expect(run.converged).toBe(true);
    expect(run.updates).toBe(11);
    expect(run.states).toHaveLength(12);
    expect(run.used).toHaveLength(11);
    expect(run.states[11]).toEqual({ w1: 2, w2: 1, b: -3 });
    expect(accuracy(run.states[11], datasets.and.samples)).toBe(1);
  });

  it('starting from zero, η only rescales the weights (scale invariance)', () => {
    const a = train(zero, datasets.and.samples, 1);
    const b = train(zero, datasets.and.samples, 0.1);
    expect(b.updates).toBe(a.updates);
    const last = a.states[a.states.length - 1];
    const lastScaled = b.states[b.states.length - 1];
    expect(lastScaled.w1).toBeCloseTo(0.1 * last.w1, 9);
    expect(lastScaled.w2).toBeCloseTo(0.1 * last.w2, 9);
    expect(lastScaled.b).toBeCloseTo(0.1 * last.b, 9);
  });

  it('converges on the noisy OR for several starts', () => {
    const s = datasets.orNoisy.samples;
    for (const start of [zero, { w1: -1, w2: 1, b: 1 }, { w1: 1, w2: -1, b: 0 }, { w1: -1, w2: -1, b: 0.5 }]) {
      for (const eta of [0.1, 0.5, 1]) {
        const run = train(start, s, eta, 500);
        expect(run.converged).toBe(true);
        expect(accuracy(run.states[run.states.length - 1], s)).toBe(1);
      }
    }
  });

  it('never converges on XOR and never exceeds 3/4 accuracy', () => {
    const s = datasets.xor.samples;
    for (const eta of [0.1, 0.5, 1]) {
      const run = train(zero, s, eta, 300);
      expect(run.converged).toBe(false);
      expect(run.updates).toBe(300);
      expect(bestAccuracy(run, s)).toBeLessThanOrEqual(0.75);
    }
  });

  it('XOR weights stay bounded while cycling', () => {
    const run = train(zero, datasets.xor.samples, 1, 1000);
    for (const state of run.states) {
      expect(Math.max(Math.abs(state.w1), Math.abs(state.w2), Math.abs(state.b))).toBeLessThan(10);
    }
  });

  it('no weights on a grid reach 100% on XOR (max 3/4), while AND and noisy OR reach 100%', () => {
    expect(bestAccuracyOnGrid(datasets.xor.samples)).toBe(0.75);
    expect(bestAccuracyOnGrid(datasets.and.samples)).toBe(1);
    expect(bestAccuracyOnGrid(datasets.orNoisy.samples)).toBe(1);
  });
});

describe('Novikoff convergence bound', () => {
  it('bounds the number of updates for AND and the noisy OR', () => {
    const andBound = novikoffBound(datasets.and.samples, andLine);
    expect(andBound).not.toBeNull();
    expect(andBound).toBeCloseTo(51, 0);
    expect(train(zero, datasets.and.samples, 1).updates).toBeLessThanOrEqual(andBound ?? 0);

    const orStar: Params = { w1: 1, w2: 1, b: -0.55 };
    const orBound = novikoffBound(datasets.orNoisy.samples, orStar);
    expect(orBound).not.toBeNull();
    for (const eta of [0.1, 1]) {
      expect(train(zero, datasets.orNoisy.samples, eta).updates).toBeLessThanOrEqual(orBound ?? 0);
    }
  });

  it('is null for a line that does not separate the data', () => {
    expect(novikoffBound(datasets.xor.samples, { w1: 1, w2: 1, b: -0.5 })).toBeNull();
    expect(novikoffBound(datasets.and.samples, zero)).toBeNull();
  });
});

describe('decision line', () => {
  it('has no line when w = 0', () => {
    expect(decisionLine(zero, DOMAIN)).toBeNull();
  });

  it('clips x₁ + x₂ = 1.5 to the domain box [−0.5, 1.5]²', () => {
    const line = decisionLine(andLine, DOMAIN);
    expect(line).not.toBeNull();
    const [p, q] = line ?? [[0, 0], [0, 0]];
    for (const point of [p, q]) {
      expect(preactivation(andLine, point)).toBeCloseTo(0, 9);
      expect(point[0]).toBeGreaterThanOrEqual(DOMAIN.x[0] - 1e-9);
      expect(point[0]).toBeLessThanOrEqual(DOMAIN.x[1] + 1e-9);
    }
    // Corner-to-corner of the box: from (0, 1.5) to (1.5, 0).
    const sorted = [p, q].sort((a, b) => a[0] - b[0]);
    expect(sorted[0][0]).toBeCloseTo(0, 9);
    expect(sorted[0][1]).toBeCloseTo(1.5, 9);
    expect(sorted[1][0]).toBeCloseTo(1.5, 9);
    expect(sorted[1][1]).toBeCloseTo(0, 9);
  });

  it('handles vertical and horizontal lines', () => {
    const vertical = decisionLine({ w1: 1, w2: 0, b: -0.5 }, DOMAIN);
    expect(vertical?.map((p) => p[0])).toEqual([0.5, 0.5]);
    const horizontal = decisionLine({ w1: 0, w2: 2, b: -1 }, DOMAIN);
    expect(horizontal?.map((p) => p[1])).toEqual([0.5, 0.5]);
  });

  it('returns null when the line misses the box', () => {
    expect(decisionLine({ w1: 1, w2: 1, b: -10 }, DOMAIN)).toBeNull();
  });

  it('signed distance is z divided by the norm of w', () => {
    expect(signedDistance({ w1: 3, w2: 4, b: -5 }, [1, 1])).toBeCloseTo((3 + 4 - 5) / 5, 12);
    expect(signedDistance(zero, [1, 1])).toBeNull();
  });

  it('biasThrough moves the line through a point and keeps the direction', () => {
    const moved = biasThrough({ w1: 2, w2: 1, b: 7 }, 0.5, 1);
    expect(moved.w1).toBe(2);
    expect(moved.w2).toBe(1);
    expect(preactivation(moved, [0.5, 1])).toBeCloseTo(0, 12);
  });
});

describe('positive region', () => {
  const area = (poly: readonly (readonly [number, number])[]) => {
    let s = 0;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length];
      s += p[0] * q[1] - q[0] * p[1];
    });
    return Math.abs(s) / 2;
  };

  it('is the whole box when w = 0 and b ≥ 0, and empty when b < 0', () => {
    expect(area(positiveRegion(zero, DOMAIN))).toBeCloseTo(4, 12);
    expect(positiveRegion({ w1: 0, w2: 0, b: -1 }, DOMAIN)).toEqual([]);
  });

  it('cuts the box along x₁ + x₂ = 1.5 into a triangle of area 0.5 · 0.5 / 2', () => {
    // x₁ + x₂ ≥ 1.5 inside [−0.5, 1.5]²: vertices (1.5, 0), (1.5, 1.5), (0, 1.5), area = 1.5² / 2.
    expect(area(positiveRegion(andLine, DOMAIN))).toBeCloseTo(1.125, 12);
  });

  it('contains exactly the points that are classified 1', () => {
    const poly = positiveRegion({ w1: 1, w2: 1, b: -0.55 }, DOMAIN);
    expect(area(poly)).toBeGreaterThan(0);
    // The box splits into the two complementary regions.
    const complement = positiveRegion({ w1: -1, w2: -1, b: 0.55 }, DOMAIN);
    expect(area(poly) + area(complement)).toBeCloseTo(4, 9);
  });
});

describe('the bias is necessary', () => {
  it('without a bias the line passes through the origin, so AND (which needs (0, 0) in class 0) gets at most 2 of 4 right', () => {
    let best = 0;
    for (let i = -12; i <= 12; i++) {
      for (let j = -12; j <= 12; j++) {
        best = Math.max(best, accuracy({ w1: i * 0.25, w2: j * 0.25, b: 0 }, datasets.and.samples));
      }
    }
    expect(best).toBe(0.5);
  });
});
