import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { overfittingFileSchema, type OverfittingFile } from './data.schema';
import { MAX_DEGREE, MIN_DEGREE, diagnose, dominantError, frameAt } from './model';
import { getScenario, scenarios, type OvParams } from './scenarios';

const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'overfitting');
const load = (id: string): OverfittingFile => overfittingFileSchema.parse(JSON.parse(readFileSync(join(dataDir, `${id}.json`), 'utf8')));

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.flatMap((s) => s.prompts).length).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in every language', () => {
    for (const s of scenarios) {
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

  it('keep every degree inside the slider range', () => {
    for (const s of scenarios) {
      for (const degree of [s.params.degree, ...s.prompts.map((p) => p.apply.degree ?? s.params.degree)]) {
        expect(Number.isInteger(degree)).toBe(true);
        expect(degree).toBeGreaterThanOrEqual(MIN_DEGREE);
        expect(degree).toBeLessThanOrEqual(MAX_DEGREE);
      }
    }
  });

  for (const s of scenarios) {
    const file = load(s.id);

    it(`${s.id}: the description quotes the real number of points and noise level`, () => {
      for (const lang of langs) {
        expect(s.description[lang]).toContain(String(file.meta.nTrain));
        expect(s.description[lang]).toContain(`σ = ${file.meta.sigma}`);
      }
    });

    it(`${s.id}: the base parameters are a good fit`, () => {
      expect(diagnose(file.frames, s.params.degree).diagnosis).toBe('good');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} shows what it announces`, () => {
        const merged: OvParams = { ...s.params, ...prompt.apply };
        const frame = frameAt(file.frames, merged.degree);
        const d = diagnose(file.frames, merged.degree);
        const claim = prompt.expect;
        expect(d.diagnosis).toBe(claim.diagnosis);
        if (claim.isBest) expect(merged.degree).toBe(d.best);
        if (claim.dominant) expect(dominantError(frame)).toBe(claim.dominant);
        if (claim.minValOverTrain !== undefined) expect(d.valOverTrain).toBeGreaterThanOrEqual(claim.minValOverTrain);
        if (claim.maxValOverTrain !== undefined) expect(d.valOverTrain).toBeLessThanOrEqual(claim.maxValOverTrain);
        if (claim.maxValOverBest !== undefined) expect(d.valOverBest).toBeLessThanOrEqual(claim.maxValOverBest);
        if (claim.minWeightNorm !== undefined) expect(frame.weightNorm).toBeGreaterThanOrEqual(claim.minWeightNorm);
        // A prompt that asks for the bias–variance view must announce a bias/variance claim.
        if (merged.view === 'bias') expect(claim.dominant).toBeDefined();
      });
    });
  }

  it('cover underfitting, a good fit and overfitting across the prompts', () => {
    const diagnoses = new Set(scenarios.flatMap((s) => s.prompts.map((p) => p.expect.diagnosis)));
    expect(diagnoses).toEqual(new Set(['underfit', 'good', 'overfit']));
  });

  it('quote the numbers the data really contain', () => {
    const easy = load('easy');
    expect(frameAt(easy.frames, 2).bias2).toBeCloseTo(0.067, 3);
    expect(frameAt(easy.frames, 2).variance).toBeCloseTo(0.0007, 4);
    expect(frameAt(easy.frames, 3).bias2).toBeCloseTo(0.004, 3);
    expect(frameAt(easy.frames, 8).weightNorm).toBeGreaterThan(9);
    expect(frameAt(easy.frames, 8).weightNorm).toBeLessThan(11);
    const medium = load('medium');
    expect(frameAt(medium.frames, 5).valLoss).toBeCloseTo(0.0675, 3);
    expect(frameAt(medium.frames, 10).trainLoss).toBeCloseTo(0.051, 3);
    expect(frameAt(medium.frames, 10).valLoss).toBeCloseTo(0.11, 2);
    expect(frameAt(medium.frames, 15).variance).toBeCloseTo(0.14, 2);
    const hard = load('hard');
    expect(frameAt(hard.frames, 3).valLoss).toBeCloseTo(0.164, 3);
    expect(frameAt(hard.frames, 3).trainLoss).toBeCloseTo(0.158, 3);
    expect(frameAt(hard.frames, 4).valLoss).toBeCloseTo(0.207, 3);
    expect(frameAt(hard.frames, 4).trainLoss).toBeCloseTo(0.127, 3);
    expect(frameAt(hard.frames, 13).variance).toBeCloseTo(1.5, 1);
    expect(frameAt(hard.frames, 15).trainLoss).toBeCloseTo(0.004, 3);
    expect(frameAt(hard.frames, 15).valLoss).toBeGreaterThan(100);
  });
});
