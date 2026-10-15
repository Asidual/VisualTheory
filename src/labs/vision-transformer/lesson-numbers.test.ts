import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accuracySchema } from './data.schema';
import { N_PATCH, TINY_SHAPE, countParameters, gridDistance, parseModel, positionSimilarity } from './model';

// The figures printed in the lesson (theory, exercises) must be the ones in the exported data and the ones computed by the model code.
const lessonDir = join(import.meta.dirname, '..', '..', 'content', 'deep-learning', 'lessons', 'vision-transformer');
const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data');
const json = (lab: string, name: string): unknown => JSON.parse(readFileSync(join(dataDir, lab, `${name}.json`), 'utf8'));
const accuracy = accuracySchema.parse(json('vision-transformer', 'accuracy'));
const cnn = json('mnist-live', 'accuracy') as { testAccuracy: number };
const model = parseModel(json('vision-transformer', 'weights'))!;

/** Reads a lesson file with every thousands separator removed: "38,809", "38{,}809", "38\,809" and "38 809" all become 38809. */
function plain(name: string): string {
  return readFileSync(join(lessonDir, name), 'utf8')
    .replace(/\\,/g, '')
    .replace(/\{,\}/g, '')
    .replace(/(\d)[,    ](?=\d{3}(?!\d))/g, '$1');
}

const pct = (v: number, decimals = 2) => `${(v * 100).toFixed(decimals)}%`;

describe.each(['en', 'it'] as const)('lesson numbers (%s)', (lang) => {
  const theory = plain(`${lang}.theory.mdx`);
  const exercises = plain(`${lang}.exercises.mdx`);

  it('quotes the accuracy of the ViT, its errors and its parameters', () => {
    expect(theory).toContain(pct(accuracy.testAccuracy));
    expect(theory).toContain(`${accuracy.testErrors} errori`.replace('errori', lang === 'en' ? 'errors' : 'errori'));
    expect(theory).toContain(String(accuracy.parameters.total));
    expect(accuracy.parameters.total).toBe(countParameters(TINY_SHAPE).total);
    expect(theory).toContain(pct(cnn.testAccuracy));
  });

  it('quotes the ablations of the same script', () => {
    expect(theory).toContain(pct(accuracy.ablations.noPositionEmbeddings.testAccuracy));
    expect(theory).toContain(pct(accuracy.ablations.noShiftAugmentation.testAccuracy));
    const p = accuracy.ablations.noShiftAugmentation.positionByDistance;
    expect(theory).toContain(`$-${Math.abs(p.distance1).toFixed(3)}$`);
    expect(theory).toContain(`$-${Math.abs(p.distance4plus).toFixed(3)}$`);
  });

  it('quotes the shuffled accuracies', () => {
    // accuracies are multiples of 0.0001: round the tenth of a percent half up on the integer count (25.15% -> 25.2%)
    for (const run of accuracy.shuffle.runs) expect(theory).toContain(`${(Math.floor(Math.round(run.accuracy * 10000) / 10 + 0.5) / 10).toFixed(1)}%`);
    expect(theory).toContain(pct(accuracy.shuffle.meanAccuracy));
  });

  it('quotes the similarity by distance', () => {
    const { trainedByDistance: t, initialByDistance: i } = accuracy.positionSimilarity;
    for (const v of [t.distance1, t.distance2, t.distance3, t.distance4plus, i.distance1, i.distance4plus]) {
      expect(theory, `similarity ${v}`).toContain(Math.abs(v).toFixed(3));
    }
  });

  it('15 of the 16 patches resemble their neighbors more than the far ones, the exception being patch 7', () => {
    const sim = positionSimilarity(model);
    const verdicts = Array.from({ length: N_PATCH }, (_, k) => {
      const near: number[] = [];
      const far: number[] = [];
      for (let j = 0; j < N_PATCH; j++) {
        if (j === k) continue;
        const d = gridDistance(k, j);
        if (d === 1) near.push(sim[k][j]);
        if (d >= 4) far.push(sim[k][j]);
      }
      const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
      return mean(near) > mean(far);
    });
    expect(verdicts.filter(Boolean)).toHaveLength(15);
    expect(verdicts[6]).toBe(false);
    expect(theory).toContain('15');
    expect(theory).toContain('patch 7');
  });

  it('the cost figures of ViT-B/16 are right', () => {
    const b16 = { dModel: 768, heads: 12, layers: 12, mlpHidden: 3072, patch: 16, image: 224, channels: 3, classes: 1000 };
    const counts = countParameters(b16);
    expect(counts.patchEmbedding).toBe(590592);
    expect(counts.blocks).toBe(85054464);
    expect(counts.positions).toBe(151296);
    expect(counts.total).toBe(86567656);
    expect(224 * 224 * 3 * 768).toBe(115605504);
    expect(197 ** 2 * 64).toBe(2483776);
    expect(785 ** 2 * 64).toBe(39438400);
    for (const n of [590592, 85054464, 151296, 86567656, 38809, 616225, 148224, 115605504, 2483776, 39438400]) expect(theory).toContain(String(n));
    expect(theory).toContain('15.88');
    expect(theory).toContain('3.98');
  });

  it('the exercises quote the same figures', () => {
    for (const n of [590592, 38809, 616225, 148224, 115605504, 19658, 8544, 17088]) expect(exercises).toContain(String(n));
    expect(exercises).toContain('15.88');
    expect(exercises).toContain('3.28');
    expect(19658 / 5994).toBeCloseTo(3.28, 2);
  });
});
