import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scenarioIds } from '../types';
import {
  CLUSTERS,
  LatentJob,
  TSNE_ITERATIONS,
  centroid,
  clusterGeometry,
  cloudAxis,
  makeClusters,
  makeCloud,
  makeRoll,
  nearestNeighbours,
  neighbourhoodPreserved,
  parseDigits,
  rmsRadius,
  sameLabelShare,
  type Dataset,
} from './model';
import { DEFAULT_VIEW, PERPLEXITY_STEPS, TSNE_TOLERANCE, getScenario, scenarios, type LsParams, type LsPrompt } from './scenarios';
import { buildDataset } from './helpers';
import { strings } from './strings';

const digits = parseDigits(JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'latent-spaces', 'digits.json'), 'utf8')));

/** British spellings the site does not use. */
const BRITISH = /colour|neighbour|centre|behaviour|grey|labell/i;

const pct = (fraction: number, digits = 1) => (100 * fraction).toFixed(digits);
const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/** The parameters of a prompt exactly as the lab sets them. */
const paramsOf = (scenarioIndex: number, prompt: LsPrompt): LsParams => ({ ...scenarios[scenarioIndex].params, ...prompt.apply });

// One full run per (data set, perplexity): the lab is deterministic, so the claims of the prompts can be checked on it.
const runs = new Map<string, { data: Dataset; job: LatentJob }>();
function run(params: LsParams) {
  const data = buildDataset(params, digits) as Dataset;
  const key = `${params.dataset}|${params.thin}|${params.noise}|${params.perplexity}`;
  let found = runs.get(key);
  if (!found) {
    found = { data, job: new LatentJob(data, { perplexity: params.perplexity }).runToEnd() };
    runs.set(key, found);
  }
  const { job } = found;
  const n = data.n;
  const pcaNeighbours = nearestNeighbours(job.pcaMap() as Float64Array, n, 2);
  const tsneNeighbours = nearestNeighbours(job.map as Float64Array, n, 2);
  return {
    data,
    job,
    nnPca: neighbourhoodPreserved(job.truth as Int32Array, pcaNeighbours, n),
    nnTsne: neighbourhoodPreserved(job.truth as Int32Array, tsneNeighbours, n),
    classPca: data.labels ? sameLabelShare(pcaNeighbours, data.labels, n) : NaN,
    classTsne: data.labels ? sameLabelShare(tsneNeighbours, data.labels, n) : NaN,
    shares: (job.pca as NonNullable<LatentJob['pca']>).variances.map((v) => v / (job.pca as NonNullable<LatentJob['pca']>).total),
  };
}

const bothLanguages = (prompt: LsPrompt, numbers: string[]) => {
  for (const lang of ['it', 'en'] as const) for (const text of numbers) expect(prompt.explanation[lang], `${lang}: "${text}"`).toContain(text);
};
/** A phrase that must appear in each language (the t-SNE claims are worded as "about", "over", "two thirds"). */
const phrase = (prompt: LsPrompt, it: string, en: string) => {
  expect(prompt.explanation.it, `it: "${it}"`).toContain(it);
  expect(prompt.explanation.en, `en: "${en}"`).toContain(en);
};
/**
 * t-SNE is chaotic and Node and the browsers differ in the last bit of Math.log/Math.exp, so the texts only announce what holds in
 * every engine (measured with perturbed Math.log/Math.exp and in Chromium): a bound or an "about" within a tolerance.
 */
const aboutPercent = (measured: number, about: number, what: string) => expect(Math.abs(100 * measured - about), `${what}: ${(100 * measured).toFixed(1)} % vs about ${about} %`).toBeLessThanOrEqual(TSNE_TOLERANCE);

describe('scenarios', () => {
  it('has the three scenarios in order, each with at least one prompt and at least three prompts in all', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    expect(scenarios.every((s) => s.prompts.length >= 1)).toBe(true);
    expect(scenarios.reduce((sum, s) => sum + s.prompts.length, 0)).toBeGreaterThanOrEqual(3);
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('the three scenarios start on the data they announce: PCA on a cloud, PCA on the roll, t-SNE on the clusters', () => {
    expect(scenarios.map((s) => [s.params.dataset, s.params.view, s.primary])).toEqual([
      ['cloud', 'pca', 'thin'],
      ['roll', 'pca', 'noise'],
      ['clusters', 'tsne', 'perplexity'],
    ]);
    for (const s of scenarios) expect(s.params.perplexity).toBeGreaterThanOrEqual(PERPLEXITY_STEPS.min);
  });

  it('every text exists in both languages and the English one is American', () => {
    for (const s of scenarios) {
      for (const text of [s.title, s.description, ...s.prompts.flatMap((p) => [p.text, p.explanation])]) {
        expect(text.it.length).toBeGreaterThan(10);
        expect(text.en.length).toBeGreaterThan(10);
        expect(text.en).not.toMatch(BRITISH);
      }
    }
  });

  it('the English strings of the lab are American too', () => {
    for (const [key, value] of Object.entries(strings)) {
      if (typeof value === 'object' && value !== null && 'en' in value) expect((value as { en: string }).en, key).not.toMatch(BRITISH);
    }
  });

  it('probe points and perplexities are valid for their data sets', () => {
    for (const [i, s] of scenarios.entries()) {
      for (const params of [s.params, ...s.prompts.map((p) => paramsOf(i, p))]) {
        const n = params.dataset === 'digits' ? 600 : params.dataset === 'clusters' ? 300 : params.dataset === 'roll' ? 500 : 400;
        expect(params.probe).toBeGreaterThanOrEqual(0);
        expect(params.probe).toBeLessThan(n);
        expect(params.perplexity).toBeGreaterThanOrEqual(PERPLEXITY_STEPS.min);
        expect(params.perplexity).toBeLessThanOrEqual(PERPLEXITY_STEPS.max);
        expect(DEFAULT_VIEW[params.dataset].pitch).toBeLessThanOrEqual(80);
      }
    }
  });

  it('the digits file has 600 labelled digits of 784 pixels', () => {
    expect(digits).not.toBeNull();
    expect(digits?.n).toBe(600);
    expect(digits?.d).toBe(784);
    expect(digits?.classes).toBe(10);
  });
});

describe('guided prompts: the declared outcome is the one the model produces', () => {
  scenarios.forEach((scenario, scenarioIndex) => {
    scenario.prompts.forEach((prompt, promptIndex) => {
      it(`${scenario.id} #${promptIndex + 1}: ${prompt.text.en}`, { timeout: 60_000 }, () => {
        const params = paramsOf(scenarioIndex, prompt);
        const expected = prompt.expect;
        switch (expected.kind) {
          case 'shares': {
            const { shares } = run(params);
            expect(params.view).toBe('pca');
            expect(round(shares[0], 3)).toBe(expected.pc1);
            expect(round(shares[1], 3)).toBe(expected.pc2);
            expect(round(shares[2], 3)).toBe(expected.pc3);
            bothLanguages(prompt, [`${pct(shares[0])} %`, `${pct(shares[1])} %`, `${pct(shares[0] + shares[1])} %`].filter((t, i) => i < 2 || params.thin === 0.3));
            break;
          }
          case 'secondAxisIsThird': {
            const { job, shares } = run(params);
            const pc2 = Array.from((job.pca as NonNullable<LatentJob['pca']>).axes.slice(3, 6));
            const third = cloudAxis(2);
            expect(Math.abs(pc2[0] * third[0] + pc2[1] * third[1] + pc2[2] * third[2])).toBeGreaterThan(0.99);
            // with thin = 0.3 it was the second generating axis
            const before = run({ ...params, thin: 0.3 });
            const old = Array.from((before.job.pca as NonNullable<LatentJob['pca']>).axes.slice(3, 6));
            const second = cloudAxis(1);
            expect(Math.abs(old[0] * second[0] + old[1] * second[1] + old[2] * second[2])).toBeGreaterThan(0.99);
            bothLanguages(prompt, [`${pct(shares[0])} %`, `${pct(shares[1])} %`, `${pct(shares[2])} %`]);
            break;
          }
          case 'rollNeighbours': {
            const { nnPca, nnTsne } = run(params);
            expect(Math.round(100 * nnPca)).toBe(expected.pca);
            expect(100 * nnTsne).toBeGreaterThan(expected.tsneAbove);
            expect(nnTsne).toBeGreaterThan(nnPca + 0.2);
            bothLanguages(prompt, [`${expected.pca} %`]);
            if (params.view === 'tsne') phrase(prompt, `oltre l'${expected.tsneAbove} %`, `over ${expected.tsneAbove} %`);
            break;
          }
          case 'rollNoisy': {
            const noisy = run(params);
            const clean = run({ ...params, noise: 0.05 });
            aboutPercent(noisy.nnTsne, expected.tsneAbout, 'noisy roll, t-SNE');
            expect(Math.round(100 * noisy.nnPca)).toBe(expected.pca);
            expect(100 * clean.nnTsne).toBeGreaterThan(expected.cleanAbove);
            expect(noisy.nnTsne).toBeLessThan(clean.nnTsne - 0.1);
            bothLanguages(prompt, [`${expected.pca} %`]);
            phrase(prompt, 'circa due terzi', 'about two thirds');
            phrase(prompt, `oltre l'${expected.cleanAbove} %`, `over ${expected.cleanAbove} %`);
            break;
          }
          case 'clusterRadius': {
            const { job } = run(params);
            const map = job.map as Float64Array;
            const [tight, wide] = [rmsRadius(map, 0, 100), rmsRadius(map, 100, 200)];
            expect(Math.abs(wide / tight - expected.ratioAbout)).toBeLessThanOrEqual(0.1);
            expect(Math.abs(clusterGeometry(map, 2).radiusRatio - expected.ratioAbout)).toBeLessThanOrEqual(0.1);
            expect(CLUSTERS[1].sigma / CLUSTERS[0].sigma).toBe(expected.truth);
            // PCA, a linear projection, keeps the proportion
            const pca = job.pcaMap() as Float64Array;
            expect(rmsRadius(pca, 100, 200) / rmsRadius(pca, 0, 100)).toBeCloseTo(expected.truth, 1);
            phrase(prompt, `rapporto circa ${expected.ratioAbout})`, `ratio about ${expected.ratioAbout})`);
            break;
          }
          case 'clusterGaps':
          case 'clusterGapsKept': {
            const { job, nnTsne } = run(params);
            const gaps = (map: ArrayLike<number>, dim: number) => {
              const c = [0, 1, 2].map((i) => centroid(map, dim, i * 100, i * 100 + 100));
              const dist = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
              return { ab: dist(c[0], c[1]), bc: dist(c[1], c[2]) };
            };
            const inMap = gaps(job.map as Float64Array, 2);
            const inData = gaps(makeClusters().x, 3);
            const mapRatio = inMap.bc / inMap.ab;
            if (expected.kind === 'clusterGaps') {
              expect(mapRatio).toBeGreaterThan(expected.min);
              expect(mapRatio).toBeLessThan(expected.max);
            } else {
              expect(Math.abs(mapRatio - expected.ratioAbout)).toBeLessThanOrEqual(1.5);
            }
            expect(clusterGeometry(job.map as Float64Array, 2).gapRatio).toBeCloseTo(mapRatio, 6);
            expect(round(clusterGeometry(makeClusters().x, 3).gapRatio, 2)).toBe(expected.truth);
            expect(round(inData.bc / inData.ab, 2)).toBe(expected.truth);
            bothLanguages(prompt, [expected.truth.toFixed(1), ...(expected.kind === 'clusterGaps' ? [`${round(inData.bc, 1)}`, `${round(inData.ab, 1)}`] : [])]);
            if (expected.kind === 'clusterGaps') {
              phrase(prompt, 'tra 0.5 e 1', 'between 0.5 and 1');
            } else {
              phrase(prompt, `circa ${expected.ratioAbout} volte`, `about ${expected.ratioAbout} times`);
              aboutPercent(nnTsne, expected.keptAbout, 'clusters, perplexity 100');
              aboutPercent(run({ ...params, perplexity: 30 }).nnTsne, expected.keptAt30About, 'clusters, perplexity 30');
              phrase(prompt, `circa il ${expected.keptAbout} %`, `about ${expected.keptAbout} %`);
              phrase(prompt, 'circa due terzi', 'about two thirds');
            }
            break;
          }
          case 'digits': {
            const { job, nnPca, nnTsne, classPca, classTsne, shares } = run(params);
            expect(params.dataset).toBe('digits');
            expect(round(100 * (shares[0] + shares[1]), 1)).toBe(expected.pc12);
            expect(Math.round(100 * classPca)).toBe(expected.samePca);
            aboutPercent(classTsne, expected.sameTsneAbout, 'digits, same digit, t-SNE');
            expect(Math.round(100 * nnPca)).toBe(expected.keptPca);
            aboutPercent(nnTsne, expected.keptTsneAbout, 'digits, neighbors kept, t-SNE');
            expect(classTsne).toBeGreaterThan(classPca + 0.25);
            expect(job.iteration).toBe(TSNE_ITERATIONS);
            bothLanguages(prompt, [`${expected.pc12} %`, `${expected.samePca} %`]);
            phrase(prompt, 'circa due terzi', 'about two thirds');
            break;
          }
        }
      });
    });
  });

  it('perplexity 5 cancels the gap B-C (2.4 times A-B in the data), perplexity 100 exaggerates it: the same data, only the perplexity changes', { timeout: 60_000 }, () => {
    const ratio = (perplexity: number) => {
      const { job } = run({ ...scenarios[2].params, perplexity });
      const c = [0, 1, 2].map((i) => centroid(job.map as Float64Array, 2, i * 100, i * 100 + 100));
      const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      return dist(c[1], c[2]) / dist(c[0], c[1]);
    };
    expect(ratio(5)).toBeLessThan(1.1);
    expect(ratio(100)).toBeGreaterThan(4);
  });

  it('on a thin cloud the 2D PCA map is a faithful shadow, on the roll it is not (the reason of the medium scenario)', { timeout: 60_000 }, () => {
    const cloud = run({ ...scenarios[0].params, thin: 0.1 });
    expect(cloud.nnPca).toBeGreaterThan(0.6);
    const roll = run(scenarios[1].params);
    expect(roll.nnPca).toBeLessThan(0.6);
    expect(makeCloud(0.1).n).toBe(400);
    expect(makeRoll(0.05).n).toBe(500);
  });
});
