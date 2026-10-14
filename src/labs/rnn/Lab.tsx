import { useEffect, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import InfluenceChart from './InfluenceChart';
import Timeline from './Timeline';
import WeightsPanel from './WeightsPanel';
import {
  CLIP_RANGE,
  HIDDEN,
  LENGTH_RANGE,
  SCALE_RANGE,
  SEED,
  bitsToText,
  compute,
  parseBits,
  vecNorm,
} from './model';
import {
  alternatingBits,
  exampleBits,
  getScenario,
  previewParams,
  pulseBits,
  resizeBits,
  scenarios,
  type RnnParams,
} from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useTimeStepper } from './useTimeStepper';

const LAB_ID = 'rnn';

type Speed = 1 | 2 | 4;

const dash = '—';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<RnnParams>(full ? firstScenario.params : previewParams);
  const [text, setText] = useState(bitsToText(params.bits));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(full ? 1 : 2);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const result = useMemo(() => compute(params), [params]);
  const last = result.steps;

  // The first view is complete (the whole sequence unrolled); stepping starts from "Reset" or "Play".
  const [step, setStep] = useTimeStepper(last, last, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= last;

  // Autoplay the preview once; with reduced motion the whole sequence stays drawn.
  useEffect(() => {
    if (full || prefersReducedMotion()) return;
    setStep(0);
    setPlaying(true);
    // Mount only.
  }, []);

  /** Loads new parameters. The view follows the end of the sequence if it was there (or when `toEnd`). */
  const commit = (next: RnnParams, options: { toEnd?: boolean; keepText?: boolean } = {}) => {
    const nextLast = next.bits.length;
    setParams(next);
    if (!options.keepText) setText(bitsToText(next.bits));
    setAppliedPrompt(null);
    if (options.toEnd || atEnd || !full) {
      setPlaying(false);
      setStep(nextLast);
    } else {
      setStep(Math.min(step, nextLast));
    }
  };

  const edit = (changes: Partial<RnnParams>) => commit({ ...params, ...changes });

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    commit(getScenario(id).params, { toEnd: true });
  };

  const tryPrompt = (index: number) => {
    commit({ ...scenario.params, ...scenario.prompts[index].apply }, { toEnd: true });
    setAppliedPrompt(index);
  };

  const onType = (raw: string) => {
    setText(raw);
    const bits = parseBits(raw);
    if (bits.length >= LENGTH_RANGE.min) commit({ ...params, bits }, { keepText: true });
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  const t = step;
  const hNorm = vecNorm(result.h[t]);
  const timelineAria =
    t === 0
      ? fill(strings.timelineAria0, lang, { T: last, rho: formatNumber(result.rho, 2) })
      : fill(strings.timelineAria, lang, {
          T: last,
          rho: formatNumber(result.rho, 2),
          t,
          x: params.bits[t - 1],
          hn: formatNumber(hNorm, 2),
          y: formatNumber(result.y[t - 1], 2),
        });

  const timeline = (
    <Timeline h={result.h} y={result.y} bits={params.bits} step={t} labels={{ time: fill(strings.timeAxis, lang) }} ariaLabel={timelineAria} testId="lab-chart" />
  );

  const rhoSlider = (
    <Slider
      id="rho"
      label={fill(strings.rho, lang)}
      value={params.rho}
      min={SCALE_RANGE.min}
      max={SCALE_RANGE.max}
      scale="log"
      format={(v) => v.toFixed(2)}
      onChange={(rho) => edit({ rho })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        {timeline}
        {rhoSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const regimeText = strings.regime[result.regime];
  const badgeClass = result.regime === 'stable' ? 'converged' : result.regime === 'vanishing' ? 'slow' : 'diverged';
  const legendItems = [
    { swatchClass: 'rnn-swatch-pos', label: fill(strings.legendPos, lang) },
    { swatchClass: 'rnn-swatch-neg', label: fill(strings.legendNeg, lang) },
    { swatchClass: 'rnn-swatch-zero', label: fill(strings.legendZero, lang) },
    { swatchClass: 'rnn-swatch-bit', label: fill(strings.legendBit, lang) },
    { swatchClass: 'rnn-swatch-arrow', label: fill(strings.legendArrow, lang) },
    { swatchClass: 'rnn-swatch-influence', label: fill(strings.legendInfluence, lang) },
    { swatchClass: 'rnn-swatch-flip', label: fill(strings.legendFlip, lang) },
    { swatchClass: 'rnn-swatch-bound', label: fill(strings.legendBound, lang) },
  ];
  const clipNote = !params.clip
    ? null
    : result.clipped
      ? fill(strings.clippedNote, lang, {
          f: formatNumber(result.factor, 2),
          before: formatNumber(result.gradNorm, 3),
          after: formatNumber(result.gradNormClipped, 3),
        })
      : fill(strings.clipIdleNote, lang, { total: formatNumber(result.gradNorm, 3) });
  const shortSequence = parseBits(text).length < LENGTH_RANGE.min;
  const at = (values: readonly number[]) => (t >= 1 ? formatNumber(values[t - 1]) : dash);

  const influenceAria = fill(strings.influenceAria, lang, {
    rho: formatNumber(result.rho, 2),
    last: formatNumber(result.ratio, 2),
    T: last,
    flip: formatNumber(result.flip[last - 1], 2),
    bound: formatNumber(result.boundRatio, 2),
  });

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={result.regime} className="lab lab-full">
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
            <h4 className="lab-subtitle">{fill(strings.unrolledTitle, lang)}</h4>
            {timeline}
            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={last}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, last));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />
            {t === 0 && <p className="rnn-note">{fill(strings.stepZero, lang)}</p>}

            <h4 className="lab-subtitle">{fill(strings.weightsTitle, lang)}</h4>
            <WeightsPanel
              rho={result.rho}
              ariaLabels={{
                hh: fill(strings.weightsAriaHh, lang),
                xh: fill(strings.weightsAriaXh, lang),
                b: fill(strings.weightsAriaB, lang),
              }}
              note={fill(strings.weightsNote, lang)}
            />

            <h4 className="lab-subtitle">{fill(strings.influenceTitle, lang)}</h4>
            <InfluenceChart
              influence={result.influence}
              flip={result.flip}
              bound={result.bound}
              step={t}
              xLabel={fill(strings.influenceX, lang)}
              yLabel={fill(strings.influenceY, lang)}
              ariaLabel={influenceAria}
              testId="lab-influence-chart"
            />
            <p className="rnn-note">{fill(strings.fixedWeights, lang, { seed: SEED, n: HIDDEN })}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {rhoSlider}
              <Slider
                id="length"
                label={fill(strings.length, lang)}
                value={last}
                min={LENGTH_RANGE.min}
                max={LENGTH_RANGE.max}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(length) => edit({ bits: resizeBits(params.bits, Math.round(length)) })}
              />
              <div className="rnn-field">
                <label className="rnn-segment-label" htmlFor="rnn-sequence">
                  {fill(strings.sequence, lang)}
                </label>
                <input
                  id="rnn-sequence"
                  className="rnn-text-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  spellCheck={false}
                  value={text}
                  aria-invalid={shortSequence}
                  aria-describedby="rnn-sequence-help"
                  onChange={(event) => onType(event.currentTarget.value)}
                />
                <p id="rnn-sequence-help" className={shortSequence ? 'rnn-text-error' : 'rnn-note'}>
                  {fill(shortSequence ? strings.sequenceTooShort : strings.sequenceHint, lang)}
                </p>
              </div>
              <div className="rnn-field">
                <p className="rnn-segment-label" id="rnn-presets-label">
                  {fill(strings.presets, lang)}
                </p>
                <div className="lab-toolbar rnn-presets" role="group" aria-labelledby="rnn-presets-label">
                  <button type="button" className="lk-btn lk-btn-small" data-preset="pulse" onClick={() => edit({ bits: pulseBits(last) })}>
                    {fill(strings.presetPulse, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" data-preset="alternating" onClick={() => edit({ bits: alternatingBits(last) })}>
                    {fill(strings.presetAlternating, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" data-preset="example" onClick={() => edit({ bits: exampleBits(last) })}>
                    {fill(strings.presetExample, lang)}
                  </button>
                </div>
              </div>
              <div className="rnn-field">
                <p className="rnn-segment-label" id="rnn-clip-label">
                  {fill(strings.clipping, lang)}
                </p>
                <div className="lab-toolbar" role="group" aria-labelledby="rnn-clip-label">
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={!params.clip} data-clip="off" onClick={() => edit({ clip: false })}>
                    {fill(strings.clipOff, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.clip} data-clip="on" onClick={() => edit({ clip: true })}>
                    {fill(strings.clipOn, lang)}
                  </button>
                </div>
              </div>
              {params.clip && (
                <Slider
                  id="threshold"
                  label={fill(strings.threshold, lang)}
                  value={params.threshold}
                  min={CLIP_RANGE.min}
                  max={CLIP_RANGE.max}
                  scale="log"
                  onChange={(threshold) => edit({ threshold })}
                />
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang, { n: last, r: formatNumber(result.ratio, 2) })}</span>
            </div>
            {clipNote && <p className="rnn-clip-line">{clipNote}</p>}

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 't', value: `${t} / ${last}`, testId: 'readout-step' },
                { label: String.raw`x_t`, value: t >= 1 ? String(params.bits[t - 1]) : dash, testId: 'readout-x' },
                { label: String.raw`y_t`, value: at(result.y), testId: 'readout-y' },
                { label: String.raw`\|\mathbf{h}_t\|`, value: formatNumber(hNorm), testId: 'readout-h' },
                { label: String.raw`\|\mathbf{P}_t\|`, value: at(result.influence), testId: 'readout-influence' },
                { label: String.raw`\|\Delta\mathbf{h}_t\|`, value: at(result.flip), testId: 'readout-flip' },
                { label: String.raw`\rho^{\,t-1}`, value: at(result.bound), testId: 'readout-bound' },
                { label: String.raw`\|\mathbf{g}\|`, value: formatNumber(result.gradNorm), testId: 'readout-grad' },
                { label: String.raw`\|\mathbf{g}\|_{\text{clip}}`, value: formatNumber(result.gradNormClipped), testId: 'readout-grad-clip' },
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
