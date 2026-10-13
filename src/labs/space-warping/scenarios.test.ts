import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds, type ScenarioId } from '../types';
import { warpFileSchema, type WarpFile } from './data.schema';
import { accuracyOf, bestLineAccuracy, gridLines, mapPoint, stageCount } from './model';
import { STAGE_MAX, getScenario, scenarios, type WarpCheck, type WarpParams } from './scenarios';

const files = Object.fromEntries(
  scenarioIds.map((id) => [
    id,
    warpFileSchema.parse(JSON.parse(readFileSync(resolve(import.meta.dirname, `../../../public/data/space-warping/${id}.json`), 'utf-8'))),
  ]),
) as Record<ScenarioId, WarpFile>;

const frameOf = (file: WarpFile, which: 'first' | 'last') => file.frames[which === 'first' ? 0 : file.frames.length - 1];

/** Largest distance of the mapped points of a grid line from the straight line through its end points. */
function maxBend(file: WarpFile, which: 'first' | 'last', stage: number): number {
  const layers = frameOf(file, which).layers;
  let worst = 0;
  for (const line of gridLines(file.meta.domain, 8, 30)) {
    const mapped = line.points.map((p) => mapPoint(layers, p, stage));
    const a = mapped[0];
    const b = mapped[mapped.length - 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 1e-9) continue;
    for (const m of mapped) {
      const distance = Math.abs((b[0] - a[0]) * (a[1] - m[1]) - (a[0] - m[0]) * (b[1] - a[1])) / length;
      worst = Math.max(worst, distance);
    }
  }
  return worst;
}

function verify(check: WarpCheck, scenario: ScenarioId): void {
  const file = files[scenario];
  const train = file.meta.points.filter((p) => p.split === 'train');
  const inRange = (value: number, min?: number, max?: number) => {
    if (min !== undefined) expect(value, JSON.stringify(check)).toBeGreaterThanOrEqual(min);
    if (max !== undefined) expect(value, JSON.stringify(check)).toBeLessThanOrEqual(max);
  };
  const bestLineAt = (which: 'first' | 'last', stage: number) =>
    bestLineAccuracy(train.map((p) => ({ p: mapPoint(frameOf(file, which).layers, [p.x, p.y], stage), label: p.label })));
  switch (check.kind) {
    case 'accuracy': {
      const frame = frameOf(file, check.frame);
      inRange(check.set === 'train' ? frame.accuracy : frame.valAccuracy, check.min, check.max);
      break;
    }
    case 'baseline':
      inRange(file.meta.linearBaseline.accuracy, check.min, check.max);
      break;
    case 'bestLine':
      inRange(bestLineAt(check.frame, check.stage), check.min, check.max);
      break;
    case 'bestLineChange':
      expect(Math.abs(bestLineAt(check.frame, check.from) - bestLineAt(check.frame, check.to)), JSON.stringify(check)).toBeLessThanOrEqual(check.maxAbs);
      break;
    case 'linearMode': {
      const acc = accuracyOf(frameOf(file, check.frame).layers, train, true);
      expect(acc, JSON.stringify(check)).toBeLessThanOrEqual(check.max);
      // a linear classifier cannot beat the best line
      expect(acc).toBeLessThanOrEqual(file.meta.linearBaseline.accuracy + 1e-9);
      if (check.approx !== undefined) expect(Math.abs(acc - check.approx), `accuracy ${acc}`).toBeLessThanOrEqual(0.01);
      break;
    }
    case 'gridStraight': {
      const bend = maxBend(file, check.frame, check.stage);
      if (check.straight) expect(bend, JSON.stringify(check)).toBeLessThan(1e-9);
      else expect(bend, JSON.stringify(check)).toBeGreaterThan(0.01);
      break;
    }
  }
}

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

  it('STAGE_MAX is twice the number of hidden layers of each network', () => {
    for (const id of scenarioIds) expect(STAGE_MAX[id]).toBe(stageCount(files[id].frames[0].layers));
  });

  it('keep every stage inside the range of its network', () => {
    for (const s of scenarios) {
      const top = stageCount(files[s.id].frames[0].layers);
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))] as WarpParams[]) {
        expect(p.stage).toBeGreaterThanOrEqual(0);
        expect(p.stage).toBeLessThanOrEqual(top);
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced values`, () => {
        expect(prompt.expect.length).toBeGreaterThan(0);
        const merged = { ...s.params, ...prompt.apply };
        for (const check of prompt.expect) {
          // the check must be about the view the prompt puts on screen
          if ('frame' in check) expect(check.frame, 'check refers to a different epoch than the prompt shows').toBe(merged.frame);
          verify(check, s.id);
        }
      });
    });
  }
});
