import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { t } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { usePrefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import DensityChart from './DensityChart';
import LossChart from './LossChart';
import PlaneChart from './PlaneChart';
import { GAUSS_1D, classifyRegime, type Regime } from './model';
import { rampGradient } from './palette';
import {
  HEAD_START_RANGE,
  K_RANGE,
  LR_D_RANGE,
  LR_G_RANGE,
  SEED_RANGE,
  getScenario,
  scenarios,
  settingsOf,
  type GanParams,
} from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { usePalette } from './usePalette';
import { useTraining, type Speed } from './useTraining';
import { binnedLosses, densityView, planeView } from './view';

const LAB_ID = 'gan';
const SPEEDS: readonly Speed[] = [1, 2, 4];
const PREVIEW_STEPS_PER_FRAME = 12;
/** Fixed decimals, without the sign of a negative zero. */
const num = (v: number, digits = 2) => (Number.isFinite(v) ? Number(v.toFixed(digits)).toFixed(digits) : '—');

/** Mean of a field of the last `n` step records. */
function recentMean(history: readonly { lossD: number; lossG: number; gradG: number }[], key: 'lossD' | 'lossG' | 'gradG', n = 20): number {
  const h = history.slice(-n);
  return h.length === 0 ? Number.NaN : h.reduce((a, r) => a + r[key], 0) / h.length;
}

const badgeClassOf: Record<Regime, string> = {
  starting: 'slow',
  learning: 'slow',
  matched: 'converged',
  vanishing: 'diverged',
  oscillating: 'oscillating',
  collapsed: 'oscillating',
  away: 'diverged',
  diverged: 'diverged',
};

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

// ---------------------------------------------------------------------------------------------------------
// Preview: the easy 1D scenario, playing by itself; one slider (ηD).
// ---------------------------------------------------------------------------------------------------------

function PreviewLab({ lang }: { lang: LabProps['lang'] }) {
  const easy = getScenario('easy');
  const reduced = usePrefersReducedMotion();
  const [lrD, setLrD] = useState(easy.params.lrD);
  const settingsFor = (rate: number) => settingsOf(easy.dataset, { ...easy.params, lrD: rate });
  const training = useTraining(settingsFor(lrD), easy.steps, 'play', PREVIEW_STEPS_PER_FRAME);
  const { trainer, tick, restart } = training;

  // prefers-reduced-motion: no animation, show the final state
  useEffect(() => {
    if (reduced) restart(settingsOf(easy.dataset, { ...easy.params, lrD }), 'final', easy.steps);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  const { ref, width } = useMeasuredWidth<HTMLDivElement>(420, 200, 460);
  const view = useMemo(() => densityView(trainer), [trainer, tick]);
  const m = useMemo(() => trainer.metrics(), [trainer, tick]);

  const aria = fill(strings.ariaDensity, lang, {
    step: trainer.step,
    total: easy.steps,
    realMean: GAUSS_1D.mean,
    realStd: GAUSS_1D.std,
    mean: num(m.genMean),
    std: num(m.genStd),
    dReal: num(m.dReal),
    dGen: num(m.dFake),
  });

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <div ref={ref}>
        <DensityChart
          view={view}
          width={width}
          labels={{ density: fill(strings.density, lang), discriminator: fill(strings.discriminator, lang), x: fill(strings.axisX, lang) }}
          showArrows={false}
          showOptimal
          ariaLabel={aria}
          testId="lab-chart"
        />
      </div>
      <Slider
        id="preview-lr-d"
        label={fill(strings.previewSlider, lang)}
        value={lrD}
        min={LR_D_RANGE.min}
        max={LR_D_RANGE.max}
        scale="log"
        onChange={(value) => {
          setLrD(value);
          restart(settingsFor(value), reduced ? 'final' : 'play', easy.steps);
        }}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Full lab
// ---------------------------------------------------------------------------------------------------------

function FullLab({ lang, initialScenario }: { lang: LabProps['lang']; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const reduced = usePrefersReducedMotion();
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<GanParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [showArrows, setShowArrows] = useState(true);
  const [showOptimal, setShowOptimal] = useState(true);
  /** Length of the current run: the scenario's, or the shorter one of the guided example in use. */
  const [runSteps, setRunSteps] = useState(first.steps);

  const scenario = getScenario(scenarioId);
  const training = useTraining(settingsOf(first.dataset, first.params), runSteps, 'paused');
  const { trainer, tick, playing, setPlaying, speed, setSpeed, restart, advance, redraw, atEnd } = training;
  const { ref: rootRef, palette } = usePalette<HTMLDivElement>();
  const { ref: chartRef, width } = useMeasuredWidth<HTMLDivElement>(420, 200, 560);

  const twoD = scenario.dataset === 'ring8';
  const regime = classifyRegime(trainer);
  const m = useMemo(() => trainer.metrics(), [trainer, tick]);
  const density = useMemo(() => (twoD ? null : densityView(trainer)), [trainer, tick, twoD]);
  const plane = useMemo(() => (twoD ? planeView(trainer) : null), [trainer, tick, twoD]);
  const series = useMemo(() => binnedLosses(trainer.history), [trainer, tick]);
  const lossD = recentMean(trainer.history, 'lossD');
  const lossG = recentMean(trainer.history, 'lossG');
  const grad = recentMean(trainer.history, 'gradG');

  const startMode = reduced ? 'final' : 'play';

  const chooseScenario = (id: ScenarioId) => {
    const next = getScenario(id);
    setScenarioId(id);
    setParams(next.params);
    setAppliedPrompt(null);
    setRunSteps(next.steps);
    restart(settingsOf(next.dataset, next.params), 'paused', next.steps);
  };
  const tryPrompt = (index: number) => {
    const merged: GanParams = { ...scenario.params, ...scenario.prompts[index].apply };
    setParams(merged);
    setAppliedPrompt(index);
    const length = scenario.prompts[index].steps ?? scenario.steps;
    setRunSteps(length);
    restart(settingsOf(scenario.dataset, merged), startMode, length);
    // on a phone the chart is far above the button: bring it back into view
    const box = chartRef.current?.getBoundingClientRect();
    if (box && (box.bottom < 0 || box.top > window.innerHeight)) {
      chartRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
  };
  /** ηG, ηD, k and the loss apply to the run in progress. */
  const editLive = (changes: Partial<Pick<GanParams, 'lrG' | 'lrD' | 'kD' | 'gLoss'>>) => {
    setParams((old) => ({ ...old, ...changes }));
    setAppliedPrompt(null);
    trainer.configure(changes);
    redraw();
  };
  /** The seed and the head start change the initial state, so the run restarts. */
  const editRestart = (changes: Partial<Pick<GanParams, 'seed' | 'headStart'>>) => {
    const next = { ...params, ...changes };
    setParams(next);
    setAppliedPrompt(null);
    restart(settingsOf(scenario.dataset, next), playing ? 'play' : 'paused', runSteps);
  };
  const restartRun = () => restart(settingsOf(scenario.dataset, params), 'paused', runSteps);

  const chartAria = twoD
    ? fill(strings.ariaPlane, lang, { step: trainer.step, total: runSteps, modes: m.modes, dReal: num(m.dReal), dGen: num(m.dFake) })
    : fill(strings.ariaDensity, lang, {
        step: trainer.step,
        total: runSteps,
        realMean: GAUSS_1D.mean,
        realStd: GAUSS_1D.std,
        mean: num(m.genMean),
        std: num(m.genStd),
        dReal: num(m.dReal),
        dGen: num(m.dFake),
      });
  const lossAria = fill(strings.ariaLoss, lang, { step: trainer.step, lossD: num(lossD), lossG: num(lossG) });

  const regimeText = strings.regime[regime];
  const rootStyle = { '--gan-ramp': rampGradient(palette) } as CSSProperties;

  const legendItems = twoD
    ? [
        { swatchClass: 'gan-sw-ramp', label: fill(strings.legendRamp, lang) },
        { swatchClass: 'gan-sw-dot', label: fill(strings.legendRealDots, lang) },
        { swatchClass: 'gan-sw-cross', label: fill(strings.legendGenCross, lang) },
        { swatchClass: 'gan-sw-arrow', label: fill(strings.legendArrows, lang) },
        { swatchClass: 'gan-sw-mode', label: fill(strings.legendModes, lang) },
        { swatchClass: 'gan-sw-lossd', label: fill(strings.legendLossD, lang) },
        { swatchClass: 'gan-sw-lossg', label: fill(strings.legendLossG, lang) },
      ]
    : [
        { swatchClass: 'gan-sw-real', label: fill(strings.legendReal1d, lang) },
        { swatchClass: 'gan-sw-gen', label: fill(strings.legendGen1d, lang) },
        { swatchClass: 'gan-sw-d', label: fill(strings.legendD, lang) },
        { swatchClass: 'gan-sw-dstar', label: fill(strings.legendDStar, lang) },
        { swatchClass: 'gan-sw-arrow', label: fill(strings.legendArrows, lang) },
        { swatchClass: 'gan-sw-lossd', label: fill(strings.legendLossD, lang) },
        { swatchClass: 'gan-sw-lossg', label: fill(strings.legendLossG, lang) },
      ];

  const readoutItems = [
    { label: String.raw`t`, value: `${trainer.step} / ${runSteps}`, testId: 'readout-step' },
    { label: String.raw`\eta_G,\ \eta_D,\ k`, value: `${formatNumber(params.lrG, 3)}, ${formatNumber(params.lrD, 3)}, ${params.kD}`, testId: 'readout-rates' },
    { label: String.raw`D_{\mathrm{real}}`, value: num(m.dReal), testId: 'readout-dreal' },
    { label: String.raw`D_{\mathrm{gen}}`, value: num(m.dFake), testId: 'readout-dgen' },
    { label: String.raw`\mathcal{L}_D`, value: num(lossD), testId: 'readout-lossd' },
    { label: String.raw`\mathcal{L}_G`, value: num(lossG), testId: 'readout-lossg' },
    { label: String.raw`\lVert\nabla\mathcal{L}_G\rVert`, value: Number.isFinite(grad) ? formatNumber(grad, 2) : num(grad), testId: 'readout-grad' },
    ...(twoD
      ? [{ label: `\\text{${fill(strings.rowModes, lang)}}`, value: `${m.modes} / 8`, testId: 'readout-modes' }]
      : [
          { label: String.raw`\mu_g`, value: num(m.genMean), testId: 'readout-mean' },
          { label: String.raw`\sigma_g`, value: num(m.genStd), testId: 'readout-std' },
          { label: String.raw`\mathrm{JS}`, value: num(m.js, 3), testId: 'readout-js' },
        ]),
  ];

  return (
    <div
      ref={rootRef}
      style={rootStyle}
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-regime={regime}
      data-step={trainer.step}
      data-playing={playing ? 'true' : 'false'}
      className="lab lab-full"
    >
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.trainTitle, lang)}</h4>
            <div className="gan-transport">
              <div className="gan-transport-row">
                <button type="button" className="lk-btn lk-btn-primary" onClick={() => setPlaying(!playing)} aria-pressed={playing} disabled={atEnd} data-testid="gan-play">
                  <span aria-hidden="true">{playing ? '⏸' : '▶'}</span> {t(lang, playing ? 'lab.pause' : 'lab.play')}
                </button>
                <button type="button" className="lk-btn" onClick={() => advance(10)} disabled={atEnd} data-testid="gan-step">
                  <span aria-hidden="true">⏭</span> {fill(strings.step10, lang)}
                </button>
                <button type="button" className="lk-btn" onClick={restartRun} data-testid="gan-restart">
                  <span aria-hidden="true">⏮</span> {t(lang, 'lab.reset')}
                </button>
              </div>
              <div className="gan-transport-row">
                <div className="lk-speed" role="group" aria-label={t(lang, 'lab.speed')}>
                  <span className="lk-speed-label" aria-hidden="true">
                    {t(lang, 'lab.speed')}
                  </span>
                  {SPEEDS.map((s) => (
                    <button key={s} type="button" className="lk-btn lk-btn-small" aria-pressed={speed === s} onClick={() => setSpeed(s)}>
                      {s}×
                    </button>
                  ))}
                </div>
                <p className="gan-counter" data-testid="lab-step-count" aria-live="off">
                  {t(lang, 'lab.stepOf', { k: trainer.step, n: runSteps })}
                </p>
              </div>
              {atEnd && <p className="gan-note">{fill(strings.atEnd, lang)}</p>}
            </div>

            <h4 className="lab-subtitle">{fill(twoD ? strings.chartTitle2d : strings.chartTitle1d, lang)}</h4>
            <div ref={chartRef}>
              {twoD && plane ? (
                <PlaneChart view={plane} size={Math.min(width, 440)} palette={palette} showArrows={showArrows} ariaLabel={chartAria} testId="lab-chart" />
              ) : density ? (
                <DensityChart
                  view={density}
                  width={width}
                  labels={{ density: fill(strings.density, lang), discriminator: fill(strings.discriminator, lang), x: fill(strings.axisX, lang) }}
                  showArrows={showArrows}
                  showOptimal={showOptimal}
                  ariaLabel={chartAria}
                  testId="lab-chart"
                />
              ) : null}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClassOf[regime]}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill('hintNonSaturating' in regimeText && params.gLoss === 'nonsaturating' ? regimeText.hintNonSaturating : regimeText.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />

            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <LossChart
              series={series}
              totalSteps={runSteps}
              width={width}
              labels={{ x: fill(strings.axisStep, lang), lossD: fill(strings.lossDLine, lang), lossG: fill(strings.lossGLine, lang) }}
              ariaLabel={lossAria}
              testId="lab-loss-chart"
            />
          </div>

          <div className="lab-side-col">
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

            <h4 className="lab-subtitle">{fill(strings.settingsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="lr-g"
                label={fill(strings.lrG, lang)}
                value={params.lrG}
                min={LR_G_RANGE.min}
                max={LR_G_RANGE.max}
                scale="log"
                onChange={(lrG) => editLive({ lrG })}
              />
              <Slider
                id="lr-d"
                label={fill(strings.lrD, lang)}
                value={params.lrD}
                min={LR_D_RANGE.min}
                max={LR_D_RANGE.max}
                scale="log"
                onChange={(lrD) => editLive({ lrD })}
              />
              <Slider
                id="k-d"
                label={fill(strings.kD, lang)}
                value={params.kD}
                min={K_RANGE.min}
                max={K_RANGE.max}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(kD) => editLive({ kD: Math.round(kD) })}
              />
              <Slider
                id="seed"
                label={fill(strings.seed, lang)}
                value={params.seed}
                min={SEED_RANGE.min}
                max={SEED_RANGE.max}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(seed) => editRestart({ seed: Math.round(seed) })}
              />
              <Slider
                id="head-start"
                label={fill(strings.headStart, lang)}
                value={params.headStart}
                min={HEAD_START_RANGE.min}
                max={HEAD_START_RANGE.max}
                step={HEAD_START_RANGE.step}
                format={(v) => fill(strings.headStartValue, lang, { n: Math.round(v) })}
                onChange={(headStart) => editRestart({ headStart: Math.round(headStart) })}
              />
              <p className="gan-note">{fill(strings.restartNote, lang)}</p>

              <div className="gan-field" role="group" aria-label={fill(strings.lossGroup, lang)}>
                <p className="gan-field-title">{fill(strings.lossGroup, lang)}</p>
                <div className="gan-seg">
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.gLoss === 'nonsaturating'} onClick={() => editLive({ gLoss: 'nonsaturating' })} data-loss="nonsaturating">
                    {fill(strings.nonSaturating, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.gLoss === 'saturating'} onClick={() => editLive({ gLoss: 'saturating' })} data-loss="saturating">
                    {fill(strings.saturating, lang)}
                  </button>
                </div>
                <p className="gan-note" data-testid="gan-loss-formula">
                  {fill(strings.lossFormula[params.gLoss], lang)}
                </p>
              </div>

              <label className="gan-check">
                <input type="checkbox" checked={showArrows} onChange={(event) => setShowArrows(event.currentTarget.checked)} />
                {fill(strings.arrows, lang)}
              </label>
              {!twoD && (
                <label className="gan-check">
                  <input type="checkbox" checked={showOptimal} onChange={(event) => setShowOptimal(event.currentTarget.checked)} />
                  {fill(strings.optimal, lang)}
                </label>
              )}
            </div>

            <Legend lang={lang} items={legendItems} howToRead={fill(twoD ? strings.howToRead2d : strings.howToRead1d, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
