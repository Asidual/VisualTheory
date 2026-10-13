import { describe, expect, it } from 'vitest';
import { fromPosition } from '../../components/lab-kit/scale';
import { LR_RANGE } from './scenarios';
import {
  DEFAULT_RUN,
  isOscillating,
  norm,
  objectives,
  run,
  stabilityLimit,
  step,
  type ObjectiveId,
  type Outcome,
  type Vec2,
} from './model';

describe('step', () => {
  it('moves against the gradient: bowl (1,0), eta 0.1 -> (0.8,0)', () => {
    const p1 = step(objectives.bowl, [1, 0], 0.1);
    expect(p1[0]).toBeCloseTo(0.8, 12);
    expect(p1[1]).toBeCloseTo(0, 12);
    const p2 = step(objectives.bowl, p1, 0.1);
    expect(p2[0]).toBeCloseTo(0.64, 12);
  });
});

describe('norm', () => {
  it('is the Euclidean norm', () => {
    expect(norm([3, 4])).toBe(5);
    expect(norm([0, 0])).toBe(0);
  });
});

describe('analytic gradients', () => {
  const h = 1e-6;
  const samples: Vec2[] = [
    [0.7, -0.4],
    [-1.3, 1.1],
    [1.9, 0.2],
  ];
  for (const id of Object.keys(objectives) as ObjectiveId[]) {
    it(`${id} matches central finite differences`, () => {
      const obj = objectives[id];
      for (const [x, y] of samples) {
        const [gx, gy] = obj.grad([x, y]);
        const fx = (obj.f([x + h, y]) - obj.f([x - h, y])) / (2 * h);
        const fy = (obj.f([x, y + h]) - obj.f([x, y - h])) / (2 * h);
        expect(gx).toBeCloseTo(fx, 4);
        expect(gy).toBeCloseTo(fy, 4);
      }
    });
  }
});

describe('stabilityLimit', () => {
  it('is 2 / curvature', () => {
    expect(stabilityLimit(2)).toBe(1);
    expect(stabilityLimit(20)).toBe(0.1);
  });
});

describe('isOscillating', () => {
  it('is false on a monotone path', () => {
    const points: Vec2[] = Array.from({ length: 30 }, (_, k) => [1 - k * 0.03, 0.5] as Vec2);
    expect(isOscillating(points)).toBe(false);
  });
  it('is true on a back-and-forth path', () => {
    const points: Vec2[] = Array.from({ length: 30 }, (_, k) => [k % 2 === 0 ? 1 : -1, 0] as Vec2);
    expect(isOscillating(points)).toBe(true);
  });
  it('is false when there are too few points', () => {
    expect(isOscillating([[0, 0], [1, 0], [0, 0]])).toBe(false);
  });
});

describe('run: verified outcomes', () => {
  const cases: {
    objective: ObjectiveId;
    start: Vec2;
    lr: number;
    outcome: Outcome;
    end?: Vec2;
    steps?: number;
  }[] = [
    { objective: 'bowl', start: [1.6, 1.2], lr: 0.1, outcome: 'converged', end: [0, 0], steps: 69 },
    { objective: 'bowl', start: [1.6, 1.2], lr: 0.01, outcome: 'slow' },
    { objective: 'bowl', start: [1.6, 1.2], lr: 1.0, outcome: 'oscillating' },
    { objective: 'bowl', start: [1.6, 1.2], lr: 1.05, outcome: 'diverged', steps: 66 },
    { objective: 'valley', start: [1.8, 0.8], lr: 0.05, outcome: 'converged', steps: 144 },
    { objective: 'valley', start: [1.8, 0.8], lr: 0.09, outcome: 'converged', steps: 77 },
    { objective: 'valley', start: [1.8, 0.8], lr: 0.1, outcome: 'oscillating' },
    { objective: 'valley', start: [1.8, 0.8], lr: 0.11, outcome: 'diverged', steps: 33 },
    { objective: 'twoWells', start: [0.1, 1.5], lr: 0.05, outcome: 'converged', end: [1, 0] },
    { objective: 'twoWells', start: [-0.1, 1.5], lr: 0.05, outcome: 'converged', end: [-1, 0] },
    { objective: 'twoWells', start: [0, 1.5], lr: 0.05, outcome: 'converged', end: [0, 0] },
    { objective: 'twoWells', start: [0.1, 1.5], lr: 0.3, outcome: 'oscillating' },
  ];

  for (const c of cases) {
    it(`${c.objective} from (${c.start}) with eta ${c.lr} -> ${c.outcome}`, () => {
      const r = run(objectives[c.objective], c.start, c.lr);
      expect(r.outcome).toBe(c.outcome);
      if (c.end) {
        const last = r.points[r.points.length - 1];
        expect(Math.hypot(last[0] - c.end[0], last[1] - c.end[1])).toBeLessThan(1e-3);
      }
      if (c.steps !== undefined) expect(r.points.length - 1).toBe(c.steps);
    });
  }

  it('bowl with eta 0.01 is still ~8.2e-5 from the minimum after 500 steps', () => {
    const r = run(objectives.bowl, [1.6, 1.2], 0.01);
    const last = r.points[r.points.length - 1];
    expect(r.points).toHaveLength(DEFAULT_RUN.maxSteps + 1);
    expect(Math.hypot(last[0], last[1])).toBeCloseTo(8.2e-5, 6);
  });

  it('bowl with eta 1 flips (x, y) to (-x, -y) at every step', () => {
    const r = run(objectives.bowl, [1.6, 1.2], 1);
    expect(r.points[1][0]).toBeCloseTo(-1.6, 12);
    expect(r.points[1][1]).toBeCloseTo(-1.2, 12);
    expect(r.points[2][0]).toBeCloseTo(1.6, 12);
  });

  it('valley with eta 0.1 bounces y between +0.8 and -0.8 while x reaches 0', () => {
    const r = run(objectives.valley, [1.8, 0.8], 0.1);
    const last = r.points[r.points.length - 1];
    expect(Math.abs(last[0])).toBeLessThan(1e-6);
    expect(Math.abs(last[1])).toBeCloseTo(0.8, 6);
  });

  it('twoWells with eta 0.3 settles on a 2-cycle x ~ 0.731 <-> 1.140', () => {
    const r = run(objectives.twoWells, [0.1, 1.5], 0.3);
    const xs = r.points.slice(-2).map((p) => p[0]).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(0.731, 3);
    expect(xs[1]).toBeCloseTo(1.14, 2);
  });
});

describe('run: invariants', () => {
  it('points, losses and gradients always have the same length', () => {
    for (const lr of [0.01, 0.1, 1, 1.05]) {
      const r = run(objectives.bowl, [1.6, 1.2], lr);
      expect(r.losses).toHaveLength(r.points.length);
      expect(r.gradients).toHaveLength(r.points.length);
    }
  });

  it('gradients[k] is the gradient at points[k]', () => {
    const r = run(objectives.valley, [1.8, 0.8], 0.05);
    for (const k of [0, 5, r.points.length - 1]) {
      expect(r.gradients[k]).toEqual(objectives.valley.grad(r.points[k]));
      expect(r.losses[k]).toBe(objectives.valley.f(r.points[k]));
    }
  });

  it('a diverged run stops past the divergence limit within maxSteps + 1 points', () => {
    const r = run(objectives.bowl, [1.6, 1.2], 1.05);
    expect(r.outcome).toBe('diverged');
    expect(r.losses[r.losses.length - 1]).toBeGreaterThan(DEFAULT_RUN.divergenceLimit);
    expect(r.points.length).toBeLessThanOrEqual(501);
    expect(r.losses.slice(0, -1).every((l) => l <= DEFAULT_RUN.divergenceLimit)).toBe(true);
  });

  it('a huge learning rate never produces NaN coordinates in the stored path', () => {
    const r = run(objectives.twoWells, [1.9, 1.9], 50);
    expect(r.outcome).toBe('diverged');
    expect(r.points.flat().every((v) => !Number.isNaN(v))).toBe(true);
  });

  it('starting on a stationary point converges immediately', () => {
    const r = run(objectives.bowl, [0, 0], 0.1);
    expect(r.outcome).toBe('converged');
    expect(r.points).toHaveLength(1);
  });

  it('honours custom options', () => {
    const r = run(objectives.bowl, [1.6, 1.2], 0.01, { maxSteps: 10 });
    expect(r.points).toHaveLength(11);
    expect(r.outcome).toBe('slow');
  });
});

describe('run: classification of bounded non-monotone paths', () => {
  it('twoWells with eta in 0.39..0.46 jumps around, so it is not "slow" (a larger eta would diverge)', () => {
    for (const lr of [0.399, 0.401, 0.42, 0.45, 0.46]) {
      expect(run(objectives.twoWells, [0.1, 1.5], lr).outcome, `eta=${lr}`).toBe('oscillating');
    }
  });

  it('"slow" is only reported while the loss is still falling, over the whole slider range', () => {
    const lrs = Array.from({ length: 1001 }, (_, i) =>
      fromPosition(i, LR_RANGE.min, LR_RANGE.max, 'log'),
    );
    for (const [id, start] of [
      ['bowl', [1.6, 1.2]],
      ['valley', [1.8, 0.8]],
      ['twoWells', [0.1, 1.5]],
    ] as const) {
      for (const lr of lrs) {
        const r = run(objectives[id], start, lr);
        if (r.outcome !== 'slow') continue;
        const tail = r.losses.slice(-11);
        expect(
          tail.every((l, i) => i === 0 || l <= tail[i - 1]),
          `${id} eta=${lr} was labelled slow but the loss rises`,
        ).toBe(true);
      }
    }
  });
});
