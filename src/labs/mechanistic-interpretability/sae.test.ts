import { describe, expect, it } from 'vitest';
import { makeRng } from './model';
import {
  RECOVERED_COS,
  SAE_BLOCKS,
  TRUE_W,
  newSae,
  sampleHidden,
  saeLoss,
  saeMetrics,
  saeVerdict,
  trainSaeBlocks,
} from './sae';

describe('saeLoss', () => {
  // The numbers of the pen-and-paper exercise of the lesson.
  const Wenc = [
    [1, 0],
    [0, 1],
    [0.6, 0.8],
  ];
  const benc = [-0.2, -0.2, -0.5];
  const Wdec = [
    [1, 0, 0.6],
    [0, 1, 0.8],
  ];
  const bdec = [0, 0];
  const x = [1, 0.5];

  it('computes the latents, the reconstruction and the two terms of the loss', () => {
    const out = saeLoss(x, Wenc, benc, Wdec, bdec, 0.1);
    expect(out.f[0]).toBeCloseTo(0.8, 12);
    expect(out.f[1]).toBeCloseTo(0.3, 12);
    expect(out.f[2]).toBeCloseTo(0.5, 12);
    expect(out.xhat[0]).toBeCloseTo(1.1, 12);
    expect(out.xhat[1]).toBeCloseTo(0.7, 12);
    expect(out.recon).toBeCloseTo(0.025, 12);
    expect(out.l1).toBeCloseTo(1.6, 12);
    expect(out.loss).toBeCloseTo(0.185, 12);
  });

  it('uses the mean over components for the error and the sum over latents for the penalty', () => {
    const lam1 = saeLoss(x, Wenc, benc, Wdec, bdec, 1).loss;
    const lam0 = saeLoss(x, Wenc, benc, Wdec, bdec, 0).loss;
    expect(lam0).toBeCloseTo(0.025, 12); // (0.1² + 0.2²) / 2, not the sum 0.05
    expect(lam1 - lam0).toBeCloseTo(1.6, 12); // 0.8 + 0.3 + 0.5, not the mean 0.5333
  });

  it('the ReLU zeroes negative pre-activations', () => {
    const out = saeLoss(x, Wenc, [-5, -5, -5], Wdec, bdec, 0.1);
    expect(out.f).toEqual([0, 0, 0]);
    expect(out.l1).toBe(0);
  });
});

describe('data', () => {
  it('hidden vectors are sparse combinations of the pentagon: about 0.25 features on average', () => {
    const rng = makeRng(5);
    let norm0 = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) if (sampleHidden(rng).every((v) => v === 0)) norm0 += 1;
    // P(all five features zero) = 0.95^5
    expect(norm0 / n).toBeCloseTo(Math.pow(0.95, 5), 1);
  });

  it('the true directions are unit vectors', () => {
    for (let i = 0; i < 5; i++) expect(Math.hypot(TRUE_W[0][i], TRUE_W[1][i])).toBeCloseTo(1, 5);
  });
});

describe('training', () => {
  const finish = (k: number, lambda: number, seed: number) => {
    const s = newSae({ k, lambda, seed });
    trainSaeBlocks(s, SAE_BLOCKS);
    return { s, m: saeMetrics(s) };
  };

  it('is deterministic for a seed', () => {
    const a = newSae({ k: 6, lambda: 0.2, seed: 3 });
    const b = newSae({ k: 6, lambda: 0.2, seed: 3 });
    trainSaeBlocks(a, 10);
    trainSaeBlocks(b, 10);
    expect(a.Wdec).toEqual(b.Wdec);
    expect(a.history).toEqual(b.history);
  });

  it('keeps the decoder columns at unit norm', () => {
    const { s } = finish(8, 0.2, 1);
    for (let j = 0; j < 8; j++) expect(Math.hypot(s.Wdec[0][j], s.Wdec[1][j])).toBeCloseTo(1, 10);
  });

  it('a moderate λ with k = 5 recovers all five directions with no dead latent and L0 near the true 0.25', () => {
    for (const seed of [1, 2, 3]) {
      const { m } = finish(5, 0.2, seed);
      expect(m.recovered).toBe(5);
      expect(m.deadCount).toBe(0);
      expect(m.l0).toBeGreaterThan(0.1);
      expect(m.l0).toBeLessThan(0.33);
      expect(m.recon).toBeLessThan(0.02);
    }
  });

  it('a weak penalty (λ = 0.03) finds fewer directions and fires more latents than the truth', () => {
    for (const seed of [1, 2, 3]) {
      const { m } = finish(5, 0.03, seed);
      expect(m.recovered).toBeLessThanOrEqual(3);
      expect(m.l0).toBeGreaterThan(0.33);
      expect(m.recon).toBeLessThan(0.001);
    }
  });

  it('a strong penalty (λ = 1) turns the latents off and the error approaches that of always answering 0', () => {
    for (const seed of [1, 2, 3]) {
      const { m } = finish(5, 1, seed);
      expect(m.recovered).toBeLessThanOrEqual(2);
      expect(m.l0).toBeLessThan(0.05);
      expect(m.recon).toBeGreaterThan(0.025);
      expect(m.recon).toBeLessThan(0.05);
    }
  });

  it('k = 3 latents can recover at most three directions', () => {
    for (const seed of [1, 2, 3]) {
      const { m } = finish(3, 0.2, seed);
      expect(m.recovered).toBeLessThanOrEqual(3);
      expect(m.recon).toBeGreaterThan(0.008);
    }
  });

  it('k = 10 still recovers five directions and leaves some latents dead', () => {
    for (const seed of [1, 2, 3]) {
      const { m } = finish(10, 0.2, seed);
      expect(m.recovered).toBe(5);
      expect(m.deadCount).toBeGreaterThanOrEqual(1);
    }
  });

  it('dead latents have no cosine (NaN) and live ones are matched against the true directions', () => {
    const { m } = finish(10, 0.2, 1);
    m.dead.forEach((dead, j) => {
      for (const c of m.cos[j]) {
        if (dead) expect(Number.isNaN(c)).toBe(true);
        else {
          expect(c).toBeGreaterThanOrEqual(-1 - 1e-9);
          expect(c).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    });
    expect(RECOVERED_COS).toBe(0.95);
  });

  it('the verdicts', () => {
    expect(saeVerdict(5, 5, 0.2)).toBe('ok');
    expect(saeVerdict(3, 2, 0.2)).toBe('few');
    expect(saeVerdict(5, 3, 0.4)).toBe('redundant');
    expect(saeVerdict(5, 1, 0.01)).toBe('shrunk');
  });

  it('the loss falls during training', () => {
    const { s } = finish(8, 0.2, 1);
    expect(s.history.length).toBe(SAE_BLOCKS + 1);
    expect(s.history[SAE_BLOCKS]).toBeLessThan(s.history[0] / 3);
  });
});
