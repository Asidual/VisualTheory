import { describe, expect, it } from 'vitest';
import {
  MODEL_NAMES,
  PIXELS,
  STRIP,
  brightPixels,
  decode,
  decodeLogits,
  epsilonDraw,
  interpolationStrips,
  klToStandardNormal,
  lattice,
  nearest,
  nearestIndices,
  neighbourVote,
  priorSamples,
  reconstructionLoss,
  reparameterize,
  separation,
  templateMatch,
  type Vec2,
} from './model';
import { SEED, getScenario, scenarios, type VaeParams } from './scenarios';
import { allModels, loadDigitsFromDisk } from './testing';

const models = allModels();
const digits = loadDigitsFromDisk();
const params = (id: 'easy' | 'medium' | 'hard', index: number): VaeParams => ({ ...getScenario(id).params, ...getScenario(id).prompts[index].apply });

describe('the scenarios', () => {
  it('are easy, medium and hard, each with at least one guided prompt and at least 3 in total', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.reduce((n, s) => n + s.prompts.length, 0)).toBeGreaterThanOrEqual(3);
  });

  it('have texts in both languages for every title, description, prompt and explanation', () => {
    for (const s of scenarios) {
      for (const text of [s.title, s.description, ...s.prompts.flatMap((p) => [p.text, p.explanation])]) {
        expect(text.it.length).toBeGreaterThan(10);
        expect(text.en.length).toBeGreaterThan(10);
      }
    }
  });

  it('only use positions that exist: z inside the plane of its model, digits 0-99, t on the 9 positions of the strips', () => {
    for (const s of scenarios) {
      const all = [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))];
      for (const p of all) {
        const radius = models[p.model].radius;
        expect(Math.abs(p.z[0])).toBeLessThanOrEqual(radius);
        expect(Math.abs(p.z[1])).toBeLessThanOrEqual(radius);
        for (const i of [p.a, p.b, p.digit]) expect(Number.isInteger(i) && i >= 0 && i < 100).toBe(true);
        expect(p.a).not.toBe(p.b);
        expect(Math.abs(p.t * (STRIP - 1) - Math.round(p.t * (STRIP - 1)))).toBeLessThan(1e-9);
        expect(p.draw).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('start the easy and medium scenarios on the standard VAE and the hard one on the small beta', () => {
    expect(getScenario('easy').params.model).toBe('standard');
    expect(getScenario('medium').params.model).toBe('standard');
    expect(getScenario('hard').params.model).toBe('low');
  });
});

describe('easy: walk the latent space', () => {
  const standard = models.standard;

  it('prompt 1: a dot of class 1 near their center decodes to a 1, its 5 nearest dots are all 1s and the badge says “on the data”', () => {
    const p = params('easy', 0);
    expect(p.model).toBe('standard');
    expect(nearest(standard.mu, p.z).distance).toBeLessThanOrEqual(0.04 * standard.radius);
    expect(templateMatch(decode(standard.decoder, p.z), digits.classMeans).label).toBe(1);
    expect(neighbourVote(standard.mu, digits.labels, p.z, 5)).toEqual({ label: 1, count: 5 });
  });

  it('prompt 2: halfway between the 7s and the 9s the dots are a mix of 4, 7 and 9', () => {
    const p = params('easy', 1);
    const labels = nearestIndices(standard.mu, p.z, 5).map((i) => digits.labels[i]);
    expect(new Set(labels).size).toBeGreaterThanOrEqual(2);
    for (const l of labels) expect([4, 7, 9]).toContain(l);
    const centre = (c: number) => {
      const own = standard.mu.filter((_, i) => digits.labels[i] === c);
      return [own.reduce((s, m) => s + m[0], 0) / own.length, own.reduce((s, m) => s + m[1], 0) / own.length] as Vec2;
    };
    const [c7, c9] = [centre(7), centre(9)];
    expect(p.z[0]).toBeCloseTo((c7[0] + c9[0]) / 2, 1);
    expect(p.z[1]).toBeCloseTo((c7[1] + c9[1]) / 2, 1);
  });

  it('prompt 3: in the grid adjacent cells differ about 3 times less than cells 4 steps apart (0.046 against 0.149)', () => {
    expect(params('easy', 2).view).toBe('grid');
    const cells = lattice(standard.radius, 9).map((z) => decode(standard.decoder, z));
    const diff = (a: Float64Array, b: Float64Array) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / PIXELS;
    let adjacent = 0;
    let adjacentCount = 0;
    let far = 0;
    let farCount = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (c < 8) {
          adjacent += diff(cells[r * 9 + c], cells[r * 9 + c + 1]);
          adjacentCount++;
        }
        for (const [dr, dc] of [[4, 0], [0, 4], [4, 4]]) {
          if (r + dr < 9 && c + dc < 9) {
            far += diff(cells[r * 9 + c], cells[(r + dr) * 9 + c + dc]);
            farCount++;
          }
        }
      }
    }
    expect(adjacent / adjacentCount).toBeCloseTo(0.046, 3);
    expect(far / farCount).toBeCloseTo(0.149, 3);
    expect(adjacent / adjacentCount).toBeLessThan((far / farCount) / 2.5);
  });

  it('prompt 4: the reparameterization numbers of the first 7 with the first draw', () => {
    const p = params('easy', 3);
    const point = digits.selected[p.digit];
    expect(digits.labels[point]).toBe(7);
    const mu = standard.mu[point];
    const sigma = standard.sigma[point];
    const eps = epsilonDraw(SEED, p.draw);
    const z = reparameterize(mu, sigma, eps);
    expect(mu[0]).toBeCloseTo(-0.357, 3);
    expect(mu[1]).toBeCloseTo(-2.196, 3);
    expect(sigma[0]).toBeCloseTo(0.057, 3);
    expect(sigma[1]).toBeCloseTo(0.156, 3);
    expect(eps[0]).toBeCloseTo(1.73, 2);
    expect(eps[1]).toBeCloseTo(1.45, 2);
    expect(z[0]).toBeCloseTo(-0.258, 3);
    expect(z[1]).toBeCloseTo(-1.97, 3);
    expect(reconstructionLoss(digits.pixels[p.digit], decodeLogits(standard.decoder, z))).toBeCloseTo(111.2, 1);
    expect(reconstructionLoss(digits.pixels[p.digit], decodeLogits(standard.decoder, mu))).toBeCloseTo(106.8, 1);
    expect(klToStandardNormal(mu, sigma)).toBeCloseTo(6.21, 2);
  });
});

describe('medium: interpolate between two digits', () => {
  const standard = models.standard;
  const strips = (a: number, b: number) =>
    interpolationStrips(
      standard.decoder,
      { mu: standard.mu[digits.selected[a]], pixels: digits.pixels[a] },
      { mu: standard.mu[digits.selected[b]], pixels: digits.pixels[b] },
    );

  it('the endpoints are the classes the prompts name (1 to 7, 7 to 9, 0 to 1)', () => {
    const expected = [[1, 7], [7, 9], [0, 1]];
    expected.forEach(([from, to], i) => {
      const p = params('medium', i);
      expect([digits.labels[digits.selected[p.a]], digits.labels[digits.selected[p.b]]]).toEqual([from, to]);
    });
  });

  it('prompt 1 (1 to 7): halfway the decoder keeps 54 pixels above half intensity, the cross-fade 20', () => {
    const p = params('medium', 0);
    const s = strips(p.a, p.b);
    const mid = Math.round(p.t * (STRIP - 1));
    expect(brightPixels(s.latent[mid], 0.5)).toBe(54);
    expect(brightPixels(s.pixel[mid], 0.5)).toBe(20);
  });

  it('prompt 2 (7 to 9): 72 against 32', () => {
    const p = params('medium', 1);
    const s = strips(p.a, p.b);
    const mid = Math.round(p.t * (STRIP - 1));
    expect(brightPixels(s.latent[mid], 0.5)).toBe(72);
    expect(brightPixels(s.pixel[mid], 0.5)).toBe(32);
  });

  it('prompt 3 (0 to 1): the straight line crosses regions that look like a 3 and an 8', () => {
    const p = params('medium', 2);
    const s = strips(p.a, p.b);
    const classes = s.latent.map((image) => templateMatch(image, digits.classMeans).label);
    expect(classes[0]).toBe(0);
    expect(classes[STRIP - 1]).toBe(1);
    expect(classes).toContain(3);
    expect(classes).toContain(8);
  });

  it('in every case the cross-fade of the middle is fainter than the decoded middle', () => {
    for (let i = 0; i < 3; i++) {
      const p = params('medium', i);
      const s = strips(p.a, p.b);
      expect(brightPixels(s.latent[4], 0.5)).toBeGreaterThan(2 * brightPixels(s.pixel[4], 0.5));
    }
  });
});

describe('hard: the beta trade-off', () => {
  const { low, standard, high } = models;
  const inside = (m: typeof low) => m.mu.filter((p) => Math.hypot(p[0], p[1]) < 2).length / m.mu.length;

  it('prompt 1: beta = 0.005 reconstructs as well as beta = 1 but has a far larger KL and few dots in the prior circle', () => {
    const p = params('hard', 0);
    expect(p.model).toBe('low');
    expect(p.view).toBe('grid');
    expect(low.test.recon).toBeCloseTo(153.5, 1);
    expect(standard.test.recon).toBeCloseTo(154.5, 1);
    expect(low.test.kl).toBeCloseTo(27.0, 1);
    expect(standard.test.kl).toBeCloseTo(5.7, 1);
    expect(Math.round(inside(low) * 100)).toBe(29);
    expect(Math.round(inside(standard) * 100)).toBe(68);
  });

  it('prompt 1: the right-hand side of the lattice of the low model has no dots (the decoder is on its own there)', () => {
    const cells = lattice(low.radius, 9);
    const emptyRight = cells.filter((z) => z[0] > 0.3 * low.radius).filter((z) => nearest(low.mu, z).distance > low.radius / 9);
    const rightCells = cells.filter((z) => z[0] > 0.3 * low.radius);
    expect(emptyRight.length / rightCells.length).toBeGreaterThan(0.8);
  });

  it('prompt 2: beta = 12 gives a tiny KL, a worse reconstruction, dimmer images and more overlap', () => {
    const p = params('hard', 1);
    expect(p.model).toBe('high');
    expect(high.test.kl).toBeCloseTo(1.65, 2);
    expect(high.test.recon).toBeCloseTo(174.0, 1);
    const meanPeak = (m: typeof low) => {
      const peaks = Array.from({ length: 50 }, (_, k) => priorSamples(SEED, k, 16)).flat().map((z) => Math.max(...decode(m.decoder, z)));
      return peaks.reduce((s, v) => s + v, 0) / peaks.length;
    };
    expect(meanPeak(high)).toBeCloseTo(0.75, 2);
    expect(meanPeak(standard)).toBeCloseTo(0.84, 2);
    expect(Math.round(separation(high.mu, digits.labels, 5) * 100)).toBe(39);
    expect(Math.round(separation(standard.mu, digits.labels, 5) * 100)).toBe(56);
  });

  it('prompt 3: with beta = 0.005 the noise barely moves z and the KL of the first 7 is 36.5 nats (6.2 with beta = 1)', () => {
    const p = params('hard', 2);
    expect(p.model).toBe('low');
    const point = digits.selected[p.digit];
    const [mu, sigma] = [low.mu[point], low.sigma[point]];
    const z = reparameterize(mu, sigma, epsilonDraw(SEED, p.draw));
    expect(sigma[0]).toBeCloseTo(0.018, 3);
    expect(sigma[1]).toBeCloseTo(0.014, 3);
    expect(Math.hypot(z[0] - mu[0], z[1] - mu[1])).toBeLessThan(0.04);
    expect(klToStandardNormal(mu, sigma)).toBeCloseTo(36.5, 1);
    expect(klToStandardNormal(standard.mu[point], standard.sigma[point])).toBeCloseTo(6.2, 1);
  });

  it('prompt 4: with beta = 12 the same draw moves z by almost one unit and the reconstruction rises from 119.2 to 168.2', () => {
    const p = params('hard', 3);
    expect(p.model).toBe('high');
    const point = digits.selected[p.digit];
    const [mu, sigma] = [high.mu[point], high.sigma[point]];
    const eps = epsilonDraw(SEED, p.draw);
    const z = reparameterize(mu, sigma, eps);
    expect(sigma[0]).toBeCloseTo(0.51, 2);
    expect(sigma[1]).toBeCloseTo(0.58, 2);
    expect(Math.hypot(z[0] - mu[0], z[1] - mu[1])).toBeGreaterThan(0.9);
    expect(Math.hypot(z[0] - mu[0], z[1] - mu[1])).toBeLessThan(1.4);
    expect(reconstructionLoss(digits.pixels[p.digit], decodeLogits(high.decoder, z))).toBeCloseTo(168.2, 1);
    expect(reconstructionLoss(digits.pixels[p.digit], decodeLogits(high.decoder, mu))).toBeCloseTo(119.2, 1);
    expect(klToStandardNormal(mu, sigma)).toBeCloseTo(2.27, 2);
  });

  it('the three models are the ones the prompts name', () => {
    expect(MODEL_NAMES.map((n) => models[n].beta)).toEqual([0.005, 1, 12]);
  });
});
