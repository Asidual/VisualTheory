import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { optimizerIds, runRace, standing, surfaces } from './model';
import {
  BETA1_RANGE,
  BETA2_RANGE,
  BETA_RANGE,
  LR_ADAPTIVE_RANGE,
  LR_RANGE,
  getScenario,
  scenarios,
  type RaceParams,
} from './scenarios';

const raceOf = (p: RaceParams) => runRace(surfaces[p.surface], p.start, p, p.steps);

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual(['easy', 'medium', 'hard']);
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('can be looked up by id', () => {
    for (const id of scenarioIds) expect(getScenario(id).id).toBe(id);
  });

  it('use the three surfaces: valley, banana, saddle', () => {
    expect(scenarios.map((s) => s.params.surface)).toEqual(['valley', 'banana', 'saddle']);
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

  it('keep every slider value inside its range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.lr).toBeGreaterThanOrEqual(LR_RANGE.min);
        expect(p.lr).toBeLessThanOrEqual(LR_RANGE.max);
        expect(p.lrAdaptive).toBeGreaterThanOrEqual(LR_ADAPTIVE_RANGE.min);
        expect(p.lrAdaptive).toBeLessThanOrEqual(LR_ADAPTIVE_RANGE.max);
        expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
        expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
        expect(p.beta1).toBeGreaterThanOrEqual(BETA1_RANGE.min);
        expect(p.beta1).toBeLessThanOrEqual(BETA1_RANGE.max);
        expect(p.beta2).toBeGreaterThanOrEqual(BETA2_RANGE.min);
        expect(p.beta2).toBeLessThanOrEqual(BETA2_RANGE.max);
      }
    }
  });

  it('start inside the domain of their surface and race all five optimizers', () => {
    for (const s of scenarios) {
      const { domain } = surfaces[s.params.surface];
      expect(s.params.start[0]).toBeGreaterThanOrEqual(domain.x[0]);
      expect(s.params.start[0]).toBeLessThanOrEqual(domain.x[1]);
      expect(s.params.start[1]).toBeGreaterThanOrEqual(domain.y[0]);
      expect(s.params.start[1]).toBeLessThanOrEqual(domain.y[1]);
      expect([...s.params.enabled]).toEqual([...optimizerIds]);
    }
  });

  it('easy: Nesterov, Momentum, SGD, Adam, RMSProp arrive in this order (24, 40, 75, 87, 96)', () => {
    const race = raceOf(getScenario('easy').params);
    expect(optimizerIds.map((id) => race[id].reachedAt)).toEqual([75, 40, 24, 96, 87]);
  });

  it('medium: Nesterov 60, Momentum 81 and Adam 107 arrive; SGD and RMSProp do not', () => {
    const race = raceOf(getScenario('medium').params);
    expect(optimizerIds.map((id) => race[id].reachedAt)).toEqual([null, 81, 60, null, 107]);
  });

  it('hard: Adam 60, Nesterov 67, Momentum 99, RMSProp 110 arrive; SGD stays at the saddle', () => {
    const race = raceOf(getScenario('hard').params);
    expect(optimizerIds.map((id) => race[id].reachedAt)).toEqual([null, 99, 67, 110, 60]);
    // SGD is still near the saddle at the end of the budget, and would need 215 steps to arrive.
    const last = race.sgd.points[race.sgd.points.length - 1];
    expect(Math.hypot(last[0], last[1])).toBeLessThan(0.1);
    const longer = runRace(surfaces.saddle, getScenario('hard').params.start, getScenario('hard').params, 400);
    expect(longer.sgd.reachedAt).toBe(215);
  });

  for (const s of scenarios) {
    it(`${s.id}: the base parameters have a winner`, () => {
      const p = s.params;
      expect(standing(raceOf(p), p.enabled, p.steps, p.steps).kind).toBe('winner');
    });

    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged: RaceParams = { ...s.params, ...prompt.apply };
        const race = raceOf(merged);
        const { expect: want } = prompt;

        for (const id of want.reached ?? []) expect(race[id].reachedAt, `${id} should arrive`).not.toBeNull();
        for (const id of want.notReached ?? []) expect(race[id].reachedAt, `${id} should not arrive`).toBeNull();
        for (const id of want.diverged ?? []) expect(race[id].divergedAt, `${id} should diverge`).not.toBeNull();
        for (const [a, b] of want.identical ?? []) expect(race[a].points).toEqual(race[b].points);
        for (const [a, b] of want.earlier ?? []) {
          expect(race[a].reachedAt, `${a} should arrive`).not.toBeNull();
          const other = race[b].reachedAt;
          if (other !== null) expect(race[a].reachedAt!).toBeLessThan(other);
        }
        for (const [id, step] of Object.entries(want.at ?? {})) {
          expect(race[id as keyof typeof race].reachedAt, `${id} arrival step`).toBe(step);
        }
        const result = standing(race, merged.enabled, merged.steps, merged.steps);
        if (want.winner) expect(result).toMatchObject({ kind: 'winner', ids: [want.winner] });
        if (want.nobody) expect(result).toEqual({ kind: 'nobody' });
      });
    });
  }
});
