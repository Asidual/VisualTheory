import { useMemo } from 'react';
import BarList, { type BarItem } from '../../components/lab-kit/BarList';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { Tex } from '../../components/lab-kit/tex';
import Choice from './Choice';
import { GROUP_EXP, RANK, evalLora, evalQuant, type Part } from './derive';
import HeatCanvas from './HeatCanvas';
import { MAX_RANK, errorFromSigma, loraProblem } from './lora';
import { fill, formatInt, pct, strings } from './strings';
import type { ViewProps } from './views';
import WeightHist from './WeightHist';
import { quantize, quantStats } from './quant';

const SUBSCRIPT = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
const sub = (n: number) => String(n).split('').map((d) => SUBSCRIPT[Number(d)]).join('');
const SIGMA_SHOWN = 8;

export default function MediumView({ lang, params, edit, prompts }: ViewProps) {
  return params.part === 'lora' ? <LoraPart {...{ lang, params, edit, prompts }} /> : <QuantPart {...{ lang, params, edit, prompts }} />;
}

type Props = Pick<ViewProps, 'lang' | 'params' | 'edit' | 'prompts'>;

function PartChoice({ lang, params, edit }: Pick<Props, 'lang' | 'params' | 'edit'>) {
  return (
    <Choice
      label={fill(strings.part, lang)}
      value={params.part}
      options={[
        { value: 'lora' as Part, label: fill(strings.partLora, lang), testId: 'part-lora' },
        { value: 'quant' as Part, label: fill(strings.partQuant, lang), testId: 'part-quant' },
      ]}
      onChange={(part) => edit({ part })}
    />
  );
}

function LoraPart({ lang, params, edit, prompts }: Props) {
  const problem = loraProblem();
  const lora = evalLora(params);
  const limit = useMemo(() => Math.max(...problem.target.flat().map(Math.abs)), [problem]);
  const curve = useMemo(
    () => [{ points: Array.from({ length: MAX_RANK }, (_, i) => [i + 1, errorFromSigma(problem.decomposition.sigma, i + 1)] as const), className: 'lk-series-loss', label: fill(strings.errorSeries, lang) }],
    [problem, lang],
  );
  const sigmaBars: BarItem[] = lora.sigma.slice(0, SIGMA_SHOWN).map((value, i) => ({
    label: `σ${sub(i + 1)}`,
    value,
    className: i < params.rank ? 'lk-bar-default' : 'ef-dim',
  }));
  const regime = strings.loraRegime[lora.regime];
  const big = (2 ** 12) * (2 ** 12);
  const bigLora = params.rank * 2 * 2 ** 12;

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <PartChoice lang={lang} params={params} edit={edit} />
        <Tex as="div" className="ef-formula" display tex={String.raw`\begin{gathered}\mathbf{W}' = \mathbf{W} + \Delta\mathbf{W},\qquad \Delta\mathbf{W}\approx\mathbf{B}\mathbf{A}\\ \mathbf{B}\in\mathbb{R}^{d_{\text{out}}\times r}\\ \mathbf{A}\in\mathbb{R}^{r\times d_{\text{in}}}\end{gathered}`} />
        <div className="ef-maps">
          <figure className="ef-map">
            <HeatCanvas values={problem.target} limit={limit} ariaLabel={fill(strings.mapAria, lang, { name: fill(strings.mapTarget, lang) })} testId="lab-chart" />
            <figcaption>{fill(strings.mapTarget, lang)}</figcaption>
          </figure>
          <figure className="ef-map">
            <HeatCanvas values={lora.approx} limit={limit} ariaLabel={fill(strings.mapAria, lang, { name: fill(strings.mapApprox, lang, { r: params.rank }) })} testId="lab-chart-approx" />
            <figcaption>{fill(strings.mapApprox, lang, { r: params.rank })}</figcaption>
          </figure>
        </div>

        <h4 className="lab-subtitle">{fill(strings.singularTitle, lang)}</h4>
        <BarList items={sigmaBars} format={(v) => formatNumber(v, 3)} ariaLabel={fill(strings.singularAria, lang, { r: params.rank })} testId="lab-sigma" />

        <h4 className="lab-subtitle">{fill(strings.errorTitle, lang)}</h4>
        <Plot2D
          series={curve}
          xLabel={fill(strings.errorX, lang)}
          yLabel={fill(strings.errorY, lang)}
          cursorX={params.rank}
          ariaLabel={fill(strings.errorAria, lang, { e: pct(lora.relativeError, 1), r: params.rank })}
          testId="lab-plot"
        />
        <p className="ef-note">{fill(strings.loraNote, lang)}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="rank"
            label={fill(strings.rank, lang)}
            value={params.rank}
            min={RANK.min}
            max={RANK.max}
            step={1}
            format={(r) => String(Math.round(r))}
            onChange={(rank) => edit({ rank: Math.round(rank) })}
          />
        </div>

        <div data-testid="lab-status" className={`lk-badge lk-badge-${lora.regime === 'good' ? 'converged' : lora.regime === 'partial' ? 'slow' : 'diverged'}`} role="status">
          <strong>{fill(regime.label, lang)}</strong>
          <span>{fill(regime.hint, lang)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`r`, value: String(params.rank), testId: 'readout-rank' },
            { label: String.raw`\text{${lang === 'it' ? 'errore relativo' : 'relative error'}}`, value: pct(lora.relativeError, 1), testId: 'readout-error' },
            { label: String.raw`\Delta\mathbf{W}\ (64{\times}64)`, value: formatInt(lora.counts.full), testId: 'readout-full' },
            { label: String.raw`\mathbf{B},\mathbf{A}`, value: `${formatInt(lora.counts.lora)} (${pct(lora.counts.fraction, 1)})`, testId: 'readout-lora' },
            { label: String.raw`4096^2:\ \mathbf{B},\mathbf{A}`, value: `${formatInt(bigLora)} (${pct(bigLora / big, 3)})`, testId: 'readout-big' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'ef-sw-diverging', label: fill(strings.legendMapTarget, lang) },
            { swatchClass: 'lk-bar-default', label: fill(strings.legendKeptSigma, lang) },
            { swatchClass: 'ef-dim', label: fill(strings.legendDroppedSigma, lang) },
          ]}
          howToRead={fill(strings.howToReadLora, lang)}
        />
      </div>
    </div>
  );
}

function QuantPart({ lang, params, edit, prompts }: Props) {
  const q = evalQuant(params);
  const grouped = params.quantMode === 'group';
  const groupSize = 2 ** params.groupExp;
  const compare = useMemo(() => {
    const tensor = quantStats(q.weights, quantize(q.weights, params.quantBits, null));
    const group = quantStats(q.weights, quantize(q.weights, params.quantBits, groupSize));
    return { tensor, group };
  }, [q.weights, params.quantBits, groupSize]);
  const outside = q.weights.filter((w) => Math.abs(w) > 0.1);
  const largest = Math.max(...q.weights.map(Math.abs));
  const regime = strings.quantRegime[q.regime];
  const bars: BarItem[] = [
    { label: fill(strings.barTensor, lang), value: compare.tensor.bulkRelativeRmse, className: grouped ? 'ef-dim' : 'lk-bar-default' },
    { label: fill(strings.barGroup, lang, { g: groupSize }), value: compare.group.bulkRelativeRmse, className: grouped ? 'lk-bar-default' : 'ef-dim' },
  ];
  const scalesText = q.result.scales.length === 1 ? '1' : String(q.result.scales.length);

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <PartChoice lang={lang} params={params} edit={edit} />
        <Tex as="div" className="ef-formula" display tex={String.raw`s=\frac{\max|x|}{2^{b-1}-1},\qquad q=\operatorname{round}\!\left(\frac{x}{s}\right),\qquad \hat{x}=s\,q`} />
        <h4 className="lab-subtitle">{fill(strings.histTitle, lang)}</h4>
        <WeightHist
          weights={q.weights}
          result={q.result}
          xLabel={fill(strings.histX, lang)}
          yLabel={fill(strings.histY, lang)}
          denseNote={(step) => fill(strings.histDense, lang, { step })}
          ariaLabel={fill(strings.histAria, lang, { scales: q.result.scales.length, out: outside.length })}
          testId="lab-chart"
        />
        <p className="ef-note">
          {outside.length > 0
            ? fill(strings.histOutside, lang, { n: outside.length, max: formatNumber(largest, 2) })
            : fill(strings.histNoOutside, lang, { max: formatNumber(largest, 2) })}
        </p>

        <h4 className="lab-subtitle">{fill(strings.errBarsTitle, lang)}</h4>
        <BarList
          items={bars}
          domain={[0, 1]}
          format={(v) => pct(v, 1)}
          ariaLabel={fill(strings.errBarsAria, lang, { a: pct(compare.tensor.bulkRelativeRmse, 1), b: pct(compare.group.bulkRelativeRmse, 1), g: groupSize })}
          testId="lab-errors"
        />
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Choice
            label={fill(strings.bits, lang)}
            value={params.quantBits}
            options={[
              { value: 8 as const, label: 'int8' },
              { value: 4 as const, label: 'int4' },
            ]}
            onChange={(quantBits) => edit({ quantBits })}
          />
          <Choice
            label={fill(strings.scaleMode, lang)}
            value={params.quantMode}
            options={[
              { value: 'tensor' as const, label: fill(strings.perTensor, lang) },
              { value: 'group' as const, label: fill(strings.perGroup, lang) },
            ]}
            onChange={(quantMode) => edit({ quantMode })}
          />
          {grouped && (
            <Slider
              id="group"
              label={fill(strings.groupSize, lang)}
              value={params.groupExp}
              min={GROUP_EXP.min}
              max={GROUP_EXP.max}
              step={1}
              format={(e) => String(2 ** Math.round(e))}
              onChange={(groupExp) => edit({ groupExp: Math.round(groupExp) })}
            />
          )}
          <Choice
            label={fill(strings.outliers, lang)}
            value={params.outliers}
            options={[
              { value: true, label: fill(strings.outliersOn, lang) },
              { value: false, label: fill(strings.outliersOff, lang) },
            ]}
            onChange={(outliers) => edit({ outliers })}
          />
        </div>

        <div data-testid="lab-status" className={`lk-badge lk-badge-${q.regime === 'good' ? 'converged' : q.regime === 'degraded' ? 'slow' : 'diverged'}`} role="status">
          <strong>{fill(regime.label, lang)}</strong>
          <span>{fill(regime.hint, lang)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`b`, value: String(params.quantBits), testId: 'readout-bits' },
            { label: String.raw`\text{${lang === 'it' ? 'fattori di scala' : 'scale factors'}}`, value: scalesText, testId: 'readout-scales' },
            { label: String.raw`\text{MSE}`, value: formatNumber(q.stats.mse, 3), testId: 'readout-mse' },
            { label: String.raw`\max|x-\hat{x}|`, value: formatNumber(q.stats.maxError, 3), testId: 'readout-max' },
            { label: String.raw`\hat{x}=0`, value: pct(q.stats.zeroFraction, 0), testId: 'readout-zero' },
            { label: String.raw`\text{${lang === 'it' ? 'errore normali' : 'ordinary error'}}`, value: pct(q.stats.bulkRelativeRmse, 1), testId: 'readout-bulk' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'ef-sw-hist', label: fill(strings.legendHist, lang) },
            { swatchClass: 'ef-sw-quant', label: fill(strings.legendQuant, lang) },
            { swatchClass: 'ef-sw-tick-a', label: fill(strings.legendTickA, lang) },
            { swatchClass: 'ef-sw-tick-b', label: fill(strings.legendTickB, lang) },
            { swatchClass: 'lk-bar-default', label: fill(strings.legendErrBars, lang) },
            { swatchClass: 'ef-dim', label: fill(strings.legendErrBarsOther, lang) },
          ]}
          howToRead={fill(strings.howToReadQuant, lang)}
        />
      </div>
    </div>
  );
}
