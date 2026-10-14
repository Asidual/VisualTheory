import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accuracySchema, curveSchema, samplesSchema, weightsSchema } from './data.schema';
import { FILES, parseData } from './data';
import { BOX, MASS_CENTRE, forward, parseNetwork, ranking } from './model';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const path = (name: string) => join(dir, `${name}.json`);
const read = (name: string): unknown => JSON.parse(readFileSync(path(name), 'utf8'));
const schemas = { weights: weightsSchema, accuracy: accuracySchema, curve: curveSchema, samples: samplesSchema } as const;

describe.each(FILES)('public/data/mnist-live/%s.json', (name) => {
  it('is within the 500 KB budget', () => {
    expect(statSync(path(name)).size).toBeLessThanOrEqual(500 * 1024);
  });

  it('matches its Zod schema', () => {
    const result = schemas[name].safeParse(read(name));
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues.slice(0, 5), null, 2)).toBe(true);
  });
});

const weights = weightsSchema.parse(read('weights'));
const accuracy = accuracySchema.parse(read('accuracy'));
const curve = curveSchema.parse(read('curve'));
const { samples } = samplesSchema.parse(read('samples'));
const network = parseNetwork(read('weights'))!;

describe('the files belong together', () => {
  it('share the same seed and version', () => {
    const headers = [weights, accuracy, curve, samplesSchema.parse(read('samples'))].map((f) => `${f.seed}/${f.version}`);
    expect(new Set(headers).size).toBe(1);
  });

  it('are accepted by the lab loader', () => {
    const data = parseData({ weights: read('weights'), samples: read('samples'), accuracy: read('accuracy'), curve: read('curve') });
    expect(data).not.toBeNull();
    expect(data?.samples).toHaveLength(samples.length);
  });

  it('rejects a data set where one file is broken (error state of the lab)', () => {
    const good = { weights: read('weights'), samples: read('samples'), accuracy: read('accuracy'), curve: read('curve') };
    expect(parseData({ ...good, weights: { conv1: {} } })).toBeNull();
    expect(parseData({ ...good, samples: { samples: [{ id: 'd0' }] } })).toBeNull();
    expect(parseData({ ...good, accuracy: null })).toBeNull();
    expect(parseData({ ...good, curve: { epochs: [] } })).toBeNull();
  });

  it('stores weights rounded to the declared number of decimals', () => {
    const scale = 10 ** weights.decimals;
    const all = [...weights.conv1.w.flat(), ...weights.conv2.w.flat(), ...weights.dense.w.flat(), ...weights.conv1.b, ...weights.conv2.b, ...weights.dense.b];
    expect(all.length).toBe(5994);
    for (const v of all) expect(Math.abs(v * scale - Math.round(v * scale))).toBeLessThan(1e-6);
  });

  it('report an honest, consistent accuracy', () => {
    const last = curve.epochs[curve.epochs.length - 1];
    expect(curve.epochs.map((r) => r.epoch)).toEqual(curve.epochs.map((_, i) => i));
    expect(curve.epochs[0].testAccuracy).toBeLessThan(0.2); // the untrained network is close to chance
    expect(accuracy.testAccuracy).toBeGreaterThan(0.98);
    // The curve is measured on the float32 network, the accuracy on the rounded float64 one: they may differ by a few images.
    expect(Math.abs(accuracy.testAccuracy - last.testAccuracy)).toBeLessThan(0.001);
    expect(accuracy.testErrors).toBe(Math.round((1 - accuracy.testAccuracy) * accuracy.nTest));
    expect(accuracy.nTrain).toBe(60000);
    expect(accuracy.nTest).toBe(10000);
    expect(accuracy.shifted[0]).toEqual({ shift: 0, accuracy: accuracy.testAccuracy });
  });

  it('shows that accuracy falls as the test digits move away from the centre', () => {
    const values = accuracy.shifted.map((s) => s.accuracy);
    for (let i = 1; i < values.length; i++) expect(values[i]).toBeLessThan(values[i - 1]);
    expect(values[values.length - 1]).toBeLessThan(0.5);
  });

  it('justifies the constants of the preprocessing with the statistics of MNIST', () => {
    const { centreOfMassMean, longestSideMean, longestSideShareAtMost20 } = accuracy.preprocessing;
    expect(Math.abs(centreOfMassMean[0] - MASS_CENTRE)).toBeLessThan(0.1);
    expect(Math.abs(centreOfMassMean[1] - MASS_CENTRE)).toBeLessThan(0.1);
    expect(Math.abs(longestSideMean - BOX)).toBeLessThan(0.5);
    expect(longestSideShareAtMost20).toBeGreaterThan(0.99);
  });
});

describe('TypeScript inference reproduces the Python numbers on the sample digits', () => {
  it('has ten clean digits (one per class) and some ambiguous ones', () => {
    const clean = samples.filter((s) => s.kind === 'clean');
    expect(clean.map((s) => s.label).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(samples.filter((s) => s.kind === 'ambiguous').length).toBeGreaterThanOrEqual(3);
    expect(new Set(samples.map((s) => s.id)).size).toBe(samples.length);
  });

  describe.each(samples)('sample $id (a $label)', (sample) => {
    const activations = forward(network, sample.pixels.map((v) => v / 255));

    it('has the same logits as Python', () => {
      sample.logits.forEach((z, k) => expect(activations.logits[k]).toBeCloseTo(z, 5));
    });

    it('has the same probabilities and prediction as Python', () => {
      sample.probabilities.forEach((p, k) => expect(activations.probabilities[k]).toBeCloseTo(p, 6));
      expect(ranking(activations.probabilities)[0]).toBe(sample.prediction);
    });

    it('has the same total activation in every layer as Python', () => {
      const sums = [activations.conv1, activations.pool1, activations.conv2, activations.pool2].map((a) => a.reduce((s, v) => s + v, 0));
      sums.forEach((total, i) => expect(Math.abs(total - sample.layerSums[i])).toBeLessThan(1e-4 * (1 + sample.layerSums[i])));
    });
  });

  it('clean digits are classified correctly and confidently, ambiguous ones are not', () => {
    for (const s of samples) {
      const [first, second] = ranking(s.probabilities);
      if (s.kind === 'clean') {
        expect(first).toBe(s.label);
        expect(s.probabilities[first]).toBeGreaterThanOrEqual(0.99);
      } else {
        expect(s.probabilities[first]).toBeLessThan(0.7);
        expect(s.probabilities[second]).toBeGreaterThanOrEqual(0.2);
        expect([first, second]).toContain(s.label);
      }
    }
  });
});
