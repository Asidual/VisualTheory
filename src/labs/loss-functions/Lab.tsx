import { useMemo, useState, type ReactNode } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import type { Lang } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import BarCharts from './BarCharts';
import LossChart, { type Curve } from './LossChart';
import {
  RANGES,
  bce,
  bceGrad,
  bceLogit,
  bceLogitGrad,
  computeMetrics,
  mae,
  maeGrad,
  mse,
  mseGrad,
  mseLogit,
  mseLogitGrad,
  sampleCurve,
  situationOf,
  truthProbability,
  type LossParams,
  type LossView,
  type Situation,
} from './model';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { labCss } from './styles';

const LAB_ID = 'loss-functions';

type ChartMode = 'loss' | 'gradient';

const tex = (source: string) => renderTex(source, { throwOnError: false });

const formulas: Record<LossView, string> = {
  prediction: String.raw`\ell_{\text{MSE}}=(\hat y-y)^2,\quad \ell_{\text{MAE}}=|\hat y-y|,\quad \ell_{\text{BCE}}=-\big[y\ln\hat y+(1-y)\ln(1-\hat y)\big]`,
  classifier: String.raw`\hat y=\sigma(z)=\frac{1}{1+e^{-z}},\qquad \frac{\partial\ell_{\text{BCE}}}{\partial z}=\hat y-y,\quad \frac{\partial\ell_{\text{MSE}}}{\partial z}=2(\hat y-y)\,\hat y(1-\hat y)`,
  multiclass: String.raw`p_k=\frac{e^{z_k}}{\sum_j e^{z_j}},\qquad \ell_{\text{CE}}=-\ln p_c,\qquad \frac{\partial\ell_{\text{CE}}}{\partial z_k}=p_k-\mathbb{1}[k=c]`,
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, step: number) => Math.round(v / step) * step;
const cleanZero = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
const statusClass: Record<Situation, string> = {
  good: 'converged',
  unsure: 'slow',
  wrong: 'oscillating',
  confidentlyWrong: 'diverged',
};

// Sampling grids are constant: build them once.
const P_GRID = { from: 0.005, to: 0.995 } as const;
const Z_GRID = { from: RANGES.z.min, to: RANGES.z.max } as const;

/** Curves of the "prediction" view (loss or gradient against ŷ) and of the "classifier" view (against z). */
function buildCurves(view: LossView, mode: ChartMode, y: number, cursor: number, lang: Lang): Curve[] {
  if (view === 'prediction') {
    const grid = (f: (p: number) => number) => sampleCurve(f, P_GRID.from, P_GRID.to, 199);
    const loss = mode === 'loss';
    return [
      { id: 'mse', label: fill(strings.seriesMse, lang), points: grid(loss ? (p) => mse(p, y) : (p) => mseGrad(p, y)), at: loss ? mse(cursor, y) : mseGrad(cursor, y) },
      { id: 'mae', label: fill(strings.seriesMae, lang), points: grid(loss ? (p) => mae(p, y) : (p) => maeGrad(p, y)), at: loss ? mae(cursor, y) : maeGrad(cursor, y) },
      { id: 'bce', label: fill(strings.seriesBce, lang), points: grid(loss ? (p) => bce(p, y) : (p) => bceGrad(p, y)), at: loss ? bce(cursor, y) : bceGrad(cursor, y) },
    ];
  }
  const grid = (f: (z: number) => number) => sampleCurve(f, Z_GRID.from, Z_GRID.to, 160);
  const loss = mode === 'loss';
  return [
    { id: 'mse', label: fill(strings.seriesMseLogit, lang), points: grid(loss ? (z) => mseLogit(z, y) : (z) => mseLogitGrad(z, y)), at: loss ? mseLogit(cursor, y) : mseLogitGrad(cursor, y) },
    { id: 'bce', label: fill(strings.seriesBceLogit, lang), points: grid(loss ? (z) => bceLogit(z, y) : (z) => bceLogitGrad(z, y)), at: loss ? bceLogit(cursor, y) : bceLogitGrad(cursor, y) },
  ];
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the single-example view with y = 1: the simplest picture of "how wrong costs how much".
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<LossParams>(firstScenario.params);
  const [chartMode, setChartMode] = useState<ChartMode>('loss');
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const metrics = useMemo(() => computeMetrics(params), [params]);
  const edit = (changes: Partial<LossParams>) => {
    setAppliedPrompt(null);
    setParams((current) => ({ ...current, ...changes }));
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const setLogit = (k: 0 | 1 | 2, value: number) => {
    const logits = [...params.logits] as LossParams['logits'];
    logits[k] = value;
    edit({ logits });
  };

  const ariaVars = {
    y: params.target,
    p: formatNumber(params.view === 'prediction' ? params.p : (metrics.p ?? 0), 3),
    z: formatNumber(params.z, 3),
    mse: formatNumber(metrics.mse ?? 0, 3),
    mae: formatNumber(metrics.mae ?? 0, 3),
    bce: formatNumber(metrics.bce ?? 0, 3),
  };

  // ---- Preview ---------------------------------------------------------------------------------------
  if (!full) {
    const curves = buildCurves('prediction', 'loss', 1, params.p, lang);
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: labCss }} />
        <LossChart
          curves={curves}
          xDomain={[0, 1]}
          yDomain={[0, 4]}
          xLabel={fill(strings.axisPrediction, lang)}
          yLabel={fill(strings.axisLoss, lang)}
          cursorX={params.p}
          onPick={(x) => edit({ p: clamp(round(x, RANGES.p.step), RANGES.p.min, RANGES.p.max) })}
          ariaLabel={fill(strings.chartAria.prediction, lang, ariaVars)}
          testId="lab-chart"
        />
        <Slider
          id="p"
          label={fill(strings.prediction, lang)}
          value={params.p}
          min={RANGES.p.min}
          max={RANGES.p.max}
          step={RANGES.p.step}
          format={(v) => v.toFixed(2)}
          onChange={(p) => edit({ p })}
        />
        <p className="lab-hint" data-testid="preview-values">
          {fill(strings.previewValues, lang, ariaVars)}
        </p>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab --------------------------------------------------------------------------------------
  const view = params.view;
  const cursor = view === 'prediction' ? params.p : params.z;
  const curves = view === 'multiclass' ? [] : buildCurves(view, chartMode, params.target, cursor, lang);
  const truth = truthProbability(params);
  const situation = situationOf(params);
  const verdict = strings.situation[situation];
  const targetButtons = ([0, 1] as const).map((y) => (
    <button key={y} type="button" className="lk-btn lk-btn-small" aria-pressed={params.target === y} onClick={() => edit({ target: y })}>
      {fill(strings.targetOption, lang, { y })}
    </button>
  ));

  let chart: ReactNode;
  if (view === 'multiclass') {
    const probs = [metrics.p0, metrics.p1, metrics.p2];
    const grads = [metrics.g0, metrics.g1, metrics.g2];
    chart = (
      <BarCharts
        probs={probs}
        grads={grads}
        trueClass={params.cls}
        titles={{ probs: fill(strings.barsProbability, lang), grads: fill(strings.barsGradient, lang) }}
        classLabels={[1, 2, 3].map((k) => fill(strings.barClass, lang, { k }))}
        trueMark={fill(strings.trueMark, lang)}
        ariaLabel={fill(strings.chartAria.multiclass, lang, {
          p: formatVec(probs, 3),
          c: params.cls + 1,
          ce: formatNumber(metrics.ce, 3),
          g: formatVec(grads, 3),
        })}
        testId="lab-chart"
      />
    );
  } else {
    const isPrediction = view === 'prediction';
    const ariaKey = chartMode === 'loss' ? (isPrediction ? 'prediction' : 'classifier') : isPrediction ? 'gradientPrediction' : 'gradientClassifier';
    const gradientValues = {
      ...ariaVars,
      mse: formatNumber(metrics.dMse, 3),
      mae: formatNumber(metrics.dMae ?? 0, 3),
      bce: formatNumber(metrics.dBce, 3),
    };
    chart = (
      <LossChart
        curves={curves}
        xDomain={isPrediction ? [0, 1] : [Z_GRID.from, Z_GRID.to]}
        yDomain={chartMode === 'loss' ? (isPrediction ? [0, 4] : [0, 8.5]) : isPrediction ? [-6, 6] : [-1.1, 1.1]}
        xLabel={fill(isPrediction ? strings.axisPrediction : strings.axisLogit, lang)}
        yLabel={fill(chartMode === 'loss' ? strings.axisLoss : isPrediction ? strings.axisGradientP : strings.axisGradientZ, lang)}
        cursorX={cursor}
        onPick={
          isPrediction
            ? (x) => edit({ p: clamp(round(x, RANGES.p.step), RANGES.p.min, RANGES.p.max) })
            : (x) => edit({ z: clamp(round(x, RANGES.z.step), RANGES.z.min, RANGES.z.max) })
        }
        ariaLabel={fill(strings.chartAria[ariaKey], lang, chartMode === 'loss' ? ariaVars : gradientValues)}
        testId="lab-chart"
      />
    );
  }

  const readoutItems =
    view === 'prediction'
      ? [
          { label: String.raw`\hat y`, value: formatNumber(metrics.p), testId: 'readout-p' },
          { label: 'y', value: String(metrics.y) },
          { label: String.raw`\ell_{\text{MSE}}`, value: formatNumber(metrics.mse), testId: 'readout-mse' },
          { label: String.raw`\ell_{\text{MAE}}`, value: formatNumber(metrics.mae) },
          { label: String.raw`\ell_{\text{BCE}}`, value: formatNumber(metrics.bce), testId: 'readout-bce' },
          { label: String.raw`\partial\ell_{\text{MSE}}/\partial\hat y`, value: formatNumber(metrics.dMse) },
          { label: String.raw`\partial\ell_{\text{MAE}}/\partial\hat y`, value: formatNumber(metrics.dMae) },
          { label: String.raw`\partial\ell_{\text{BCE}}/\partial\hat y`, value: formatNumber(metrics.dBce), testId: 'readout-dbce' },
        ]
      : view === 'classifier'
        ? [
            { label: 'z', value: formatNumber(metrics.z), testId: 'readout-z' },
            { label: String.raw`\hat y=\sigma(z)`, value: formatNumber(metrics.p) },
            { label: 'y', value: String(metrics.y) },
            { label: String.raw`\ell_{\text{MSE}}`, value: formatNumber(metrics.mse) },
            { label: String.raw`\ell_{\text{BCE}}`, value: formatNumber(metrics.bce) },
            { label: String.raw`\partial\ell_{\text{MSE}}/\partial z`, value: formatNumber(metrics.dMse), testId: 'readout-dmse' },
            { label: String.raw`\partial\ell_{\text{BCE}}/\partial z`, value: formatNumber(metrics.dBce), testId: 'readout-dbce' },
          ]
        : [
            { label: String.raw`\mathbf{z}`, value: formatVec(params.logits, 3) },
            { label: String.raw`\mathbf{p}`, value: formatVec([metrics.p0, metrics.p1, metrics.p2], 3), testId: 'readout-p' },
            { label: 'c', value: String(params.cls + 1) },
            { label: String.raw`\ell_{\text{CE}}`, value: formatNumber(metrics.ce), testId: 'readout-ce' },
            { label: String.raw`\nabla_{\mathbf{z}}\ell`, value: formatVec([metrics.g0, metrics.g1, metrics.g2], 3), testId: 'readout-grad' },
            { label: String.raw`\sum_k \partial\ell/\partial z_k`, value: formatNumber(cleanZero(metrics.gradSum)) },
          ];

  const legendItems =
    view === 'prediction'
      ? [
          { swatchClass: 'lf-sw-mse', label: fill(strings.seriesMse, lang) },
          { swatchClass: 'lf-sw-mae', label: fill(strings.seriesMae, lang) },
          { swatchClass: 'lf-sw-bce', label: fill(strings.seriesBce, lang) },
          { swatchClass: 'lf-sw-handle', label: fill(strings.legendHandle, lang) },
        ]
      : view === 'classifier'
        ? [
            { swatchClass: 'lf-sw-mse', label: fill(strings.seriesMseLogit, lang) },
            { swatchClass: 'lf-sw-bce', label: fill(strings.seriesBceLogit, lang) },
            { swatchClass: 'lf-sw-handle', label: fill(strings.legendHandle, lang) },
          ]
        : [
            { swatchClass: 'lf-sw-prob', label: fill(strings.legendProb, lang) },
            { swatchClass: 'lf-sw-true', label: fill(strings.legendTrueProb, lang) },
            { swatchClass: 'lf-sw-pos', label: fill(strings.legendGradPos, lang) },
            { swatchClass: 'lf-sw-neg', label: fill(strings.legendGradNeg, lang) },
          ];

  const ratioNote =
    view === 'classifier'
      ? metrics.ratio < 0.5
        ? fill(strings.classifierNote, lang, {
            ratio: formatNumber(metrics.ratio, 2),
            times: formatNumber(Math.round(1 / Math.max(metrics.ratio, 1e-12)), 3),
          })
        : fill(strings.classifierNoteEqual, lang)
      : '';

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-situation={situation} className="lab lab-full">
      <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: labCss }} />
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(formulas[view]) }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            {view !== 'multiclass' && (
              <div className="lab-toolbar" role="group" aria-label={fill(strings.chartMode, lang)}>
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={chartMode === 'loss'} onClick={() => setChartMode('loss')}>
                  {fill(strings.modeLoss, lang)}
                </button>
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={chartMode === 'gradient'} onClick={() => setChartMode('gradient')}>
                  {fill(strings.modeGradient, lang)}
                </button>
              </div>
            )}
            {chart}
            {view !== 'multiclass' && <p className="lab-hint">{fill(strings.dragHint, lang)}</p>}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {view === 'prediction' && (
                <>
                  <Slider
                    id="p"
                    label={fill(strings.prediction, lang)}
                    value={params.p}
                    min={RANGES.p.min}
                    max={RANGES.p.max}
                    step={RANGES.p.step}
                    format={(v) => v.toFixed(2)}
                    onChange={(p) => edit({ p })}
                  />
                  <div className="lf-options" role="group" aria-label={fill(strings.target, lang)}>
                    <span className="lf-options-label">{fill(strings.target, lang)}</span>
                    {targetButtons}
                  </div>
                </>
              )}
              {view === 'classifier' && (
                <>
                  <Slider
                    id="z"
                    label={fill(strings.logit, lang)}
                    value={params.z}
                    min={RANGES.z.min}
                    max={RANGES.z.max}
                    step={RANGES.z.step}
                    format={(v) => v.toFixed(1)}
                    onChange={(z) => edit({ z })}
                  />
                  <div className="lf-options" role="group" aria-label={fill(strings.target, lang)}>
                    <span className="lf-options-label">{fill(strings.target, lang)}</span>
                    {targetButtons}
                  </div>
                </>
              )}
              {view === 'multiclass' && (
                <>
                  {([0, 1, 2] as const).map((k) => (
                    <Slider
                      key={k}
                      id={`z${k + 1}`}
                      label={fill(strings.logitK, lang, { k: k + 1 })}
                      value={params.logits[k]}
                      min={RANGES.logit.min}
                      max={RANGES.logit.max}
                      step={RANGES.logit.step}
                      format={(v) => v.toFixed(1)}
                      onChange={(v) => setLogit(k, v)}
                    />
                  ))}
                  <div className="lf-options" role="group" aria-label={fill(strings.trueClass, lang)}>
                    <span className="lf-options-label">{fill(strings.trueClass, lang)}</span>
                    {([0, 1, 2] as const).map((k) => (
                      <button key={k} type="button" className="lk-btn lk-btn-small" aria-pressed={params.cls === k} onClick={() => edit({ cls: k })}>
                        {fill(strings.classOption, lang, { k: k + 1 })}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${statusClass[situation]}`} role="status">
              <strong>{fill(verdict.label, lang)}</strong>
              <span>
                {fill(verdict.hint, lang, { q: formatNumber(truth.q, 3) })} {ratioNote}
              </span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />

            <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
            <div className="lab-prompts">
              {scenario.prompts.map((prompt, index) => (
                <GuidedPrompt
                  key={`${scenario.id}-${index}`}
                  lang={lang}
                  text={prompt.text[lang]}
                  explanation={prompt.explanation[lang]}
                  applied={appliedPrompt === index}
                  onApply={() => tryPrompt(index)}
                />
              ))}
            </div>

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead[view], lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
