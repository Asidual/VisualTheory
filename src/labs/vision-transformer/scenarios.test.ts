import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scenarioIds } from '../types';
import { parseCnn, parseData, type VitData } from './data';
import { positionSimilarity, ranking } from './model';
import { scenarios, type Claim } from './scenarios';
import { CENTRE_PATCHES, DEFAULT_PARAMS, centreShare, findSample, hardView, insideView, patchNearFar, tokenStats, type VitParams } from './view';

const root = join(import.meta.dirname, '..', '..', '..', 'public', 'data');
const read = (lab: string, name: string): unknown => JSON.parse(readFileSync(join(root, lab, `${name}.json`), 'utf8'));
const data = parseData(
  { weights: read('vision-transformer', 'weights'), samples: read('vision-transformer', 'samples'), accuracy: read('vision-transformer', 'accuracy'), curve: read('vision-transformer', 'curve') },
  parseCnn(read('mnist-live', 'accuracy'), read('mnist-live', 'curve')),
) as VitData;

function check(claim: Claim, params: VitParams): void {
  const sample = findSample(data, params.sample);
  switch (claim.kind) {
    case 'tokens': {
      const stats = tokenStats(params.patch);
      expect(stats.tokens).toBe(claim.tokens);
      expect(stats.attentionEntries).toBe(claim.entries);
      expect(stats.patchLength).toBe(claim.patchLength);
      expect(params.token).toBeLessThan(stats.tokens);
      return;
    }
    case 'cls':
      expect(params.token).toBe(0);
      return;
    case 'centre': {
      const share = centreShare(insideView(data, sample).cls[params.layer][params.head]);
      if (claim.min !== undefined) expect(share).toBeGreaterThanOrEqual(claim.min);
      if (claim.max !== undefined) expect(share).toBeLessThanOrEqual(claim.max);
      return;
    }
    case 'centreAll':
      for (const s of data.samples) {
        const share = centreShare(insideView(data, s).cls[params.layer][params.head]);
        if (claim.min !== undefined) expect(share).toBeGreaterThanOrEqual(claim.min);
        if (claim.max !== undefined) expect(share).toBeLessThanOrEqual(claim.max);
      }
      return;
    case 'doubt': {
      const view = insideView(data, sample);
      const [first, second] = view.top;
      expect([first, second].sort()).toEqual([...claim.digits].sort());
      const p = view.result.probabilities;
      expect(Math.min(p[first], p[second])).toBeGreaterThanOrEqual(claim.minEach);
      expect(Math.abs(p[first] - p[second])).toBeLessThanOrEqual(claim.maxGap);
      expect(centreShare(view.cls[params.layer][params.head])).toBeGreaterThanOrEqual(claim.centreMin);
      return;
    }
    case 'shuffleChanges': {
      expect(params.shuffle).toBe(true);
      const view = hardView(data, sample, params);
      expect(ranking(view.original.probabilities)[0]).toBe(claim.from);
      expect(ranking(view.shown.probabilities)[0]).toBe(claim.to);
      return;
    }
    case 'shuffleKept': {
      expect(params.shuffle).toBe(true);
      const kept = data.samples.filter((s) => ranking(hardView(data, s, params).shown.probabilities)[0] === ranking(hardView(data, s, { ...params, shuffle: false }).shown.probabilities)[0]);
      expect(data.samples).toHaveLength(claim.total);
      expect(kept).toHaveLength(claim.kept);
      return;
    }
    case 'nearFar': {
      const { near, far } = patchNearFar(positionSimilarity(data.model), params.position);
      expect(near).toBeGreaterThanOrEqual(claim.nearMin);
      expect(far).toBeLessThanOrEqual(claim.farMax);
      return;
    }
  }
}

describe('scenarios', () => {
  it('has the three scenarios in order, each with at least one prompt (at least three in total)', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('every text exists in both languages', () => {
    for (const s of scenarios) {
      for (const text of [s.title, s.description, ...s.prompts.flatMap((p) => [p.text, p.explanation])]) {
        expect(text.it.length).toBeGreaterThan(5);
        expect(text.en.length).toBeGreaterThan(5);
      }
    }
  });

  it('every starting point names a real sample and a valid token', () => {
    for (const s of scenarios) {
      expect(data.samples.map((x) => x.id)).toContain(s.params.sample);
      expect(s.params.token).toBeLessThan(tokenStats(s.params.patch).tokens);
    }
  });

  for (const scenario of scenarios) {
    describe(`${scenario.id}: guided prompts do what they say`, () => {
      scenario.prompts.forEach((prompt, i) => {
        it(`prompt ${i + 1}: ${prompt.text.en}`, () => {
          const params: VitParams = { ...DEFAULT_PARAMS, ...scenario.params, ...prompt.apply };
          check(prompt.expect, params);
        });
      });
    });
  }
});

describe('the figures quoted in the prompts', () => {
  const centre = (id: string, layer: number, head: number) => centreShare(insideView(data, findSample(data, id)).cls[layer][head]);

  it('layer 2 head 1 always puts at least 40% of [CLS] on the centre, 87% for the clean 9', () => {
    for (const s of data.samples) expect(centre(s.id, 1, 0)).toBeGreaterThanOrEqual(0.4);
    expect(centre('d9', 1, 0)).toBeCloseTo(0.87, 1);
    expect(Math.max(...data.samples.map((s) => centre(s.id, 1, 0)))).toBe(centre('d9', 1, 0));
  });

  it('layer 1 head 2 puts only about 14% on the centre for the 9 and never more than 27% on any sample', () => {
    expect(centre('d9', 0, 1)).toBeCloseTo(0.14, 1);
    for (const s of data.samples) expect(centre(s.id, 0, 1)).toBeLessThan(0.27);
  });

  it('the ambiguous 4: 50.8% against 48.5%, about 67% of the L2H1 weight on the centre', () => {
    const a1 = findSample(data, 'a1');
    expect(a1.probabilities[4]).toBeCloseTo(0.508, 2);
    expect(a1.probabilities[9]).toBeCloseTo(0.485, 2);
    expect(centre('a1', 1, 0)).toBeCloseTo(0.67, 1);
  });

  it('the central patches are 6, 7, 10 and 11 (1-based)', () => {
    expect(CENTRE_PATCHES.map((k) => k + 1)).toEqual([6, 7, 10, 11]);
  });

  it('shuffle statistics quoted: 97.7% falls to about 25% (21.6% to 28.6%) on the test set', () => {
    expect(data.stats.testAccuracy).toBeCloseTo(0.977, 3);
    expect(data.stats.shuffle.meanAccuracy).toBeCloseTo(0.2525, 3);
    const accs = data.stats.shuffle.runs.map((r) => r.accuracy);
    expect(Math.min(...accs)).toBeCloseTo(0.2157, 3);
    expect(Math.max(...accs)).toBeCloseTo(0.2858, 3);
  });

  it('with order 1 the clean 1 stays a 1 under all four orders, and order 2 keeps the 5 instead of the 0', () => {
    const answer = (id: string, run: number) => {
      const view = hardView(data, findSample(data, id), { shuffle: true, shuffleRun: run });
      return ranking(view.shown.probabilities)[0];
    };
    for (let run = 0; run < 4; run++) expect(answer('d1', run)).toBe(1);
    expect(answer('d5', 1)).toBe(5);
    expect(answer('d0', 1)).not.toBe(0);
  });

  it('patch 9: neighbors about 0.24, far patches about -0.10; all pairs +0.14 against -0.08', () => {
    const { near, far } = patchNearFar(positionSimilarity(data.model), 8);
    expect(near).toBeCloseTo(0.24, 1);
    expect(far).toBeCloseTo(-0.1, 1);
    const trained = data.stats.positionSimilarity.trainedByDistance;
    expect(trained.distance1).toBeCloseTo(0.14, 2);
    expect(trained.distance4plus).toBeCloseTo(-0.08, 2);
  });

  it('patch counts quoted in the easy prompts: 2.9 times the tokens and 8.65 times the entries from P = 7 to P = 4', () => {
    expect(tokenStats(4).tokens / tokenStats(7).tokens).toBeCloseTo(2.94, 2);
    expect(tokenStats(4).attentionEntries / tokenStats(7).attentionEntries).toBeCloseTo(8.65, 2);
  });
});
