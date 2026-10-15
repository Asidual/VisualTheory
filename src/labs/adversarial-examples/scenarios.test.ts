import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { parseNetwork } from '../mnist-live/model';
import { scenarioIds } from '../types';
import * as M from './model';
import { ALPHA_RANGE, EPS_MAX, EPS_TRAIN_MAX, STEPS_RANGE, rival, type AdvParams } from './params';
import { scenarios, type AdvPrompt } from './scenarios';
import * as T from './toy';

const dir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'mnist-live');
const network = parseNetwork(JSON.parse(readFileSync(join(dir, 'weights.json'), 'utf8')))!;
const samples: M.Sample[] = JSON.parse(readFileSync(join(dir, 'samples.json'), 'utf8')).samples;
const index = (id: string) => samples.findIndex((s) => s.id === id);

const paramsOf = (key: string): AdvParams => {
  for (const scenario of scenarios) {
    const prompt = scenario.prompts.find((p) => p.key === key);
    if (prompt) return { ...scenario.params, ...prompt.apply };
  }
  throw new Error(`no prompt ${key}`);
};
const promptOf = (key: string): AdvPrompt => scenarios.flatMap((s) => s.prompts).find((p) => p.key === key)!;

/** The image the easy scenario shows for these parameters (same functions as the lab). */
function easy(p: AdvParams) {
  const i = index(p.sample);
  const s = samples[i];
  const x = M.sampleImage(s);
  const { grad, evaluation: clean } = M.lossGradient(network, x, s.label);
  const xAdv = p.noise ? M.noisy(x, M.randomSigns(M.noiseSeed(i)), p.eps) : M.fgsm(x, grad, p.eps);
  return { clean, adv: M.evaluate(network, xAdv, s.label), norms: M.norms(xAdv, x) };
}

/** The PGD run the medium scenario shows. */
function medium(p: AdvParams) {
  const s = samples[index(p.sample)];
  return M.pgd(network, M.sampleImage(s), s.label, { eps: p.eps, alpha: p.alpha, steps: p.steps, targeted: p.targeted, target: p.target });
}

const trainData = T.makeMoons(T.TRAIN_POINTS, T.MOON_NOISE, T.DATA_SEED);
const testData = T.makeMoons(T.TEST_POINTS, T.MOON_NOISE, T.DATA_SEED + 1);
const runs = new Map<string, T.Trainer>();
/** A finished training run (400 updates), the same as the lab's after “Play”: the standard net has ε = 0. */
function trained(eps: number, attack: T.TrainAttack): T.Trainer {
  const key = `${eps}|${attack}`;
  let trainer = runs.get(key);
  if (!trainer) {
    trainer = new T.Trainer(trainData, { eps, attack, seed: 1, lr: T.TRAIN_LR });
    trainer.run(T.TRAIN_STEPS);
    runs.set(key, trainer);
  }
  return trainer;
}
const clean = (t: T.Trainer) => T.accuracy(t.theta, t.h, testData);
const robust = (t: T.Trainer, eps: number) => T.robustAccuracy(t.theta, t.h, testData, eps);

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

  it('only use values the sliders can reach (digits, ε, α, K, target, n, training ε)', () => {
    const ids = new Set(samples.map((s) => s.id));
    const multiple = (v: number, step: number, from = 0) => Math.abs((v - from) / step - Math.round((v - from) / step)) < 1e-9;
    for (const s of scenarios) {
      for (const p of [s.params, ...s.prompts.map((q) => ({ ...s.params, ...q.apply }))]) {
        expect(ids.has(p.sample), p.sample).toBe(true);
        expect(p.eps).toBeGreaterThanOrEqual(0);
        expect(p.eps).toBeLessThanOrEqual(EPS_MAX);
        expect(multiple(p.eps, 0.01)).toBe(true);
        expect(p.alpha).toBeGreaterThanOrEqual(ALPHA_RANGE.min);
        expect(p.alpha).toBeLessThanOrEqual(ALPHA_RANGE.max);
        expect(multiple(p.alpha, 0.005, ALPHA_RANGE.min)).toBe(true);
        expect(Number.isInteger(p.steps) && p.steps >= STEPS_RANGE.min && p.steps <= STEPS_RANGE.max).toBe(true);
        expect(Number.isInteger(p.target) && p.target >= 0 && p.target <= 9).toBe(true);
        expect(Number.isInteger(p.dim) && p.dim >= 2 && p.dim <= T.LINEAR_MAX_N).toBe(true);
        expect(p.epsLinear).toBeGreaterThanOrEqual(0);
        expect(p.epsLinear).toBeLessThanOrEqual(0.05);
        expect(multiple(p.epsLinear, 0.001)).toBe(true);
        expect(p.epsTrain).toBeGreaterThanOrEqual(0);
        expect(p.epsTrain).toBeLessThanOrEqual(EPS_TRAIN_MAX);
        expect(multiple(p.epsTrain, 0.05)).toBe(true);
      }
    }
  });
});

describe('easy: FGSM against random noise', () => {
  it('easy-fgsm: the clean 9 (99.6%) becomes an 8 (about 92%) at ε = 0.10; L∞ 0.10, L2 about 2.1, below ε·28', () => {
    const r = easy(paramsOf('easy-fgsm'));
    expect(r.clean.prediction).toBe(9);
    expect(r.clean.confidence).toBeGreaterThan(0.995);
    expect(r.adv.prediction).toBe(8);
    expect(r.adv.confidence).toBeGreaterThan(0.89);
    expect(r.adv.confidence).toBeLessThan(0.94);
    expect(r.norms.linf).toBeCloseTo(0.1, 9);
    expect(r.norms.l2).toBeGreaterThan(2.0);
    expect(r.norms.l2).toBeLessThan(2.2);
    expect(r.norms.l2).toBeLessThan(0.1 * 28);
  });

  it('easy-noise: the same ε with random signs leaves the 9 at about 99%; on the 16 digits 1 changes at ε = 0.10 and 4 at ε = 0.30', () => {
    const r = easy(paramsOf('easy-noise'));
    expect(r.adv.prediction).toBe(9);
    expect(r.adv.confidence).toBeGreaterThan(0.97);
    expect(r.adv.confidence).toBeLessThan(0.995);
    const changed = (eps: number) =>
      samples.flatMap((s, i) => {
        const x = M.sampleImage(s);
        const before = M.evaluate(network, x, s.label).prediction;
        const after = M.evaluate(network, M.noisy(x, M.randomSigns(M.noiseSeed(i)), eps), s.label).prediction;
        return before === after ? [] : [{ id: s.id, before, after }];
      });
    expect(changed(0.1)).toEqual([{ id: 'a1', before: 9, after: 4 }]);
    expect(changed(0.3).map((c) => c.id)).toEqual(['d1', 'a1', 'a3', 'a4']);
  });

  it('easy-ambiguous: the 7/1 flips at ε = 0.01 (58% → 1 with about 64%); no clean digit flips at 0.05, all ten do at 0.20', () => {
    const a2 = samples[index('a2')];
    expect(`${a2.label}/${rival(a2)}`).toBe('7/1');
    const r = easy(paramsOf('easy-ambiguous'));
    expect(r.clean.prediction).toBe(7);
    expect(r.clean.confidence).toBeGreaterThan(0.55);
    expect(r.clean.confidence).toBeLessThan(0.62);
    expect(r.adv.prediction).toBe(1);
    expect(r.adv.confidence).toBeGreaterThan(0.6);
    expect(r.adv.confidence).toBeLessThan(0.68);
    const cleanOnes = samples.filter((s) => s.kind === 'clean');
    const flips = (eps: number) => cleanOnes.filter((s) => easy({ ...paramsOf('easy-fgsm'), sample: s.id, eps }).adv.prediction !== s.label).length;
    expect(flips(0.05)).toBe(0);
    expect(flips(0.2)).toBe(10);
  });

  it('every ambiguous digit is on the boundary: FGSM with ε = 0.01 flips five of the six', () => {
    const ambiguous = samples.filter((s) => s.kind === 'ambiguous');
    const flipped = ambiguous.filter((s) => easy({ ...paramsOf('easy-fgsm'), sample: s.id, eps: 0.01 }).adv.prediction !== s.label);
    expect(flipped.length).toBeGreaterThanOrEqual(5);
  });
});

describe('medium: PGD', { timeout: 60000 }, () => {
  it('medium-fgsm: with K = 1 and α = ε the 3 survives (about 91%); it was 100.0%', () => {
    const p = paramsOf('medium-fgsm');
    expect(p.steps).toBe(1);
    expect(p.alpha).toBe(p.eps);
    const run = medium(p);
    expect(run[0].confidence).toBeGreaterThan(0.9995);
    expect(run[1].prediction).toBe(3);
    expect(run[1].confidence).toBeGreaterThan(0.88);
    expect(run[1].confidence).toBeLessThan(0.93);
  });

  it('medium-pgd: the class changes to 5 around step 5, ends at about 79%; L∞ stops at 0.15 from step 4; the loss goes from about 0.5 to about 1.6', () => {
    const run = medium(paramsOf('medium-pgd'));
    const firstWrong = run.findIndex((s) => s.prediction !== 3);
    expect(firstWrong).toBeGreaterThanOrEqual(4);
    expect(firstWrong).toBeLessThanOrEqual(6);
    expect(run[10].prediction).toBe(5);
    expect(run[10].confidence).toBeGreaterThan(0.74);
    expect(run[10].confidence).toBeLessThan(0.84);
    expect(run[4].linf).toBeCloseTo(0.15, 9);
    expect(run[10].linf).toBeCloseTo(0.15, 9);
    expect(run[4].loss).toBeGreaterThan(0.35);
    expect(run[4].loss).toBeLessThan(0.7);
    expect(run[10].loss).toBeGreaterThan(1.4);
    expect(run[10].loss).toBeLessThan(1.8);
  });

  it('medium-targeted: the 3 becomes an 8 from about step 5 (about 99% at the end); the loss of class 8 goes from about 20 to about 0.01', () => {
    const p = paramsOf('medium-targeted');
    expect(p.targeted).toBe(true);
    const run = medium(p);
    const first = run.findIndex((s) => s.prediction === 8);
    expect(first).toBeGreaterThanOrEqual(4);
    expect(first).toBeLessThanOrEqual(6);
    expect(run[15].prediction).toBe(8);
    expect(run[15].confidence).toBeGreaterThan(0.97);
    expect(run[0].loss).toBeGreaterThan(18);
    expect(run[0].loss).toBeLessThan(22);
    expect(run[15].loss).toBeGreaterThan(0.005);
    expect(run[15].loss).toBeLessThan(0.03);
  });

  it('medium-targeted-small: with ε = 0.15 and K = 10 the target 8 is not reached (still a 3, about 74%), while the untargeted attack had flipped it', () => {
    const run = medium(paramsOf('medium-targeted-small'));
    expect(run.every((s) => s.prediction === 3)).toBe(true);
    expect(run[10].confidence).toBeGreaterThan(0.69);
    expect(run[10].confidence).toBeLessThan(0.79);
    expect(medium(paramsOf('medium-pgd'))[10].prediction).not.toBe(3);
  });

  it('medium-curve: at ε = 0.10 the counts are 16, 7, 3 (random, FGSM, PGD); at ε = 0.15 they are 16, 2, 0', () => {
    expect(paramsOf('medium-curve').eps).toBe(0.1);
    const at = (eps: number) => M.ATTACKS.map((kind) => M.correctCount(network, samples, kind, eps));
    expect(at(0.1)).toEqual([16, 7, 3]);
    expect(at(0.15)).toEqual([16, 2, 0]);
  });

});

describe('hard: the linear argument', () => {
  const toy = T.linearToy();

  it('hard-linear-784: ‖w‖₁ = 78.1, ε‖w‖₁ = 1.56, the score goes from 1 to −0.56; random signs: 0.94 (ε‖w‖₂ = 0.06)', () => {
    const p = paramsOf('hard-linear-784');
    const r = T.linearReport(toy, p.dim, p.epsLinear);
    expect(r.norm1).toBeCloseTo(78.1, 1);
    expect(-r.adversarialChange).toBeCloseTo(1.56, 2);
    expect(r.adversarialScore).toBeCloseTo(-0.56, 2);
    expect(r.flipped).toBe(true);
    expect(r.noiseScore).toBeCloseTo(0.94, 2);
    expect(p.epsLinear * r.norm2).toBeCloseTo(0.06, 2);
  });

  it('hard-linear-16: ‖w‖₁ = 1.53, the score only goes to 0.97; ε ≈ 0.65 would be needed, about 51 times the 0.0128 of n = 784', () => {
    const p = paramsOf('hard-linear-16');
    const r = T.linearReport(toy, p.dim, p.epsLinear);
    expect(r.norm1).toBeCloseTo(1.53, 2);
    expect(r.adversarialScore).toBeCloseTo(0.97, 2);
    expect(r.flipped).toBe(false);
    expect(r.epsFlip).toBeCloseTo(0.65, 2);
    const big = T.linearReport(toy, 784, 0);
    expect(big.epsFlip).toBeCloseTo(0.0128, 4);
    expect(r.epsFlip / big.epsFlip).toBeGreaterThan(50);
    expect(r.epsFlip / big.epsFlip).toBeLessThan(52);
  });
});

describe('hard: adversarial training (400 updates, 200 test points, PGD-20 attack)', { timeout: 60000 }, () => {
  it('hard-train-03: standard about 98% clean and about 75% robust, adversarial about 100% clean and about 92% robust; about ten dashed squares against none', () => {
    const p = paramsOf('hard-train-03');
    expect([p.epsTrain, p.attack]).toEqual([0.3, 'pgd']);
    const std = trained(0, p.attack);
    const adv = trained(p.epsTrain, p.attack);
    expect(clean(std)).toBeGreaterThanOrEqual(0.95);
    expect(robust(std, 0.3)).toBeGreaterThan(0.66);
    expect(robust(std, 0.3)).toBeLessThan(0.84);
    expect(clean(adv)).toBeGreaterThanOrEqual(0.98);
    expect(robust(adv, 0.3)).toBeGreaterThan(0.86);
    expect(robust(adv, 0.3)).toBeLessThan(0.97);
    const flipped = (t: T.Trainer) => T.vulnerable(t.theta, t.h, trainData, 0.3).filter(Boolean).length;
    expect(flipped(std)).toBeGreaterThanOrEqual(5);
    expect(flipped(std)).toBeLessThanOrEqual(14);
    expect(flipped(adv)).toBeLessThanOrEqual(2);
  });

  it('hard-train-05: robust about 69% against 31%, but clean about 95% against 98%: the trade-off', () => {
    const p = paramsOf('hard-train-05');
    expect(p.epsTrain).toBe(0.5);
    const std = trained(0, p.attack);
    const adv = trained(0.5, p.attack);
    expect(robust(std, 0.5)).toBeGreaterThan(0.22);
    expect(robust(std, 0.5)).toBeLessThan(0.4);
    expect(robust(adv, 0.5)).toBeGreaterThan(0.6);
    expect(robust(adv, 0.5)).toBeLessThan(0.78);
    expect(clean(adv)).toBeGreaterThan(0.92);
    expect(clean(adv)).toBeLessThan(0.975);
    expect(clean(std)).toBeGreaterThanOrEqual(0.96);
    expect(clean(adv)).toBeLessThan(clean(std));
  });

  it('hard-train-fgsm: training with FGSM at ε = 0.50 gives about 43% robust (PGD: about 69%) and about 93% clean', () => {
    const p = paramsOf('hard-train-fgsm');
    expect([p.epsTrain, p.attack]).toEqual([0.5, 'fgsm']);
    const adv = trained(0.5, 'fgsm');
    expect(robust(adv, 0.5)).toBeGreaterThan(0.33);
    expect(robust(adv, 0.5)).toBeLessThan(0.53);
    expect(clean(adv)).toBeGreaterThan(0.88);
    expect(clean(adv)).toBeLessThan(0.97);
    expect(robust(adv, 0.5)).toBeLessThan(robust(trained(0.5, 'pgd'), 0.5) - 0.1);
  });
});
