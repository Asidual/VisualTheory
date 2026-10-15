import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { forward, parseNetwork } from '../mnist-live/model';
import { scenarioIds } from '../types';
import * as M from './model';
import { scenarios, type CnnPrompt } from './scenarios';
import { ASCENT_ETA, ASCENT_STEPS, cellValuesFit, classOf, computeMaps, computeSanity, cosine, findSample, inkMask, sampleImage, type CnnParams, type Sample } from './scene';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const network = parseNetwork(JSON.parse(readFileSync(join(dir, 'weights.json'), 'utf8')))!;
const samples: Sample[] = JSON.parse(readFileSync(join(dir, 'samples.json'), 'utf8')).samples;

/** What the lab computes for a set of parameters (same functions as the lab, without React). */
function view(params: CnnParams) {
  const image = sampleImage(findSample(samples, params.sample)!);
  const act = forward(network, image);
  const c = classOf(act, params);
  const attributing = params.method !== 'ascent';
  const withOcclusion = params.method === 'occlusion' || (attributing && params.randomize > 0);
  const maps = computeMaps(network, image, c, params.patch, withOcclusion);
  const sanity = params.randomize > 0 ? computeSanity(network, image, c, params, maps) : null;
  const run = M.ascent(network, { c, start: params.start, lambda: params.lambda, eta: ASCENT_ETA, jitter: params.jitter, seed: params.seed, steps: ASCENT_STEPS });
  return { image, act, c, maps, sanity, run };
}

const paramsOf = (key: string): CnnParams => {
  for (const scenario of scenarios) {
    const prompt = scenario.prompts.find((p) => p.key === key);
    if (prompt) return { ...scenario.params, ...prompt.apply };
  }
  throw new Error(`no prompt ${key}`);
};
const promptOf = (key: string): CnnPrompt => scenarios.flatMap((s) => s.prompts).find((p) => p.key === key)!;
const both = (key: string, text: string) => {
  for (const lang of langs) expect(promptOf(key).explanation[lang], `${lang}: ${text}`).toContain(text);
};
const minus = (v: number, digits = 1) => (v < 0 ? `−${Math.abs(v).toFixed(digits)}` : `+${v.toFixed(digits)}`);
const plain = (v: number, digits = 1) => (v < 0 ? `−${Math.abs(v).toFixed(digits)}` : v.toFixed(digits));

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('have bilingual titles, descriptions and prompts (at least one per scenario, at least 3 in total)', () => {
    for (const s of scenarios) {
      expect(s.prompts.length).toBeGreaterThanOrEqual(1);
      for (const lang of langs) {
        expect(s.title[lang].length).toBeGreaterThan(0);
        expect(s.description[lang].length).toBeGreaterThan(40);
        for (const p of s.prompts) {
          expect(p.text[lang].length).toBeGreaterThan(10);
          expect(p.explanation[lang].length).toBeGreaterThan(60);
        }
      }
    }
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
    const keys = scenarios.flatMap((s) => s.prompts.map((p) => p.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('only use samples, patch sizes, seeds and classes that the sliders can reach', () => {
    const ids = new Set(samples.map((s) => s.id));
    for (const s of scenarios) {
      for (const params of [s.params, ...s.prompts.map((p) => ({ ...s.params, ...p.apply }))]) {
        expect(ids.has(params.sample), params.sample).toBe(true);
        expect([2, 4, 6, 8, 10]).toContain(params.patch);
        expect(params.seed).toBeGreaterThanOrEqual(1);
        expect(params.seed).toBeLessThanOrEqual(9);
        expect(params.randomize).toBeGreaterThanOrEqual(0);
        expect(params.randomize).toBeLessThanOrEqual(3);
        expect(params.jitter).toBeGreaterThanOrEqual(0);
        expect(params.jitter).toBeLessThanOrEqual(4);
        expect(params.lambda).toBeGreaterThanOrEqual(0);
        expect(params.lambda).toBeLessThanOrEqual(0.5);
        expect(Math.abs(params.lambda * 20 - Math.round(params.lambda * 20))).toBeLessThan(1e-9); // a multiple of the slider step 0.05
        expect(params.step).toBeGreaterThanOrEqual(0);
        expect(params.step).toBeLessThanOrEqual(ASCENT_STEPS);
        if (params.cls !== null) expect(params.cls).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('the scenarios start where their descriptions say', () => {
  const [easy, medium, hard] = scenarios;

  it('easy: a clean 3 recognized with probability 100.0%, explained by the saliency of its own class', () => {
    const v = view(easy.params);
    expect(M.ranking(v.act.probabilities)[0]).toBe(3);
    expect(M.percent(v.act.probabilities[3])).toBe('100.0%');
    expect(v.c).toBe(3);
    expect(easy.params.method).toBe('saliency');
    for (const lang of langs) expect(easy.description[lang]).toContain('100.0%');
  });

  it('easy: only about a fifth of the saliency lies on the ink, which covers about 16% of the pixels', () => {
    const v = view(easy.params);
    const mask = inkMask(v.image);
    let onInk = 0;
    for (let i = 0; i < 784; i++) if (mask[i]) onInk += v.maps.saliency[i];
    const share = onInk / M.total(v.maps.saliency);
    const inkPixels = mask.reduce((s, m) => s + m, 0) / 784;
    expect(share).toBeLessThan(0.3);
    expect(inkPixels).toBeLessThan(0.2);
    expect(share).toBeLessThan(1.5 * inkPixels); // not much more than if the saliency ignored the digit
  });

  it('easy (lesson text): 21% of the saliency lies on the 125 pixels above 0.1, which are 16% of the image', () => {
    const v = view(easy.params);
    let onInk = 0;
    let pixels = 0;
    for (let i = 0; i < 784; i++) {
      if (v.image[i] > 0.1) {
        onInk += v.maps.saliency[i];
        pixels++;
      }
    }
    expect(pixels).toBe(125);
    expect(Math.round((100 * onInk) / M.total(v.maps.saliency))).toBe(21);
    expect(Math.round((100 * pixels) / 784)).toBe(16);
  });

  it('medium: the 2 that looks like a 7 splits the probability 50.8% / 49.2%', () => {
    const v = view(medium.params);
    const [first, second] = M.ranking(v.act.probabilities);
    expect([first, second]).toEqual([2, 7]);
    expect(M.percent(v.act.probabilities[2])).toBe('50.8%');
    expect(M.percent(v.act.probabilities[7])).toBe('49.2%');
    for (const lang of langs) {
      expect(medium.description[lang]).toContain('50.8%');
      expect(medium.description[lang]).toContain('49.2%');
    }
  });

  it('hard: starts on the gradient ascent of class 3, at step 0 (nothing computed yet)', () => {
    expect(scenarios[2].params.method).toBe('ascent');
    expect(scenarios[2].params.cls).toBe(3);
    expect(scenarios[2].params.step).toBe(0);
    expect(hard.params.randomize).toBe(0);
  });
});

describe('easy prompts', () => {
  it('occlusion: the dashed patch sits on the digit and covering it drops z3 from 14.0 to 5.4 (probability 100.0% → 85.2%)', () => {
    const p = paramsOf('easy-occlusion');
    expect(p.method).toBe('occlusion');
    expect(p.patch).toBe(6);
    const v = view(p);
    const occ = v.maps.occlusion!;
    const at = M.argMax(occ.map);
    expect(inkMask(v.image)[at]).toBe(1);
    const gx = Math.floor((at % 28) / 2);
    const gy = Math.floor(Math.floor(at / 28) / 2);
    const covered = Float64Array.from(v.image);
    for (let y = Math.max(0, 2 * gy + 1 - 3); y < Math.min(28, 2 * gy + 4); y++) for (let x = Math.max(0, 2 * gx + 1 - 3); x < Math.min(28, 2 * gx + 4); x++) covered[y * 28 + x] = 0;
    const after = forward(network, covered);
    expect(M.ranking(after.probabilities)[0]).toBe(3);
    both('easy-occlusion', plain(v.act.logits[3]));
    both('easy-occlusion', plain(after.logits[3]));
    both('easy-occlusion', plain(occ.map[at]));
    expect(occ.base - after.logits[3]).toBeCloseTo(occ.map[at], 10);
    both('easy-occlusion', M.percent(v.act.probabilities[3]));
    both('easy-occlusion', M.percent(after.probabilities[3]));
    expect(occ.map[0]).toBe(0); // a corner of background
    expect(occ.map.every((d) => d <= occ.map[at])).toBe(true);
  });

  it('gradient × input: zero off the ink, 87 red and 49 blue pixels, sum +12.6 against z3 = 14.0', () => {
    const v = view(paramsOf('easy-gradxinput'));
    const g = v.maps.gradxinput;
    for (let i = 0; i < 784; i++) if (v.image[i] === 0) expect(Math.abs(g[i])).toBe(0);
    const red = Array.from(g).filter((x) => x > 0).length;
    const blue = Array.from(g).filter((x) => x < 0).length;
    expect([red, blue]).toEqual([87, 49]);
    both('easy-gradxinput', '87');
    both('easy-gradxinput', '49');
    both('easy-gradxinput', minus(M.total(g)));
    both('easy-gradxinput', plain(v.act.logits[3]));
    expect(M.total(g)).toBeGreaterThan(0);
  });

  it('class 8: sum −4.8 (z8 = −5.7), with 77 blue and 59 red pixels', () => {
    const p = paramsOf('easy-class8');
    expect(p.cls).toBe(8);
    const v = view(p);
    expect(v.c).toBe(8);
    const g = v.maps.gradxinput;
    expect(Array.from(g).filter((x) => x > 0).length).toBe(59);
    expect(Array.from(g).filter((x) => x < 0).length).toBe(77);
    both('easy-class8', minus(M.total(g)));
    both('easy-class8', plain(v.act.logits[8]));
    both('easy-class8', '77');
    both('easy-class8', '59');
    expect(M.total(g)).toBeLessThan(0);
  });
});

describe('medium prompts', () => {
  it('class 2 vs class 7 on the same digit: the evidence moves from row 12.0 to row 21.6, with 50 and 20 positive cells', () => {
    const base = view({ ...scenarios[1].params });
    const seven = view(paramsOf('medium-seven'));
    expect(seven.c).toBe(7);
    const cellsOf = (cam: { map: Float64Array }) => Array.from(cam.map).filter((x) => x > 0).length;
    expect(cellsOf(base.maps.gradcam)).toBe(50);
    expect(cellsOf(seven.maps.gradcam)).toBe(20);
    const c2 = M.centroid(base.maps.gradcam.big)!;
    const c7 = M.centroid(seven.maps.gradcam.big)!;
    expect(c2.y.toFixed(1)).toBe('12.0');
    expect(c7.y.toFixed(1)).toBe('21.6');
    expect(c2.y).toBeLessThan(14);
    expect(c7.y).toBeGreaterThan(14);
    both('medium-seven', '12.0');
    both('medium-seven', '21.6');
    both('medium-seven', '50');
    both('medium-seven', '20');
    both('medium-seven', plain(base.act.logits[2], 2));
    both('medium-seven', plain(seven.act.logits[7], 2));
    // the two maps are different readings: their rank correlation is negative
    expect(M.pearson(base.maps.gradcam.big, seven.maps.gradcam.big)).toBeLessThan(0);
  });

  it('class 4 of the ambiguous 4/9: 30 positive cells, centroid column 21.1, to the right of the ink (which ends at column 16 on its row)', () => {
    const v = view(paramsOf('medium-four'));
    expect(v.c).toBe(4);
    expect(Array.from(v.maps.gradcam.map).filter((x) => x > 0).length).toBe(30);
    const c = M.centroid(v.maps.gradcam.big)!;
    expect(c.x.toFixed(1)).toBe('21.1');
    const mask = inkMask(v.image);
    const row = Math.round(c.y);
    expect(row).toBe(14);
    let rightmost = 0;
    for (let x = 0; x < 28; x++) if (mask[row * 28 + x]) rightmost = x;
    expect(rightmost).toBe(16);
    expect(c.x).toBeGreaterThan(rightmost);
    both('medium-four', '30');
    both('medium-four', '21.1');
    both('medium-four', M.percent(v.act.probabilities[9]));
    both('medium-four', M.percent(v.act.probabilities[4]));
  });

  it('class 9 of the same digit: an empty Grad-CAM (0 of 64 cells, largest raw value −0.006) although 9 has the top probability; occlusion finds a drop of 4.8', () => {
    const v = view(paramsOf('medium-nine'));
    expect(v.c).toBe(9);
    expect(M.ranking(v.act.probabilities)[0]).toBe(9);
    expect(Array.from(v.maps.gradcam.map).every((x) => x === 0)).toBe(true);
    const rawMax = Math.max(...v.maps.gradcam.raw);
    expect(rawMax).toBeLessThan(0);
    both('medium-nine', plain(rawMax, 3));
    both('medium-nine', M.percent(v.act.probabilities[9]));
    const occ = M.occlusionMap(network, v.image, 9, 6);
    both('medium-nine', plain(Math.max(...occ.map)));
    expect(Math.max(...occ.map)).toBeGreaterThan(4);
    // the empty map is not a special case of the lab: every ambiguous digit has an empty map for class 9
    for (const id of ['a1', 'a3', 'a4', 'a5']) {
      const image = sampleImage(findSample(samples, id)!);
      expect(M.gradCam(network, forward(network, image), 9).map.every((x) => x === 0), id).toBe(true);
    }
  });

  it('class 9 (lesson text): the Grad-CAM weights alpha^9 are 4 positive out of 16 (largest 0.0063), so the map is empty on 15 of the 16 digits', () => {
    const alpha = M.gradCam(network, forward(network, sampleImage(findSample(samples, 'd9')!)), 9).alpha;
    expect(Array.from(alpha).filter((a) => a > 0).length).toBe(4);
    expect(Array.from(alpha).filter((a) => a < 0).length).toBe(12);
    expect(Math.max(...alpha).toFixed(4)).toBe('0.0063');
    const positive: Record<string, number> = {};
    for (const s of samples) {
      const cam = M.gradCam(network, forward(network, sampleImage(s)), 9);
      positive[s.id] = Array.from(cam.map).filter((x) => x > 0).length;
    }
    expect(Object.values(positive).filter((n) => n === 0).length).toBe(15);
    expect(positive.d4).toBe(2);
    expect(positive.d9).toBe(0); // the clean 9, which the network predicts as 9
    expect(M.ranking(forward(network, sampleImage(findSample(samples, 'd9')!)).probabilities)[0]).toBe(9);
  });
});

describe('hard prompts', () => {
  it('ascent: after 60 steps class 3 has 99.9% (z3 = 8.5) on an image with 34.6 of ink against 97.8 of a real 3, cosine 0.35', () => {
    const p = paramsOf('hard-ascent');
    expect(p.step).toBe(ASCENT_STEPS);
    const v = view(p);
    const last = v.run.images[ASCENT_STEPS];
    expect(v.run.probs[ASCENT_STEPS]).toBeGreaterThanOrEqual(0.99);
    expect(M.percent(v.run.probs[ASCENT_STEPS])).toBe('99.9%');
    const ink = last.reduce((s, x) => s + x, 0);
    const real = sampleImage(findSample(samples, 'd3')!);
    const realInk = real.reduce((s, x) => s + x, 0);
    expect(ink).toBeLessThan(0.5 * realInk);
    both('hard-ascent', ink.toFixed(1));
    both('hard-ascent', realInk.toFixed(1));
    both('hard-ascent', cosine(last, real).toFixed(2));
    both('hard-ascent', plain(v.run.scores[ASCENT_STEPS]));
    expect(cosine(last, real)).toBeLessThan(0.5);
    // the image the network is sure about is not a faint copy of a 3: most of its pixels are exactly 0 or small specks
    expect(Math.max(...last)).toBeLessThanOrEqual(1);
    // and the run is deterministic
    expect(Array.from(M.ascent(network, { c: 3, start: 'blank', lambda: 0.1, eta: ASCENT_ETA, jitter: 2, seed: 1, steps: ASCENT_STEPS }).images[ASCENT_STEPS])).toEqual(Array.from(last));
  });

  it('ascent (quiz claim): even with λ = 0.5 the score still climbs to a confident answer, with less ink', () => {
    const base = view(paramsOf('hard-ascent'));
    const strong = view({ ...paramsOf('hard-ascent'), lambda: 0.5 });
    expect(strong.run.probs[ASCENT_STEPS]).toBeGreaterThan(0.95);
    const ink = (v: ReturnType<typeof view>) => v.run.images[ASCENT_STEPS].reduce((s, x) => s + x, 0);
    expect(ink(strong)).toBeLessThan(ink(base));
    expect(1 - 2 * ASCENT_ETA * 0.5).toBeCloseTo(0.98, 12);
  });

  it('ascent: the probability grows step after step (the animation shows a climb, not a jump)', () => {
    const v = view(paramsOf('hard-ascent'));
    expect(v.run.probs[0]).toBeLessThan(0.1);
    expect(v.run.probs[10]).toBeLessThan(0.5);
    expect(v.run.probs[30]).toBeGreaterThan(0.9);
    for (let t = 1; t <= ASCENT_STEPS; t++) expect(v.run.probs[t]).toBeGreaterThan(v.run.probs[t - 1] - 0.05);
  });

  it('sanity, absolute values: gradient × input keeps ρ = 0.99, the others drop (|g| 0.50, Grad-CAM 0.43, occlusion 0.93); the random net predicts a 6 with 31.1%', () => {
    const p = paramsOf('hard-sanity-gxi');
    expect(p.compare).toBe('abs');
    const v = view(p);
    const s = v.sanity!;
    expect(s.rho.gradxinput.toFixed(2)).toBe('0.99');
    expect(s.rho.saliency.toFixed(2)).toBe('0.50');
    expect(s.rho.gradcam.toFixed(2)).toBe('0.43');
    expect(s.rho.occlusion.toFixed(2)).toBe('0.93');
    const [top] = M.ranking(s.act.probabilities);
    expect(top).toBe(6);
    expect(M.percent(s.act.probabilities[6])).toBe('31.1%');
    both('hard-sanity-gxi', '0.99');
    both('hard-sanity-gxi', '0.93');
    both('hard-sanity-gxi', '0.50');
    both('hard-sanity-gxi', '0.43');
    both('hard-sanity-gxi', '31.1%');
    expect(s.rho.gradxinput).toBeGreaterThanOrEqual(0.9); // the lab flags it as "does not change"
    expect(s.rho.saliency).toBeLessThan(0.9);
    expect(s.rho.gradcam).toBeLessThan(0.9);
  });

  it('sanity, signed values: the same maps have ρ = −0.05', () => {
    const p = paramsOf('hard-sanity-signed');
    expect(p.compare).toBe('signed');
    const s = view(p).sanity!;
    expect(plain(s.rho.gradxinput, 2)).toBe('−0.05');
    both('hard-sanity-signed', '−0.05');
    expect(s.rho.gradxinput).toBeLessThan(0.9);
  });

  it('sanity, Grad-CAM with dense and convolution 2 random: ρ = −0.05', () => {
    const p = paramsOf('hard-sanity-cam');
    expect(p.randomize).toBe(2);
    const s = view(p).sanity!;
    expect(plain(s.rho.gradcam, 2)).toBe('−0.05');
    both('hard-sanity-cam', '−0.05');
  });

  it('the sanity check is deterministic: the same seed gives the same maps, another seed gives other ones', () => {
    const a = view(paramsOf('hard-sanity-gxi')).sanity!;
    const b = view(paramsOf('hard-sanity-gxi')).sanity!;
    expect(a.rho).toEqual(b.rho);
    const other = view({ ...paramsOf('hard-sanity-gxi'), seed: 2 }).sanity!;
    expect(other.rho.gradcam).not.toBe(a.rho.gradcam);
  });
});

describe('numbers inside the 8 x 8 map of the weighted sum', () => {
  it('are printed only when the longest one fits in a cell: hidden on a phone, shown on a wide column', () => {
    const raw = view(scenarios[1].params).maps.gradcam.raw;
    expect(cellValuesFit(raw, 8, 300)).toBe(false); // ~37px cells against numbers like −0.0029 or 7.3e-4
    expect(cellValuesFit(raw, 8, 480)).toBe(true); // 56px cells
    expect(cellValuesFit([0.5, -0.25, 0.1], 8, 300)).toBe(true); // short numbers fit even in 37px cells
  });
});

describe('the lab and the training lab agree', () => {
  it('forward probabilities of every test digit are the ones stored in samples.json by the Python reference', () => {
    for (const s of samples) {
      const act = forward(network, sampleImage(s));
      for (let k = 0; k < 10; k++) expect(act.probabilities[k]).toBeCloseTo(s.probabilities[k], 5);
    }
  });
});
