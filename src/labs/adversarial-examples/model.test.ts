import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { backward } from '../cnn-interpretability/model';
import { CLASSES, forward, parseNetwork, softmax } from '../mnist-live/model';
import * as M from './model';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const network = parseNetwork(JSON.parse(readFileSync(join(dir, 'weights.json'), 'utf8')))!;
const samples: M.Sample[] = JSON.parse(readFileSync(join(dir, 'samples.json'), 'utf8')).samples;
const find = (id: string) => samples.findIndex((s) => s.id === id);

/** A smooth-random image: no ties between pooling windows, so the network is differentiable at it. */
function randomImage(seed: number): Float64Array {
  const rng = M.makeRng(seed);
  return Float64Array.from({ length: M.PIXELS }, () => 0.2 + 0.6 * rng());
}

describe('cross-entropy', () => {
  it('equals −log softmax of the label and is stable for very large logits', () => {
    const z = [1, 2, 3, -1, 0, 0.5, 2, 1, -2, 4];
    const p = softmax(z);
    for (const y of [0, 3, 9]) expect(M.crossEntropy(z, y)).toBeCloseTo(-Math.log(p[y]), 12);
    expect(M.crossEntropy([1000, 0, 0], 0)).toBeCloseTo(0, 12);
    expect(M.crossEntropy([1000, 0, 0], 1)).toBeCloseTo(1000, 6);
  });
});

describe('gradient of the loss with respect to the pixels', () => {
  it('is Σ_k (p_k − y_k) ∂z_k/∂x: one backward pass equals the sum of ten', () => {
    const x = randomImage(2);
    const act = forward(network, x);
    for (const label of [0, 4, 9]) {
      const slow = new Float64Array(M.PIXELS);
      for (let k = 0; k < CLASSES; k++) {
        const weight = act.probabilities[k] - (k === label ? 1 : 0);
        const { input } = backward(network, act, k);
        for (let i = 0; i < M.PIXELS; i++) slow[i] += weight * input[i];
      }
      const fast = M.lossGradient(network, x, label).grad;
      const scale = Math.max(...slow.map(Math.abs));
      for (let i = 0; i < M.PIXELS; i++) expect(Math.abs(fast[i] - slow[i])).toBeLessThan(1e-12 * scale + 1e-15);
    }
  });

  it('matches central finite differences of the cross-entropy', () => {
    const x = randomImage(5);
    const label = 3;
    const { grad } = M.lossGradient(network, x, label);
    const eps = 1e-6;
    for (let i = 0; i < M.PIXELS; i += 47) {
      const up = Float64Array.from(x);
      const down = Float64Array.from(x);
      up[i] += eps;
      down[i] -= eps;
      const numeric = (M.crossEntropy(forward(network, up).logits, label) - M.crossEntropy(forward(network, down).logits, label)) / (2 * eps);
      expect(Math.abs(numeric - grad[i])).toBeLessThan(1e-5 * (1 + Math.abs(grad[i])));
    }
  });

  it('points uphill: a small step along it raises the loss (all 16 samples)', () => {
    for (const sample of samples) {
      const x = M.sampleImage(sample);
      const { grad, evaluation } = M.lossGradient(network, x, sample.label);
      const up = M.fgsm(x, grad, 0.01);
      expect(M.evaluate(network, up, sample.label).loss, sample.id).toBeGreaterThan(evaluation.loss);
    }
  });
});

describe('FGSM, projection and random noise', () => {
  it('fgsm moves by exactly ε·sign(gradient) and clips to [0, 1]', () => {
    const out = M.fgsm([0.5, 0, 1, 0.5, 0.2], [3, -2, 5, 0, -0.1], 0.1);
    expect(Array.from(out).map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0.6, 0, 1, 0.5, 0.1]);
  });

  it('fgsm uses the sign, not the gradient: a huge gradient moves a pixel by the same ε', () => {
    const out = M.fgsm([0.5, 0.5], [1e-9, 1e9], 0.1);
    expect(out[0]).toBeCloseTo(0.6, 12);
    expect(out[1]).toBeCloseTo(0.6, 12);
  });

  it('projectLinf projects around the clean image and then clips', () => {
    const x = [0.2, 0.9, 0.0];
    const out = M.projectLinf([0.7, 0.5, -0.3], x, 0.1);
    expect(Array.from(out).map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0.3, 0.8, 0]);
    const outside = M.projectLinf([0.97, 1.4, 0.05], [0.95, 0.99, 0], 0.1);
    expect(Math.max(...outside)).toBeLessThanOrEqual(1);
  });

  it('random signs are ±1, seeded, and about half and half', () => {
    const a = M.randomSigns(7);
    expect(Array.from(a)).toEqual(Array.from(M.randomSigns(7)));
    expect(Array.from(M.randomSigns(8))).not.toEqual(Array.from(a));
    expect(a.every((v) => v === 1 || v === -1)).toBe(true);
    const plus = a.filter((v) => v === 1).length;
    expect(plus).toBeGreaterThan(340);
    expect(plus).toBeLessThan(444);
  });

  it('noisy keeps the pixels in [0, 1] and within ε of the original', () => {
    const x = M.sampleImage(samples[9]);
    const n = M.noisy(x, M.randomSigns(M.noiseSeed(9)), 0.3);
    const { linf } = M.norms(n, x);
    expect(linf).toBeLessThanOrEqual(0.3 + 1e-12);
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(1);
  });

  it('norms: L∞ is the largest change, L2 the Euclidean length', () => {
    const { linf, l2 } = M.norms([0, 0.3, 0.4], [0, 0, 0]);
    expect(linf).toBeCloseTo(0.4, 12);
    expect(l2).toBeCloseTo(0.5, 12);
  });
});

describe('PGD', () => {
  const x = M.sampleImage(samples[find('d3')]);

  it('with one step of size ε it is FGSM', () => {
    const grad = M.lossGradient(network, x, 3).grad;
    const run = M.pgd(network, x, 3, { eps: 0.15, alpha: 0.15, steps: 1, targeted: false, target: 0 });
    expect(run).toHaveLength(2);
    expect(Array.from(run[1].x)).toEqual(Array.from(M.fgsm(x, grad, 0.15)));
  });

  it('starts from the clean image, never leaves the ε-ball nor [0, 1], and is deterministic', () => {
    const settings = { eps: 0.15, alpha: 0.04, steps: 10, targeted: false, target: 0 };
    const run = M.pgd(network, x, 3, settings);
    expect(run).toHaveLength(11);
    expect(Array.from(run[0].x)).toEqual(Array.from(x));
    expect(run[0].linf).toBe(0);
    for (const step of run) {
      expect(step.linf).toBeLessThanOrEqual(0.15 + 1e-12);
      expect(Math.min(...step.x)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...step.x)).toBeLessThanOrEqual(1);
    }
    expect(M.pgd(network, x, 3, settings).map((s) => s.loss)).toEqual(run.map((s) => s.loss));
  });

  it('the L∞ norm grows by α per step until the projection stops it at ε', () => {
    const run = M.pgd(network, x, 3, { eps: 0.15, alpha: 0.04, steps: 10, targeted: false, target: 0 });
    const linf = run.map((s) => s.linf);
    [0, 0.04, 0.08, 0.12, 0.15, 0.15].forEach((v, t) => expect(linf[t]).toBeCloseTo(v, 9));
  });

  it('untargeted: the loss of the true class ends higher than it started; targeted: the loss of the target ends lower', () => {
    const untargeted = M.pgd(network, x, 3, { eps: 0.15, alpha: 0.04, steps: 10, targeted: false, target: 0 });
    expect(untargeted[10].loss).toBeGreaterThan(untargeted[0].loss + 1);
    const targeted = M.pgd(network, x, 3, { eps: 0.2, alpha: 0.04, steps: 15, targeted: true, target: 8 });
    expect(targeted[15].loss).toBeLessThan(targeted[0].loss / 100);
  });

  it('succeeded: wrong class for untargeted, the target class for targeted', () => {
    expect(M.succeeded({ prediction: 5 }, 3, { targeted: false, target: 0 })).toBe(true);
    expect(M.succeeded({ prediction: 3 }, 3, { targeted: false, target: 0 })).toBe(false);
    expect(M.succeeded({ prediction: 5 }, 3, { targeted: true, target: 8 })).toBe(false);
    expect(M.succeeded({ prediction: 8 }, 3, { targeted: true, target: 8 })).toBe(true);
  });
});

describe('accuracy against ε (the 16 samples)', () => {
  const counts = (kind: M.AttackKind) => M.CURVE_EPS.map((eps) => M.correctCount(network, samples, kind, eps));
  let result: Record<M.AttackKind, number[]>;
  beforeAll(() => {
    result = { random: counts('random'), fgsm: counts('fgsm'), pgd: counts('pgd') };
  }, 60000);

  it('at ε = 0 every attack gives the clean accuracy: 15 of 16 (the ambiguous 4/9 is wrong already)', () => {
    expect(M.CURVE_EPS[0]).toBe(0);
    for (const kind of M.ATTACKS) expect(result[kind][0], kind).toBe(15);
    expect(M.accuracyAt(network, samples, 'fgsm', 0)).toBeCloseTo(15 / 16, 12);
  });

  it('random noise barely matters: at least 12 of 16 survive even at ε = 0.3', () => {
    expect(Math.min(...result.random)).toBeGreaterThanOrEqual(12);
    expect(result.random[M.CURVE_EPS.indexOf(0.1)]).toBe(16);
  });

  it('FGSM and PGD destroy the accuracy, and PGD is never weaker than FGSM', () => {
    M.CURVE_EPS.forEach((eps, i) => {
      expect(result.pgd[i], `ε = ${eps}`).toBeLessThanOrEqual(result.fgsm[i]);
    });
    expect(result.fgsm[M.CURVE_EPS.indexOf(0.1)]).toBe(7);
    expect(result.pgd[M.CURVE_EPS.indexOf(0.1)]).toBe(3);
    expect(result.fgsm[M.CURVE_EPS.indexOf(0.15)]).toBe(2);
    expect(result.pgd[M.CURVE_EPS.indexOf(0.15)]).toBe(0);
    expect(result.fgsm.at(-1)).toBe(0);
    expect(result.pgd.at(-1)).toBe(0);
  });
});
