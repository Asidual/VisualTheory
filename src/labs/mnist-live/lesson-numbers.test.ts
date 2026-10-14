import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { accuracySchema, curveSchema, samplesSchema } from './data.schema';
import { forward, parseNetwork, percent } from './model';

// The lesson quotes numbers that come from the training run. If someone reruns scripts/precompute/mnist-live.py
// and gets different weights (another BLAS can change the last digits), these tests say which sentences to update.

const root = join(import.meta.dirname, '..', '..', '..');
const read = (name: string): unknown => JSON.parse(readFileSync(join(root, 'public', 'data', 'mnist-live', `${name}.json`), 'utf8'));
const theory = Object.fromEntries(
  langs.map((lang) => [lang, readFileSync(join(root, 'src', 'content', 'deep-learning', 'lessons', 'mnist-live', `${lang}.theory.mdx`), 'utf8')]),
) as Record<(typeof langs)[number], string>;

const accuracy = accuracySchema.parse(read('accuracy'));
const curve = curveSchema.parse(read('curve'));
const { samples } = samplesSchema.parse(read('samples'));
const weights = read('weights') as { conv1: { w: number[][] } };
const network = parseNetwork(read('weights'))!;

const pct = (v: number, digits = 2) => `${(v * 100).toFixed(digits)}%`;

describe('numbers quoted in the theory (both languages) match the training run', () => {
  const quoted: [string, string][] = [
    ['test accuracy', pct(accuracy.testAccuracy)],
    ['number of test errors', String(accuracy.testErrors)],
    ['accuracy before training', pct(curve.epochs[0].testAccuracy)],
    ['accuracy after the first epoch', pct(curve.epochs[1].testAccuracy)],
    ['training accuracy in the last epoch', pct(curve.epochs[curve.epochs.length - 1].trainAccuracy!)],
    ['accuracy of digit 0', pct(accuracy.perClass[0])],
    ['accuracy of digit 6', pct(accuracy.perClass[6])],
    ['accuracy of digit 9', pct(accuracy.perClass[9])],
    ...accuracy.shifted.map((s): [string, string] => [`accuracy with a ${s.shift}-pixel shift`, pct(s.accuracy)]),
    ['mean centre of mass x', accuracy.preprocessing.centreOfMassMean[0].toFixed(3)],
    ['mean centre of mass y', accuracy.preprocessing.centreOfMassMean[1].toFixed(3)],
    ['std of the centre of mass', accuracy.preprocessing.centreOfMassStd[0].toFixed(2)],
  ];

  it.each(quoted)('%s = %s', (_what, text) => {
    for (const lang of langs) expect(theory[lang], `${lang}`).toContain(text);
  });

  it('the training length and the test-set size are the ones the text states', () => {
    expect(curve.epochs.length - 1).toBe(10);
    expect(curve.batchSize).toBe(128);
    expect(Math.ceil(accuracy.nTrain / curve.batchSize)).toBe(469);
    expect(469 * 10).toBe(4690);
    expect(accuracy.nTest).toBe(10000);
    expect(curve.learningRate).toBe(1e-3);
    expect(curve.learningRateEnd).toBe(3e-5);
  });
});

describe('counts quoted in the theory', () => {
  it('parameters per layer and in total', () => {
    expect(8 * (1 * 25 + 1)).toBe(208);
    expect(16 * (8 * 25 + 1)).toBe(3216);
    expect(10 * 256 + 10).toBe(2570);
    expect(208 + 3216 + 2570).toBe(5994);
    const arrays = [network.w1, network.b1, network.w2, network.b2, network.wd, network.bd];
    expect(arrays.reduce((s, a) => s + a.length, 0)).toBe(5994);
  });

  it('multiply-adds per digit and the comparison with an MLP', () => {
    expect(8 * 24 * 24 * 25).toBe(115200);
    expect(16 * 8 * 8 * 200).toBe(204800);
    expect(115200 + 204800 + 2560).toBe(322560);
    const mlp = 784 * 256 + 256 + 256 * 10 + 10;
    expect(mlp).toBe(203530);
    expect(Math.round(mlp / 5994)).toBe(34);
  });

  it('sizes and the receptive field of the last pooling', () => {
    expect([28 - 5 + 1, (28 - 5 + 1) / 2, (28 - 5 + 1) / 2 - 5 + 1, ((28 - 5 + 1) / 2 - 5 + 1) / 2]).toEqual([24, 12, 8, 4]);
    let field = 1;
    let jump = 1;
    const sizes: number[] = [];
    for (const [k, s] of [[5, 1], [2, 2], [5, 1], [2, 2]] as const) {
      field += (k - 1) * jump;
      jump *= s;
      sizes.push(field);
    }
    expect(sizes).toEqual([5, 6, 14, 16]);
    expect(jump).toBe(4);
    expect(16 + 3 * 4).toBe(28);
  });

  it('the 100 x 150 and the 80 x 160 preprocessing examples', () => {
    expect(20 / 150).toBeCloseTo(0.13333, 4);
    expect(Math.round(100 * (20 / 150))).toBe(13);
    expect([Math.floor((28 - 13) / 2), Math.floor((28 - 20) / 2)]).toEqual([7, 4]);
    expect(20 / 160).toBe(0.125);
    expect([80 * 0.125, 160 * 0.125, Math.floor((28 - 10) / 2)]).toEqual([10, 20, 9]);
  });
});

describe('readings of the trained filters quoted in the theory', () => {
  const kernel = (index: number) => weights.conv1.w[index];
  const rowSum = (k: number[], row: number) => k.slice(row * 5, row * 5 + 5).reduce((s, v) => s + v, 0);

  it('map 3 has 18 positive weights out of 25 and they sum to 4.45', () => {
    const k = kernel(2);
    expect(k.filter((v) => v > 0)).toHaveLength(18);
    expect(k.reduce((s, v) => s + v, 0)).toBeCloseTo(4.45, 2);
  });

  it('map 2 is positive in the top two rows (+2.3) and negative in the bottom two (-4.5)', () => {
    const k = kernel(1);
    expect(rowSum(k, 0) + rowSum(k, 1)).toBeCloseTo(2.3, 1);
    expect(rowSum(k, 3) + rowSum(k, 4)).toBeCloseTo(-4.5, 1);
  });

  it('no first-layer filter is dead on the clean samples (every map lights up somewhere)', () => {
    for (const s of samples.filter((q) => q.kind === 'clean')) {
      const { conv1 } = forward(network, s.pixels.map((v) => v / 255));
      for (let c = 0; c < 8; c++) {
        expect(conv1.slice(c * 576, (c + 1) * 576).some((v) => v > 0), `sample ${s.id}, map ${c + 1}`).toBe(true);
      }
    }
  });
});

describe('scores and probabilities quoted in the theory', () => {
  const sample = (id: string) => samples.find((s) => s.id === id)!;

  it('the ambiguous 4: z9 = 3.239, z4 = 3.225, 48.3% against 47.6%, the rest about 4%', () => {
    const a1 = sample('a1');
    expect(a1.logits[9]).toBeCloseTo(3.239, 3);
    expect(a1.logits[4]).toBeCloseTo(3.225, 3);
    expect(a1.logits[9] - a1.logits[4]).toBeCloseTo(0.014, 3);
    expect(Math.exp(0.014)).toBeCloseTo(1.014, 3);
    expect(percent(a1.probabilities[9])).toBe('48.3%');
    expect(percent(a1.probabilities[4])).toBe('47.6%');
    const rest = 1 - a1.probabilities[9] - a1.probabilities[4];
    expect(rest).toBeGreaterThan(0.039);
    expect(rest).toBeLessThan(0.042);
    for (const lang of langs) expect(theory[lang]).toContain('z_9 = 3.239');
  });

  it('the clean 7: z7 = 14.701 against 1.187, a gap of 13.5, ratio about 7e5, p7 above 0.99999', () => {
    const d7 = sample('d7');
    const sorted = [...d7.logits].sort((a, b) => b - a);
    expect(sorted[0]).toBeCloseTo(14.701, 3);
    expect(sorted[1]).toBeCloseTo(1.187, 3);
    expect(sorted[0] - sorted[1]).toBeCloseTo(13.5, 1);
    expect(Math.exp(13.5)).toBeGreaterThan(6.5e5);
    expect(Math.exp(13.5)).toBeLessThan(7.5e5);
    expect(d7.probabilities[7]).toBeGreaterThan(0.99999);
  });

  it('the softmax pen-and-paper example (2.0, 1.0, 0.1) and the gap of the last quiz', () => {
    const e = [2.0, 1.0, 0.1].map(Math.exp);
    const sum = e.reduce((s, v) => s + v, 0);
    expect(e.map((v) => Number(v.toFixed(3)))).toEqual([7.389, 2.718, 1.105]);
    expect(sum).toBeCloseTo(11.2125, 3);
    expect(e.map((v) => Number((v / sum).toFixed(3)))).toEqual([0.659, 0.242, 0.099]);
    expect(-Math.log(e[0] / sum)).toBeCloseTo(0.417, 3);
    expect(-Math.log(e[2] / sum)).toBeCloseTo(2.317, 3);
    expect(-Math.log(e[2] / sum) / -Math.log(e[0] / sum)).toBeGreaterThan(5);
    expect(Math.log(10)).toBeCloseTo(2.303, 3);
    expect(Math.exp(0.2)).toBeCloseTo(1.22, 2);
  });
});
