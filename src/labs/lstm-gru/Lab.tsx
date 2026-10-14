import { useCallback, useEffect, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import CellDiagram from './CellDiagram';
import SensitivityChart from './SensitivityChart';
import { useTicker } from './hooks';
import { BETA_RANGE, RNN_W_RANGE, T_RANGE, compute, cycleMark, lastFlagIndex, resizeSeq, type CellKind, type Mark } from './model';
import { getScenario, scenarios, type LgParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'lstm-gru';
/** Steps per second at speed 1: slow enough to read the valves. */
const RATE = 1.2;
const PREVIEW_RATE = 1.6;

type Speed = 1 | 2 | 4;

const badgeOf = { remembered: 'converged', fading: 'slow', forgotten: 'diverged', noflag: 'oscillating' } as const;

const GLYPH: Record<Mark, string> = { 0: '~', 1: '▲', [-1]: '▼' } as Record<Mark, string>;

function markName(mark: Mark, lang: LabProps['lang']): string {
  return fill(mark === 0 ? strings.markNoise : mark === 1 ? strings.markPlus : strings.markMinus, lang);
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  // The preview is always the easy scenario: one flag, a few noise steps, and a forget valve to play with.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<LgParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const result = useMemo(() => compute(params), [params]);
  const T = result.T;

  const [step, setStep] = useTicker(T, { playing, speed, rate: full ? RATE : PREVIEW_RATE, onEnd: () => setPlaying(false) });
  const atEnd = step >= T;

  // Autoplay the preview once; with reduced motion show the final state at once.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) setStep(T);
    else setPlaying(true);
    // Mount only: later changes of the run are handled by applyParams.
  }, []);

  /** Loads new parameters and restarts the run: animated, or straight to the final state with reduced motion. */
  const applyParams = useCallback(
    (next: LgParams, autoplay: boolean) => {
      setParams(next);
      if (prefersReducedMotion()) {
        setStep(next.seq.length);
        setPlaying(false);
      } else {
        setStep(0);
        setPlaying(autoplay);
      }
    },
    [setStep],
  );

  const edit = (changes: Partial<LgParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  /** Changing beta in the preview restarts the animation so that the effect is visible. */
  const editBeta = (beta: number) => {
    setAppliedPrompt(null);
    if (full) setParams({ ...params, beta });
    else applyParams({ ...params, beta }, true);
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
  const toggleMark = (index: number) => {
    const seq = params.seq.slice();
    seq[index] = cycleMark(seq[index]);
    edit({ seq });
  };

  const lstmState = step >= 1 ? result.lstm[step - 1] : null;
  const gruState = step >= 1 ? result.gru[step - 1] : null;

  const betaSlider = (
    <Slider
      id="beta"
      label={fill(strings.beta, lang)}
      value={params.beta}
      min={BETA_RANGE.min}
      max={BETA_RANGE.max}
      step={0.5}
      format={(v) => v.toFixed(1)}
      onChange={editBeta}
    />
  );

  const diagram = (
    <CellDiagram cell={params.cell} lang={lang} step={step} T={T} lstm={lstmState} gru={gruState} testId="lab-chart" />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        {diagram}
        {betaSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const flagIndex = lastFlagIndex(params.seq);
  const outcomeText = strings.outcome[result.outcome];
  const sensCell = params.cell === 'lstm' ? result.sens.lstm : result.sens.gru;
  const gCell = sensCell[T - 1];
  const gRnn = result.sens.rnn[T - 1];

  const chartAria = fill(strings.chartAria, lang, {
    T,
    rnn: formatNumber(gRnn, 2),
    lstm: formatNumber(result.sens.lstm[T - 1], 2),
    gru: formatNumber(result.sens.gru[T - 1], 2),
  });

  const dash = '–';
  const gates =
    params.cell === 'lstm'
      ? [
          { label: String.raw`f_t`, value: lstmState ? formatNumber(lstmState.f) : dash, testId: 'readout-f' },
          { label: String.raw`i_t`, value: lstmState ? formatNumber(lstmState.i) : dash, testId: 'readout-i' },
          { label: String.raw`o_t`, value: lstmState ? formatNumber(lstmState.o) : dash, testId: 'readout-o' },
          { label: String.raw`\tilde{c}_t`, value: lstmState ? formatNumber(lstmState.candidate) : dash, testId: 'readout-candidate' },
          { label: String.raw`c_t`, value: formatNumber(lstmState?.c ?? 0), testId: 'readout-c' },
          { label: String.raw`h_t`, value: formatNumber(lstmState?.h ?? 0), testId: 'readout-h' },
        ]
      : [
          { label: String.raw`z_t`, value: gruState ? formatNumber(gruState.z) : dash, testId: 'readout-z' },
          { label: String.raw`r_t`, value: gruState ? formatNumber(gruState.r) : dash, testId: 'readout-r' },
          { label: String.raw`\tilde{h}_t`, value: gruState ? formatNumber(gruState.candidate) : dash, testId: 'readout-candidate' },
          { label: String.raw`h_t`, value: formatNumber(gruState?.h ?? 0), testId: 'readout-h' },
        ];

  const statusHint = fill(outcomeText.hint, lang, {
    d: formatNumber(2 * (result.influence ?? 0), 2),
    n: flagIndex >= 0 ? T - 1 - flagIndex : T - 1,
    out: formatNumber(result.output, 2),
  });

  const legendItems = [
    { swatchClass: 'lg-sw-valve', label: fill(strings.legendValve, lang) },
    { swatchClass: 'lg-sw-pipe', label: fill(strings.legendPipe, lang) },
    { swatchClass: 'lg-sw-rnn', label: fill(strings.legendRnn, lang) },
    { swatchClass: 'lg-sw-lstm', label: fill(strings.legendLstm, lang) },
    { swatchClass: 'lg-sw-gru', label: fill(strings.legendGru, lang) },
  ];

  const cellButtons: { id: CellKind; label: string }[] = [
    { id: 'lstm', label: fill(strings.cellLstm, lang) },
    { id: 'gru', label: fill(strings.cellGru, lang) },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={result.outcome}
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
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <div className="lg-field">
              <p className="lg-segment-label" id="lg-cell-label">
                {fill(strings.cellGroup, lang)}
              </p>
              <div className="lab-toolbar" role="group" aria-labelledby="lg-cell-label">
                {cellButtons.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.cell === b.id}
                    data-cell={b.id}
                    onClick={() => edit({ cell: b.id })}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <h4 className="lab-subtitle">{fill(strings.diagramTitle, lang)}</h4>
            {diagram}
            <p className="lg-caption" data-testid="lab-input-caption">
              {lstmState || gruState
                ? fill(strings.inputCaption, lang, {
                    v: formatNumber(result.inputs[step - 1].v, 2),
                    s: result.inputs[step - 1].s,
                    a: result.inputs[step - 1].a,
                  })
                : fill(strings.inputCaptionStart, lang)}
            </p>

            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={T}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, T));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />

            <h4 className="lab-subtitle">{fill(strings.sequenceTitle, lang)}</h4>
            <div className="lg-strip" role="group" aria-label={fill(strings.sequenceRegion, lang)} data-testid="lab-sequence">
              {params.seq.map((mark, index) => {
                const last = index === T - 1;
                const kind = last ? fill(strings.markAsk, lang) : markName(mark, lang);
                return (
                  <button
                    key={index}
                    type="button"
                    className="lg-step"
                    data-mark={last ? 'ask' : mark}
                    disabled={last}
                    aria-current={step === index + 1 ? 'step' : undefined}
                    aria-label={fill(last ? strings.stepAriaLast : strings.stepAria, lang, { t: index + 1, kind })}
                    onClick={() => toggleMark(index)}
                  >
                    <span>{index + 1}</span>
                    <span className="lg-step-glyph" aria-hidden="true">
                      {last ? '?' : GLYPH[mark]}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="lg-note">{fill(strings.sequenceHint, lang)}</p>

            <h4 className="lab-subtitle">{fill(strings.chartTitle, lang)}</h4>
            <SensitivityChart sens={result.sens} step={step} lang={lang} ariaLabel={chartAria} testId="lab-sensitivity-chart" />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {betaSlider}
              <Slider
                id="length"
                label={fill(strings.length, lang)}
                value={T}
                min={T_RANGE.min}
                max={T_RANGE.max}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(n) => edit({ seq: resizeSeq(params.seq, Math.round(n)) })}
              />
              <Slider
                id="rnn-w"
                label={fill(strings.rnnW, lang)}
                value={params.rnnW}
                min={RNN_W_RANGE.min}
                max={RNN_W_RANGE.max}
                step={0.05}
                format={(v) => v.toFixed(2)}
                onChange={(rnnW) => edit({ rnnW })}
              />
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeOf[result.outcome]}`} role="status">
              <strong>{fill(outcomeText.label, lang)}</strong>
              <span>{statusHint}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 't', value: `${step} / ${T}`, testId: 'readout-step' },
                ...gates,
                { label: String.raw`g_T`, value: formatNumber(gCell, 3), testId: 'readout-g' },
                { label: String.raw`g_T^{\text{RNN}}`, value: formatNumber(gRnn, 3), testId: 'readout-g-rnn' },
                { label: String.raw`\Delta h_T`, value: result.influence === null ? dash : formatNumber(result.influence, 3), testId: 'readout-influence' },
              ]}
            />
            <p className="lg-note">{fill(strings.readoutNote, lang)}</p>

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
