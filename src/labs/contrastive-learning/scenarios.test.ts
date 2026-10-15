import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { CLIP, ClipTrainer, runClip } from './clip';
import { analyseHand } from './hand';
import { DEFAULT_TEST_IMAGE, easy, hard, medium, scenarios, type Range } from './scenarios';
import { BATCH_RANGE, SIMCLR, TAU_RANGE, runSimclr } from './simclr';
import { CLIP_TAU_RANGE } from './clip';
import { HAND_TAU_RANGE } from './hand';

const inside = (value: number, [lo, hi]: Range) => value >= lo && value <= hi;
const within = (name: string, value: number, range: Range | undefined) => {
  if (range) expect(inside(value, range), `${name} = ${value} outside [${range[0]}, ${range[1]}]`).toBe(true);
};

describe('scenarios', () => {
  it('are exactly easy, medium, hard, in that order', () => {
    expect(scenarios.map((s) => s.id)).toEqual([...scenarioIds]);
  });

  it('have at least one guided prompt each and at least 3 in total', () => {
    for (const s of scenarios) expect(s.prompts.length).toBeGreaterThanOrEqual(1);
    expect(scenarios.reduce((n, s) => n + s.prompts.length, 0)).toBeGreaterThanOrEqual(3);
  });

  it('have non-empty texts in every language', () => {
    for (const s of scenarios) {
      for (const lang of langs) {
        expect(s.title[lang].trim()).not.toBe('');
        expect(s.description[lang].trim()).not.toBe('');
        for (const p of s.prompts as readonly { text: Record<string, string>; explanation: Record<string, string> }[]) {
          expect(p.text[lang].trim()).not.toBe('');
          expect(p.explanation[lang].trim()).not.toBe('');
        }
      }
    }
  });

  it('keep every temperature and batch size inside the slider ranges', () => {
    for (const p of [easy.params, ...easy.prompts.map((q) => ({ ...easy.params, ...q.apply }))]) {
      expect(p.tau).toBeGreaterThanOrEqual(HAND_TAU_RANGE.min);
      expect(p.tau).toBeLessThanOrEqual(HAND_TAU_RANGE.max);
    }
    for (const p of [medium.params, ...medium.prompts.map((q) => ({ ...medium.params, ...q.apply }))]) {
      expect(p.tau).toBeGreaterThanOrEqual(TAU_RANGE.min);
      expect(p.tau).toBeLessThanOrEqual(TAU_RANGE.max);
      expect(p.batch).toBeGreaterThanOrEqual(BATCH_RANGE.min);
      expect(p.batch).toBeLessThanOrEqual(BATCH_RANGE.max);
    }
    for (const p of [hard.params, ...hard.prompts.map((q) => ({ ...hard.params, ...q.apply }))]) {
      expect(p.tau).toBeGreaterThanOrEqual(CLIP_TAU_RANGE.min);
      expect(p.tau).toBeLessThanOrEqual(CLIP_TAU_RANGE.max);
    }
  });

  it('write plain-text strings without underscores or carets', () => {
    const texts = scenarios.flatMap((s) => [s.title, s.description, ...(s.prompts as { text: object; explanation: object }[]).flatMap((p) => [p.text, p.explanation])]);
    for (const t of texts as Record<string, string>[]) for (const lang of langs) expect(t[lang]).not.toMatch(/[_^]/);
  });
});

describe('easy: InfoNCE by hand', () => {
  easy.prompts.forEach((prompt, index) => {
    it(`prompt ${index + 1} produces the announced numbers`, () => {
      const a = analyseHand({ ...easy.params, ...prompt.apply });
      const row = easy.params.row;
      within('p_pos', a.info.probs[row], prompt.expect.pPos);
      within('loss', a.info.loss, prompt.expect.loss);
      within('grad_pos', a.info.grad[row], prompt.expect.gradPos);
      if (prompt.expect.hardest !== undefined) expect(a.hardest).toBe(prompt.expect.hardest);
      within('share', a.shares[a.hardest], prompt.expect.shareHardest);
    });
  });

  it('the gradients of a row sum to zero', () => {
    const a = analyseHand(easy.params);
    expect(a.info.grad.reduce((x, y) => x + y, 0)).toBeCloseTo(0, 10);
  });
});

describe('medium: SimCLR live', { timeout: 60_000 }, () => {
  it('the base parameters train well: accuracy up, points spread over the circle', () => {
    const t = runSimclr(medium.params);
    expect(t.history[0].acc).toBeLessThan(0.75);
    expect(t.last.acc).toBeGreaterThan(0.8);
    expect(t.last.unif).toBeLessThan(-1.4);
  });

  medium.prompts.forEach((prompt, index) => {
    it(`prompt ${index + 1} produces the announced state after ${SIMCLR.steps} steps`, () => {
      const t = runSimclr({ ...medium.params, ...prompt.apply });
      within('unif', t.last.unif, prompt.expect.unif);
      within('acc', t.last.acc, prompt.expect.acc);
      within('align', t.last.align, prompt.expect.align);
    });
  });

  it('a small temperature ends below the base accuracy and far from the uniform circle', () => {
    const base = runSimclr(medium.params);
    const cold = runSimclr({ ...medium.params, tau: 0.05 });
    expect(cold.last.acc).toBeLessThan(base.last.acc - 0.05);
    expect(cold.last.unif).toBeGreaterThan(base.last.unif + 0.5);
  });
});

describe('hard: CLIP in miniature', { timeout: 60_000 }, () => {
  it('the untrained encoders are near chance', () => {
    expect(new ClipTrainer().last.zeroShot).toBeLessThan(0.3);
  });

  hard.prompts.forEach((prompt, index) => {
    it(`prompt ${index + 1} produces the announced state after ${CLIP.steps} steps`, () => {
      const params = { ...hard.params, ...prompt.apply };
      const t = runClip(params);
      within('start', t.history[0].zeroShot, prompt.expect.start);
      within('zeroShot', t.last.zeroShot, prompt.expect.zeroShot);
      within('loss', t.last.loss, prompt.expect.loss);
      const probs = t.zeroShotProbs(t.embedTest()[DEFAULT_TEST_IMAGE], params.tau);
      within('top probability', Math.max(...probs), prompt.expect.topProb);
    });
  });
});

describe('status regimes of the SimCLR scenario', { timeout: 60_000 }, () => {
  it('the base run is spread, the two prompts end collapsed and bunched up, the start is "start"', async () => {
    const { simclrRegime } = await import('./SimclrPanel');
    const base = runSimclr(medium.params);
    expect(simclrRegime(0, base.history[0].unif, base.history[0].align)).toBe('start');
    expect(simclrRegime(base.steps, base.last.unif, base.last.align)).toBe('spread');
    const noNeg = runSimclr({ ...medium.params, ...medium.prompts[0].apply });
    expect(simclrRegime(noNeg.steps, noNeg.last.unif, noNeg.last.align)).toBe('collapsed');
    const cold = runSimclr({ ...medium.params, ...medium.prompts[1].apply });
    expect(simclrRegime(cold.steps, cold.last.unif, cold.last.align)).toBe('clumped');
  });
});

describe('numbers printed by the readouts (the e2e spec expects the same strings)', () => {
  it('easy prompts print 0.327 / 1.12, 0.698 / 99.7 % / −3.02 / 3.01, and 15.5 / −10', async () => {
    const { formatNumber } = await import('../../components/lab-kit/format');
    const at = (i: number) => analyseHand({ ...easy.params, ...easy.prompts[i].apply });
    const a = at(0);
    expect(formatNumber(a.info.probs[0])).toBe('0.327');
    expect(formatNumber(a.info.loss)).toBe('1.12');
    const b = at(1);
    expect(formatNumber(b.info.probs[0])).toBe('0.698');
    expect(((b.shares[b.hardest] * 100).toFixed(1))).toBe('99.7');
    expect(formatNumber(b.info.grad[0], 3)).toBe('-3.02');
    expect(formatNumber(b.info.grad[b.hardest], 3)).toBe('3.01');
    const c = at(2);
    expect(formatNumber(c.info.loss)).toBe('15.5');
    expect(formatNumber(c.info.grad[0], 3)).toBe('-10');
  });
});

describe('the "narrow arc" claim of the small-temperature prompt', { timeout: 60_000 }, () => {
  /** Angle (degrees) covered by the points: 360 minus the largest empty gap between neighbours. */
  const arc = (z: readonly (readonly [number, number])[]) => {
    const a = z.map(([x, y]) => (((Math.atan2(y, x) * 180) / Math.PI) % 360) + 360).map((v) => v % 360).sort((p, q) => p - q);
    let gap = 360 - a[a.length - 1] + a[0];
    for (let i = 1; i < a.length; i++) gap = Math.max(gap, a[i] - a[i - 1]);
    return 360 - gap;
  };
  it('τ = 0.05 ends in an arc narrower than 180°, the base run covers most of the circle', () => {
    expect(arc(runSimclr({ ...medium.params, tau: 0.05 }).embed())).toBeLessThan(180);
    expect(arc(runSimclr(medium.params).embed())).toBeGreaterThan(300);
  });
});
