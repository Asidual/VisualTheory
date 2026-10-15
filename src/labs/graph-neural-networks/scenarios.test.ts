import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { MAX_DEPTH, MAX_WL_ROUNDS, permutationReport, smoothingFrames, toyReadouts, wlRounds } from './depth';
import { EPOCHS, LR_RANGE, train } from './gcn';
import { MAX_ROUNDS, passState, type PassParams } from './passing';
import { DEPTH_RANGE, SOURCE_RANGE, gcnScenario, getScenarioMeta, hardScenario, passScenario, scenarios } from './scenarios';
import { strings } from './strings';

const pass = (index: number, over: Partial<PassParams> = {}): PassParams => ({ ...passScenario.params, ...passScenario.prompts[index].apply, ...over });
const gcn = (index: number) => ({ ...gcnScenario.params, ...gcnScenario.prompts[index].apply });
const hard = (index: number) => ({ ...hardScenario.params, ...hardScenario.prompts[index].apply });

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
    for (const id of scenarioIds) expect(getScenarioMeta(id).id).toBe(id);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    const all = [passScenario, gcnScenario, hardScenario];
    for (const s of all) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(passScenario.prompts.length + gcnScenario.prompts.length + hardScenario.prompts.length).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in every language', () => {
    for (const s of [passScenario, gcnScenario, hardScenario]) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('keep every parameter inside the control ranges', () => {
    passScenario.prompts.forEach((_, i) => {
      const p = pass(i);
      expect(p.source).toBeGreaterThanOrEqual(SOURCE_RANGE.min);
      expect(p.source).toBeLessThanOrEqual(SOURCE_RANGE.max);
      expect(p.observed).toBeGreaterThanOrEqual(SOURCE_RANGE.min);
      expect(p.observed).toBeLessThanOrEqual(SOURCE_RANGE.max);
      expect(p.round).toBeGreaterThanOrEqual(0);
      expect(p.round).toBeLessThanOrEqual(MAX_ROUNDS);
    });
    gcnScenario.prompts.forEach((_, i) => {
      expect(gcn(i).lr).toBeGreaterThanOrEqual(LR_RANGE.min);
      expect(gcn(i).lr).toBeLessThanOrEqual(LR_RANGE.max);
    });
    expect(DEPTH_RANGE.max).toBe(MAX_DEPTH);
    hardScenario.prompts.forEach((_, i) => {
      const p = hard(i);
      expect(p.depth).toBeGreaterThanOrEqual(DEPTH_RANGE.min);
      expect(p.depth).toBeLessThanOrEqual(DEPTH_RANGE.max);
      expect(p.wlRounds).toBeLessThanOrEqual(MAX_WL_ROUNDS);
    });
  });

  it('every prompt changes the starting state of its scenario', () => {
    passScenario.prompts.forEach((_, i) => expect(pass(i)).not.toEqual(passScenario.params));
    gcnScenario.prompts.forEach((_, i) => expect(gcn(i)).not.toEqual(gcnScenario.params));
    hardScenario.prompts.forEach((_, i) => expect(hard(i)).not.toEqual(hardScenario.params));
  });
});

describe('easy prompts', () => {
  it('1: after one round 17 nodes hold the signal and node 33 does not; at round 2 it reads 4', () => {
    const one = passState(pass(0));
    expect(one.reached).toBe(17);
    expect(one.observedValue).toBe(0);
    expect(one.distance).toBe(2);
    const two = passState(pass(0, { round: 2 }));
    expect(two.observedValue).toBe(4);
  });

  it('2: max gives 0/1 values, sum has maximum 85 and node 33 reads 26, mean about 0.25 and 0.03', () => {
    const max = passState(pass(1));
    expect(max.reached).toBe(34);
    expect(max.observedValue).toBe(1);
    expect(max.maxValue).toBe(1);
    const sum = passState(pass(1, { agg: 'sum' }));
    expect(sum.maxValue).toBe(85);
    expect(sum.observedValue).toBe(26);
    const mean = passState(pass(1, { agg: 'mean' }));
    expect(mean.maxValue).toBeGreaterThan(0.2);
    expect(mean.maxValue).toBeLessThan(0.3);
    expect(mean.observedValue).toBeGreaterThan(0.02);
    expect(mean.observedValue).toBeLessThan(0.04);
  });

  it('3: without the self-loop node 0 reads 0 after one round; with it, 1', () => {
    const off = passState(pass(2));
    expect(off.observedValue).toBe(0);
    expect(off.reached).toBe(16);
    expect(passState(pass(2, { selfLoop: true })).observedValue).toBe(1);
  });

  it('4: node 33 hears node 11 only at round 3, reading 4; the field of 33 has 24 nodes at round 2', () => {
    const three = passState(pass(3));
    expect(three.observedValue).toBe(4);
    expect(three.field[11]).toBe(true);
    const two = passState(pass(3, { round: 2 }));
    expect(two.observedValue).toBe(0);
    expect(two.fieldSize).toBe(24);
    expect(two.field[11]).toBe(false);
  });
});

describe('medium prompts (ranges, not exact digits)', () => {
  it('1: the GCN with eta = 0.5 gets at least 30 of 32 right and the loss falls below 0.01', () => {
    const last = train(gcn(0))[EPOCHS];
    expect(last.accuracy).toBeGreaterThanOrEqual(30 / 32);
    expect(last.loss).toBeLessThan(0.01);
  });

  it('2: the MLP without edges reaches loss below 0.01 and an accuracy of about 50%', () => {
    const last = train(gcn(1))[EPOCHS];
    expect(last.loss).toBeLessThan(0.01);
    expect(last.accuracy).toBeGreaterThan(0.4);
    expect(last.accuracy).toBeLessThan(0.6);
  });

  it('3: with eta = 0.02 the loss is still around 0.6 but the accuracy is above 90%', () => {
    const last = train(gcn(2))[EPOCHS];
    expect(last.loss).toBeGreaterThan(0.5);
    expect(last.loss).toBeLessThan(0.69);
    expect(last.accuracy).toBeGreaterThan(0.9);
  });
});

describe('hard prompts', () => {
  const frames = smoothingFrames();

  it('1: at depth 64 the spread is about 1e-4 and the energy about 1e-7 (from 0.6 and 0.7)', () => {
    const f = frames[hard(0).depth];
    expect(f.spread).toBeLessThan(1e-3);
    expect(f.spread).toBeGreaterThan(1e-5);
    expect(f.energy).toBeLessThan(1e-6);
    expect(f.energy).toBeGreaterThan(1e-8);
    expect(frames[0].spread).toBeGreaterThan(0.55);
    expect(frames[0].spread).toBeLessThan(0.65);
    expect(frames[0].energy).toBeGreaterThan(0.65);
    expect(frames[0].energy).toBeLessThan(0.8);
  });

  it('2: at depth 4 the spread is about 0.09, more than five times smaller than at depth 0', () => {
    const f = frames[hard(1).depth];
    expect(f.spread).toBeGreaterThan(0.08);
    expect(f.spread).toBeLessThan(0.11);
    expect(frames[0].spread / f.spread).toBeGreaterThan(5);
  });

  it('3: two triangles and the hexagon are never told apart, and the toy network outputs 0.934 for both', () => {
    const p = hard(2);
    expect(p.pair).toBe('cycles');
    expect(wlRounds(p.pair)[p.wlRounds].distinguished).toBe(false);
    const [a, b] = toyReadouts(p.pair, p.wlRounds);
    expect(a).toBe(b);
    expect(a).toBeCloseTo(0.934, 3);
  });

  it('4: path and star are told apart at round 1, with toy outputs about 0.904 and 0.891', () => {
    const p = hard(3);
    expect(wlRounds(p.pair)[p.wlRounds].distinguished).toBe(true);
    const [a, b] = toyReadouts(p.pair, p.wlRounds);
    expect(a).toBeCloseTo(0.904, 3);
    expect(b).toBeCloseTo(0.891, 3);
  });

  it('5: the sum readout is unchanged by the shuffle and node 0 moves to row 24', () => {
    const p = hard(4);
    const report = permutationReport(p.shuffles, p.readout);
    expect(report.maxDiff).toBeLessThan(1e-12);
    expect(report.node0Row).toBe(24);
    expect(report.node0Diff).toBeLessThan(1e-12);
  });

  it('6: the concatenated readout changes by more than 0.5 under the same shuffle', () => {
    const p = hard(5);
    expect(p.readout).toBe('flatten');
    expect(permutationReport(p.shuffles, p.readout).maxDiff).toBeGreaterThan(0.5);
  });
});

describe('strings', () => {
  const flat = Object.entries(strings).flatMap(([key, value]) => langs.map((lang) => ({ key, lang, text: value[lang] })));

  it('exist and are non-empty in both languages', () => {
    for (const { key, lang, text } of flat) expect(text.trim(), `${key} (${lang})`).not.toBe('');
  });

  it('use Unicode subscripts, not underscores or carets, in plain text', () => {
    for (const { key, lang, text } of flat) expect(text, `${key} (${lang})`).not.toMatch(/[_^]/);
  });

  it('never announce an upcoming lesson', () => {
    for (const { key, lang, text } of flat) expect(text, `${key} (${lang})`).not.toMatch(/in arrivo|coming soon|upcoming/i);
    for (const s of [passScenario, gcnScenario, hardScenario]) {
      for (const p of s.prompts) for (const lang of langs) expect(p.explanation[lang]).not.toMatch(/in arrivo|coming soon/i);
    }
  });

  it('has no Greek letter or one-letter symbol in the strings used as uppercase subtitles', () => {
    const subtitles = [
      strings.passGraphTitle,
      strings.gcnGraphTitle,
      strings.embedTitle,
      strings.curveTitle,
      strings.smoothTitle,
      strings.energyTitle,
      strings.wlTitle,
      strings.permTitle,
      strings.controlsTitle,
      strings.readoutTitle,
      strings.promptsTitle,
    ];
    for (const s of subtitles) {
      for (const lang of langs) expect(s[lang].replace(/\b\w’/g, ''), s[lang]).not.toMatch(/[Ͱ-Ͽ]|\b[b-df-hj-np-tv-zB-DF-HJ-NP-TV-Z]\b/);
    }
  });

  it('uses American English in EN where it matters', () => {
    const text = flat.filter((f) => f.lang === 'en').map((f) => f.text).join(' ');
    for (const word of ['colour', 'neighbour', 'centre', 'normalise', 'recognise', 'behaviour']) expect(text.toLowerCase()).not.toContain(word);
  });
});
