import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONV2_CHANNELS, CONV2_SIZE, FLAT, forward, parseNetwork } from '../mnist-live/model';
import * as M from './model';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const network = parseNetwork(JSON.parse(readFileSync(join(dir, 'weights.json'), 'utf8')))!;
const samples: { id: string; pixels: number[] }[] = JSON.parse(readFileSync(join(dir, 'samples.json'), 'utf8')).samples;
const digit = (id: string) => Float64Array.from(samples.find((s) => s.id === id)!.pixels, (v) => v / 255);

/** A smooth-random image: no ties between pooling windows, so the network is differentiable at it. */
function randomImage(seed: number): Float64Array {
  const rng = M.makeRng(seed);
  return Float64Array.from({ length: M.PIXELS }, () => rng());
}

describe('seeded random numbers', () => {
  it('are deterministic and in [0, 1)', () => {
    const a = M.makeRng(5);
    const b = M.makeRng(5);
    const first = Array.from({ length: 50 }, () => a());
    expect(first).toEqual(Array.from({ length: 50 }, () => b()));
    expect(first.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(M.makeRng(6)()).not.toBe(first[0]);
  });

  it('give a standard normal with the right mean and spread', () => {
    const rng = M.makeRng(1);
    const values = Array.from({ length: 20000 }, () => M.gaussian(rng));
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    expect(Math.abs(mean)).toBeLessThan(0.03);
    expect(Math.abs(variance - 1)).toBeLessThan(0.05);
  });
});

describe('backward pass', () => {
  it('matches central finite differences of the mnist-live forward pass (gradient with respect to the pixels)', () => {
    const x = randomImage(3);
    const act = forward(network, x);
    const eps = 1e-6;
    for (const c of [0, 3, 7]) {
      const { input } = M.backward(network, act, c);
      for (let i = 0; i < M.PIXELS; i += 53) {
        const up = Float64Array.from(x);
        const down = Float64Array.from(x);
        up[i] += eps;
        down[i] -= eps;
        const numeric = (forward(network, up).logits[c] - forward(network, down).logits[c]) / (2 * eps);
        expect(Math.abs(numeric - input[i]), `class ${c} pixel ${i}`).toBeLessThan(1e-6);
      }
    }
  });

  it('matches finite differences with respect to the 16 maps of convolution 2 (what Grad-CAM averages)', () => {
    const x = randomImage(4);
    const act = forward(network, x);
    // the head alone reproduces the logits of the full forward pass
    const head = M.headFromConv2(network, act.conv2);
    for (let k = 0; k < M.CLASSES; k++) expect(head[k]).toBeCloseTo(act.logits[k], 9);
    const eps = 1e-6;
    let compared = 0;
    for (const c of [2, 8]) {
      const { conv2 } = M.backward(network, act, c);
      for (let i = 0; i < conv2.length; i += 7) {
        // finite differences are only meaningful where the window has a single, positive maximum (no tie to break)
        const channel = Math.floor(i / 64);
        const y = Math.floor((i % 64) / 8);
        const xx = i % 8;
        const corner = channel * 64 + (y - (y % 2)) * 8 + (xx - (xx % 2));
        const window = [corner, corner + 1, corner + 8, corner + 9].map((j) => act.conv2[j]).sort((a, b) => b - a);
        if (!(window[0] > 0 && window[0] > window[1])) continue;
        const up = Float64Array.from(act.conv2);
        const down = Float64Array.from(act.conv2);
        up[i] += eps;
        down[i] -= eps;
        const numeric = (M.headFromConv2(network, up)[c] - M.headFromConv2(network, down)[c]) / (2 * eps);
        expect(Math.abs(numeric - conv2[i]), `class ${c} entry ${i}`).toBeLessThan(1e-6);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(30);
  });

  it('sends the gradient of a max pooling only to the first maximum of each 2 x 2 window', () => {
    const x = digit('d3');
    const act = forward(network, x);
    const { conv2 } = M.backward(network, act, 3);
    for (let c = 0; c < CONV2_CHANNELS; c++) {
      for (let y = 0; y < CONV2_SIZE / 2; y++) {
        for (let xx = 0; xx < CONV2_SIZE / 2; xx++) {
          const cells = [0, 1, CONV2_SIZE, CONV2_SIZE + 1].map((d) => c * 64 + 2 * y * CONV2_SIZE + 2 * xx + d);
          const nonZero = cells.filter((i) => conv2[i] !== 0);
          expect(nonZero.length).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(FLAT).toBe(256);
  });
});

describe('saliency maps', () => {
  it('give |g| and g · x from the same gradient, and g · x vanishes where the pixel is 0', () => {
    const x = digit('d3');
    const { saliency, gradxinput, gradient } = M.saliencyMaps(network, x, 3);
    for (let i = 0; i < M.PIXELS; i++) {
      expect(saliency[i]).toBe(Math.abs(gradient[i]));
      expect(gradxinput[i]).toBe(gradient[i] * x[i]);
      if (x[i] === 0) expect(Math.abs(gradxinput[i])).toBe(0);
    }
    expect(M.peak(saliency)).toBeGreaterThan(1);
  });
});

describe('what the lesson claims about the attributions of the clean 3', () => {
  const x = digit('d3');
  const z = forward(network, x).logits[3];
  const z0 = forward(network, new Float64Array(784)).logits[3];

  it('gradient × input does not add up to the score (the intercept of the local linear piece is left over)', () => {
    const sum = M.total(M.saliencyMaps(network, x, 3).gradxinput);
    expect(sum).toBeCloseTo(12.6456, 3);
    expect(z - sum).toBeCloseTo(1.3633, 3);
  });

  it('integrated gradients add up to z(x) − z(0) within 0.02 with 50 steps (completeness)', () => {
    const sum = M.total(M.integratedGradients(network, x, 3, 50));
    expect(z0).toBeCloseTo(-0.0987, 3);
    expect(Math.abs(sum - (z - z0))).toBeLessThan(0.02);
    expect(sum.toFixed(2)).toBe('14.09');
    expect((z - z0).toFixed(2)).toBe('14.11');
  });

  it('648 of the 784 pixels are exactly 0, so |g · x| is 0 there for every possible set of weights', () => {
    expect(Array.from(x).filter((v) => v === 0).length).toBe(648);
    const random = M.randomizeNetwork(network, 3, 5);
    const map = M.saliencyMaps(random, x, 3).gradxinput;
    expect(Array.from(map).filter((v) => v === 0).length).toBeGreaterThanOrEqual(648);
  });

  it('gradient × input with random weights: ρ = 0.99 over all pixels but only 0.35 over the 136 inked pixels (the rest is shared zeros)', () => {
    const random = M.randomizeNetwork(network, 3, 1);
    const a = M.saliencyMaps(network, x, 3).gradxinput;
    const b = M.saliencyMaps(random, x, 3).gradxinput;
    const inked = Array.from(x, (v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0);
    expect(inked.length).toBe(136);
    expect(M.absRankCorrelation(a, b).toFixed(2)).toBe('0.99');
    const pick = (m: Float64Array) => Float64Array.from(inked, (i) => Math.abs(m[i]));
    expect(M.rankCorrelation(pick(a), pick(b)).toFixed(2)).toBe('0.35');
    // the rank-correlation example worked by hand in the lesson
    expect(M.rankCorrelation([0.1, 0.5, 0.2, 0.9, 0.4], [0.3, 0.4, 0.1, 0.8, 0.2])).toBeCloseTo(0.7, 12);
  });

  it('the Grad-CAM weights do not depend on the image: α_k is the sum of the dense weights of channel k over 64', () => {
    const a = M.gradCam(network, forward(network, x), 3).alpha;
    const b = M.gradCam(network, forward(network, digit('a5')), 3).alpha;
    for (let k = 0; k < 16; k++) {
      let sum = 0;
      for (let i = 0; i < 16; i++) sum += network.wd[3 * 256 + k * 16 + i];
      expect(a[k]).toBeCloseTo(sum / 64, 12);
      expect(b[k]).toBeCloseTo(a[k], 12);
    }
  });
});

describe('Grad-CAM', () => {
  const x = digit('a5');
  const act = forward(network, x);

  it('has alpha equal to the spatial mean of the gradient, raw equal to the weighted sum, and a ReLU on top', () => {
    const cam = M.gradCam(network, act, 2);
    const { conv2 } = M.backward(network, act, 2);
    for (let k = 0; k < CONV2_CHANNELS; k++) {
      let mean = 0;
      for (let i = 0; i < 64; i++) mean += conv2[k * 64 + i] / 64;
      expect(cam.alpha[k]).toBeCloseTo(mean, 12);
    }
    for (let i = 0; i < 64; i++) {
      let sum = 0;
      for (let k = 0; k < CONV2_CHANNELS; k++) sum += cam.alpha[k] * act.conv2[k * 64 + i];
      expect(cam.raw[i]).toBeCloseTo(sum, 12);
      expect(cam.map[i]).toBe(Math.max(0, cam.raw[i]));
    }
    expect(cam.big.length).toBe(784);
    expect(Math.min(...cam.big)).toBeGreaterThanOrEqual(0);
  });

  it('is signed before the ReLU: both signs occur for the predicted class of a5', () => {
    const cam = M.gradCam(network, act, 2);
    expect(Math.min(...cam.raw)).toBeLessThan(0);
    expect(Math.max(...cam.raw)).toBeGreaterThan(0);
  });

  it('upsamples a constant map to the same constant and keeps the order of a ramp', () => {
    expect(Array.from(M.upsample(new Float64Array(64).fill(5), 8)).every((v) => Math.abs(v - 5) < 1e-12)).toBe(true);
    const ramp = Float64Array.from({ length: 64 }, (_, i) => i % 8);
    const big = M.upsample(ramp, 8);
    for (let y = 0; y < 28; y++) for (let xx = 1; xx < 28; xx++) expect(big[y * 28 + xx]).toBeGreaterThanOrEqual(big[y * 28 + xx - 1]);
  });
});

describe('occlusion', () => {
  const x = digit('d3');

  it('gives 0 where the patch only covers background, and is built from real forward passes', () => {
    const { map, base } = M.occlusionMap(network, x, 3, 6);
    expect(base).toBeCloseTo(forward(network, x).logits[3], 12);
    expect(map[0]).toBe(0);
    expect(map[27]).toBe(0);
    // the cell at pixel (14, 12): patch rows 10..15, columns 12..17
    const patched = Float64Array.from(x);
    for (let yy = 10; yy < 16; yy++) for (let xx = 12; xx < 18; xx++) patched[yy * 28 + xx] = 0;
    expect(map[12 * 28 + 14]).toBeCloseTo(base - forward(network, patched).logits[3], 10);
    // every 2 x 2 block shares one value
    for (let gy = 0; gy < 14; gy++) for (let gx = 0; gx < 14; gx++) expect(map[2 * gy * 28 + 2 * gx + 29]).toBe(map[2 * gy * 28 + 2 * gx]);
  });

  it('clips a patch that sticks out of the image instead of failing', () => {
    const { map } = M.occlusionMap(network, x, 3, 10);
    expect(map.every(Number.isFinite)).toBe(true);
  });
});

describe('gradient ascent on the input', () => {
  const params: M.AscentParams = { c: 3, start: 'blank', lambda: 0.1, eta: 0.02, jitter: 2, seed: 1, steps: 20 };

  it('is deterministic given the seed and changes with it (jitter)', () => {
    const a = M.ascent(network, params);
    const b = M.ascent(network, params);
    expect(Array.from(a.images[20])).toEqual(Array.from(b.images[20]));
    const other = M.ascent(network, { ...params, seed: 2 });
    expect(Array.from(other.images[20])).not.toEqual(Array.from(a.images[20]));
  });

  it('records steps + 1 images in [0, 1] and raises the score of the class', () => {
    const run = M.ascent(network, params);
    expect(run.images.length).toBe(21);
    expect(run.scores.length).toBe(21);
    expect(run.images.every((image) => image.every((v) => v >= 0 && v <= 1))).toBe(true);
    expect(run.scores[20]).toBeGreaterThan(run.scores[0] + 3);
    expect(run.probs[20]).toBeGreaterThan(run.probs[0]);
    expect(Math.max(...run.images[0])).toBe(0);
  });

  it('starts from noise in [0, 0.2) with the same seed every time', () => {
    const a = M.startImage('noise', 4);
    expect(Array.from(a)).toEqual(Array.from(M.startImage('noise', 4)));
    expect(Math.max(...a)).toBeLessThan(0.2);
    expect(Math.max(...a)).toBeGreaterThan(0.15);
  });

  it('a stronger L2 penalty leaves less ink', () => {
    const ink = (lambda: number) => M.ascent(network, { ...params, lambda, steps: 40 }).images[40].reduce((s, v) => s + v, 0);
    expect(ink(0.5)).toBeLessThan(ink(0));
  });

  it('shifts an image with zero fill', () => {
    const image = Float64Array.from({ length: 784 }, (_, i) => i + 1);
    const moved = M.shiftImage(image, 2, 1);
    expect(moved[1 * 28 + 2]).toBe(1);
    expect(moved[0]).toBe(0);
    expect(moved[27 * 28 + 27]).toBe(image[26 * 28 + 25]);
  });
});

describe('weight randomization (sanity check)', () => {
  it('level 0 changes nothing, level 1 only the dense layer, level 3 every layer', () => {
    const same = M.randomizeNetwork(network, 0, 1);
    expect(same.w1).toBe(network.w1);
    expect(same.wd).toBe(network.wd);
    const one = M.randomizeNetwork(network, 1, 1);
    expect(one.w2).toBe(network.w2);
    expect(one.w1).toBe(network.w1);
    expect(one.wd).not.toBe(network.wd);
    expect(one.bd.every((v) => v === 0)).toBe(true);
    const three = M.randomizeNetwork(network, 3, 1);
    expect(three.w1).not.toBe(network.w1);
    expect(three.w2).not.toBe(network.w2);
    expect(three.wd).not.toBe(network.wd);
  });

  it('is He-initialized (std sqrt(2 / fan-in)) and reproducible from the seed', () => {
    const net = M.randomizeNetwork(network, 3, 7);
    const std = (w: Float64Array) => Math.sqrt(w.reduce((s, v) => s + v * v, 0) / w.length);
    expect(std(net.wd) / Math.sqrt(2 / 256)).toBeCloseTo(1, 1);
    expect(std(net.w2) / Math.sqrt(2 / 200)).toBeCloseTo(1, 1);
    expect(std(net.w1) / Math.sqrt(2 / 25)).toBeCloseTo(1, 0);
    expect(Array.from(M.randomizeNetwork(network, 3, 7).w2.slice(0, 20))).toEqual(Array.from(net.w2.slice(0, 20)));
    expect(Array.from(M.randomizeNetwork(network, 3, 8).w2.slice(0, 20))).not.toEqual(Array.from(net.w2.slice(0, 20)));
  });
});

describe('correlations', () => {
  it('rank correlation is 1 for a monotone map, −1 for a reversed one and NaN for a constant one', () => {
    const a = [1, 5, 2, 9, 4];
    expect(M.rankCorrelation(a, a.map((v) => v ** 3))).toBeCloseTo(1, 12);
    expect(M.rankCorrelation(a, a.map((v) => -v))).toBeCloseTo(-1, 12);
    expect(M.rankCorrelation(a, [3, 3, 3, 3, 3])).toBeNaN();
  });

  it('gives tied values their average rank', () => {
    // ranks of [0, 0, 1, 1] are [1.5, 1.5, 3.5, 3.5]: correlation with the ranks of [0, 1, 2, 3] is sqrt(0.8)
    expect(M.rankCorrelation([0, 0, 1, 1], [0, 1, 2, 3])).toBeCloseTo(Math.sqrt(0.8), 12);
  });

  it('the absolute-value version ignores signs', () => {
    expect(M.absRankCorrelation([1, -2, 3, -4], [-1, 2, -3, 4])).toBeCloseTo(1, 12);
    expect(M.rankCorrelation([1, -2, 3, -4], [-1, 2, -3, 4])).toBeCloseTo(-1, 12);
  });

  it('Pearson correlation is the usual one', () => {
    expect(M.pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 12);
    expect(M.pearson([1, 2, 3], [1, 0, 1])).toBeCloseTo(0, 12);
  });
});

describe('small helpers', () => {
  it('argMax, total, peak and centroid', () => {
    const map = new Float64Array(784);
    map[2 * 28 + 5] = 3;
    map[4 * 28 + 5] = 1;
    expect(M.argMax(map)).toBe(2 * 28 + 5);
    expect(M.total(map)).toBe(4);
    expect(M.peak(map)).toBe(3);
    expect(M.peak(new Float64Array(784))).toBe(1);
    const c = M.centroid(map)!;
    expect(c.x).toBeCloseTo(5, 12);
    expect(c.y).toBeCloseTo(2.5, 12);
    expect(M.centroid(new Float64Array(784))).toBeNull();
  });
});
