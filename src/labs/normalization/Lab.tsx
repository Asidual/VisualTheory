import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import DotPlot from './DotPlot';
import Matrix from './Matrix';
import StatTrace from './StatTrace';
import {
  ALPHA_RANGE,
  BETA_RANGE,
  FEATURES,
  GAMMA_RANGE,
  MAX_B,
  MAX_STEPS,
  MIN_B,
  advanceMany,
  classify,
  evaluate,
  initialStream,
  modes,
  niceHalfRange,
  normKinds,
  streamFor,
  type LabParams,
  type Mode,
  type NormKind,
  type StatusKind,
  type StreamState,
} from './model';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from './useMeasuredWidth';

const LAB_ID = 'normalization';
/** Readout number: rounding noise such as 3e-17 is shown as 0, and the minus is a true minus sign. */
const num = (v: number, digits = 3) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, digits).replace('-', '−');
const BADGE: Record<StatusKind, string> = {
  perExample: 'converged',
  batchStats: 'converged',
  runningOk: 'converged',
  pair: 'slow',
  single: 'diverged',
  stale: 'diverged',
};

const PREVIEW_PARAMS: LabParams = { ...scenarios[0].params, feature: 3 };

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<LabParams>(full ? firstScenario.params : PREVIEW_PARAMS);
  const [stream, setStream] = useState<StreamState>(() => (full ? streamFor(firstScenario.params) : initialStream()));
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [chartRef, chartWidth] = useMeasuredWidth(240, 640, 420);

  const scenario = getScenario(scenarioId);
  const ev = useMemo(() => evaluate(params, stream), [params, stream]);
  const status = classify(params, ev);
  const batch = params.norm === 'batch';
  const rms = params.norm === 'rms';

  const edit = (changes: Partial<LabParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  const load = (next: LabParams) => {
    setParams(next);
    setStream(streamFor(next));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    load(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    load({ ...scenario.params, ...scenario.prompts[index].apply });
  };
  const inferring = batch && params.mode === 'infer';
  const streamInfoText = inferring ? strings.streamInfoInfer : batch ? strings.streamInfo : strings.streamInfoRows;
  const streamUnit = inferring
    ? ev.B === 1 ? strings.exampleOne : strings.exampleMany
    : ev.B === 1 ? strings.rowOne : strings.rowMany;
  const stepBy = (n: number) => setStream((s) => advanceMany(s, n, ev.B, params.alpha));

  const halfIn = niceHalfRange(ev.maxAbsIn);
  const halfOut = niceHalfRange(ev.maxAbsOut);
  const groupName = fill(batch ? strings.groupFeature : strings.groupExample, lang, batch ? { j: ev.group + 1 } : { i: ev.group + 1 });
  const normName = fill(strings.norm[params.norm], lang);

  // ---- Preview: one chart and one slider --------------------------------------------------------------------
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <div ref={chartRef}>
          <DotPlot
            before={ev.x}
            after={ev.y}
            axis={ev.axis}
            group={ev.group}
            halfBefore={halfIn}
            halfAfter={halfOut}
            width={chartWidth}
            titleBefore={fill(strings.panelBefore, lang)}
            titleAfter={fill(strings.panelAfter, lang)}
            ariaLabel={fill(strings.dotsAriaPreview, lang, { B: ev.B })}
            testId="lab-chart"
          />
        </div>
        <Slider
          id="batch"
          label={fill(strings.batchSizePreview, lang)}
          value={params.B}
          min={MIN_B}
          max={MAX_B}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(value) => edit({ B: Math.round(value) })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab ------------------------------------------------------------------------------------------------
  const g = ev.group;
  const trace = stream.trace;
  const init = initialStream().running;
  const meanRun = [init.mean[g], ...trace.map((p) => p.runMean[g])];
  const varRun = [init.variance[g], ...trace.map((p) => p.runVar[g])];
  const groupAria = `${groupName}`;

  const segmented = <T extends string>(
    label: string,
    options: readonly T[],
    value: T,
    nameOf: (option: T) => string,
    onPick: (option: T) => void,
    testId: string,
  ) => (
    <div className="nm-field">
      <p className="nm-field-label">{label}</p>
      <div className="lab-toolbar nm-seg" role="group" aria-label={label} data-testid={testId}>
        {options.map((option) => (
          <button key={option} type="button" className="lk-btn lk-btn-small" aria-pressed={value === option} onClick={() => onPick(option)}>
            {nameOf(option)}
          </button>
        ))}
      </div>
    </div>
  );

  const readoutItems = [
    { label: 'B', value: String(ev.B), testId: 'readout-batch' },
    { label: `\\text{${fill(strings.readoutGroup, lang)}}`, value: groupName, testId: 'readout-group' },
    { label: String.raw`\mu_{\mathrm{in}}`, value: num(ev.before.mean), testId: 'readout-mean-in' },
    { label: String.raw`\sigma_{\mathrm{in}}`, value: num(ev.before.std), testId: 'readout-std-in' },
    { label: String.raw`\mu_{\mathrm{out}}`, value: num(ev.after.mean), testId: 'readout-mean-out' },
    { label: String.raw`\sigma_{\mathrm{out}}`, value: num(ev.after.std), testId: 'readout-std-out' },
    { label: String.raw`\mathrm{rms}_{\mathrm{out}}`, value: num(ev.after.rms), testId: 'readout-rms-out' },
    ...(batch
      ? [
          { label: 't', value: String(stream.k), testId: 'readout-t' },
          { label: String.raw`\hat{\mu}`, value: num(stream.running.mean[g]), testId: 'readout-run-mean' },
          { label: String.raw`\hat{\sigma}^{2}`, value: num(stream.running.variance[g]), testId: 'readout-run-var' },
        ]
      : []),
  ];

  const legendItems = [
    { swatchClass: 'nm-sw-pos', label: fill(strings.legendPositive, lang) },
    { swatchClass: 'nm-sw-neg', label: fill(strings.legendNegative, lang) },
    { swatchClass: 'nm-sw-outline', label: fill(strings.legendOutline, lang) },
    { swatchClass: 'nm-sw-hl', label: fill(strings.legendHighlight, lang) },
    { swatchClass: 'nm-sw-dot', label: fill(strings.legendOther, lang) },
    { swatchClass: 'nm-sw-mean', label: fill(strings.legendMean, lang) },
    ...(batch
      ? [
          { swatchClass: 'nm-sw-batch', label: fill(strings.legendBatch, lang) },
          { swatchClass: 'nm-sw-run', label: fill(strings.legendRun, lang) },
          { swatchClass: 'nm-sw-true', label: fill(strings.legendTrue, lang) },
        ]
      : []),
  ];

  const matrixName = (key: 'matrixIn' | 'matrixOut') => fill(strings[key], lang);
  const pickLabel = (index: number) => fill(batch ? strings.pickColumn : strings.pickRow, lang, batch ? { j: index } : { i: index });
  const onPick = (index: number) => edit(batch ? { feature: index } : { example: index });
  const mini = (mark: 'mean' | 'var') => {
    const isMean = mark === 'mean';
    const run = isMean ? meanRun : varRun;
    const truth = isMean ? FEATURES[g].offset : FEATURES[g].scale ** 2;
    const what = fill(isMean ? strings.traceMean : strings.traceVar, lang, { j: g + 1 });
    return (
      <StatTrace
        title={what}
        xLabel={fill(strings.traceX, lang)}
        batch={trace.map((p) => (isMean ? p.batchMean[g] : p.batchVar[g]))}
        run={run}
        truth={truth}
        width={chartWidth}
        ariaLabel={fill(strings.traceAria, lang, { what, run: num(run[run.length - 1]), truth: num(truth), k: stream.k })}
        testId={isMean ? 'lab-trace-mean' : 'lab-trace-var'}
      />
    );
  };

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-status={status} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <div ref={chartRef} className="nm-block">
              <h4 className="lab-subtitle">{fill(strings.streamTitle, lang)}</h4>
              <p className="nm-info" data-testid="lab-stream-info">
                {fill(streamInfoText, lang, { k: stream.k, B: ev.B, unit: fill(streamUnit, lang) })}
              </p>
              <div className="nm-actions">
                <button type="button" className="lk-btn lk-btn-primary" onClick={() => stepBy(1)} disabled={stream.k >= MAX_STEPS} data-testid="lab-next">
                  {fill(strings.nextBatch, lang)}
                </button>
                <button type="button" className="lk-btn" onClick={() => stepBy(10)} disabled={stream.k >= MAX_STEPS} data-testid="lab-next-10">
                  {fill(strings.tenBatches, lang)}
                </button>
                <button type="button" className="lk-btn" onClick={() => setStream(initialStream())} disabled={stream.k === 0} data-testid="lab-reset">
                  {fill(strings.resetStream, lang)}
                </button>
              </div>
              {stream.k >= MAX_STEPS && <p className="nm-note">{fill(strings.streamEnd, lang, { n: MAX_STEPS })}</p>}

              <h4 className="lab-subtitle">{fill(strings.matricesTitle, lang)}</h4>
              <p className="nm-note">{fill(strings.matrixHint, lang, { what: fill(batch ? strings.whatColumn : strings.whatRow, lang) })}</p>
              <Matrix
                matrix={ev.x}
                axis={ev.axis}
                group={g}
                half={Math.max(ev.maxAbsIn, 1)}
                caption={matrixName('matrixIn')}
                ariaLabel={fill(strings.matrixAria, lang, { name: matrixName('matrixIn'), B: ev.B, group: groupAria })}
                pickLabel={pickLabel}
                cornerText={fill(strings.corner, lang)}
                onPick={onPick}
                testId="lab-matrix-in"
              />
              <Matrix
                matrix={ev.y}
                axis={ev.axis}
                group={g}
                half={Math.max(ev.maxAbsOut, 1)}
                caption={matrixName('matrixOut')}
                ariaLabel={fill(strings.matrixAria, lang, { name: matrixName('matrixOut'), B: ev.B, group: groupAria })}
                pickLabel={pickLabel}
                cornerText={fill(strings.corner, lang)}
                onPick={onPick}
                testId="lab-matrix-out"
              />

              <h4 className="lab-subtitle">{fill(strings.dotsTitle, lang)}</h4>
              <p className="nm-note">{fill(batch ? strings.stripsNoteColumn : strings.stripsNoteRow, lang)}</p>
              <DotPlot
                before={ev.x}
                after={ev.y}
                axis={ev.axis}
                group={g}
                halfBefore={halfIn}
                halfAfter={halfOut}
                width={chartWidth}
                titleBefore={fill(strings.panelBefore, lang)}
                titleAfter={`${fill(strings.panelAfter, lang)} · ${normName}`}
                ariaLabel={fill(strings.dotsAria, lang, {
                  norm: normName,
                  strips: fill(batch ? strings.stripsColumn : strings.stripsRow, lang),
                  group: groupName,
                  m0: num(ev.before.mean),
                  s0: num(ev.before.std),
                  m1: num(ev.after.mean),
                  s1: num(ev.after.std),
                })}
                testId="lab-chart"
              />

              <h4 className="lab-subtitle">{fill(strings.runningTitle, lang)}</h4>
              {batch ? (
                <>
                  {mini('mean')}
                  {mini('var')}
                </>
              ) : (
                <p className="nm-note">{fill(strings.traceNone, lang)}</p>
              )}
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="batch"
                label={fill(strings.batchSize, lang)}
                value={ev.B}
                min={MIN_B}
                max={MAX_B}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(value) => edit({ B: Math.round(value) })}
              />
              <Slider
                id="gamma"
                label={fill(strings.gamma, lang)}
                value={params.gamma}
                min={GAMMA_RANGE.min}
                max={GAMMA_RANGE.max}
                scale="log"
                onChange={(value) => edit({ gamma: value })}
              />
              {rms ? (
                <p className="nm-note">{fill(strings.rmsNoBeta, lang)}</p>
              ) : (
                <Slider
                  id="beta"
                  label={fill(strings.beta, lang)}
                  value={params.beta}
                  min={BETA_RANGE.min}
                  max={BETA_RANGE.max}
                  step={0.1}
                  format={(v) => num(v, 2)}
                  onChange={(value) => edit({ beta: value })}
                />
              )}
              {batch && (
                <Slider
                  id="alpha"
                  label={fill(strings.alpha, lang)}
                  value={params.alpha}
                  min={ALPHA_RANGE.min}
                  max={ALPHA_RANGE.max}
                  scale="log"
                  onChange={(value) => edit({ alpha: value })}
                />
              )}
              {segmented<NormKind>(fill(strings.normLabel, lang), normKinds, params.norm, (o) => fill(strings.norm[o], lang), (o) => edit({ norm: o }), 'lab-norm')}
              {segmented<Mode>(fill(strings.modeLabel, lang), modes, params.mode, (o) => fill(strings.mode[o], lang), (o) => edit({ mode: o }), 'lab-mode')}
              {!batch && <p className="nm-note">{fill(strings.modeNoEffect, lang)}</p>}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${BADGE[status]}`} role="status">
              <strong>{fill(strings.status[status].label, lang)}</strong>
              <span>{fill(strings.status[status].hint, lang, { e: num(ev.inferenceError, 2) })}</span>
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
