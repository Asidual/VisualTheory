import { useMemo } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { Tex } from '../../components/lab-kit/tex';
import { BADGE, type ToyViewProps } from './shared';
import { LINEAR_MARGIN, LINEAR_MAX_N, dimensionGrid, linearReport, linearToy } from './toy';
import { fill, strings, tex } from './strings';

export const LINEAR_EPS_MAX = 0.05;

/** Hard scenario, first toy: the linear argument of Goodfellow et al. (2015). */
export default function LinearView({ lang, params, edit, prompts }: ToyViewProps) {
  const toy = useMemo(() => linearToy(), []);
  const n = Math.round(params.dim);
  const report = linearReport(toy, n, params.epsLinear);
  const grid = useMemo(() => dimensionGrid(n), [n]);
  const sign = useMemo(() => grid.map((m) => [m, linearReport(toy, m, 0).epsFlip] as const), [grid, toy]);
  const noise = useMemo(() => grid.map((m) => [m, linearReport(toy, m, 0).epsFlipNoise] as const), [grid, toy]);

  const bars = [
    { label: fill(strings.barClean, lang), value: report.score, className: 'lk-bar-default' },
    { label: fill(strings.barSign, lang), value: report.adversarialScore, className: 'lk-bar-default' },
    { label: fill(strings.barNoise, lang), value: report.noiseScore, className: 'lk-bar-default' },
  ];
  const vars = { eps: params.epsLinear.toFixed(3), a: formatNumber(report.score, 3), b: formatNumber(report.adversarialScore, 3), need: formatNumber(report.epsFlip, 3) };

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <p className="adv-caption">
          <Tex tex={String.raw`s=\mathbf{w}^{\top}\mathbf{x}+b,\qquad \mathbf{x}'=\mathbf{x}-\varepsilon\,\operatorname{sign}(\mathbf{w})`} />
        </p>
        <p className="adv-bar-note">{fill(strings.linearFormula, lang, { m: LINEAR_MARGIN })}</p>

        <h4 className="lab-subtitle">{fill(strings.scoreBarsTitle, lang)}</h4>
        <BarList
          items={bars}
          format={(v) => formatNumber(v, 3)}
          highlight={report.flipped ? 1 : undefined}
          ariaLabel={fill(strings.scoreBarsAria, lang, { a: formatNumber(report.score, 3), b: formatNumber(report.adversarialScore, 3), c: formatNumber(report.noiseScore, 3) })}
          testId="lab-chart"
        />

        <h4 className="lab-subtitle">{fill(strings.needTitle, lang)}</h4>
        <div className="adv-chart">
          <Plot2D
            series={[
              { points: sign, className: 'adv-s-pgd', label: fill(strings.legendNeedSign, lang) },
              { points: noise, className: 'adv-s-random', label: fill(strings.legendNeedNoise, lang) },
            ]}
            xLabel={fill(strings.needAxisX, lang)}
            yLabel={fill(strings.needAxisY, lang)}
            yScale="log"
            cursorX={n}
            cursorAll
            ariaLabel={fill(strings.needAria, lang, { n })}
            testId="lab-need-chart"
          />
        </div>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider id="dim" label={fill(strings.dimSlider, lang)} value={n} min={2} max={LINEAR_MAX_N} scale="log" step={1} format={(v) => String(Math.round(v))} onChange={(dim) => edit({ dim: Math.round(dim) })} />
          <Slider id="eps-linear" label={fill(strings.epsLinearSlider, lang)} value={params.epsLinear} min={0} max={LINEAR_EPS_MAX} step={0.001} format={(v) => v.toFixed(3)} onChange={(epsLinear) => edit({ epsLinear })} />
        </div>

        <div data-testid="lab-status" className={`lk-badge ${report.flipped ? BADGE.fooled : BADGE.robust}`} role="status">
          <strong>{fill(report.flipped ? strings.linearFlipped : strings.linearHeld, lang)}</strong>
          <span>{fill(report.flipped ? strings.linearFlippedHint : strings.linearHeldHint, lang, vars)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: tex.dim, value: String(n), testId: 'readout-dim' },
            { label: tex.norm1, value: formatNumber(report.norm1, 3), testId: 'readout-norm1' },
            { label: tex.shift, value: formatNumber(-report.adversarialChange, 3), testId: 'readout-shift' },
            { label: tex.scoreSign, value: formatNumber(report.adversarialScore, 3), testId: 'readout-score-sign' },
            { label: tex.scoreNoise, value: formatNumber(report.noiseScore, 3), testId: 'readout-score-noise' },
            { label: tex.epsNeeded, value: formatNumber(report.epsFlip, 3), testId: 'readout-eps-flip' },
            { label: tex.pertL2, value: formatNumber(report.perturbationL2, 3), testId: 'readout-pert-l2' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'adv-sw-thick adv-s-pgd', label: fill(strings.legendNeedSign, lang) },
            { swatchClass: 'adv-sw-dotted adv-s-random', label: fill(strings.legendNeedNoise, lang) },
            { swatchClass: 'lk-swatch-bar lk-bar-default', label: fill(strings.legendScore, lang) },
          ]}
          howToRead={fill(strings.howToReadLinear, lang)}
        />
      </div>
    </div>
  );
}
