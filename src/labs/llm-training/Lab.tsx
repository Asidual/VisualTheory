import { useEffect, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import { useTex } from '../../components/lab-kit/tex';
import type { LabProps, ScenarioId } from '../types';
import {
  BETA_RANGE,
  DPO_STEPS,
  LOGC,
  LOGN,
  PROBLEMS,
  dpoLearningRate,
  humanCount,
  kl,
  maxLogN,
  prefRegime,
  runDpo,
  scalingState,
  totalVariation,
} from './model';
import PipelinePanel from './PipelinePanel';
import PreferenceView from './PreferenceView';
import { getScenario, scenarios, type LtParams } from './scenarios';
import { CurvesChart, PlaneChart } from './ScalingCharts';
import { fill, strings } from './strings';
import { withSub } from './sub';
import { css } from './styles';

const LAB_ID = 'llm-training';
const round2 = (v: number) => Math.round(v * 100) / 100;
const fixed = (v: number, digits: number) => v.toFixed(digits);

type Speed = 1 | 2 | 4;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the log-log chart of the fit.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<LtParams>(firstScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);

  const scenario = getScenario(scenarioId);
  const hard = scenarioId === 'hard';

  // The DPO run only exists in the alignment scenario.
  const problem = PROBLEMS[params.prompt];
  const run = useMemo(() => (full && hard ? runDpo(problem, params.beta) : null), [full, hard, problem, params.beta]);
  const [step, setStep] = useStepper(DPO_STEPS + 1, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= DPO_STEPS;

  // With reduced motion the run is shown at its final state instead of being animated.
  useEffect(() => {
    if (full && hard && prefersReducedMotion()) setStep(DPO_STEPS);
    // Mount only.
  }, []);

  const restart = () => {
    setPlaying(false);
    setStep(prefersReducedMotion() ? DPO_STEPS : 0);
  };

  const edit = (changes: Partial<LtParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
    if (changes.beta !== undefined || changes.prompt !== undefined) restart();
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
    restart();
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
    // The alignment prompts describe the end of the run.
    if (hard) {
      setPlaying(false);
      setStep(DPO_STEPS);
    }
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (prefersReducedMotion()) {
      setStep(DPO_STEPS);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  /* ---------- scaling state ---------- */
  const logC = params.logC;
  const logN = Math.min(params.logN, maxLogN(logC));
  const sc = scalingState(logC, logN);
  const cText = formatNumber(sc.C, 3);

  const curvesAria =
    fill(strings.curvesAria, lang, { c: cText, n: humanCount(sc.best.N), loss: fixed(sc.best.loss, 3) }) +
    (full ? fill(strings.curvesAriaChosen, lang, { m: humanCount(sc.N), d: humanCount(sc.D), chosen: fixed(sc.loss, 3) }) : '');
  const curvesLabels = {
    xAxis: fill(strings.curvesX, lang),
    yAxis: fill(strings.curvesY, lang),
    optimal: fill(strings.optimalShort, lang),
    floor: fill(strings.floor, lang),
  };

  const budgetSlider = (
    <Slider
      id="budget"
      label={fill(strings.budget, lang) + ' (FLOP)'}
      value={logC}
      min={LOGC.min}
      max={LOGC.max}
      step={LOGC.step}
      format={(v) => formatNumber(10 ** v, 3)}
      onChange={(v) => edit({ logC: round2(v) })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <CurvesChart logC={logC} labels={curvesLabels} ariaLabel={curvesAria} testId="lab-chart" />
        {budgetSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  /* ---------- preference state ---------- */
  const current = run ? run.steps[Math.min(step, DPO_STEPS)] : null;
  const started = step > 0;
  const tv = run && current ? totalVariation(current.pi, run.star) : 1;
  const prefState = prefRegime(step, tv);
  const klStarRef = run ? kl(run.star, run.ref) : 0;
  const starReward = run ? run.star.reduce((s, p, i) => s + p * run.rewards[i], 0) : 0;

  /* ---------- badge, readout, legend per scenario ---------- */
  let badgeClass: string;
  let badgeLabel: string;
  let badgeHint: string;
  if (!hard) {
    const text = strings.regimes.scaling[sc.regime];
    badgeClass = sc.regime === 'near' ? 'converged' : sc.regime === 'large' ? 'slow' : 'oscillating';
    badgeLabel = fill(text.label, lang);
    badgeHint = fill(text.hint, lang, { x: fixed(sc.excess, 3), t: formatNumber(sc.tokensPerParam, 3) });
  } else {
    const text = strings.regimes.preference[prefState];
    badgeClass = prefState === 'converged' ? 'converged' : 'slow';
    badgeLabel = fill(text.label, lang);
    badgeHint = fill(text.hint, lang, { tv: fixed(tv, 3) });
  }

  const dash = fill(strings.none, lang);
  const readoutItems = !hard
    ? [
        { label: String.raw`C\ [\mathrm{FLOP}]`, value: cText, testId: 'readout-c' },
        { label: String.raw`N`, value: humanCount(sc.N), testId: 'readout-n' },
        { label: String.raw`D=C/6N`, value: humanCount(sc.D), testId: 'readout-d' },
        { label: String.raw`D/N`, value: formatNumber(sc.tokensPerParam, 3), testId: 'readout-ratio' },
        { label: String.raw`\hat{\mathcal{L}}(N,D)`, value: fixed(sc.loss, 3), testId: 'readout-loss' },
        { label: String.raw`N^{\star}`, value: humanCount(sc.best.N), testId: 'readout-nstar' },
        { label: String.raw`D^{\star}`, value: humanCount(sc.best.D), testId: 'readout-dstar' },
        { label: String.raw`D^{\star}/N^{\star}`, value: formatNumber(sc.best.D / sc.best.N, 3), testId: 'readout-ratio-star' },
        { label: String.raw`\hat{\mathcal{L}}^{\star}`, value: fixed(sc.best.loss, 3), testId: 'readout-lstar' },
        { label: String.raw`\Delta\hat{\mathcal{L}}`, value: fixed(sc.excess, 3), testId: 'readout-excess' },
      ]
    : [
        { label: String.raw`k`, value: `${step} / ${DPO_STEPS}`, testId: 'readout-step' },
        { label: String.raw`\mathcal{L}_{\mathrm{DPO}}`, value: started && current ? fixed(current.loss, 4) : dash, testId: 'readout-dpo-loss' },
        {
          label: String.raw`D_{\mathrm{KL}}(\pi\,\|\,\pi_{\mathrm{ref}})`,
          value: started && current ? fixed(current.klRef, 3) : dash,
          testId: 'readout-kl',
        },
        { label: String.raw`D_{\mathrm{KL}}(\pi^{\star}\|\,\pi_{\mathrm{ref}})`, value: fixed(klStarRef, 3), testId: 'readout-kl-star' },
        { label: String.raw`\mathbb{E}_{\pi}[r]`, value: started && current ? fixed(current.expectedReward, 3) : dash, testId: 'readout-reward' },
        { label: String.raw`\mathbb{E}_{\pi^{\star}}[r]`, value: fixed(starReward, 3), testId: 'readout-reward-star' },
        { label: String.raw`\mathrm{TV}(\pi,\pi^{\star})`, value: started ? fixed(tv, 4) : dash, testId: 'readout-tv' },
      ];

  const legendItems = !hard
    ? scenarioId === 'easy'
      ? [
          { swatchClass: 'lk-swatch-line lt-swatch-curve', label: fill(strings.legendCurve, lang) },
          { swatchClass: 'lk-swatch-line lt-swatch-chosen', label: fill(strings.legendChosen, lang) },
          { swatchClass: 'lk-swatch-dashed lt-swatch-opt', label: fill(strings.legendEnvelope, lang) },
          { swatchClass: 'lt-swatch-dotted', label: fill(strings.legendFloor, lang) },
          { swatchClass: 'lt-swatch-dot', label: fill(strings.legendCursorDots, lang) },
        ]
      : [
          { swatchClass: 'lk-swatch-line lt-swatch-chosen', label: fill(strings.legendIso, lang) },
          { swatchClass: 'lt-swatch-dot', label: fill(strings.legendChosenDot, lang) },
          { swatchClass: 'lt-swatch-diamond', label: fill(strings.legendDiamond, lang) },
          { swatchClass: 'lk-swatch-line lt-swatch-opt', label: fill(strings.legendOptLine, lang) },
          { swatchClass: 'lk-swatch-dashed lt-swatch-curve', label: fill(strings.legendRule, lang) },
          { swatchClass: 'lt-swatch-fit', label: fill(strings.legendFit, lang) },
          { swatchClass: 'lt-swatch-run', label: fill(strings.legendRun, lang) },
        ]
    : [
        { swatchClass: 'lt-swatch-bar lk-bar-default', label: fill(strings.legendPi, lang) },
        { swatchClass: 'lt-swatch-star', label: fill(strings.legendStar, lang) },
        { swatchClass: 'lt-swatch-bar lt-bar-ref', label: fill(strings.legendRef, lang) },
        { swatchClass: 'lt-swatch-bar lt-bar-reward', label: fill(strings.legendImplicit, lang) },
        { swatchClass: 'lk-swatch-line lk-series-loss', label: fill(strings.legendKlRef, lang) },
        { swatchClass: 'lk-swatch-line lk-path', label: fill(strings.legendKlStar, lang) },
      ];
  legendItems.push(
    { swatchClass: 'lt-swatch-counted', label: fill(strings.stripLegendCounted, lang) },
    { swatchClass: 'lt-swatch-masked', label: fill(strings.stripLegendMasked, lang) },
  );

  const planeAria = fill(strings.planeAria, lang, {
    c: cText,
    m: humanCount(sc.N),
    d: humanCount(sc.D),
    chosen: fixed(sc.loss, 3),
    n: humanCount(sc.best.N),
    dd: humanCount(sc.best.D),
    best: fixed(sc.best.loss, 3),
  });

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-regime={hard ? prefState : sc.regime}
      className="lab lab-full"
    >
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{withSub(scenario.description[lang])}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            {scenarioId === 'easy' && (
              <>
                <h4 className="lab-subtitle">{fill(strings.curvesTitle, lang)}</h4>
                <CurvesChart logC={logC} chosenLogN={logN} labels={curvesLabels} ariaLabel={curvesAria} testId="lab-chart" />
                <p className="lt-note-text">{fill(strings.scalingNote, lang)}</p>
              </>
            )}
            {scenarioId === 'medium' && (
              <>
                <h4 className="lab-subtitle">{fill(strings.planeTitle, lang)}</h4>
                <PlaneChart
                  logC={logC}
                  chosenLogN={logN}
                  optimum={sc.best}
                  labels={{
                    xAxis: fill(strings.planeX, lang),
                    yAxis: fill(strings.planeY, lang),
                    fitRange: fill(strings.fitRange, lang),
                    rule: fill(strings.ruleLabel, lang),
                    optimal: fill(strings.optimalPair, lang),
                    chosen: fill(strings.chosenShort, lang),
                  }}
                  ariaLabel={planeAria}
                  testId="lab-chart"
                />
                <p className="lt-note-text">{fill(strings.runsSource, lang)}</p>
                <p className="lt-note-text">{fill(strings.scalingNote, lang)}</p>
              </>
            )}
            {hard && run && (
              <>
                <h4 className="lab-subtitle">{fill(strings.promptTitle, lang)}</h4>
                <div className="lt-radio" role="group" aria-label={fill(strings.promptTitle, lang)}>
                  {PROBLEMS.map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      className="lk-btn lk-btn-small"
                      aria-pressed={params.prompt === i}
                      data-prompt={i}
                      onClick={() => edit({ prompt: i })}
                    >
                      {p.prompt[lang]}
                    </button>
                  ))}
                </div>
                <StepControls
                  lang={lang}
                  playing={playing}
                  atEnd={atEnd}
                  step={step}
                  total={DPO_STEPS}
                  speed={speed}
                  onPlayPause={togglePlay}
                  onStep={() => {
                    setPlaying(false);
                    setStep(Math.min(step + 1, DPO_STEPS));
                  }}
                  onReset={() => {
                    setPlaying(false);
                    setStep(0);
                  }}
                  onSpeed={setSpeed}
                />
                <PreferenceView lang={lang} problem={problem} run={run} step={Math.min(step, DPO_STEPS)} beta={params.beta} />
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {!hard ? (
                <>
                  {budgetSlider}
                  <Slider
                    id="model-size"
                    label={fill(strings.modelSize, lang)}
                    value={logN}
                    min={LOGN.min}
                    max={maxLogN(logC)}
                    step={LOGN.step}
                    format={(v) => humanCount(10 ** v)}
                    onChange={(v) => edit({ logN: round2(v) })}
                  />
                </>
              ) : (
                <>
                  <Slider
                    id="beta"
                    label={fill(strings.beta, lang)}
                    value={params.beta}
                    min={BETA_RANGE.min}
                    max={BETA_RANGE.max}
                    scale="log"
                    onChange={(beta) => edit({ beta })}
                  />
                  <p className="lt-note-text">{fill(strings.stepSize, lang, { eta: fixed(dpoLearningRate(params.beta), 2) })}</p>
                </>
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{badgeLabel}</strong>
              <span>{badgeHint}</span>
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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead[scenarioId], lang)} />
          </div>
        </div>

        <PipelinePanel lang={lang} stage={stage} onStage={(k) => setStage(Math.max(0, Math.min(2, k)))} />
      </div>
    </div>
  );
}
