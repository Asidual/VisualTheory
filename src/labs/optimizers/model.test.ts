import { describe, expect, it } from 'vitest';
import {
  TOLERANCE,
  momentumLimit,
  nesterovLimit,
  optimizerIds,
  pointAt,
  runRace,
  simulate,
  standing,
  surfaces,
  type Hyper,
  type Surface,
  type Vec2,
} from './model';

const HYPER: Hyper = { lr: 0.1, lrAdaptive: 0.1, beta: 0.9, beta1: 0.9, beta2: 0.999 };

/** f = x² + c·y², the surface of the worked examples in the lesson. */
const parabola = (c: number): Surface => ({
  id: 'valley',
  f: ([x, y]) => x * x + c * y * y,
  grad: ([x, y]) => [2 * x, 2 * c * y],
  domain: { x: [-2, 2], y: [-2, 2] },
  tex: '',
  plain: '',
  minima: [[0, 0]],
  fMin: 0,
  shade: (v) => v,
});

describe('surfaces', () => {
  it('have zero gradient and the declared value at their minima', () => {
    for (const surface of Object.values(surfaces)) {
      for (const m of surface.minima) {
        expect(Math.hypot(...surface.grad(m))).toBeCloseTo(0, 12);
        expect(surface.f(m)).toBeCloseTo(surface.fMin, 12);
      }
    }
  });

  it('have the saddle at (0, 0) with zero gradient', () => {
    expect(surfaces.saddle.saddle).toEqual([0, 0]);
    expect(Math.hypot(...surfaces.saddle.grad([0, 0]))).toBe(0);
    expect(surfaces.saddle.f([0, 0])).toBeGreaterThan(surfaces.saddle.fMin);
  });

  it('have analytic gradients that match finite differences', () => {
    const h = 1e-6;
    for (const surface of Object.values(surfaces)) {
      for (const p of [
        [0.7, -0.4],
        [-1.1, 1.3],
        [0.2, 0.9],
      ] as Vec2[]) {
        const g = surface.grad(p);
        const gx = (surface.f([p[0] + h, p[1]]) - surface.f([p[0] - h, p[1]])) / (2 * h);
        const gy = (surface.f([p[0], p[1] + h]) - surface.f([p[0], p[1] - h])) / (2 * h);
        expect(g[0]).toBeCloseTo(gx, 4);
        expect(g[1]).toBeCloseTo(gy, 4);
      }
    }
  });
});

describe('update rules (worked examples of the lesson)', () => {
  it('SGD: x ← x − η·2x multiplies x by 0.8 for η = 0.1', () => {
    const t = simulate(parabola(1), 'sgd', [1, 0], HYPER, 3);
    [0.8, 0.64, 0.512].forEach((v, i) => expect(t.points[i + 1][0]).toBeCloseTo(v, 12));
  });

  it('Momentum with β = 0.9: 0.8, 0.46, 0.062, −0.3086', () => {
    const t = simulate(parabola(1), 'momentum', [1, 0], HYPER, 4);
    [0.8, 0.46, 0.062, -0.3086].forEach((v, i) => expect(t.points[i + 1][0]).toBeCloseTo(v, 10));
  });

  it('Momentum with β = 0.5: 0.8, 0.54, 0.302', () => {
    const t = simulate(parabola(1), 'momentum', [1, 0], { ...HYPER, beta: 0.5 }, 3);
    [0.8, 0.54, 0.302].forEach((v, i) => expect(t.points[i + 1][0]).toBeCloseTo(v, 10));
  });

  it('Nesterov with β = 0.9: 0.8, 0.496, 0.17792, −0.0866816', () => {
    const t = simulate(parabola(1), 'nesterov', [1, 0], HYPER, 4);
    [0.8, 0.496, 0.17792, -0.0866816].forEach((v, i) => expect(t.points[i + 1][0]).toBeCloseTo(v, 10));
  });

  it('RMSProp: after one step s₁ = 0.1·g², so the step has size η/√0.1 ≈ 3.16·η', () => {
    const t = simulate(parabola(1), 'rmsprop', [1, 0], { ...HYPER, lrAdaptive: 0.1 }, 1);
    expect(1 - t.points[1][0]).toBeCloseTo(0.1 / Math.sqrt(0.1), 6);
  });

  it('Adam: the first step is exactly η·sign(g) in every coordinate, whatever the scale of g', () => {
    const t = simulate(parabola(25), 'adam', [1, 1], HYPER, 1);
    expect(t.points[1][0]).toBeCloseTo(0.9, 6);
    expect(t.points[1][1]).toBeCloseTo(0.9, 6);
  });

  it('Adam, two steps by hand (pen-and-paper exercise): θ₂ ≈ (0.80041, 0.80041)', () => {
    const t = simulate(parabola(25), 'adam', [1, 1], HYPER, 2);
    expect(t.points[2][0]).toBeCloseTo(0.800412, 5);
    expect(t.points[2][1]).toBeCloseTo(0.800412, 5);
  });

  it('without bias correction the first Adam step would be (1 − β₁)/√(1 − β₂) ≈ 3.16 times too long', () => {
    expect((1 - 0.9) / Math.sqrt(1 - 0.999)).toBeCloseTo(3.1623, 4);
  });

  it('with β = 0, Momentum and Nesterov are exactly SGD', () => {
    const race = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.05, beta: 0 }, 50);
    expect(race.momentum.points).toEqual(race.sgd.points);
    expect(race.nesterov.points).toEqual(race.sgd.points);
  });

  it('every racer starts from the same point and the budget caps the length of the path', () => {
    const race = runRace(surfaces.saddle, [1.2, 0.0001], { ...HYPER, lr: 0.05, lrAdaptive: 0.05 }, 30);
    for (const id of optimizerIds) {
      expect(race[id].points[0]).toEqual([1.2, 0.0001]);
      expect(race[id].points).toHaveLength(31);
      expect(race[id].gaps).toHaveLength(31);
      expect(pointAt(race[id], 1000)).toEqual(race[id].points[30]);
    }
  });
});

describe('stability limits of the lesson', () => {
  const converges = (id: 'sgd' | 'momentum' | 'nesterov', lr: number, beta: number) => {
    const t = simulate(surfaces.valley, id, [2, 0.8], { ...HYPER, lr, beta }, 600);
    return t.divergedAt === null && t.reachedAt !== null;
  };

  it('quotes the limits 2/λ, 2(1+β)/λ and 2(1+β)/((1+2β)λ) for λ = 25, β = 0.8', () => {
    expect(2 / 25).toBeCloseTo(0.08, 12);
    expect(momentumLimit(25, 0.8)).toBeCloseTo(0.144, 12);
    expect(nesterovLimit(25, 0.8)).toBeCloseTo(3.6 / 65, 12);
  });

  it('Momentum converges just below its limit and diverges just above it', () => {
    expect(converges('momentum', 0.14, 0.8)).toBe(true);
    expect(converges('momentum', 0.15, 0.8)).toBe(false);
  });

  it('Nesterov converges just below its (tighter) limit and diverges just above it', () => {
    expect(converges('nesterov', 0.05, 0.8)).toBe(true);
    expect(converges('nesterov', 0.06, 0.8)).toBe(false);
  });

  it('SGD converges below 2/λ and does not above it', () => {
    expect(converges('sgd', 0.075, 0)).toBe(true);
    expect(converges('sgd', 0.085, 0)).toBe(false);
  });

  it('the optimal pair for curvatures 1 and 25 (η = 1/9, β = 4/9) contracts by about 2/3 per step', () => {
    const t = simulate(surfaces.valley, 'momentum', [2, 0.8], { ...HYPER, lr: 1 / 9, beta: 4 / 9 }, 40);
    const dist = (k: number) => Math.hypot(...t.points[k]);
    // Over 10 steps the distance shrinks by (2/3)^10 up to a modest factor from the oscillation.
    const ratio = dist(20) / dist(10);
    expect(ratio).toBeLessThan((2 / 3) ** 10 * 4);
    expect(ratio).toBeGreaterThan((2 / 3) ** 10 / 4);
  });

  it('per-step contraction: SGD at its best η 12/13, optimal Momentum 2/3, a ratio of about √κ = 5 in the log', () => {
    expect(Math.log(2 / 3) / Math.log(12 / 13)).toBeCloseTo(5.07, 2);
    expect(Math.sqrt(25)).toBe(5);
  });
});

describe('race bookkeeping', () => {
  it('stops a diverging racer instead of producing non-finite numbers', () => {
    const t = simulate(surfaces.valley, 'sgd', [2, 0.8], { ...HYPER, lr: 0.5 }, 500);
    expect(t.divergedAt).not.toBeNull();
    expect(t.reachedAt).toBeNull();
    for (const p of t.points) expect(p.every(Number.isFinite)).toBe(true);
    expect(t.gaps.every(Number.isFinite)).toBe(true);
    expect(t.points.length).toBeLessThan(500);
  });

  it('counts the arrival only if the racer stays below the tolerance until the end', () => {
    // A racer that diverges has not arrived, even if it passed through the finish line on the way.
    const race = runRace(surfaces.banana, [-1, 1], { ...HYPER, lr: 0.02, beta: 0.9 }, 200);
    expect(race.nesterov.divergedAt).not.toBeNull();
    expect(race.nesterov.reachedAt).toBeNull();
    // A racer that arrives keeps gap ≤ tolerance from reachedAt on.
    const arrived = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.05, beta: 0.8 }, 100).nesterov;
    expect(arrived.reachedAt).not.toBeNull();
    for (const gap of arrived.gaps.slice(arrived.reachedAt!)) expect(gap).toBeLessThanOrEqual(TOLERANCE);
    expect(arrived.gaps[arrived.reachedAt! - 1]).toBeGreaterThan(TOLERANCE);
  });

  it('standing: racing, then winner (with ties), then nobody at the end of the budget', () => {
    const race = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.05, lrAdaptive: 0.05, beta: 0.8 }, 100);
    const all = [...optimizerIds];
    expect(standing(race, all, 5, 100)).toEqual({ kind: 'racing' });
    const first = race.nesterov.reachedAt!;
    expect(standing(race, all, first, 100)).toEqual({ kind: 'winner', ids: ['nesterov'], step: first });
    // Without Nesterov the next one wins.
    const without = all.filter((id) => id !== 'nesterov');
    expect(standing(race, without, 100, 100)).toMatchObject({ kind: 'winner', ids: ['momentum'] });
    // With β = 0 the three plain racers tie.
    const tie = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.05, beta: 0 }, 100);
    expect(standing(tie, ['sgd', 'momentum', 'nesterov'], 100, 100)).toMatchObject({
      kind: 'winner',
      ids: ['sgd', 'momentum', 'nesterov'],
    });
  });

  it('standing: nobody when the budget is used up (or everybody has diverged)', () => {
    const slow = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.001, lrAdaptive: 0.002, beta: 0 }, 20);
    expect(standing(slow, [...optimizerIds], 20, 20)).toEqual({ kind: 'nobody' });
    const boom = runRace(surfaces.valley, [2, 0.8], { ...HYPER, lr: 0.5, beta: 0 }, 100);
    expect(standing(boom, ['sgd'], 100, 100)).toEqual({ kind: 'nobody' });
    const divergedAt = boom.sgd.divergedAt!;
    expect(standing(boom, ['sgd'], divergedAt, 100)).toEqual({ kind: 'nobody' });
    expect(standing(boom, ['sgd'], divergedAt - 1, 100)).toEqual({ kind: 'racing' });
  });
});
