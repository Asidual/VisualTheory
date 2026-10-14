import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { parseNetwork, percent, ranking } from './model';
import { evaluate, sceneFromParams, type MnistParams, type Sample } from './scene';
import { scenarios, type Claim } from './scenarios';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const network = parseNetwork(JSON.parse(readFileSync(join(dir, 'weights.json'), 'utf8')))!;
const samples: Sample[] = JSON.parse(readFileSync(join(dir, 'samples.json'), 'utf8')).samples;

const probabilitiesOf = (params: MnistParams): Float64Array => {
  const { activations } = evaluate(network, sceneFromParams(params, samples));
  if (!activations) throw new Error('empty drawing');
  return activations.probabilities;
};

/** Whether the promise of a guided prompt holds for the parameters it produces. */
function holds(params: MnistParams, claim: Claim): boolean {
  const p = probabilitiesOf(params);
  const [first, second] = ranking(p);
  switch (claim.kind) {
    case 'top':
      return first === claim.digit && p[first] >= claim.minP && (claim.maxP === undefined || p[first] <= claim.maxP);
    case 'duel': {
      const pair = [first, second].sort((a, b) => a - b);
      const wanted = [...claim.digits].sort((a, b) => a - b);
      return pair[0] === wanted[0] && pair[1] === wanted[1] && p[first] >= claim.minEach && p[second] >= claim.minEach && p[first] - p[second] <= claim.maxGap;
    }
    case 'unchanged': {
      const other = claim.versus === 'no-shift' ? { ...params, shift: [0, 0] as const } : { ...params, preprocessing: true };
      const q = probabilitiesOf(other);
      return Array.from(p).every((v, k) => Math.abs(v - q[k]) <= claim.tolerance);
    }
  }
}

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('have bilingual titles and descriptions and at least one prompt each (at least 3 in total)', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].length).toBeGreaterThan(0);
        expect(s.description[lang].length).toBeGreaterThan(20);
      }
      expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    }
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('start from samples that exist in samples.json', () => {
    const ids = new Set(samples.map((s) => s.id));
    for (const s of scenarios) {
      for (const params of [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))]) {
        if (params.sample !== null) expect(ids.has(params.sample), params.sample).toBe(true);
      }
    }
  });

  it('keep every shift inside the slider range, so the numbers on screen are the numbers tested', () => {
    for (const s of scenarios) {
      for (const params of [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))]) {
        expect(Math.abs(params.shift[0])).toBeLessThanOrEqual(8);
        expect(Math.abs(params.shift[1])).toBeLessThanOrEqual(8);
        expect(params.brush).toBeGreaterThanOrEqual(2);
        expect(params.brush).toBeLessThanOrEqual(16);
      }
    }
  });
});

describe.each(scenarios)('scenario $id', (scenario) => {
  it.each(scenario.prompts.map((p, i) => ({ ...p, i })))('prompt #$i has bilingual text and its promise holds', (prompt) => {
    for (const lang of langs) {
      expect(prompt.text[lang].length).toBeGreaterThan(10);
      expect(prompt.explanation[lang].length).toBeGreaterThan(30);
    }
    expect(holds({ ...scenario.params, ...prompt.apply }, prompt.expect)).toBe(true);
  });
});

describe('the scenarios tell the story of the lesson', () => {
  const [easy, medium, hard] = scenarios;

  it('easy: a clean digit is classified with practically full confidence', () => {
    const p = probabilitiesOf(easy.params);
    expect(ranking(p)[0]).toBe(3);
    expect(p[3]).toBeGreaterThan(0.999);
  });

  it('medium: two bars compete (one is the true label)', () => {
    const p = probabilitiesOf(medium.params);
    const [first, second] = ranking(p);
    expect([first, second].sort()).toEqual([4, 9]);
    expect(p[first] + p[second]).toBeGreaterThan(0.9);
    expect(p[second]).toBeGreaterThan(0.45);
  });

  it('hard: the starting drawing is a 2 and the network is confidently wrong about it', () => {
    const p = probabilitiesOf(hard.params);
    const [first] = ranking(p);
    expect(first).not.toBe(2);
    expect(p[first]).toBeGreaterThan(0.9);
    expect(hard.params.preprocessing).toBe(false);
  });
});

describe('numbers quoted in the explanations are the real ones', () => {
  const quote = (scenarioIndex: number, promptIndex: number, apply: Partial<MnistParams> | null, checks: [digit: number, text: string][]) => {
    const scenario = scenarios[scenarioIndex];
    const prompt = scenario.prompts[promptIndex];
    const params = { ...scenario.params, ...(apply ?? prompt.apply) };
    it(`${scenario.id} prompt #${promptIndex}`, () => {
      const p = probabilitiesOf(params);
      for (const [digit, text] of checks) {
        expect(percent(p[digit]), `digit ${digit}`).toBe(text);
        for (const lang of langs) expect(prompt.explanation[lang], `${lang}: ${text}`).toContain(text);
      }
    });
  };

  quote(1, 0, null, [[9, '48.3%'], [4, '47.6%']]);
  quote(1, 1, null, [[7, '58.4%']]);
  quote(1, 2, null, [[9, '48.3%'], [4, '47.6%']]);
  quote(2, 0, null, [[2, '98.2%']]);
  quote(2, 1, null, [[2, '90.3%']]);
  quote(2, 2, null, [[5, '98.2%']]);

  it('hard prompt #0 also quotes the wrong answer of the starting drawing', () => {
    const hard = scenarios[2];
    const p = probabilitiesOf(hard.params);
    expect(percent(p[5])).toBe('92.3%');
    for (const lang of langs) expect(hard.prompts[0].explanation[lang]).toContain('92.3%');
  });

  it('medium prompt #1 says the runner-up has about 40%', () => {
    const p = probabilitiesOf({ ...scenarios[1].params, ...scenarios[1].prompts[1].apply });
    expect(p[1]).toBeGreaterThan(0.395);
    expect(p[1]).toBeLessThan(0.405);
  });

  it('medium prompt #0 is one of the 123 test errors', () => {
    const a1 = samples.find((s) => s.id === 'a1')!;
    expect(a1.prediction).not.toBe(a1.label);
    const accuracy = JSON.parse(readFileSync(join(dir, 'accuracy.json'), 'utf8'));
    expect(accuracy.testErrors).toBe(123);
    for (const lang of langs) expect(scenarios[1].prompts[0].explanation[lang]).toContain('123');
  });
});
