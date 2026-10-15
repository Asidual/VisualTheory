import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FILES, parseCnn, parseData } from './data';
import { accuracySchema, curveSchema, samplesSchema, weightsSchema } from './data.schema';
import { countParameters, forward, parseModel, positionSimilarity, ranking, shuffleImage, TINY_SHAPE } from './model';

const root = join(import.meta.dirname, '..', '..', '..', 'public', 'data');
const path = (lab: string, name: string) => join(root, lab, `${name}.json`);
const read = (name: string, lab = 'vision-transformer'): unknown => JSON.parse(readFileSync(path(lab, name), 'utf8'));
const schemas = { weights: weightsSchema, accuracy: accuracySchema, curve: curveSchema, samples: samplesSchema } as const;

describe.each(FILES)('public/data/vision-transformer/%s.json', (name) => {
  it('is within the 500 KB budget', () => {
    expect(statSync(path('vision-transformer', name)).size).toBeLessThanOrEqual(500 * 1024);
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
const model = parseModel(read('weights'))!;

describe('the files belong together', () => {
  it('share the same seed and version', () => {
    const headers = [weights, accuracy, curve, samplesSchema.parse(read('samples'))].map((f) => `${f.seed}/${f.version}`);
    expect(new Set(headers).size).toBe(1);
  });

  it('are accepted by the lab loader, with and without the CNN files', () => {
    const files = { weights: read('weights'), samples: read('samples'), accuracy: read('accuracy'), curve: read('curve') };
    const cnn = parseCnn(read('accuracy', 'mnist-live'), read('curve', 'mnist-live'));
    expect(cnn?.testAccuracy).toBeCloseTo(0.9877, 4);
    expect(parseData(files, cnn)?.cnn).not.toBeNull();
    expect(parseData(files)?.cnn).toBeNull();
    expect(parseData(files)?.samples).toHaveLength(samples.length);
  });

  it('rejects a data set where one file is broken (error state of the lab)', () => {
    const good = { weights: read('weights'), samples: read('samples'), accuracy: read('accuracy'), curve: read('curve') };
    expect(parseData({ ...good, weights: { cls: [] } })).toBeNull();
    expect(parseData({ ...good, samples: { samples: [{ id: 'd0' }] } })).toBeNull();
    expect(parseData({ ...good, accuracy: null })).toBeNull();
    expect(parseData({ ...good, curve: { epochs: [] } })).toBeNull();
  });

  it('stores weights rounded to the declared number of decimals', () => {
    const scale = 10 ** weights.decimals;
    const all: number[] = [];
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (typeof v === 'number') all.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    walk({ embed: weights.embed, cls: weights.cls, pos: weights.pos, layers: weights.layers, lnf: weights.lnf, head: weights.head });
    expect(all.length).toBe(countParameters(TINY_SHAPE).total);
    for (const v of all) expect(Math.abs(v * scale - Math.round(v * scale))).toBeLessThan(1e-6);
  });

  it('reports an honest, consistent accuracy', () => {
    const last = curve.epochs[curve.epochs.length - 1];
    expect(curve.epochs.map((r) => r.epoch)).toEqual(curve.epochs.map((_, i) => i));
    expect(curve.epochs[0].testAccuracy).toBeLessThan(0.2); // the untrained model is close to chance
    expect(accuracy.testAccuracy).toBeGreaterThan(0.95);
    expect(accuracy.testAccuracy).toBeLessThan(0.99);
    // The curve is measured on the float32 model, the accuracy on the rounded float64 one: a few images of difference.
    expect(Math.abs(accuracy.testAccuracy - last.testAccuracy)).toBeLessThan(0.002);
    expect(accuracy.testErrors).toBe(Math.round((1 - accuracy.testAccuracy) * accuracy.nTest));
    expect(accuracy.nTrain).toBe(60000);
    expect(accuracy.nTest).toBe(10000);
    expect(accuracy.parameters.total).toBe(countParameters(TINY_SHAPE).total);
    expect(accuracy.gradientCheckMaxRelativeError).toBeLessThan(1e-5);
  });

  it('the stored statistics tell the story of the lesson', () => {
    const { shuffle, positionSimilarity: ps, ablations } = accuracy;
    // Shuffled patches with the positions in place: accuracy collapses (about a quarter), for every one of the four orders.
    for (const run of shuffle.runs) expect(run.accuracy).toBeLessThan(0.4);
    expect(shuffle.meanAccuracy).toBeCloseTo(shuffle.runs.reduce((s, r) => s + r.accuracy, 0) / shuffle.runs.length, 3);
    // Neighbors resemble each other after training, and did not at initialisation.
    expect(ps.trainedByDistance.distance1).toBeGreaterThan(0.1);
    expect(ps.trainedByDistance.distance4plus).toBeLessThan(0);
    expect(ps.initialByDistance.distance1).toBeLessThan(0.1);
    // Without translations in training the structure does not appear; without position embeddings accuracy drops.
    expect(ablations.noShiftAugmentation.positionByDistance.distance1).toBeLessThan(0.05);
    expect(ablations.noPositionEmbeddings.testAccuracy).toBeLessThan(accuracy.testAccuracy - 0.03);
  });

  it('the exported position similarity is what TypeScript computes from the weights', () => {
    const sim = positionSimilarity(model);
    accuracy.positionSimilarity.matrix.forEach((row, i) => row.forEach((v, j) => expect(sim[i][j]).toBeCloseTo(v, 3)));
  });
});

describe('TypeScript inference reproduces the Python numbers on the sample digits', () => {
  it('has ten clean digits (one per class) and some ambiguous ones', () => {
    const clean = samples.filter((s) => s.kind === 'clean');
    expect(clean.map((s) => s.label).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(samples.filter((s) => s.kind === 'ambiguous').length).toBeGreaterThanOrEqual(3);
    expect(samples).toHaveLength(16);
    expect(new Set(samples.map((s) => s.id)).size).toBe(samples.length);
  });

  describe.each(samples)('sample $id (a $label)', (sample) => {
    const pixels = sample.pixels.map((v) => v / 255);
    const result = forward(model, pixels);
    const permutation = accuracy.shuffle.runs[0].permutation;
    const shuffled = forward(model, pixels, { perm: permutation });

    it('has the same logits, probabilities and prediction as Python', () => {
      sample.logits.forEach((z, k) => expect(result.logits[k]).toBeCloseTo(z, 5));
      sample.probabilities.forEach((p, k) => expect(result.probabilities[k]).toBeCloseTo(p, 6));
      expect(ranking(result.probabilities)[0]).toBe(sample.prediction);
    });

    it('has the same [CLS] attention in every layer and head as Python', () => {
      sample.clsAttention.forEach((layer, l) =>
        layer.forEach((row, h) => row.forEach((w, k) => expect(result.attention[l][h][1 + k]).toBeCloseTo(w, 6))),
      );
    });

    it('has the same logits as Python after the patches are shuffled (positions kept in place)', () => {
      sample.shuffledLogits.forEach((z, k) => expect(shuffled.logits[k]).toBeCloseTo(z, 5));
      expect(shuffled.prediction).toBe(sample.shuffledPrediction);
      // and shuffling the pixels of the image gives the same thing as permuting the tokens
      const viaImage = forward(model, shuffleImage(pixels, permutation));
      viaImage.logits.forEach((z, k) => expect(shuffled.logits[k]).toBeCloseTo(z, 9));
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

  it('shuffling changes the answer of most samples (report: only 4 of 16 keep it with the first order)', () => {
    const kept = samples.filter((s) => s.shuffledPrediction === s.prediction);
    expect(kept.map((s) => s.id).sort()).toEqual(['a2', 'd0', 'd1', 'd2']);
  });
});
