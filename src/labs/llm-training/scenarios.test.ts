import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import enJson from '../../i18n/en.json';
import itJson from '../../i18n/it.json';
import { scenarioIds } from '../types';
import {
  BETA_RANGE,
  CONVERGED_TV,
  DPO_STEPS,
  LOGC,
  LOGN,
  PROBLEMS,
  argmax,
  centered,
  implicitReward,
  kl,
  maxLogN,
  optimalPolicy,
  runDpo,
  scalingState,
  softmax,
  totalVariation,
} from './model';
import { getScenario, scenarios } from './scenarios';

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

  it('name the try button exactly as the interface does', () => {
    const label = { it: itJson['lab.tryIt'], en: enJson['lab.tryIt'] };
    for (const p of scenarios.flatMap((s) => s.prompts)) {
      for (const lang of langs) {
        const quoted = p.text[lang].match(/[«“]([^»”]+)[»”]/);
        if (quoted && /^(Prova|Provalo|Try it)/.test(quoted[1])) expect(quoted[1]).toBe(label[lang]);
      }
    }
  });

  it('keep every parameter inside its slider range, with the model small enough for the budget', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(p.logC).toBeGreaterThanOrEqual(LOGC.min);
        expect(p.logC).toBeLessThanOrEqual(LOGC.max);
        expect(p.logN).toBeGreaterThanOrEqual(LOGN.min);
        expect(p.logN).toBeLessThanOrEqual(maxLogN(p.logC) + 1e-9);
        expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
        expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
        expect(PROBLEMS[p.prompt]).toBeDefined();
      }
    }
  });

  for (const s of scenarios) {
    s.prompts.forEach((prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced outcome`, () => {
        const merged = { ...s.params, ...prompt.apply };
        const e = prompt.expect;
        if (e.kind === 'scaling') {
          const state = scalingState(merged.logC, merged.logN);
          expect(state.regime).toBe(e.regime);
          expect(state.loss).toBeGreaterThanOrEqual(e.loss[0]);
          expect(state.loss).toBeLessThanOrEqual(e.loss[1]);
          if (e.bestLoss) {
            expect(state.best.loss).toBeGreaterThanOrEqual(e.bestLoss[0]);
            expect(state.best.loss).toBeLessThanOrEqual(e.bestLoss[1]);
          }
          if (e.excess) {
            expect(state.excess).toBeGreaterThanOrEqual(e.excess[0]);
            expect(state.excess).toBeLessThanOrEqual(e.excess[1]);
          }
        } else {
          const problem = PROBLEMS[merged.prompt];
          const run = runDpo(problem, merged.beta);
          const top = argmax(run.star);
          expect(top).toBe(e.starTop);
          expect(run.star[top]).toBeGreaterThanOrEqual(e.starTopShare[0]);
          expect(run.star[top]).toBeLessThanOrEqual(e.starTopShare[1]);
          const klStar = kl(run.star, run.ref);
          expect(klStar).toBeGreaterThanOrEqual(e.klStar[0]);
          expect(klStar).toBeLessThanOrEqual(e.klStar[1]);
          // The end of the run is the announced state: DPO has reached π*.
          const last = run.steps[DPO_STEPS];
          expect(totalVariation(last.pi, run.star)).toBeLessThan(CONVERGED_TV);
        }
      });
    });
  }

  it('hard: the first prompt makes π* choose the highest reward; the second keeps the reference favorite on top', () => {
    const [first, second] = scenarios[2].prompts;
    const problem = PROBLEMS[0];
    const rewards = problem.answers.map((a) => a.reward);
    const ref = softmax(problem.answers.map((a) => a.ref));
    expect(argmax(rewards)).toBe(0);
    expect(argmax(ref)).toBe(1);
    expect(argmax(optimalPolicy(ref, rewards, first.apply.beta ?? 1))).toBe(0);
    expect(argmax(optimalPolicy(ref, rewards, second.apply.beta ?? 1))).toBe(1);
  });

  it('hard: DPO matches the RLHF optimum and the implicit reward matches the true one up to a constant (tolerance)', () => {
    for (const [index, problem] of PROBLEMS.entries()) {
      const beta = 1;
      const run = runDpo(problem, beta);
      const last = run.steps[DPO_STEPS];
      expect(totalVariation(last.pi, run.star), `prompt ${index}`).toBeLessThan(0.01);
      expect(Math.max(...last.pi.map((p, i) => Math.abs(p - run.star[i])))).toBeLessThan(0.01);
      const implicit = implicitReward(last.pi, run.ref, beta);
      const truth = centered(run.rewards);
      implicit.forEach((v, i) => expect(Math.abs(v - truth[i])).toBeLessThan(0.05));
    }
  });
});
