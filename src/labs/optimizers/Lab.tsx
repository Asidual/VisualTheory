import { useCallback, useEffect, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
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
import {
  TOLERANCE,
  gapAt,
  optimizerIds,
  pointAt,
  runRace,
  standing,
  surfaces,
  type OptimizerId,
  type Vec2,
} from './model';
import RacePlot, { RacerIcon } from './RacePlot';
import {
  BETA1_RANGE,
  BETA2_RANGE,
  BETA_RANGE,
  LR_ADAPTIVE_RANGE,
  LR_RANGE,
  getScenario,
  scenarios,
  type RaceParams,
} from './scenarios';
import { fill, lossLabel, optimizerNames, strings } from './strings';
import './optimizers.css';

const LAB_ID = 'optimizers';
const round2 = (v: number) => Math.round(v * 100) / 100;
const formula = (tex: string) => renderTex(`f(x,y)=${tex}`, { throwOnError: false });
/** The log chart shows gaps between these values; anything beyond is drawn at the edge. */
const GAP_FLOOR = 1e-9;
const GAP_CEILING = 1e6;

type Speed = 1 | 2 | 4;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the elongated valley: the simplest place to see what inertia does.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<RaceParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(full ? 2 : 4);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const surface = surfaces[params.surface];
  const { start, steps, lr, lrAdaptive, beta, beta1, beta2 } = params;
  const race = useMemo(
    () => runRace(surface, start, { lr, lrAdaptive, beta, beta1, beta2 }, steps),
    [surface, start, steps, lr, lrAdaptive, beta, beta1, beta2],
  );

  const [step, setStep] = useStepper(steps + 1, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= steps;

  // Autoplay the preview once; with reduced motion show the final state at once.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) setStep(steps);
    else setPlaying(true);
    // Mount only: later changes are handled by applyParams.
  }, []);

  /** Loads new parameters and restarts the race: animated, or straight to the final state with reduced motion. */
  const applyParams = useCallback(
    (next: RaceParams, autoplay: boolean) => {
      setParams(next);
      if (prefersReducedMotion()) {
        setStep(next.steps);
        setPlaying(false);
      } else {
        setStep(0);
        setPlaying(autoplay);
      }
    },
    [setStep],
  );

  const edit = (changes: Partial<RaceParams>) => {
    setAppliedPrompt(null);
    applyParams({ ...params, ...changes }, true);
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

  const enabled = optimizerIds.filter((id) => params.enabled.includes(id));
  const toggleRacer = (id: OptimizerId) => {
    const next = enabled.includes(id) ? enabled.filter((o) => o !== id) : optimizerIds.filter((o) => o === id || enabled.includes(o));
    if (next.length > 0) setParams({ ...params, enabled: next });
  };

  const racers = enabled.map((id) => ({ id, points: race[id].points.slice(0, step + 1) }));
  const positions = enabled.map((id) => `${optimizerNames[id]} ${formatVec(pointAt(race[id], step))}`).join('; ');
  const contourAria = fill(strings.contourAria, lang, {
    f: surface.plain,
    k: step,
    positions,
  });
  const onPick = (x: number, y: number) => edit({ start: [round2(x), round2(y)] as Vec2 });

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <RacePlot
          surface={surface}
          racers={racers}
          start={start}
          ariaLabel={contourAria}
          startLabel={fill(strings.legendStart, lang)}
          minLabel={fill(strings.legendMin, lang)}
          saddleLabel={fill(strings.legendSaddle, lang)}
          testId="lab-chart"
        />
        <Slider
          id="beta"
          label={fill(strings.previewBeta, lang)}
          value={beta}
          min={BETA_RANGE.min}
          max={BETA_RANGE.max}
          step={BETA_RANGE.step}
          format={(v) => v.toFixed(2)}
          onChange={(value) => edit({ beta: value })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab ----
  const standings = standing(race, enabled, step, steps);
  const arrived = enabled
    .map((id) => ({ id, at: race[id].reachedAt }))
    .filter((r): r is { id: OptimizerId; at: number } => r.at !== null && r.at <= step)
    .sort((a, b) => a.at - b.at);
  const divergedNow = enabled.filter((id) => {
    const d = race[id].divergedAt;
    return d !== null && d <= step;
  });
  const names = (ids: readonly OptimizerId[]) => ids.map((id) => optimizerNames[id]).join(', ');
  const details = [
    standings.kind === 'racing'
      ? fill(strings.racingHint, lang)
      : standings.kind === 'nobody'
        ? fill(strings.nobodyHint, lang, { n: steps })
        : fill(strings.arrivals, lang, { list: arrived.map((r) => `${optimizerNames[r.id]} ${r.at}`).join(' · ') }),
    divergedNow.length > 0 ? fill(strings.diverged, lang, { names: names(divergedNow) }) + '.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const statusTitle =
    standings.kind === 'racing'
      ? fill(strings.racing, lang)
      : standings.kind === 'nobody'
        ? fill(strings.nobody, lang)
        : fill(standings.ids.length > 1 ? strings.firstTie : strings.firstOne, lang, {
            names: names(standings.ids),
            k: standings.step,
          });
  const badge = standings.kind === 'winner' ? 'converged' : standings.kind === 'nobody' ? 'diverged' : 'slow';

  const finishSeries = {
    points: Array.from({ length: steps + 1 }, (_, k) => [k, TOLERANCE] as const),
    className: 'lab-opt lab-opt-finish',
    label: fill(strings.finishLine, lang),
  };
  const lossSeries = enabled.map((id) => ({
    points: race[id].gaps.map((gap, k) => [k, Math.min(GAP_CEILING, Math.max(GAP_FLOOR, gap))] as const),
    className: `lab-opt lab-opt-${id}`,
    label: optimizerNames[id],
  }));

  const legendItems = [
    ...optimizerIds.map((id) => ({ swatchClass: `lab-opt-sw lab-opt-sw-${id}`, label: optimizerNames[id] })),
    { swatchClass: 'lab-opt-sw lab-opt-sw-finish', label: fill(strings.legendFinish, lang) },
    { swatchClass: 'lk-swatch-start', label: fill(strings.legendStart, lang) },
    { swatchClass: 'lk-swatch-min', label: fill(strings.legendMin, lang) },
    ...(surface.saddle ? [{ swatchClass: 'lk-swatch-saddle', label: fill(strings.legendSaddle, lang) }] : []),
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-standing={standings.kind} className="lab lab-full">
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: formula(surface.tex) }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <RacePlot
              surface={surface}
              racers={racers}
              start={start}
              onPick={onPick}
              ariaLabel={contourAria}
              startLabel={fill(strings.legendStart, lang)}
              minLabel={fill(strings.legendMin, lang)}
              saddleLabel={fill(strings.legendSaddle, lang)}
              testId="lab-chart"
            />
            <p className="lab-hint">{fill(strings.pickHint, lang)}</p>

            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={steps}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, steps));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />

            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <Plot2D
              series={[finishSeries, ...lossSeries]}
              xLabel={fill(strings.lossAxisX, lang)}
              yLabel={fill(strings.lossAxisY, lang)}
              yScale="log"
              cursorX={step}
              ariaLabel={fill(strings.lossAria, lang)}
              testId="lab-loss-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="lr"
                label={fill(strings.lr, lang)}
                value={lr}
                min={LR_RANGE.min}
                max={LR_RANGE.max}
                scale="log"
                onChange={(value) => edit({ lr: value })}
              />
              <Slider
                id="beta"
                label={fill(strings.beta, lang)}
                value={beta}
                min={BETA_RANGE.min}
                max={BETA_RANGE.max}
                step={BETA_RANGE.step}
                format={(v) => v.toFixed(2)}
                onChange={(value) => edit({ beta: value })}
              />
              <Slider
                id="lr-adaptive"
                label={fill(strings.lrAdaptive, lang)}
                value={lrAdaptive}
                min={LR_ADAPTIVE_RANGE.min}
                max={LR_ADAPTIVE_RANGE.max}
                scale="log"
                onChange={(value) => edit({ lrAdaptive: value })}
              />
              <Slider
                id="beta1"
                label={fill(strings.beta1, lang)}
                value={beta1}
                min={BETA1_RANGE.min}
                max={BETA1_RANGE.max}
                step={BETA1_RANGE.step}
                format={(v) => v.toFixed(2)}
                onChange={(value) => edit({ beta1: value })}
              />
              <Slider
                id="beta2"
                label={fill(strings.beta2, lang)}
                value={beta2}
                min={BETA2_RANGE.min}
                max={BETA2_RANGE.max}
                step={BETA2_RANGE.step}
                format={(v) => v.toFixed(3)}
                onChange={(value) => edit({ beta2: value })}
              />
            </div>
            <p className="lab-opt-note">{fill(strings.lrNote, lang)}</p>

            <h4 className="lab-subtitle">{fill(strings.startTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="start-x"
                label={fill(strings.startX, lang)}
                value={start[0]}
                min={surface.domain.x[0]}
                max={surface.domain.x[1]}
                step={0.01}
                onChange={(x) => edit({ start: [x, start[1]] })}
              />
              <Slider
                id="start-y"
                label={fill(strings.startY, lang)}
                value={start[1]}
                min={surface.domain.y[0]}
                max={surface.domain.y[1]}
                step={0.01}
                onChange={(y) => edit({ start: [start[0], y] })}
              />
            </div>

            <h4 className="lab-subtitle">{fill(strings.racersTitle, lang)}</h4>
            <div className="lab-opt-toggles" role="group" aria-label={fill(strings.racersTitle, lang)}>
              {optimizerIds.map((id) => {
                const checked = enabled.includes(id);
                return (
                  <label key={id} className="lab-opt-toggle">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={checked && enabled.length === 1}
                      onChange={() => toggleRacer(id)}
                    />
                    <RacerIcon id={id} />
                    <span>{optimizerNames[id]}</span>
                  </label>
                );
              })}
            </div>

            <h4 className="lab-subtitle">{fill(strings.statusTitle, lang)}</h4>
            <div data-testid="lab-status" className={`lk-badge lk-badge-${badge}`} role="status">
              <strong>{statusTitle}</strong>
              <span>{details}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                ...enabled.map((id) => {
                  const t = race[id];
                  const gap = gapAt(t, step);
                  const mark =
                    t.divergedAt !== null && step >= t.divergedAt ? ' ✕' : t.reachedAt !== null && step >= t.reachedAt ? ' ✓' : '';
                  return {
                    label: lossLabel(id),
                    value: `${formatNumber(gap + surface.fMin)}${mark}`,
                    testId: `readout-loss-${id}`,
                  };
                }),
                { label: 'k', value: String(step), testId: 'readout-step' },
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
