import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import { scenarioIds } from '../types';
import { landscapeFileSchema } from './data.schema';
import { CHANCE_LOSS, nearestResidual, sliceStats } from './landscape';
import { BETA_RANGE, DEPTH_RANGE, compute } from './model';
import { getScenario, previewParams, scenarios, type RcParams } from './scenarios';
import { diagnoseGradient, diagnoseLandscape } from './status';

const dataDir = join(import.meta.dirname, '..', '..', '..', 'public', 'data', 'residual-connections');
const loadFile = (id: string) => landscapeFileSchema.parse(JSON.parse(readFileSync(join(dataDir, `${id}.json`), 'utf8')));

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

  it('keep every depth and β inside the slider ranges, and every prompt must change something', () => {
    const all: RcParams[] = [previewParams];
    for (const s of scenarios) {
      all.push(s.params);
      for (const p of s.prompts) {
        const merged = { ...s.params, ...p.apply };
        all.push(merged);
        expect(JSON.stringify(merged), `${s.id}: "${p.text.en}" changes nothing`).not.toBe(JSON.stringify(s.params));
      }
    }
    for (const p of all) {
      expect(Number.isInteger(p.depth)).toBe(true);
      expect(p.depth).toBeGreaterThanOrEqual(DEPTH_RANGE.min);
      expect(p.depth).toBeLessThanOrEqual(DEPTH_RANGE.max);
      expect(p.beta).toBeGreaterThanOrEqual(BETA_RANGE.min);
      expect(p.beta).toBeLessThanOrEqual(BETA_RANGE.max);
    }
  });

  it('start from the gradient view (the first slider moves the readout) and show both networks', () => {
    for (const s of scenarios) {
      expect(s.params.view).toBe('gradient');
      expect(s.params.show).toBe('both');
    }
  });

  it('use, in the landscape view, only the activation and depth of the precomputed network', () => {
    for (const s of scenarios) {
      const { meta } = loadFile(s.id);
      expect(s.params.activation).toBe(meta.activation);
      expect(s.params.depth).toBe(meta.depth);
    }
  });

  describe.each(scenarios)('$id', (s) => {
    const base = compute(s.params);

    it('base parameters give the regimes announced by the description', () => {
      expect(base.plain.regime).toBe(s.id === 'medium' ? 'vanishing' : 'balanced');
      expect(base.residual.regime).toBe('balanced');
    });

    s.prompts.forEach((prompt, index) => {
      it(`prompt ${index + 1} produces the announced outcome`, () => {
        const merged: RcParams = { ...s.params, ...prompt.apply };
        const result = compute(merged);
        const e = prompt.expect;
        const between = (v: number, range: readonly [number, number]) => {
          expect(v).toBeGreaterThanOrEqual(range[0]);
          expect(v).toBeLessThanOrEqual(range[1]);
        };
        if (e.plainRegime) expect(result.plain.regime).toBe(e.plainRegime);
        if (e.residualRegime) expect(result.residual.regime).toBe(e.residualRegime);
        if (e.plainRatio) between(result.plain.ratio, e.plainRatio);
        if (e.residualRatio) between(result.residual.ratio, e.residualRatio);
        if (e.residualTotalBelow !== undefined) expect(result.residual.total).toBeLessThan(e.residualTotalBelow);
        if (e.identical) expect(result.residual.norms).toEqual(result.plain.norms);

        if (e.landscape) {
          expect(merged.view, 'a landscape expectation needs the landscape view').toBe('landscape');
          const { meta } = loadFile(s.id);
          const surface = nearestResidual(meta, merged.beta);
          const plain = sliceStats(meta.surfaces.plain.loss, meta.gridSize);
          const residual = sliceStats(surface.loss, meta.gridSize);
          const l = e.landscape;
          if (l.betaUsed !== undefined) expect(surface.beta).toBe(l.betaUsed);
          if (l.plainMedianAtLeast !== undefined) expect(plain.median).toBeGreaterThanOrEqual(l.plainMedianAtLeast);
          if (l.residualMedianAtMost !== undefined) expect(residual.median).toBeLessThanOrEqual(l.residualMedianAtMost);
          if (l.plainGoodShareAtMost !== undefined) expect(plain.goodShare).toBeLessThanOrEqual(l.plainGoodShareAtMost);
          if (l.residualGoodShareAtLeast !== undefined) expect(residual.goodShare).toBeGreaterThanOrEqual(l.residualGoodShareAtLeast);
          if (l.plainStuckAtChance) expect(Math.abs(plain.center - CHANCE_LOSS)).toBeLessThan(0.01);
        }
      });
    });
  });
});

describe('the sentences of the status badge', () => {
  it('say that skips rescue a vanishing gradient (medium) and that a strong branch explodes (ReLU, β = 1)', () => {
    const medium = diagnoseGradient(compute(getScenario('medium').params), 'both');
    expect(medium.hint).toBe('skipsRescue');
    expect(medium.badge).toBe('slow');
    const relu = diagnoseGradient(compute({ depth: 20, activation: 'relu', beta: 1 }), 'both');
    expect(relu.hint).toBe('branchTooStrong');
    expect(relu.badge).toBe('diverged');
  });

  it('say that two healthy networks look alike (easy), that L = 2 has no block, and describe a single network', () => {
    expect(diagnoseGradient(compute(getScenario('easy').params), 'both')).toMatchObject({ hint: 'similar', badge: 'converged' });
    const deep12 = compute({ ...getScenario('easy').params, depth: 12 });
    expect(diagnoseGradient(deep12, 'both').hint).toBe('similar');
    // "Switch to the sigmoid" (easy, prompt 1): r = 0.047 against 0.21 is not "similar", skips save one factor.
    const sigmoid3 = compute({ ...getScenario('easy').params, ...getScenario('easy').prompts[0].apply });
    expect(diagnoseGradient(sigmoid3, 'both')).toMatchObject({ hint: 'skipsHelp', badge: 'converged' });
    expect(diagnoseGradient(compute({ depth: 2, activation: 'tanh', beta: 1 }), 'both').hint).toBe('identical');
    const deep = compute({ depth: 20, activation: 'sigmoid', beta: 1 });
    expect(diagnoseGradient(deep, 'plain')).toMatchObject({ hint: 'plainOnly', badge: 'slow' });
    expect(diagnoseGradient(deep, 'residual')).toMatchObject({ hint: 'residualOnly', badge: 'converged' });
  });

  it('describe the three landscapes: similar, stuck on the plateau, and a much wider valley', () => {
    const hintOf = (id: 'easy' | 'medium' | 'hard', beta: number) => {
      const { meta } = loadFile(id);
      return diagnoseLandscape(sliceStats(meta.surfaces.plain.loss, meta.gridSize), sliceStats(nearestResidual(meta, beta).loss, meta.gridSize)).hint;
    };
    expect(hintOf('easy', 1)).toBe('similar');
    expect(hintOf('easy', 0.3)).toBe('similar');
    expect(hintOf('medium', 1)).toBe('stuck');
    expect(hintOf('hard', 0.3)).toBe('wider');
    expect(hintOf('hard', 1)).toBe('wider');
  });
});
