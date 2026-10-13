import { useEffect, useId, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import FitChart from './FitChart';
import NetworkDiagram, { SHOWN, aliveInLayer } from './NetworkDiagram';
import { FIT_Y_DOMAIN, HIDDEN, INIT_SEED, DEFAULT_SETTINGS, diagnose, frameIndexAt, getDataset, keepScale, type Verdict } from './model';
import { P_RANGE, getScenario, scenarios, type DropoutParams } from './scenarios';
import { fill, strings } from './strings';
import { useRun } from './useRun';
import './dropout.css';

const LAB_ID = 'dropout';
const TOTAL_STEPS = DEFAULT_SETTINGS.steps;
/** Time between two masks of the preview, and how many masks it shows before it stops by itself. */
const PREVIEW_TICK_MS = 900;
const PREVIEW_MASKS = 8;

type Speed = 1 | 2 | 4;
type Point = readonly [number, number];

const BADGE: Record<Verdict, string> = {
  good: 'converged',
  underfit: 'slow',
  overfit: 'oscillating',
  mismatch: 'diverged',
};

const pText = (p: number) => p.toFixed(2);

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

/** One slider and the network: at every step a new random mask switches units off. */
function PreviewLab({ lang }: Pick<LabProps, 'lang'>) {
  const [p, setP] = useState(0.5);
  const [step, setStep] = useState(0);

  // A few fresh masks, then it stops by itself. With reduced motion the mask stays still (moving p redraws it).
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let shown = 0;
    const timer = window.setInterval(() => {
      shown++;
      setStep((s) => s + 1);
      if (shown >= PREVIEW_MASKS) window.clearInterval(timer);
    }, PREVIEW_TICK_MS);
    return () => window.clearInterval(timer);
  }, [p]);

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <NetworkDiagram lang={lang} seed={INIT_SEED} step={step} p={p} testId="lab-chart" />
      <p className="dr-caption" aria-live="off">
        {fill(strings.previewStep, lang, { t: step })}
      </p>
      <Slider
        id="p"
        label={fill(strings.pLabel, lang)}
        value={p}
        min={P_RANGE.min}
        max={P_RANGE.max}
        step={P_RANGE.step}
        format={pText}
        onChange={setP}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function FullLab({ lang, initialScenario }: Pick<LabProps, 'lang' | 'initialScenario'>) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<DropoutParams>(first.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const scaleLabelId = useId();

  const scenario = getScenario(scenarioId);
  const dataset = getDataset();
  // The baseline (p = 0) is the same run as the current one when p = 0: train it once.
  const baseRun = useRun(0, true);
  const ownRun = useRun(params.p, params.scaled, params.p !== 0);
  const run = params.p === 0 ? baseRun : ownRun;

  const [step, setStep] = useStepper(TOTAL_STEPS + 1, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= TOTAL_STEPS;

  // The lab opens on the finished training; "Play" replays it from the start.
  useEffect(() => {
    setStep(TOTAL_STEPS);
  }, [setStep]);

  /** Any change of settings shows the outcome of the new training straight away. */
  const load = (next: DropoutParams) => {
    setParams(next);
    setPlaying(false);
    setStep(TOTAL_STEPS);
  };
  const edit = (changes: Partial<DropoutParams>) => {
    setAppliedPrompt(null);
    load({ ...params, ...changes });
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
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  const showBaseline = run !== null && baseRun !== null && run !== baseRun;
  const frameIndex = run ? frameIndexAt(run, step) : 0;
  const frame = run ? run.frames[frameIndex] : null;
  const baseFrame = baseRun ? baseRun.frames[Math.min(frameIndex, baseRun.frames.length - 1)] : null;
  const finalFrame = run ? run.frames[run.frames.length - 1] : null;
  const verdict: Verdict | null = finalFrame ? diagnose(finalFrame, dataset.noiseFloor) : null;
  const floorText = formatNumber(dataset.noiseFloor, 2);

  const lossSeries = useMemo(() => {
    if (!run) return [];
    const series: { points: readonly Point[]; className: string; label: string }[] = [
      { points: run.frames.map((f) => [f.step, f.valLoss] as const), className: 'dr-s-val', label: fill(strings.legendValLoss, lang) },
      { points: run.frames.map((f) => [f.step, f.trainLoss] as const), className: 'dr-s-train', label: fill(strings.legendTrainLoss, lang) },
    ];
    if (showBaseline && baseRun) {
      series.push(
        { points: baseRun.frames.map((f) => [f.step, f.valLoss] as const), className: 'dr-s-val dr-s-base', label: fill(strings.legendBaseLoss, lang) },
        { points: baseRun.frames.map((f) => [f.step, f.trainLoss] as const), className: 'dr-s-train dr-s-base', label: fill(strings.legendBaseLoss, lang) },
      );
    }
    return series;
  }, [run, baseRun, showBaseline, lang]);

  const clipped = frame ? frame.fit.some((v) => Math.abs(v) > FIT_Y_DOMAIN[1]) : false;
  const maskStep = Math.min(step, TOTAL_STEPS - 1);
  const alive1 = aliveInLayer(INIT_SEED, maskStep, 1, params.p);
  const alive2 = aliveInLayer(INIT_SEED, maskStep, 2, params.p);

  const fitAria = frame
    ? fill(strings.fitAria, lang, { t: frame.step, train: formatNumber(frame.trainLoss), val: formatNumber(frame.valLoss) })
    : fill(strings.fitAriaLoading, lang);

  const loadingText = fill(strings.training, lang);
  const badgeKind = verdict ? BADGE[verdict] : 'slow';
  const readoutLabel = (key: keyof typeof strings.readoutLabels) => strings.readoutLabels[key][lang];
  const dash = '…';
  const scaleOn = params.scaled || params.p === 0;

  const legendItems = [
    { swatchClass: 'dr-sw-on', label: fill(strings.legendUnitOn, lang) },
    { swatchClass: 'dr-sw-off', label: fill(strings.legendUnitOff, lang) },
    { swatchClass: 'dr-sw-point', label: fill(strings.legendTrainPoints, lang) },
    { swatchClass: 'dr-sw-true', label: fill(strings.legendTrue, lang) },
    { swatchClass: 'dr-sw-fit', label: fill(strings.legendFit, lang) },
    ...(showBaseline ? [{ swatchClass: 'dr-sw-base', label: fill(strings.legendFitBase, lang) }] : []),
    { swatchClass: 'dr-sw-trainloss', label: fill(strings.legendTrainLoss, lang) },
    { swatchClass: 'dr-sw-valloss', label: fill(strings.legendValLoss, lang) },
    ...(showBaseline ? [{ swatchClass: 'dr-sw-baseloss', label: fill(strings.legendBaseLoss, lang) }] : []),
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={verdict ?? 'training'}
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

        <div className="dr-controls">
          <Slider
            id="p"
            label={fill(strings.pLabel, lang)}
            value={params.p}
            min={P_RANGE.min}
            max={P_RANGE.max}
            step={P_RANGE.step}
            format={pText}
            onChange={(p) => edit({ p })}
          />
          <div className="dr-scale">
            <span id={scaleLabelId} className="dr-scale-label">
              {fill(strings.scaleLabel, lang)}
            </span>
            <div className="dr-scale-buttons" role="group" aria-labelledby={scaleLabelId}>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.scaled} onClick={() => edit({ scaled: true })}>
                {fill(strings.scaleOn, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={!params.scaled} onClick={() => edit({ scaled: false })}>
                {fill(strings.scaleOff, lang)}
              </button>
            </div>
            <p className="dr-note">
              {fill(params.p === 0 ? strings.scaleNoteZero : params.scaled ? strings.scaleNoteOn : strings.scaleNoteOff, lang)}
            </p>
          </div>
        </div>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.diagramTitle, lang)}</h4>
            <NetworkDiagram lang={lang} seed={INIT_SEED} step={maskStep} p={params.p} testId="lab-chart" />
            <p className="dr-caption" data-testid="diagram-caption">
              {fill(strings.diagramCaption, lang, {
                lead: fill(maskStep < step ? strings.diagramLeadLast : strings.diagramLeadStep, lang, { t: maskStep }), a1: alive1, a2: alive2, n: HIDDEN, shown: SHOWN })}{' '}
              {scaleOn
                ? fill(strings.diagramScaled, lang, { s: formatNumber(keepScale(params.p)) })
                : fill(strings.diagramUnscaled, lang)}
            </p>

            <div className="dr-player">
              <h4 className="lab-subtitle">{fill(strings.playerTitle, lang)}</h4>
              <StepControls
                lang={lang}
                playing={playing}
                atEnd={atEnd}
                step={step}
                total={TOTAL_STEPS}
                speed={speed}
                onPlayPause={togglePlay}
                onStep={() => {
                  setPlaying(false);
                  setStep(Math.min(step + 1, TOTAL_STEPS));
                }}
                onReset={() => {
                  setPlaying(false);
                  setStep(0);
                }}
                onSpeed={setSpeed}
              />
              <Slider
                id="t"
                label={fill(strings.stepSlider, lang)}
                value={step}
                min={0}
                max={TOTAL_STEPS}
                step={1}
                format={(v) => String(v)}
                onChange={(v) => {
                  setPlaying(false);
                  setStep(v);
                }}
              />
            </div>

            <h4 className="lab-subtitle">{fill(strings.fitTitle, lang)}</h4>
            <FitChart
              dataset={dataset}
              fit={frame ? frame.fit : null}
              baseline={showBaseline && baseFrame ? baseFrame.fit : null}
              ariaLabel={fitAria}
              testId="lab-fit-chart"
            />
            {clipped && <p className="dr-note">{fill(strings.clipNote, lang)}</p>}

            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <Plot2D
              series={lossSeries}
              xLabel={fill(strings.lossAxisX, lang)}
              yLabel={fill(strings.lossAxisY, lang)}
              yScale="log"
              cursorX={frame ? frame.step : undefined}
              ariaLabel={fill(strings.lossAria, lang, { t: step })}
              testId="lab-loss-chart"
            />
            {!run && <p className="dr-training">{loadingText}</p>}
          </div>

          <div className="lab-side-col">
            <div
              data-testid="lab-status"
              className={`lk-badge lk-badge-${badgeKind}`}
              role="status"
              hidden={run !== null && !atEnd}
            >
              {verdict ? (
                <>
                  <strong>{fill(strings.verdict[verdict].label, lang)}</strong>
                  <span>{fill(strings.verdict[verdict].hint, lang, { floor: floorText })}</span>
                </>
              ) : (
                <strong>{loadingText}</strong>
              )}
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: readoutLabel('p'), value: pText(params.p), testId: 'readout-p' },
                {
                  label: readoutLabel('scale'),
                  value: params.scaled ? formatNumber(keepScale(params.p)) : fill(strings.scaleOffValue, lang),
                  testId: 'readout-factor',
                },
                { label: readoutLabel('step'), value: String(step), testId: 'readout-step' },
                { label: readoutLabel('train'), value: frame ? formatNumber(frame.trainLoss) : dash, testId: 'readout-train' },
                { label: readoutLabel('val'), value: frame ? formatNumber(frame.valLoss) : dash, testId: 'readout-val' },
                { label: readoutLabel('gap'), value: frame ? formatNumber(frame.valLoss - frame.trainLoss) : dash, testId: 'readout-gap' },
                { label: readoutLabel('trainOn'), value: frame ? formatNumber(frame.trainModeLoss) : dash, testId: 'readout-train-on' },
              ]}
            />
            <p className="dr-note">{fill(strings.readoutNote, lang)}</p>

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
