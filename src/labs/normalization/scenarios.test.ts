import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import {
  ALPHA_RANGE,
  BETA_RANGE,
  D,
  GAMMA_RANGE,
  MAX_B,
  MIN_B,
  classify,
  evaluate,
  modes,
  normKinds,
  streamFor,
  type Evaluation,
  type LabParams,
} from './model';
import { getScenario, scenarios } from './scenarios';

function run(p: LabParams) {
  const stream = streamFor(p);
  const ev = evaluate(p, stream);
  return { ev, stream, status: classify(p, ev) };
}
const merged = (scenarioId: 'easy' | 'medium' | 'hard', index: number): LabParams => {
  const s = getScenario(scenarioId);
  return { ...s.params, ...s.prompts[index].apply };
};
const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThan(tol);
const column = (ev: Evaluation, j: number) => ev.y.map((row) => row[j]);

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

  it('keep every parameter inside its control range', () => {
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(normKinds).toContain(p.norm);
        expect(modes).toContain(p.mode);
        expect(Number.isInteger(p.B)).toBe(true);
        expect(p.B).toBeGreaterThanOrEqual(MIN_B);
        expect(p.B).toBeLessThanOrEqual(MAX_B);
        expect(p.gamma).toBeGreaterThanOrEqual(GAMMA_RANGE.min);
        expect(p.gamma).toBeLessThanOrEqual(GAMMA_RANGE.max);
        expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
        expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
        expect(p.alpha).toBeGreaterThanOrEqual(ALPHA_RANGE.min);
        expect(p.alpha).toBeLessThanOrEqual(ALPHA_RANGE.max);
        expect(p.feature).toBeGreaterThanOrEqual(1);
        expect(p.feature).toBeLessThanOrEqual(D);
        expect(p.example).toBeGreaterThanOrEqual(1);
        expect(p.example).toBeLessThanOrEqual(MAX_B);
        expect(Number.isInteger(p.warmup)).toBe(true);
        expect(p.warmupB).toBeGreaterThanOrEqual(MIN_B);
        expect(p.warmupB).toBeLessThanOrEqual(MAX_B);
      }
    }
  });

  it('start in the situations they describe', () => {
    const easy = run(getScenario('easy').params);
    expect(easy.status).toBe('batchStats');
    expect(easy.ev.axis).toBe('column');
    // Columns on very different scales before normalization.
    const sds = Array.from({ length: D }, (_, j) => Math.sqrt(easy.ev.x.reduce((a, r) => a + (r[j] - easy.ev.x.reduce((s, q) => s + q[j], 0) / easy.ev.B) ** 2, 0) / easy.ev.B));
    expect(Math.max(...sds) / Math.min(...sds)).toBeGreaterThan(10);

    const medium = run(getScenario('medium').params);
    expect(medium.ev.axis).toBe('row');
    expect(medium.status).toBe('perExample');

    const hard = run(getScenario('hard').params);
    expect(hard.ev.B).toBe(2);
    expect(hard.status).toBe('pair');
  });

  it('give every prompt a check below', () => {
    expect(checks.easy).toHaveLength(getScenario('easy').prompts.length);
    expect(checks.medium).toHaveLength(getScenario('medium').prompts.length);
    expect(checks.hard).toHaveLength(getScenario('hard').prompts.length);
  });
});

/** What each prompt announces in its explanation, asserted with the model. */
const checks: Record<'easy' | 'medium' | 'hard', ((p: LabParams) => void)[]> = {
  easy: [
    // gamma = 2, beta = 1: the highlighted column comes out with mean 1 and standard deviation 2.
    (p) => {
      const { ev } = run(p);
      near(ev.after.mean, 1, 1e-9);
      near(ev.after.std, 2, 0.01);
    },
    // Feature 6: tiny scale before, standard deviation 1 after.
    (p) => {
      const { ev } = run(p);
      expect(ev.group).toBe(5);
      expect(ev.before.std).toBeLessThan(0.5);
      expect(Math.abs(ev.before.mean - 6)).toBeLessThan(0.5);
      near(ev.after.mean, 0, 1e-9);
      near(ev.after.std, 1, 0.01);
    },
    // Feature 5: values from about -9 to +7 before, standard deviation 1 after.
    (p) => {
      const { ev } = run(p);
      expect(ev.group).toBe(4);
      expect(Math.min(...ev.before.values)).toBeLessThan(-8);
      expect(Math.min(...ev.before.values)).toBeGreaterThan(-10);
      expect(Math.max(...ev.before.values)).toBeGreaterThan(6);
      expect(Math.max(...ev.before.values)).toBeLessThan(8);
      expect(ev.before.std).toBeGreaterThan(4);
      near(ev.after.mean, 0, 1e-9);
      near(ev.after.std, 1, 0.01);
    },
  ],
  medium: [
    // RMSNorm: mean about 0.52, standard deviation about 0.86, rms exactly 1.
    (p) => {
      const { ev } = run(p);
      expect(p.norm).toBe('rms');
      near(ev.after.mean, 0.52, 0.01);
      near(ev.after.std, 0.86, 0.01);
      near(ev.after.rms, 1, 1e-4);
      // The LayerNorm baseline has mean 0 and standard deviation 1.
      const ln = run(getScenario('medium').params).ev;
      near(ln.after.mean, 0, 1e-9);
      near(ln.after.std, 1, 1e-3);
    },
    // B = 2: example 2 is unchanged.
    (p) => {
      const small = run(p).ev;
      const baseline = run(getScenario('medium').params).ev;
      expect(small.B).toBe(2);
      expect(baseline.B).toBe(8);
      expect(small.after.values).toEqual(baseline.after.values);
      expect(small.before.values).toEqual(baseline.before.values);
    },
    // Inference: nothing changes for LayerNorm.
    (p) => {
      const inf = run(p);
      const train = run({ ...p, mode: 'train' });
      expect(p.mode).toBe('infer');
      expect(inf.ev.y).toEqual(train.ev.y);
      expect(inf.status).toBe('perExample');
    },
    // Back to BatchNorm: the column is standardized, the row 2 is not.
    (p) => {
      const { ev } = run(p);
      expect(ev.axis).toBe('column');
      near(ev.after.mean, 0, 1e-9);
      near(ev.after.std, 1, 0.01);
      const row = ev.y[1];
      const m = row.reduce((a, b) => a + b, 0) / row.length;
      expect(Math.abs(m)).toBeGreaterThan(0.2);
      const layer = run({ ...p, norm: 'layer' }).ev.y[1];
      expect(Math.max(...row.map((v, j) => Math.abs(v - layer[j])))).toBeGreaterThan(0.5);
    },
  ],
  hard: [
    // B = 1, beta = 1: every output equals beta.
    (p) => {
      const { ev, status } = run(p);
      expect(ev.B).toBe(1);
      expect(status).toBe('single');
      expect(ev.y.flat().every((v) => v === 1)).toBe(true);
      expect(ev.after.std).toBe(0);
    },
    // B = 2, gamma = 2, beta = 0.5: the pair ends at beta -+ gamma.
    (p) => {
      const { ev, status } = run(p);
      expect(status).toBe('pair');
      const pair = [...ev.after.values].sort((a, b) => a - b);
      near(pair[0], -1.5, 0.01);
      near(pair[1], 2.5, 0.01);
      // Other pairs of values give the same output: it only remembers which one was larger.
      const other = column(run({ ...p, feature: 1 }).ev, 0).sort((a, b) => a - b);
      near(other[0], -1.5, 0.01);
      near(other[1], 2.5, 0.01);
    },
    // Inference after 3 steps: the running estimates are far from the truth, the output is wrong.
    (p) => {
      const { ev, stream, status } = run(p);
      expect(p.mode).toBe('infer');
      expect(stream.k).toBe(3);
      expect(status).toBe('stale');
      expect(stream.running.mean[2]).toBeGreaterThan(3);
      expect(stream.running.mean[2]).toBeLessThan(3.6);
      expect(ev.inferenceError).toBeGreaterThan(2);
    },
    // Inference after 100 steps with a single example: well normalized, impossible in training.
    (p) => {
      const { ev, stream, status } = run(p);
      expect(ev.B).toBe(1);
      expect(stream.k).toBe(100);
      expect(status).toBe('runningOk');
      expect(ev.inferenceError).toBeLessThan(0.1);
      const training = run({ ...p, mode: 'train' });
      expect(training.status).toBe('single');
      expect(training.ev.after.std).toBe(0);
    },
  ],
};

describe('guided prompts', () => {
  for (const s of scenarios) {
    it(`${s.id}: the base parameters give a finite, valid result`, () => {
      const { ev } = run(s.params);
      expect(ev.y.flat().every(Number.isFinite)).toBe(true);
    });
    s.prompts.forEach((_prompt, index) => {
      it(`${s.id}: prompt ${index + 1} produces the announced result`, () => {
        const p = merged(s.id, index);
        expect(run(p).ev.y.flat().every(Number.isFinite)).toBe(true);
        checks[s.id][index](p);
      });
    });
  }
});
