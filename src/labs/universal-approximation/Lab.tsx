import { useDeferredValue, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import {
  DEFAULT_POINTS,
  EXACT_TOLERANCE,
  M_MAX,
  M_MIN,
  classify,
  errorCurve,
  fitNetwork,
  targetIds,
  type TargetId,
} from './model';
import { getScenario, scenarios, type UaParams } from './scenarios';
import { fill, strings } from './strings';
import UaChart from './UaChart';
import './universal-approximation.css';

const LAB_ID = 'universal-approximation';
/** Errors below this value are drawn at this value on the logarithmic chart. */
const ERROR_FLOOR = 1e-6;
const FORMULA = () => renderTex(String.raw`\hat y_m(x)=c+\sum_{i=1}^{m} v_i\,\mathrm{ReLU}(x-t_i)`, { throwOnError: false });

const cloneParams = (p: UaParams): UaParams => ({ ...p, points: [...p.points] });
const badgeClass: Record<ReturnType<typeof classify>, string> = {
  exact: 'lk-badge-converged',
  close: 'lk-badge-converged',
  rough: 'lk-badge-slow',
  stuck: 'lk-badge-oscillating',
};

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the sine wave: smooth, and the error visibly shrinks with every neuron added.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'medium');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<UaParams>(() => cloneParams(firstScenario.params));
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const fit = useMemo(() => fitNetwork(params.target, params.m, params.points), [params.target, params.m, params.points]);
  const outcome = classify(fit);
  // Dragging a point refits at once; the 40 fits of the error chart can lag a frame behind. The preview has no error chart.
  const deferredPoints = useDeferredValue(params.points);
  const errors = useMemo(() => (full ? errorCurve(params.target, deferredPoints) : []), [full, params.target, deferredPoints]);

  const edit = (changes: Partial<UaParams>) => {
    setAppliedPrompt(null);
    setParams((current) => ({ ...current, ...changes }));
  };
  const setM = (m: number) => edit({ m: Math.min(M_MAX, Math.max(M_MIN, m)) });

  const chartAria = fill(strings.chartAria, lang, {
    target: fill(strings.targets[params.target], lang),
    m: fit.m,
    max: formatNumber(fit.maxError),
    mse: formatNumber(fit.mse),
  });

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <UaChart fit={fit} points={params.points} showPieces={false} ariaLabel={chartAria} testId="lab-chart" />
        <Slider
          id="neurons"
          label={fill(strings.neurons, lang)}
          value={params.m}
          min={M_MIN}
          max={M_MAX}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={setM}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(cloneParams(getScenario(id).params));
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    const merged = { ...scenario.params, ...scenario.prompts[index].apply };
    setParams(cloneParams(merged));
  };

  const setPoint = (index: number, y: number) => {
    setAppliedPrompt(null);
    setParams((current) => ({ ...current, points: current.points.map((p, k) => (k === index ? y : p)) }));
  };

  const custom = params.target === 'custom';
  const pointsAreDefault = params.points.every((p, k) => p === DEFAULT_POINTS[k]);

  const maxSeries = errors.map((e) => [e.m, Math.max(e.maxError, ERROR_FLOOR)] as const);
  const rmseSeries = errors.map((e) => [e.m, Math.max(e.rmse, ERROR_FLOOR)] as const);

  const legendItems = [
    { swatchClass: 'ua-sw-target', label: fill(strings.legendTarget, lang) },
    { swatchClass: 'ua-sw-network', label: fill(strings.legendNetwork, lang) },
    ...(params.showPieces ? [{ swatchClass: 'ua-sw-piece', label: fill(strings.legendPiece, lang) }] : []),
    { swatchClass: 'ua-sw-knot', label: fill(strings.legendKnot, lang) },
    ...(fit.maxError >= EXACT_TOLERANCE ? [{ swatchClass: 'ua-sw-error', label: fill(strings.legendMaxError, lang) }] : []),
    ...(custom ? [{ swatchClass: 'ua-sw-point', label: fill(strings.legendPoint, lang) }] : []),
    { swatchClass: 'ua-sw-max', label: fill(strings.legendMaxErrorSeries, lang) },
    { swatchClass: 'ua-sw-rmse', label: fill(strings.legendRmseSeries, lang) },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={outcome}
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
        <p className="lab-formula ua-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FORMULA() }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <div className="ua-targets" role="group" aria-label={fill(strings.targetGroup, lang)}>
              {targetIds.map((id: TargetId) => (
                <button
                  key={id}
                  type="button"
                  className="lk-btn lk-btn-small"
                  aria-pressed={params.target === id}
                  data-target={id}
                  onClick={() => edit({ target: id })}
                >
                  {fill(strings.targets[id], lang)}
                </button>
              ))}
            </div>

            <UaChart
              fit={fit}
              points={params.points}
              showPieces={params.showPieces}
              ariaLabel={chartAria}
              testId="lab-chart"
              handles={
                custom
                  ? {
                      onChange: setPoint,
                      group: fill(strings.pointsGroup, lang),
                      label: (k, x) => fill(strings.pointLabel, lang, { k: k + 1, n: params.points.length, x }),
                      valueText: (y) => fill(strings.pointValue, lang, { y }),
                    }
                  : undefined
              }
            />
            {custom && <p className="lab-hint">{fill(strings.pointsHint, lang)}</p>}

            <h4 className="lab-subtitle">{fill(strings.errorTitle, lang)}</h4>
            <Plot2D
              series={[
                { points: maxSeries, className: 'ua-series-max', label: fill(strings.legendMaxErrorSeries, lang) },
                { points: rmseSeries, className: 'ua-series-rmse', label: fill(strings.legendRmseSeries, lang) },
              ]}
              xLabel={fill(strings.errorAxisX, lang)}
              yLabel={fill(strings.errorAxisY, lang)}
              yScale="log"
              cursorX={params.m}
              ariaLabel={fill(strings.errorAria, lang, { m: fit.m, max: formatNumber(fit.maxError) })}
              testId="lab-error-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="neurons"
                label={fill(strings.neurons, lang)}
                value={params.m}
                min={M_MIN}
                max={M_MAX}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={setM}
              />
              <div className="ua-actions">
                <div className="ua-group" role="group" aria-label={fill(strings.neuronButtons, lang)}>
                  <button
                    type="button"
                    className="lk-btn lk-btn-small"
                    disabled={params.m <= M_MIN}
                    onClick={() => setM(params.m - 1)}
                    data-testid="remove-neuron"
                  >
                    {fill(strings.removeNeuron, lang)}
                  </button>
                  <button
                    type="button"
                    className="lk-btn lk-btn-small"
                    disabled={params.m >= M_MAX}
                    onClick={() => setM(params.m + 1)}
                    data-testid="add-neuron"
                  >
                    {fill(strings.addNeuron, lang)}
                  </button>
                </div>
                <button
                  type="button"
                  className="lk-btn lk-btn-small"
                  aria-pressed={params.showPieces}
                  onClick={() => edit({ showPieces: !params.showPieces })}
                  data-testid="toggle-pieces"
                >
                  {fill(strings.showPieces, lang)}
                </button>
                {custom && (
                  <button
                    type="button"
                    className="lk-btn lk-btn-small"
                    disabled={pointsAreDefault}
                    onClick={() => edit({ points: [...DEFAULT_POINTS] })}
                  >
                    {fill(strings.resetCurve, lang)}
                  </button>
                )}
              </div>
            </div>

            <div data-testid="lab-status" className={`lk-badge ${badgeClass[outcome]}`} role="status">
              <strong>{fill(strings.outcome[outcome].label, lang)}</strong>
              <span>{fill(strings.outcome[outcome].hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`m`, value: String(fit.m), testId: 'readout-m' },
                { label: String.raw`\|g-\hat y_m\|_\infty`, value: formatNumber(fit.maxError), testId: 'readout-max' },
                { label: String.raw`\mathrm{MSE}`, value: formatNumber(fit.mse), testId: 'readout-mse' },
                { label: String.raw`\max_i |v_i|`, value: formatNumber(fit.maxWeight), testId: 'readout-weight' },
              ]}
            />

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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
