import { useMemo, useState } from 'react';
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
  CONVERGED_BELOW,
  TOTAL_STEPS,
  classify,
  compareModes,
  comparisonSchedule,
  learningRate,
  scheduleKinds,
  schedule,
  simulate,
  type ScheduleParams,
} from './model';
import { RANGES, SEEDS, getScenario, scenarios, type LrParams } from './scenarios';
import { fill, offsetTex, scheduleTex, strings, warmupTex } from './strings';
import { css } from './styles';

const LAB_ID = 'lr-schedules';
const tex = (source: string) => renderTex(source, { throwOnError: false });
const integer = (v: number) => String(Math.round(v));

/** The preview always shows a cosine from the peak η_max = 1 down to 0, with a warmup the learner can change. */
const PREVIEW_BASE: ScheduleParams = { kind: 'cosine', etaMax: 1, warmup: 20, gamma: 0.5, interval: 40, etaMin: 0 };

const points = (values: readonly number[]) => values.map((v, t_) => [t_, v] as const);
/** Invisible series that keeps the vertical axis starting at 0 (a constant schedule would otherwise get a meaningless axis). */
const zeroLine = [
  [0, 0],
  [TOTAL_STEPS - 1, 0],
] as const;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<LrParams>(firstScenario.params);
  const [seedIndex, setSeedIndex] = useState(0);
  const [inspect, setInspect] = useState(0);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [previewWarmup, setPreviewWarmup] = useState(PREVIEW_BASE.warmup);

  const scenario = getScenario(scenarioId);
  const seed = SEEDS[seedIndex];

  const etas = useMemo(() => schedule(params), [params]);
  const run = useMemo(() => simulate(scenario.problem, params, seed), [scenario, params, seed]);
  const compareParams = useMemo(() => comparisonSchedule(params, params.compare), [params]);
  const compareEtas = useMemo(() => (compareParams ? schedule(compareParams) : null), [compareParams]);
  const compareRun = useMemo(
    () => (compareParams ? simulate(scenario.problem, compareParams, seed) : null),
    [scenario, compareParams, seed],
  );

  if (!full) {
    const previewParams = { ...PREVIEW_BASE, warmup: previewWarmup };
    const previewEtas = schedule(previewParams);
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <Plot2D
          series={[
            { points: points(previewEtas), className: 'lr-series-main', label: fill(strings.seriesMain, lang) },
            { points: zeroLine, className: 'lr-series-zero', label: '' },
          ]}
          xLabel={fill(strings.axisStep, lang)}
          yLabel={fill(strings.axisEta, lang)}
          ariaLabel={fill(strings.previewAria, lang, { w: previewWarmup, eta: 1 })}
          testId="lab-chart"
        />
        <Slider
          id="warmup"
          label={fill(strings.previewWarmup, lang)}
          value={previewWarmup}
          min={RANGES.warmup.min}
          max={RANGES.warmup.max}
          step={1}
          format={integer}
          onChange={setPreviewWarmup}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const edit = (changes: Partial<LrParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
    setSeedIndex(0);
    setInspect(0);
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const step = Math.min(inspect, TOTAL_STEPS - 1);
  const etaNow = learningRate(step, params);
  const lossNow = run.loss[step] ?? Infinity;
  const outcome = classify(run);
  const outcomeText = strings.outcome[outcome];
  const kindLabel = fill(strings.kinds[params.kind], lang);
  const lossValue = (v: number) => (Number.isFinite(v) ? formatNumber(v) : '∞');

  const scheduleSeries = [
    { points: points(etas), className: 'lr-series-main', label: fill(strings.seriesMain, lang) },
    ...(compareEtas ? [{ points: points(compareEtas), className: 'lr-series-compare', label: fill(strings.seriesCompare, lang) }] : []),
    { points: zeroLine, className: 'lr-series-zero', label: '' },
  ];
  const lossSeries = [
    { points: points(run.loss), className: 'lr-series-main', label: fill(strings.seriesMain, lang) },
    ...(compareRun ? [{ points: points(compareRun.loss), className: 'lr-series-compare', label: fill(strings.seriesCompare, lang) }] : []),
  ];

  const readoutItems = [
    { label: 't', value: String(step), testId: 'readout-step' },
    { label: String.raw`\eta_t`, value: formatNumber(etaNow), testId: 'readout-eta' },
    { label: String.raw`\mathcal{L}(\boldsymbol{\theta}_t)`, value: lossValue(lossNow), testId: 'readout-loss' },
    { label: String.raw`\bar{\mathcal{L}}_{\text{fin}}`, value: lossValue(run.finalLoss), testId: 'readout-final' },
    ...(compareRun
      ? [{ label: String.raw`\bar{\mathcal{L}}_{\text{fin}}\ (\text{cmp})`, value: lossValue(compareRun.finalLoss), testId: 'readout-final-compare' }]
      : []),
  ];

  const legendItems = [
    { swatchClass: 'lr-swatch-main', label: fill(strings.legendMain, lang) },
    ...(params.compare !== 'none' ? [{ swatchClass: 'lr-swatch-compare', label: fill(strings.legendCompare, lang) }] : []),
    { swatchClass: 'lr-swatch-cursor', label: fill(strings.legendCursor, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-outcome={outcome} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" data-testid="lab-formula">
          {[scheduleTex[params.kind], warmupTex[lang], offsetTex[lang]].map((source, i) => (
            <span
              key={i}
              style={{ display: 'inline-block', marginRight: '1.5rem' }}
              suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(source) }}
            />
          ))}
        </p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.scheduleTitle, lang)}</h4>
            <Plot2D
              series={scheduleSeries}
              xLabel={fill(strings.axisStep, lang)}
              yLabel={fill(strings.axisEta, lang)}
              cursorX={step}
              ariaLabel={fill(strings.scheduleAria, lang, {
                kind: kindLabel,
                eta: formatNumber(params.etaMax),
                w: params.warmup,
                t: step,
                value: formatNumber(etaNow),
              })}
              testId="lab-chart"
            />
            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <Plot2D
              series={lossSeries}
              xLabel={fill(strings.axisStep, lang)}
              yLabel={fill(strings.axisLoss, lang)}
              yScale="log"
              cursorX={step}
              ariaLabel={fill(strings.lossAria, lang, { t: step, value: lossValue(lossNow) })}
              testId="lab-loss-chart"
            />
            <p className="lr-note">{fill(strings.sameNoise, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="eta-max"
                label={fill(strings.etaMax, lang)}
                value={params.etaMax}
                min={RANGES.etaMax.min}
                max={RANGES.etaMax.max}
                scale="log"
                onChange={(etaMax) => edit({ etaMax })}
              />
              <Slider
                id="warmup"
                label={fill(strings.warmup, lang)}
                value={params.warmup}
                min={RANGES.warmup.min}
                max={RANGES.warmup.max}
                step={1}
                format={integer}
                onChange={(warmup) => edit({ warmup })}
              />
              {(params.kind === 'step' || params.kind === 'exponential') && (
                <>
                  <Slider
                    id="gamma"
                    label={fill(strings.gamma, lang)}
                    value={params.gamma}
                    min={RANGES.gamma.min}
                    max={RANGES.gamma.max}
                    step={0.05}
                    format={(v) => v.toFixed(2)}
                    onChange={(gamma) => edit({ gamma })}
                  />
                  <Slider
                    id="interval"
                    label={fill(strings.interval, lang)}
                    value={params.interval}
                    min={RANGES.interval.min}
                    max={RANGES.interval.max}
                    step={1}
                    format={integer}
                    onChange={(interval) => edit({ interval })}
                  />
                </>
              )}
              <Slider
                id="inspect"
                label={fill(strings.inspect, lang)}
                value={step}
                min={0}
                max={TOTAL_STEPS - 1}
                step={1}
                format={integer}
                onChange={setInspect}
              />
            </div>

            <div className="lr-field">
              <span className="lr-field-label" id="lr-kind-label">
                {fill(strings.scheduleLabel, lang)}
              </span>
              <div className="lab-toolbar lr-toolbar" role="group" aria-labelledby="lr-kind-label">
                {scheduleKinds.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.kind === kind}
                    data-kind={kind}
                    onClick={() => edit({ kind })}
                  >
                    {fill(strings.kinds[kind], lang)}
                  </button>
                ))}
              </div>
            </div>

            <div className="lr-field">
              <span className="lr-field-label" id="lr-compare-label">
                {fill(strings.compareLabel, lang)}
              </span>
              <div className="lab-toolbar lr-toolbar" role="group" aria-labelledby="lr-compare-label">
                {compareModes.map((compare) => (
                  <button
                    key={compare}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.compare === compare}
                    data-compare={compare}
                    onClick={() => edit({ compare })}
                  >
                    {fill(strings.compares[compare], lang)}
                  </button>
                ))}
              </div>
            </div>

            <div className="lr-actions">
              <button
                type="button"
                className="lk-btn lk-btn-small"
                data-testid="new-noise"
                onClick={() => setSeedIndex((seedIndex + 1) % SEEDS.length)}
              >
                {fill(strings.newNoise, lang, { n: seedIndex + 1, m: SEEDS.length })}
              </button>
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${outcome === 'noisy' ? 'slow' : outcome}`} role="status">
              <strong>{fill(outcomeText.label, lang)}</strong>
              <span>
                {fill(outcomeText.hint, lang, {
                  loss: lossValue(run.finalLoss),
                  thr: CONVERGED_BELOW,
                  n: run.divergedAt ?? 0,
                })}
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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
