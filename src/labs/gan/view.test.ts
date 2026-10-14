import { describe, expect, it } from 'vitest';
import { GanTrainer, type GanSettings } from './model';
import { FALLBACK_PALETTE, HEAT_STRENGTH, heatColor, heatCss, rampGradient } from './palette';
import { ARROW_MAX, BIN_WIDTH, DOMAIN_1D, HEAT_GRID, LOSS_D_EQUILIBRIUM, arrowLength, binnedLosses, densityView, planeView } from './view';
import { lossLabelY } from './LossChart';

const easy: GanSettings = { dataset: 'gauss1d', lrG: 0.05, lrD: 0.05, kD: 2, seed: 3, headStart: 0, gLoss: 'nonsaturating' };
const ring: GanSettings = { dataset: 'ring8', lrG: 0.2, lrD: 0.05, kD: 1, seed: 4, headStart: 0, gLoss: 'nonsaturating' };
const allFinite = (a: ArrayLike<number>) => Array.from(a).every(Number.isFinite);

describe('density view', () => {
  it('has finite numbers, a histogram that integrates to the points inside the view, and D in [0, 1]', () => {
    const t = new GanTrainer(easy);
    t.run(200);
    const v = densityView(t);
    expect(allFinite(v.xs) && allFinite(v.real) && allFinite(v.hist) && allFinite(v.d)).toBe(true);
    const mass = v.hist.reduce((a, b) => a + b, 0) * BIN_WIDTH;
    expect(mass + v.outside / 400).toBeCloseTo(1, 10);
    for (const d of v.d) {
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(1);
    }
    expect(v.xs[0]).toBe(DOMAIN_1D[0]);
    expect(v.xs[v.xs.length - 1]).toBe(DOMAIN_1D[1]);
    expect(v.yMax).toBeGreaterThanOrEqual(0.8);
  });

  it('the optimal discriminator is 1/2 where the data density equals the generated one, and undefined far from both', () => {
    const t = new GanTrainer(easy);
    t.run(1500);
    const v = densityView(t);
    const nearData = v.xs.findIndex((x) => x >= 3);
    expect(Math.abs(v.dStar[nearData] - 0.5)).toBeLessThan(0.15);
    expect(Number.isNaN(v.dStar[0])).toBe(true);
    for (const d of v.dStar) if (!Number.isNaN(d)) expect(d).toBeGreaterThanOrEqual(0);
  });

  it('arrows disappear when the generator gradient vanishes (saturating loss, D far ahead) and point to the data otherwise', () => {
    const hard: GanSettings = { dataset: 'gauss1d', lrG: 0.01, lrD: 0.5, kD: 2, seed: 8, headStart: 800, gLoss: 'saturating' };
    expect(densityView(new GanTrainer(hard)).arrows).toHaveLength(0);
    const arrows = densityView(new GanTrainer({ ...hard, gLoss: 'nonsaturating' })).arrows;
    expect(arrows.length).toBeGreaterThan(5);
    for (const a of arrows) expect(a.dx).toBeGreaterThan(0); // the generated points sit near 0, the data on the right
  });

  it('arrowLength is compressed and bounded', () => {
    expect(arrowLength(0)).toBe(0);
    expect(arrowLength(1e9)).toBeCloseTo(ARROW_MAX, 10);
    expect(arrowLength(Number.NaN)).toBe(0);
    expect(arrowLength(0.001)).toBeLessThan(0.01);
  });
});

describe('plane view', () => {
  it('has a full heat grid, finite points and arrows that stay in the view', () => {
    const t = new GanTrainer(ring);
    t.run(100);
    const v = planeView(t);
    expect(v.heat).toHaveLength(HEAT_GRID * HEAT_GRID);
    expect(allFinite(v.heat) && allFinite(v.real) && allFinite(v.gen)).toBe(true);
    for (const h of v.heat) {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
    }
    expect(v.counts).toHaveLength(8);
    for (const a of v.arrows) {
      expect(Number.isFinite(a.dx) && Number.isFinite(a.dy)).toBe(true);
      expect(Math.hypot(a.dx, a.dy)).toBeLessThanOrEqual(ARROW_MAX + 1e-9);
    }
  });

  it('after balanced training the discriminator is higher near the real modes than at the centre', () => {
    const t = new GanTrainer({ ...ring, lrG: 0.05 });
    t.run(1500);
    const v = planeView(t);
    const at = (x: number, y: number) =>
      v.heat[Math.floor(((v.extent - y) / (2 * v.extent)) * HEAT_GRID) * HEAT_GRID + Math.floor(((x + v.extent) / (2 * v.extent)) * HEAT_GRID)];
    const modes = v.centers.map(([x, y]) => at(x, y));
    expect(modes.reduce((a, b) => a + b, 0) / 8).toBeGreaterThan(at(0, 0));
  });
});

describe('losses', () => {
  it('binning keeps the order, the last step and the averages', () => {
    const t = new GanTrainer(easy);
    t.run(250);
    const s = binnedLosses(t.history, 50);
    expect(s.steps.length).toBeLessThanOrEqual(50);
    expect(s.steps[s.steps.length - 1]).toBe(250);
    expect([...s.steps].sort((a, b) => a - b)).toEqual(s.steps);
    expect(allFinite(s.lossD) && allFinite(s.lossG)).toBe(true);
    expect(binnedLosses([]).steps).toEqual([]);
    expect(LOSS_D_EQUILIBRIUM).toBeCloseTo(Math.log(4), 12);
  });
});

describe('heat map palette', () => {
  it('D = 1/2 is the neutral color and the extremes are the opaque mixes of the token colors', () => {
    expect(heatCss(0.5, FALLBACK_PALETTE)).toBe('rgb(251, 248, 241)');
    const realEnd = heatColor(1, FALLBACK_PALETTE);
    const expected = {
      r: Math.round(251 + (0x24 - 251) * HEAT_STRENGTH),
      g: Math.round(248 + (0x40 - 248) * HEAT_STRENGTH),
      b: Math.round(241 + (0x8e - 241) * HEAT_STRENGTH),
    };
    expect(realEnd).toEqual(expected);
    const fakeEnd = heatColor(0, FALLBACK_PALETTE);
    expect(fakeEnd.r).toBeGreaterThan(fakeEnd.b); // orange side, not blue
    expect(realEnd.b).toBeGreaterThan(realEnd.r); // blue side, not orange
  });

  it('is built with d3.rgb, so any CSS color notation works (no regex on hex strings)', () => {
    const named = heatColor(1, { surface: 'rgb(0, 0, 0)', real: 'rgb(200, 100, 0)', fake: 'white' });
    expect(named).toEqual({ r: Math.round(200 * HEAT_STRENGTH), g: Math.round(100 * HEAT_STRENGTH), b: 0 });
    const dark = heatColor(0, { surface: '#1b2b26', real: '#8fc1ff', fake: '#f2925a' });
    expect(dark.r).toBeGreaterThan(dark.b);
  });

  it('handles a non-finite D as neutral, and the legend ramp is made of the same colors as the cells', () => {
    expect(heatColor(Number.NaN, FALLBACK_PALETTE)).toEqual(heatColor(0.5, FALLBACK_PALETTE));
    const ramp = rampGradient(FALLBACK_PALETTE, 5);
    expect(ramp).toContain(heatCss(0, FALLBACK_PALETTE));
    expect(ramp).toContain(heatCss(0.5, FALLBACK_PALETTE));
    expect(ramp).toContain(heatCss(1, FALLBACK_PALETTE));
    expect(ramp).not.toMatch(/rgba|opacity/);
  });
});

describe('extreme settings', () => {
  for (const dataset of ['gauss1d', 'ring8'] as const) {
    for (const gLoss of ['saturating', 'nonsaturating'] as const) {
      it(`${dataset}, ${gLoss}: the largest learning rates never put a non-finite number in a chart`, () => {
        const t = new GanTrainer({ dataset, lrG: 5, lrD: 2, kD: 10, seed: 1, headStart: 1000, gLoss });
        t.run(120);
        const losses = binnedLosses(t.history);
        expect(allFinite(losses.lossD) && allFinite(losses.lossG)).toBe(true);
        if (dataset === 'gauss1d') {
          const v = densityView(t);
          expect(allFinite(v.hist) && allFinite(v.d) && allFinite(v.yMax === 0 ? [0] : [v.yMax])).toBe(true);
          for (const a of v.arrows) expect(Number.isFinite(a.x + a.dx)).toBe(true);
        } else {
          const v = planeView(t);
          expect(allFinite(v.heat) && allFinite(v.gen)).toBe(true);
          for (const a of v.arrows) expect(Number.isFinite(a.x + a.dx + a.y + a.dy)).toBe(true);
        }
      });
    }
  }
});

describe('lossLabelY', () => {
  it('keeps the labels next to their lines when the lines are far apart', () => {
    expect(lossLabelY(150, 40, 22, 182)).toEqual({ d: 144, g: 55 });
  });

  it('moves the labels at least 14 px apart when they would overlap', () => {
    const { d, g } = lossLabelY(80, 60, 22, 182);
    expect(Math.abs(d - g)).toBeGreaterThanOrEqual(14);
  });

  it('stays inside the plot at the bottom edge', () => {
    const { d, g } = lossLabelY(181, 175, 22, 182);
    expect(Math.max(d, g)).toBeLessThanOrEqual(182);
    expect(Math.abs(d - g)).toBeGreaterThanOrEqual(14);
  });
});
