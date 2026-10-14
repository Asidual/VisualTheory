import { useCallback, useEffect, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import ContourPlot from '../../components/lab-kit/ContourPlot';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import DataPlot from './DataPlot';
import {
  STEPS,
  batchSizes,
  domainFor,
  lossAt,
  makeDataset,
  predictedFloor,
  runTrio,
  startFor,
  type BatchRun,
  type Outcome,
} from './model';
import { DATASET, LR_RANGE, getScenario, scenarios, type SgdParams } from './scenarios';
import { fill, strings } from './strings';
import { labCss } from './styles';

const LAB_ID = 'sgd-minibatch';
const FORMULA = () => renderTex(String.raw`\mathcal{L}(w,b)=\frac{1}{N}\sum_{i=1}^{N}\bigl(w\,x_i+b-y_i\bigr)^2`, {
  throwOnError: false,
});

type Speed = 1 | 2 | 4;
type Axis = 'iter' | 'epoch';

/** Badge classes of the lab kit; "residual noise" reuses the dashed warning style of "oscillating". */
const BADGE_CLASS: Record<Outcome, string> = {
  converged: 'converged',
  noisy: 'oscillating',
  slow: 'slow',
  diverged: 'diverged',
};

/** Index of the point shown at `step` (a diverged run is shorter than the others and stays at its last point). */
const indexAt = (run: BatchRun, step: number) => Math.min(step, run.points.length - 1);

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview shows the noisy case: it is the one where the batch size visibly matters.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'medium');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<SgdParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [axis, setAxis] = useState<Axis>('iter');
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const dataset = useMemo(() => makeDataset(DATASET), []);
  const sizes = useMemo(() => batchSizes(dataset.n), [dataset]);
  const domain = useMemo(() => domainFor(dataset), [dataset]);
  const start = useMemo(() => startFor(dataset), [dataset]);

  const trio = useMemo(
    () => runTrio(dataset, { lr: params.lr, batch: params.batch, shuffle: params.shuffle, start, steps: STEPS }),
    [dataset, params.lr, params.batch, params.shuffle, start],
  );
  const { mini } = trio;

  const [step, setStep] = useStepper(STEPS + 1, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= STEPS;

  // Autoplay the preview once; with reduced motion show the whole run at once.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) setStep(STEPS);
    else setPlaying(true);
    // Mount only: later changes are handled by applyParams.
  }, []);

  /** Loads new parameters and restarts the run: animated, or straight to the final state with reduced motion. */
  const applyParams = useCallback(
    (next: SgdParams, autoplay: boolean) => {
      setParams(next);
      if (prefersReducedMotion()) {
        setStep(STEPS);
        setPlaying(false);
      } else {
        setStep(0);
        setPlaying(autoplay);
      }
    },
    [setStep],
  );

  const edit = (changes: Partial<SgdParams>) => {
    setAppliedPrompt(null);
    applyParams({ ...params, ...changes }, !full || playing || atEnd);
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    applyParams(getScenario(id).params, false);
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    applyParams({ ...scenario.params, ...scenario.prompts[index].apply }, true);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  const f = useMemo(() => (w: number, b: number) => lossAt(dataset, [w, b]), [dataset]);
  const visible = (run: BatchRun) => run.points.slice(0, indexAt(run, step) + 1);
  const here = mini.points[indexAt(mini, step)];
  const loss = mini.losses[indexAt(mini, step)];
  const batchIndex = Math.max(0, sizes.indexOf(params.batch));

  const names = {
    full: fill(strings.legendFull, lang),
    mini: fill(strings.legendMini, lang, { b: mini.batch }),
    single: fill(strings.legendSingle, lang),
  };
  const paths = [
    { points: visible(trio.full), className: 'lk-path lab-sgd-p-full', label: names.full },
    { points: visible(trio.single), className: 'lk-path lab-sgd-p-one', label: names.single },
    { points: visible(mini), className: 'lk-path lab-sgd-p-mini', label: names.mini },
  ];
  const markers = [
    { at: start, kind: 'start' as const, label: fill(strings.legendStart, lang) },
    { at: dataset.thetaStar, kind: 'min' as const, label: fill(strings.legendMin, lang) },
    ...(step > 0 ? [{ at: here, kind: 'end' as const, label: fill(strings.legendEnd, lang) }] : []),
  ];
  const contourAria = fill(strings.contourAria, lang, {
    b: mini.batch,
    k: step,
    w: formatNumber(here[0]),
    bias: formatNumber(here[1]),
    loss: formatNumber(loss),
  });

  const batchSlider = (
    <Slider
      id="batch"
      label={fill(strings.batch, lang)}
      value={batchIndex}
      min={0}
      max={sizes.length - 1}
      step={1}
      format={(v) => String(sizes[Math.round(v)] ?? sizes[0])}
      onChange={(v) => edit({ batch: sizes[Math.round(v)] ?? sizes[0] })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-sgd">
        <style>{labCss}</style>
        <ContourPlot
          f={f}
          domain={domain}
          paths={paths}
          markers={markers}
          ariaLabel={contourAria}
          testId="lab-chart"
        />
        {batchSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // Loss chart: the same runs on a shared axis, either per update or per pass over the data.
  const xOf = (k: number, run: BatchRun) => (axis === 'iter' ? k : k / run.itersPerEpoch);
  const xMax = xOf(STEPS, mini);
  const lossSeries = (run: BatchRun, className: string, label: string) => ({
    points: run.losses.map((l, k) => [xOf(k, run), l] as const).filter(([x]) => x <= xMax),
    className,
    label,
  });
  const series = [
    lossSeries(mini, 'lab-sgd-s-mini', names.mini),
    lossSeries(trio.full, 'lab-sgd-s-full', names.full),
    lossSeries(trio.single, 'lab-sgd-s-one', names.single),
    {
      points: [
        [0, dataset.lossStar],
        [xMax, dataset.lossStar],
      ] as const,
      className: 'lab-sgd-s-floor',
      label: fill(strings.legendMin, lang),
    },
  ];

  const expected = predictedFloor(dataset, params.lr, mini.batch);
  const outcomeText = strings.outcome[mini.outcome];
  const statusHint = fill(outcomeText.hint, lang, {
    gap: formatNumber(mini.tailGap, 2),
    pred: formatNumber(expected, 2),
    n: mini.points.length - 1,
  });
  const others = fill(strings.othersLine, lang, {
    full: fill(strings.outcomeShort[trio.full.outcome], lang),
    single: fill(strings.outcomeShort[trio.single.outcome], lang),
  });

  const stepNoise = step > 0 ? mini.noise[Math.min(step, mini.noise.length) - 1] : undefined;
  const at = indexAt(mini, step);

  const legendItems = [
    { swatchClass: 'lab-sgd-sw-full', label: names.full },
    { swatchClass: 'lab-sgd-sw-mini', label: names.mini },
    { swatchClass: 'lab-sgd-sw-one', label: names.single },
    { swatchClass: 'lk-swatch-start', label: fill(strings.legendStart, lang) },
    { swatchClass: 'lk-swatch-end', label: fill(strings.legendEnd, lang) },
    { swatchClass: 'lk-swatch-min', label: fill(strings.legendMin, lang) },
    { swatchClass: 'lab-sgd-sw-point', label: fill(strings.legendData, lang) },
    { swatchClass: 'lab-sgd-sw-opt', label: fill(strings.legendOptimum, lang) },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={mini.outcome}
      className="lab lab-full lab-sgd"
    >
      <style>{labCss}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: FORMULA() }} />
        <p className="lab-hint">
          {fill(strings.datasetNote, lang, {
            n: dataset.n,
            w: DATASET.wTrue,
            b: DATASET.bTrue,
            sigma: DATASET.noise,
          })}
        </p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <ContourPlot
              f={f}
              domain={domain}
              paths={paths}
              markers={markers}
              ariaLabel={contourAria}
              testId="lab-chart"
            />

            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={STEPS}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, STEPS));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />

            <div className="lab-sgd-axis-row">
              <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
              <div className="lab-toolbar" role="group" aria-label={fill(strings.axisGroup, lang)}>
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={axis === 'iter'} onClick={() => setAxis('iter')}>
                  {fill(strings.axisIter, lang)}
                </button>
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={axis === 'epoch'} onClick={() => setAxis('epoch')}>
                  {fill(strings.axisEpoch, lang)}
                </button>
              </div>
            </div>
            <Plot2D
              series={series}
              xLabel={fill(axis === 'iter' ? strings.lossXIter : strings.lossXEpoch, lang)}
              yLabel={fill(strings.lossAxisY, lang)}
              yScale="log"
              cursorX={xOf(at, mini)}
              ariaLabel={fill(strings.lossAria, lang)}
              testId="lab-loss-chart"
            />
            {axis === 'epoch' && <p className="lab-hint">{fill(strings.epochHint, lang)}</p>}

            <h4 className="lab-subtitle">{fill(strings.dataTitle, lang)}</h4>
            <DataPlot
              dataset={dataset}
              lines={[
                { theta: dataset.thetaStar, className: 'lab-sgd-l-opt', label: fill(strings.legendOptimum, lang) },
                { theta: trio.full.points[indexAt(trio.full, step)], className: 'lab-sgd-l-full', label: names.full },
                { theta: trio.single.points[indexAt(trio.single, step)], className: 'lab-sgd-l-one', label: names.single },
                { theta: here, className: 'lab-sgd-l-mini', label: names.mini },
              ]}
              ariaLabel={fill(strings.dataAria, lang, {
                n: dataset.n,
                k: step,
                w: formatNumber(here[0]),
                bias: formatNumber(here[1]),
              })}
              testId="lab-data-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {batchSlider}
              <Slider
                id="lr"
                label={fill(strings.lr, lang)}
                value={params.lr}
                min={LR_RANGE.min}
                max={LR_RANGE.max}
                scale="log"
                onChange={(lr) => edit({ lr })}
              />
              <div className="lab-sgd-shuffle">
                <button type="button" className="lk-btn" onClick={() => edit({ shuffle: params.shuffle + 1 })}>
                  {fill(strings.newShuffle, lang)}
                </button>
                <p className="lab-hint">{fill(strings.shuffleNote, lang, { n: params.shuffle })}</p>
              </div>
            </div>

            <div
              data-testid="lab-status"
              className={`lk-badge lk-badge-${BADGE_CLASS[mini.outcome]}`}
              role="status"
              hidden={!atEnd}
            >
              <strong>{fill(outcomeText.label, lang)}</strong>
              <span>{statusHint}</span>
              <span>{others}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 'B', value: String(mini.batch), testId: 'readout-batch' },
                { label: String.raw`\lceil N/B\rceil`, value: String(mini.itersPerEpoch), testId: 'readout-ipe' },
                { label: 'k', value: String(at), testId: 'readout-step' },
                { label: lang === 'it' ? String.raw`\text{epoche}` : String.raw`\text{epochs}`, value: (at / mini.itersPerEpoch).toFixed(2), testId: 'readout-epochs' },
                { label: String.raw`\boldsymbol{\theta}_k`, value: formatVec(here), testId: 'readout-theta' },
                { label: String.raw`\mathcal{L}(\boldsymbol{\theta}_k)`, value: formatNumber(loss), testId: 'readout-loss' },
                { label: String.raw`\mathcal{L}-\mathcal{L}^{*}`, value: formatNumber(loss - dataset.lossStar), testId: 'readout-gap' },
                {
                  label: String.raw`\lVert g_k-\nabla\mathcal{L}\rVert`,
                  value: stepNoise === undefined ? fill(strings.noiseNone, lang) : formatNumber(stepNoise),
                  testId: 'readout-noise',
                },
                { label: String.raw`\tfrac{2\eta\mathcal{L}^{*}}{B(1-\eta)}`, value: formatNumber(expected), testId: 'readout-floor' },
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
