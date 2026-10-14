import { describe, expect, it } from 'vitest';
import {
  PIXELS,
  brightPixels,
  classCentre,
  clamp,
  crossFade,
  decode,
  decodeLogits,
  epsilonDraw,
  gaussians,
  klToStandardNormal,
  lattice,
  lerp2,
  mulberry32,
  neighbourVote,
  nearest,
  pearson,
  priorSamples,
  reconstructionLoss,
  reparameterize,
  separation,
  sigmoid,
  signedNumber,
  templateMatch,
  type Vec2,
} from './model';
import { MODEL_NAMES } from './model';
import { loadDigitsFromDisk, loadModelFromDisk, readJson } from './testing';

const digits = loadDigitsFromDisk();

describe.each(MODEL_NAMES)('the TypeScript decoder of the %s model reproduces Python', (name) => {
  const model = loadModelFromDisk(name);
  const file = readJson(`model-${name}`) as { references: { z: [number, number]; pixels: number[] }[] };

  it('has the decodings computed in Python for a few z values (including a far corner)', () => {
    expect(file.references.length).toBeGreaterThanOrEqual(5);
    for (const ref of file.references) {
      const image = decode(model.decoder, ref.z);
      expect(image).toHaveLength(PIXELS);
      let worst = 0;
      for (let p = 0; p < PIXELS; p++) worst = Math.max(worst, Math.abs(image[p] - ref.pixels[p]));
      // Python stores 6 decimals: the only difference left is that rounding.
      expect(worst, `z = ${ref.z}`).toBeLessThan(1e-6);
    }
  });

  it('has the per-digit KL of Python (formula 1/2 (mu^2 + sigma^2 - 1 - ln sigma^2) summed over the two dimensions)', () => {
    model.mu.forEach((mu, i) => {
      expect(klToStandardNormal(mu, model.sigma[i]), `digit ${i}`).toBeCloseTo(model.kl[i], 3);
    });
  });

  it('has the reconstruction term of Python for the digits whose pixels are exported', () => {
    const file2 = readJson(`model-${name}`) as { posterior: { reconAtMean: number[] } };
    digits.selected.forEach((point, i) => {
      const logits = decodeLogits(model.decoder, model.mu[point]);
      expect(reconstructionLoss(digits.pixels[i], logits), `digit ${i}`).toBeCloseTo(file2.posterior.reconAtMean[i], 2);
    });
  });

  it('declares beta, a view radius that frames the encoded digits and plausible totals', () => {
    const [low, standard, high] = [0.005, 1, 12];
    expect(model.beta).toBe(name === 'low' ? low : name === 'standard' ? standard : high);
    const inside = model.mu.filter((m) => Math.abs(m[0]) <= model.radius && Math.abs(m[1]) <= model.radius).length;
    expect(inside / model.mu.length).toBeGreaterThan(0.97);
    expect(model.test.negElbo).toBeCloseTo(model.test.recon + model.test.kl, 3);
    expect(model.test.objective).toBeCloseTo(model.test.recon + model.beta * model.test.kl, 3);
    expect(model.curves[0].epoch).toBe(1);
    expect(model.curves.length).toBe(model.epochs);
  });
});

describe('the three models show the effect of beta (what the hard scenario says)', () => {
  const [low, standard, high] = MODEL_NAMES.map(loadModelFromDisk);
  const labels = digits.labels;

  it('a larger beta gives a smaller KL and a larger reconstruction error', () => {
    expect(low.test.kl).toBeGreaterThan(standard.test.kl);
    expect(standard.test.kl).toBeGreaterThan(high.test.kl);
    expect(low.test.recon).toBeLessThanOrEqual(standard.test.recon + 2);
    expect(high.test.recon).toBeGreaterThan(standard.test.recon + 10);
    expect(high.test.kl).toBeLessThan(2.5);
  });

  it('the encoder of the low-beta model is almost deterministic, the one of the high-beta model is not', () => {
    const median = (m: typeof low) => [...m.sigma.map((s) => s[0])].sort((a, b) => a - b)[Math.floor(m.sigma.length / 2)];
    expect(median(low)).toBeLessThan(0.02);
    expect(median(standard)).toBeGreaterThan(0.05);
    expect(median(standard)).toBeLessThan(0.2);
    expect(median(high)).toBeGreaterThan(0.3);
  });

  it('the share of encoded digits inside the circle of radius 2 of the prior grows with beta', () => {
    const share = (m: typeof low) => m.mu.filter((p) => Math.hypot(p[0], p[1]) < 2).length / m.mu.length;
    expect(share(low)).toBeLessThan(0.35);
    expect(share(standard)).toBeGreaterThan(0.6);
    expect(share(high)).toBeGreaterThan(0.9);
  });

  it('the classes overlap more with the large beta', () => {
    const sep = (m: typeof low) => separation(m.mu, labels, 5);
    expect(sep(high)).toBeLessThan(sep(standard) - 0.1);
    expect(sep(standard)).toBeGreaterThan(0.45);
  });
});

describe('the Gaussian KL term', () => {
  it('is 0 for the prior itself and symmetric in the sign of mu', () => {
    expect(klToStandardNormal([0, 0], [1, 1])).toBeCloseTo(0, 12);
    expect(klToStandardNormal([1.5, -0.5], [0.7, 1.3])).toBeCloseTo(klToStandardNormal([-1.5, 0.5], [0.7, 1.3]), 12);
  });

  it('matches the numbers of the lesson (1D: mu = 1, sigma = 0.5 gives 0.8181; 2D sum)', () => {
    const one = 0.5 * (1 + 0.25 - 1 - Math.log(0.25));
    expect(klToStandardNormal([1], [0.5])).toBeCloseTo(one, 12);
    expect(one).toBeCloseTo(0.8181, 4);
    const second = 0.5 * (0.64 + 4 - 1 - Math.log(4));
    expect(klToStandardNormal([1, 0.8], [0.5, 2])).toBeCloseTo(one + second, 12);
    expect(second).toBeCloseTo(1.1269, 4);
  });

  it('is never negative and grows when sigma shrinks or mu moves away', () => {
    for (const mu of [0, 0.3, 2]) for (const sigma of [0.05, 0.5, 1, 3]) expect(klToStandardNormal([mu], [sigma])).toBeGreaterThanOrEqual(0);
    expect(klToStandardNormal([0], [0.1])).toBeGreaterThan(klToStandardNormal([0], [0.5]));
    expect(klToStandardNormal([2], [1])).toBeGreaterThan(klToStandardNormal([1], [1]));
  });
});

describe('the reparameterization step and the seeded noise', () => {
  it('computes z = mu + sigma * eps componentwise', () => {
    expect(reparameterize([1, -2], [0.5, 2], [2, 0.5])).toEqual([2, -1]);
    expect(reparameterize([0.3, 0.4], [0.1, 0.1], [0, 0])).toEqual([0.3, 0.4]);
  });

  it('gives the same numbers for the same seed and draw, other numbers for another draw', () => {
    expect(epsilonDraw(8101, 0)).toEqual(epsilonDraw(8101, 0));
    expect(epsilonDraw(8101, 1)).not.toEqual(epsilonDraw(8101, 0));
    expect(epsilonDraw(8102, 0)).not.toEqual(epsilonDraw(8101, 0));
    expect(priorSamples(8101, 3, 16)).toEqual(priorSamples(8101, 3, 16));
    expect(priorSamples(8101, 3, 16)).toHaveLength(16);
    expect(mulberry32(1)()).toBe(mulberry32(1)());
  });

  it('draws numbers with mean close to 0 and standard deviation close to 1', () => {
    const values = gaussians(8101, 7, 20000);
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(variance - 1)).toBeLessThan(0.05);
    expect(values.every(Number.isFinite)).toBe(true);
  });
});

describe('images and measurements', () => {
  it('sigmoid is stable for huge logits', () => {
    expect(sigmoid(-1000)).toBe(0);
    expect(sigmoid(1000)).toBe(1);
    expect(sigmoid(0)).toBe(0.5);
  });

  it('the reconstruction term is the binary cross-entropy summed over the pixels', () => {
    const x = new Float64Array(PIXELS).fill(0.5);
    expect(reconstructionLoss(x, new Float64Array(PIXELS))).toBeCloseTo(PIXELS * Math.log(2), 9);
    const huge = new Float64Array(PIXELS).fill(-1000);
    expect(Number.isFinite(reconstructionLoss(new Float64Array(PIXELS).fill(1), huge))).toBe(true);
  });

  it('cross-fade is the pixelwise average, and its midpoint has fewer bright pixels than the two images', () => {
    const a = new Float64Array(PIXELS);
    const b = new Float64Array(PIXELS);
    for (let p = 0; p < 100; p++) a[p] = 1;
    for (let p = 100; p < 200; p++) b[p] = 1;
    const mid = crossFade(a, b, 0.5);
    expect(brightPixels(a, 0.5)).toBe(100);
    expect(brightPixels(mid, 0.5)).toBe(0);
    expect(crossFade(a, b, 0)).toEqual(a);
    expect(crossFade(a, b, 1)).toEqual(b);
  });

  it('lerp2 and lattice behave', () => {
    expect(lerp2([0, 0], [2, 4], 0.25)).toEqual([0.5, 1]);
    const cells = lattice(3, 9);
    expect(cells).toHaveLength(81);
    expect(cells[0][0]).toBeCloseTo(-3 + 1 / 3, 12);
    expect(cells[0][1]).toBeCloseTo(3 - 1 / 3, 12);
    expect(cells[80][0]).toBeCloseTo(3 - 1 / 3, 12);
    expect(clamp(5, 0, 1)).toBe(1);
  });

  it('nearest, neighbour vote, class centre and template match', () => {
    const points: Vec2[] = [
      [0, 0],
      [0.1, 0],
      [5, 5],
    ];
    const labels = [1, 1, 2];
    expect(nearest(points, [4.9, 5]).index).toBe(2);
    expect(neighbourVote(points, labels, [0, 0.1], 2)).toEqual({ label: 1, count: 2 });
    expect(classCentre(points, labels, 1)).toEqual([0.05, 0]);
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(templateMatch(digits.classMeans[3], digits.classMeans).label).toBe(3);
  });

  it('prints coordinates with the true minus sign and no negative zero', () => {
    expect(signedNumber(-1.234)).toBe('−1.23');
    expect(signedNumber(-0.001)).toBe('0.00');
    expect(signedNumber(Number.NaN)).toBe('0.00');
    expect(signedNumber(0.5, 1)).toBe('0.5');
  });

  it('never returns NaN even for non-finite latent coordinates', () => {
    const model = loadModelFromDisk('standard');
    for (const z of [[Number.NaN, 1], [Infinity, -Infinity], [1e9, -1e9]] as Vec2[]) {
      const image = decode(model.decoder, z);
      expect(image.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
    }
  });
});
