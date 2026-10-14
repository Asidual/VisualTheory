import { useEffect, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import { t } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { useScenarioData } from '../../components/lab-kit/precomputed';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import FitPlot from './FitPlot';
import {
  FIT_Y_DOMAIN,
  MAX_DEGREE,
  MIN_DEGREE,
  bestDegree,
  canInterpolate,
  diagnose,
  frameAt,
  parameterCount,
  parseDataset,
  sampleCurve,
  expectedError,
  type Dataset,
  type Payload,
} from './model';
import { getScenario, scenarios, type ChartView, type OvParams } from './scenarios';
import { fill, strings } from './strings';
import './overfitting.css';

const LAB_ID = 'overfitting';
/** Time between two degrees while the degree sweeps from 1 to 15. */
const SWEEP_MS = 450;
/** Bias² below this value is drawn at this value on the logarithmic chart. */
const BIAS_FLOOR = 1e-4;
/** The preview always shows the medium dataset: the U shape and the overfitting are both visible. */
const PREVIEW_SCENARIO: ScenarioId = 'medium';

const DIAGNOSIS_BADGE = { underfit: 'slow', good: 'converged', overfit: 'diverged' } as const;
const modelFormula = () => renderTex(String.raw`\hat{y}(x)=\sum_{j=0}^{d}\theta_j\,x^{j}`, { throwOnError: false });

type Point = readonly [number, number];

/** Series of the chart under the model, for the selected view. */
function chartSeries(dataset: Dataset, view: ChartView, lang: LabProps['lang']) {
  const { frames, meta } = dataset;
  const floor = meta.noiseFloor;
  const floorLine: Point[] = [
    [frames[0].epoch, floor],
    [frames[frames.length - 1].epoch, floor],
  ];
  const floorSeries = { points: floorLine, className: 'ov-series-floor', label: fill(strings.legendFloor, lang) };

  if (view === 'errors') {
    const losses = frames.flatMap((f) => [f.trainLoss, f.valLoss, floor]).filter((v) => v > 0);
    const best = bestDegree(frames);
    return [
      { points: frames.map((f) => [f.epoch, f.valLoss] as const), className: 'ov-series-val', label: fill(strings.legendValErr, lang) },
      { points: frames.map((f) => [f.epoch, f.trainLoss] as const), className: 'ov-series-train', label: fill(strings.legendTrainErr, lang) },
      floorSeries,
      {
        points: [
          [best, Math.min(...losses)],
          [best, Math.max(...losses)],
        ] as Point[],
        className: 'ov-series-best',
        label: fill(strings.legendBest, lang),
      },
    ];
  }
  return [
    {
      points: frames.map((f) => [f.epoch, expectedError(floor, f.bias2, f.variance)] as const),
      className: 'ov-series-expected',
      label: fill(strings.legendExpected, lang),
    },
    { points: frames.map((f) => [f.epoch, Math.max(f.bias2, BIAS_FLOOR)] as const), className: 'ov-series-bias', label: fill(strings.legendBias, lang) },
    { points: frames.map((f) => [f.epoch, f.variance] as const), className: 'ov-series-variance', label: fill(strings.legendVariance, lang) },
    floorSeries,
  ];
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : PREVIEW_SCENARIO);

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<OvParams>(firstScenario.params);
  const [sweeping, setSweeping] = useState(false);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { data: raw, error } = useScenarioData<Payload>(LAB_ID, scenarioId);
  const dataset = useMemo(() => parseDataset(raw), [raw]);

  // The preview sweeps the degree once from 1 to 15; with reduced motion it shows the final state straight away.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) {
      setParams((p) => ({ ...p, degree: MAX_DEGREE }));
    } else {
      setParams((p) => ({ ...p, degree: MIN_DEGREE }));
      setSweeping(true);
    }
    // Mount only.
  }, []);

  useEffect(() => {
    if (!sweeping) return;
    if (error) {
      // No data behind the sweep: stop it instead of moving the slider over an empty chart.
      setSweeping(false);
      return;
    }
    if (params.degree >= MAX_DEGREE) {
      setSweeping(false);
      return;
    }
    const timer = window.setTimeout(() => setParams((p) => ({ ...p, degree: Math.min(p.degree + 1, MAX_DEGREE) })), SWEEP_MS);
    return () => window.clearTimeout(timer);
  }, [sweeping, params.degree, error]);

  const edit = (changes: Partial<OvParams>) => {
    setSweeping(false);
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setSweeping(false);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };

  const tryPrompt = (index: number) => {
    setSweeping(false);
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const toggleSweep = () => {
    if (sweeping) {
      setSweeping(false);
      return;
    }
    setAppliedPrompt(null);
    if (params.degree >= MAX_DEGREE) setParams((p) => ({ ...p, degree: MIN_DEGREE }));
    setSweeping(true);
  };

  const degree = params.degree;
  const frame = dataset ? frameAt(dataset.frames, degree) : null;
  const diagnostic = dataset ? diagnose(dataset.frames, degree) : null;
  const clipped = useMemo(
    () => (frame ? sampleCurve(frame.coeffs).some(([, y]) => y < FIT_Y_DOMAIN[0] || y > FIT_Y_DOMAIN[1]) : false),
    [frame],
  );
  const losses = frame ? { train: formatNumber(frame.trainLoss), val: formatNumber(frame.valLoss) } : null;
  const fitAria = losses
    ? fill(strings.fitAria, lang, { d: degree, ...losses })
    : fill(strings.fitAriaEmpty, lang);

  const slider = (
    <Slider
      id="degree"
      label={fill(strings.degree, lang)}
      value={degree}
      min={MIN_DEGREE}
      max={MAX_DEGREE}
      step={1}
      format={(v) => String(Math.round(v))}
      onChange={(d) => edit({ degree: Math.round(d) })}
    />
  );

  const fitPlot = (
    <FitPlot
      train={dataset?.train ?? []}
      val={dataset?.val ?? []}
      coeffs={frame?.coeffs}
      ariaLabel={fitAria}
      testId="lab-chart"
    />
  );

  const view = params.view;
  const series = useChartSeries(dataset, view, lang);

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        {fitPlot}
        {slider}
        {error && !losses ? (
          <p className="ov-caption" role="alert" data-testid="lab-caption">
            {t(lang, 'lab.loadError')}
          </p>
        ) : (
          <p className="ov-caption" aria-live="off" data-testid="lab-caption">
            {losses ? fill(strings.previewCaption, lang, { d: degree, ...losses }) : fill(strings.waiting, lang)}
          </p>
        )}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const legendItems = [
    { swatchClass: 'ov-sw-train', label: fill(strings.legendTrain, lang) },
    { swatchClass: 'ov-sw-val', label: fill(strings.legendVal, lang) },
    { swatchClass: 'ov-sw-fit', label: fill(strings.legendFit, lang) },
    { swatchClass: 'ov-sw-true', label: fill(strings.legendTrue, lang) },
    ...(view === 'errors'
      ? [
          { swatchClass: 'ov-sw-trainerr', label: fill(strings.legendTrainErr, lang) },
          { swatchClass: 'ov-sw-valerr', label: fill(strings.legendValErr, lang) },
          { swatchClass: 'ov-sw-best', label: fill(strings.legendBest, lang) },
        ]
      : [
          { swatchClass: 'ov-sw-expected', label: fill(strings.legendExpected, lang) },
          { swatchClass: 'ov-sw-bias', label: fill(strings.legendBias, lang) },
          { swatchClass: 'ov-sw-variance', label: fill(strings.legendVariance, lang) },
        ]),
    { swatchClass: 'ov-sw-floor', label: fill(strings.legendFloor, lang) },
  ];

  const pending = '…';
  const readoutItems = [
    { label: 'd', value: String(degree), testId: 'readout-degree' },
    { label: 'p', value: String(parameterCount(degree)), testId: 'readout-params' },
    { label: String.raw`\mathcal{L}_{\mathrm{train}}`, value: frame ? formatNumber(frame.trainLoss) : pending, testId: 'readout-train' },
    { label: String.raw`\mathcal{L}_{\mathrm{val}}`, value: frame ? formatNumber(frame.valLoss) : pending, testId: 'readout-val' },
    {
      label: String.raw`\mathcal{L}_{\mathrm{val}}/\mathcal{L}_{\mathrm{train}}`,
      value: diagnostic ? formatNumber(diagnostic.valOverTrain) : pending,
      testId: 'readout-ratio',
    },
    { label: String.raw`\sigma^{2}`, value: dataset ? formatNumber(dataset.meta.noiseFloor) : pending, testId: 'readout-floor' },
    { label: String.raw`\lVert\boldsymbol{\theta}\rVert`, value: frame ? formatNumber(frame.weightNorm) : pending, testId: 'readout-norm' },
    ...(view === 'bias'
      ? [
          { label: String.raw`\mathrm{bias}^{2}`, value: frame ? formatNumber(frame.bias2) : pending, testId: 'readout-bias2' },
          { label: String.raw`\mathrm{Var}`, value: frame ? formatNumber(frame.variance) : pending, testId: 'readout-variance' },
        ]
      : []),
  ];

  const chartTitle = view === 'errors' ? strings.errorsTitle : strings.biasTitle;
  const chartAria = fill(view === 'errors' ? strings.errorsAria : strings.biasAria, lang, {
    d: degree,
    best: diagnostic?.best ?? '?',
  });
  const badge = diagnostic ? strings.diagnosis[diagnostic.diagnosis] : null;

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={diagnostic?.diagnosis ?? 'loading'}
      className="lab lab-full"
    >
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula">
          {fill(strings.modelFormula, lang)}: <span suppressHydrationWarning dangerouslySetInnerHTML={{ __html: modelFormula() }} />
        </p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.fitTitle, lang)}</h4>
            {fitPlot}
            <p className="ov-caption">
              {fill(strings.paramsVsPoints, lang, { p: parameterCount(degree), n: dataset?.meta.nTrain ?? '…' })}
              {dataset && canInterpolate(degree, dataset.meta.nTrain) ? ` ${fill(strings.canInterpolate, lang)}` : ''}
            </p>
            {clipped && <p className="lab-hint">{fill(strings.clipped, lang)}</p>}
            {error && (
              <p className="lab-hint" role="alert">
                {t(lang, 'lab.loadError')}
              </p>
            )}
            {!dataset && !error && (
              <p className="lab-loading" role="status">
                {t(lang, 'lab.loading')}
              </p>
            )}
            <div className="ov-sweep">
              <button type="button" className="lk-btn lk-btn-primary" onClick={toggleSweep} aria-pressed={sweeping}>
                <span aria-hidden="true">{sweeping ? '⏸' : '▶'}</span> {t(lang, sweeping ? 'lab.pause' : 'lab.play')}
              </button>
            </div>

            <h4 className="lab-subtitle">{fill(chartTitle, lang)}</h4>
            <div className="lab-toolbar" role="group" aria-label={fill(strings.viewGroup, lang)}>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === 'errors'} onClick={() => edit({ view: 'errors' })}>
                {fill(strings.viewErrors, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === 'bias'} onClick={() => edit({ view: 'bias' })}>
                {fill(strings.viewBias, lang)}
              </button>
            </div>
            <Plot2D
              series={series}
              xLabel={fill(strings.axisX, lang)}
              yLabel={fill(strings.axisErr, lang)}
              yScale="log"
              cursorX={degree}
              ariaLabel={chartAria}
              testId="lab-error-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">{slider}</div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${diagnostic ? DIAGNOSIS_BADGE[diagnostic.diagnosis] : 'slow'}`} role="status" hidden={!badge}>
              {badge && diagnostic && (
                <>
                  <strong>{fill(badge.label, lang)}</strong>
                  <span>
                    {fill(badge.hint, lang, {
                      ratio: formatNumber(diagnostic.valOverBest),
                      gap: formatNumber(diagnostic.valOverTrain),
                      best: diagnostic.best,
                    })}
                  </span>
                </>
              )}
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

            <Legend lang={lang} items={legendItems} howToRead={fill(view === 'errors' ? strings.howToReadErrors : strings.howToReadBias, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Memoized series for the chart under the model; empty while the data load. */
function useChartSeries(dataset: Dataset | null, view: ChartView, lang: LabProps['lang']) {
  return useMemo(() => (dataset ? chartSeries(dataset, view, lang) : []), [dataset, view, lang]);
}
