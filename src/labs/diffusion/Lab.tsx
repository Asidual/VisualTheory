import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { useStepper } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import CloudChart, { DOMAIN, type Trail } from './CloudChart';
import {
  GOOD_RADIUS,
  HIGHLIGHTS,
  POINTS,
  STEP_CHOICES,
  T,
  forwardCloud,
  forwardNumbers,
  getSchedule,
  makeCloud,
  presetIds,
  presets,
  quality,
  qualityLevel,
  runSampler,
  scoreAt,
  timestepAt,
  type PresetId,
  type Sampler,
  type ScheduleKind,
} from './model';
import ScheduleChart from './ScheduleChart';
import { T_RANGE, getScenario, scenarios, type DiffusionParams, type View } from './scenarios';
import { fill, presetLabel, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

const LAB_ID = 'diffusion';
const PREVIEW_T = 300;
/** With DDPM only the last steps of each numbered trajectory are drawn. */
const DDPM_TRAIL_STEPS = 12;
const pct = (share: number) => `${Math.round(share * 100)}%`;

type Speed = 1 | 2 | 4;

interface SegmentedProps<V extends string> {
  group: string;
  label: string;
  value: V;
  options: { value: V; label: string }[];
  onChange(value: V): void;
}

/** A labeled segmented control (adjacent small buttons share their borders in lab.css). */
function Segmented<V extends string>({ group, label, value, options, onChange }: SegmentedProps<V>) {
  const labelId = `${useId()}-${group}`;
  return (
    <div className="df-group" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="df-group-label">
        {label}
      </span>
      <div className="df-seg">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="lk-btn lk-btn-small"
            aria-pressed={value === option.value}
            data-testid={`df-${group}-${option.value}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Steps of the reverse run that matches a progress fraction 0..1. */
const stepFor = (progress: number, steps: number) => Math.round(Math.min(1, Math.max(0, progress)) * steps);

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<DiffusionParams>(full ? firstScenario.params : { ...firstScenario.params, t: PREVIEW_T });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const { ref: boxRef, width } = useMeasuredWidth<HTMLDivElement>(340, 240, 560);

  const scenario = getScenario(scenarioId);
  const preset = presets[params.preset];
  const steps = STEP_CHOICES[params.stepsIndex];
  const reverse = full && params.view === 'reverse';
  const schedule = useMemo(() => getSchedule(params.schedule), [params.schedule]);
  const cloud = useMemo(() => makeCloud(preset), [preset]);
  const run = useMemo(
    () => (reverse ? runSampler({ preset, schedule: params.schedule, steps, sampler: params.sampler }) : null),
    [reverse, preset, params.schedule, steps, params.sampler],
  );

  const [step, setStep] = useStepper(steps + 1, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= steps;

  // Reverse scenarios open at their own point of the run (the server render shows step 0).
  useEffect(() => {
    if (full && params.view === 'reverse') setStep(stepFor(params.progress, steps));
    // Mount only.
  }, []);

  /** Loads new parameters; the reverse run is shown at the given fraction of its length. */
  const load = useCallback(
    (next: DiffusionParams, progress: number) => {
      setParams(next);
      setPlaying(false);
      setStep(stepFor(progress, STEP_CHOICES[next.stepsIndex]));
    },
    [setStep],
  );

  const edit = (changes: Partial<DiffusionParams>) => {
    setAppliedPrompt(null);
    const next = { ...params, ...changes };
    // Switching to the reverse view starts from the noise the forward view ended in; other edits keep the relative position.
    const progress = changes.view === 'reverse' ? 0 : steps > 0 ? step / steps : 0;
    load(next, progress);
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    const next = getScenario(id).params;
    load(next, next.progress);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    const next = { ...scenario.params, ...scenario.prompts[index].apply };
    load(next, next.progress);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  // ---- What is on the chart ----------------------------------------------------------------------------------
  const forward = !reverse;
  const tNow = forward ? params.t : timestepAt(step, steps);
  const abar = schedule.ab[Math.min(T, Math.max(0, tNow))];

  const points = useMemo(
    () => (run ? run.states[Math.min(step, run.states.length - 1)] : forwardCloud(cloud, schedule.ab[Math.min(T, Math.max(0, params.t))])),
    [run, step, cloud, schedule, params.t],
  );

  const trails = useMemo<Trail[]>(() => {
    const out: Trail[] = [];
    for (let h = 0; h < HIGHLIGHTS; h++) {
      if (run) {
        const last = Math.min(step, run.states.length - 1);
        // DDPM adds fresh noise at every step: the whole zig-zag path would hide the cloud, so only its tail is drawn
        const first = params.sampler === 'ddpm' ? Math.max(0, last - DDPM_TRAIL_STEPS) : 0;
        const flat = new Float64Array(2 * (last - first + 1));
        for (let k = first; k <= last; k++) {
          flat[2 * (k - first)] = run.states[k][2 * h];
          flat[2 * (k - first) + 1] = run.states[k][2 * h + 1];
        }
        out.push({ points: flat });
      } else {
        const segments = Math.max(1, Math.min(60, params.t));
        const flat = new Float64Array(2 * (segments + 1));
        for (let j = 0; j <= segments; j++) {
          const a = schedule.ab[Math.round((params.t * j) / segments)];
          flat[2 * j] = Math.sqrt(a) * cloud.data[2 * h] + Math.sqrt(1 - a) * cloud.eps[2 * h];
          flat[2 * j + 1] = Math.sqrt(a) * cloud.data[2 * h + 1] + Math.sqrt(1 - a) * cloud.eps[2 * h + 1];
        }
        out.push({ points: flat });
      }
    }
    return out;
  }, [run, step, cloud, schedule, params.t, params.sampler]);

  // Score arrows: fewer on narrow screens, so each arrow stays readable.
  const arrows = useMemo(() => {
    if (!params.showScore) return new Float64Array(0);
    const n = Math.max(5, Math.min(10, Math.floor(width / 48)));
    const cell = (2 * DOMAIN) / n;
    const out = new Float64Array(4 * n * n);
    let count = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const cx = -DOMAIN + (i + 0.5) * cell;
        const cy = -DOMAIN + (j + 0.5) * cell;
        const [sx, sy] = scoreAt([cx, cy], tNow, schedule, preset);
        const magnitude = Math.hypot(sx, sy);
        if (!(magnitude > 0) || !Number.isFinite(magnitude)) continue;
        const length = cell * 0.8 * (1 - Math.exp(-magnitude / 1.5));
        const ux = sx / magnitude;
        const uy = sy / magnitude;
        out[4 * count] = cx - (ux * length) / 2;
        out[4 * count + 1] = cy - (uy * length) / 2;
        out[4 * count + 2] = ux * length;
        out[4 * count + 3] = uy * length;
        count += 1;
      }
    }
    return out.subarray(0, 4 * count);
  }, [params.showScore, width, tNow, schedule, preset]);

  const current = useMemo(() => (run ? quality(run.states[Math.min(step, run.states.length - 1)], preset) : null), [run, step, preset]);
  const final = useMemo(() => (run ? quality(run.states[run.states.length - 1], preset) : null), [run, preset]);
  const level = final ? qualityLevel(final.share) : null;
  const numbers = forwardNumbers(params.schedule, params.t);
  const point1 = formatVec([points[0], points[1]]);
  const scheduleName = fill(strings.scheduleName[params.schedule], lang);
  const samplerName = params.sampler === 'ddpm' ? 'DDPM' : 'DDIM';

  const cloudAria = reverse
    ? fill(strings.cloudAriaReverse, lang, {
        sampler: samplerName,
        steps,
        k: step,
        t: tNow,
        share: pct(current?.share ?? 0),
        n: POINTS,
        p: point1,
      })
    : fill(strings.cloudAriaForward, lang, { n: POINTS, t: params.t, schedule: scheduleName, abar: formatNumber(numbers.abar), p: point1 });

  const cloudChart = (
    <CloudChart
      size={width}
      preset={preset}
      cloud={points}
      trails={trails}
      arrows={arrows}
      zoneRadius={GOOD_RADIUS * preset.sigma}
      ariaLabel={cloudAria}
      testId="lab-chart"
    />
  );

  const timestepSlider = (
    <Slider
      id="t"
      label={fill(strings.timestep, lang)}
      value={params.t}
      min={T_RANGE.min}
      max={T_RANGE.max}
      step={1}
      format={(v) => String(v)}
      onChange={(t) => edit({ t })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <div ref={boxRef} className="df-box">
          {cloudChart}
        </div>
        {timestepSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab ----------------------------------------------------------------------------------------------
  const regime = reverse ? (level ?? 'poor') : numbers.abar >= 0.5 ? 'signal' : numbers.abar >= 0.05 ? 'mixed' : 'noise';
  const status = reverse
    ? (() => {
        const text = strings.reverseStatus[level ?? 'poor'];
        const badge = level === 'good' ? 'converged' : level === 'blurry' ? 'slow' : 'diverged';
        return {
          className: `lk-badge-${badge}`,
          label: fill(text.label, lang),
          hint: fill(text.hint, lang, { share: pct(final?.share ?? 0), n: steps }),
        };
      })()
    : (() => {
        const key = regime as 'signal' | 'mixed' | 'noise';
        const text = strings.forwardStatus[key];
        return {
          className: `df-status-${key}`,
          label: fill(text.label, lang),
          hint: fill(text.hint, lang, { signal: formatNumber(numbers.signal), noise: formatNumber(numbers.noise) }),
        };
      })();

  const readoutItems = reverse
    ? [
        { label: String.raw`\text{NFE}`, value: `${step} / ${steps}`, testId: 'readout-step' },
        { label: 't', value: String(tNow), testId: 'readout-t' },
        { label: String.raw`\bar\alpha_t`, value: formatNumber(abar), testId: 'readout-abar' },
        { label: String.raw`q_{\le 3\sigma}`, value: pct(current?.share ?? 0), testId: 'readout-share' },
        { label: String.raw`\bar d`, value: formatNumber(current?.meanDistance ?? 0), testId: 'readout-dist' },
      ]
    : [
        { label: 't', value: String(params.t), testId: 'readout-t' },
        { label: String.raw`\bar\alpha_t`, value: formatNumber(numbers.abar), testId: 'readout-abar' },
        { label: String.raw`\sqrt{\bar\alpha_t}`, value: formatNumber(numbers.signal), testId: 'readout-signal' },
        { label: String.raw`\sqrt{1-\bar\alpha_t}`, value: formatNumber(numbers.noise), testId: 'readout-noise' },
        { label: String.raw`\mathbf{x}_0`, value: formatVec([cloud.data[0], cloud.data[1]]), testId: 'readout-x0' },
        { label: String.raw`\boldsymbol{\varepsilon}`, value: formatVec([cloud.eps[0], cloud.eps[1]]), testId: 'readout-eps' },
        { label: String.raw`\mathbf{x}_t`, value: point1, testId: 'readout-xt' },
      ];

  const legendItems = [
    { swatchClass: 'df-swatch-cloud', label: fill(strings.legendCloud, lang) },
    { swatchClass: 'df-swatch-ring', label: fill(strings.legendRing, lang) },
    { swatchClass: 'df-swatch-path', label: params.sampler === 'ddpm' && reverse ? fill(strings.legendPathDdpm, lang, { k: DDPM_TRAIL_STEPS }) : fill(strings.legendPath, lang) },
    ...(params.showScore ? [{ swatchClass: 'df-swatch-arrow', label: fill(strings.legendArrow, lang) }] : []),
    { swatchClass: 'df-swatch-selected', label: fill(strings.legendSelected, lang) },
    { swatchClass: 'df-swatch-other', label: fill(strings.legendOther, lang) },
  ];

  const scheduleAria = fill(strings.scheduleAria, lang, { schedule: scheduleName, t: tNow, abar: formatNumber(abar) });
  const viewOptions: { value: View; label: string }[] = [
    { value: 'forward', label: fill(strings.viewForward, lang) },
    { value: 'reverse', label: fill(strings.viewReverse, lang) },
  ];
  const presetOptions = presetIds.map((id) => ({ value: id as PresetId, label: fill(presetLabel[id], lang) }));
  const scheduleOptions: { value: ScheduleKind; label: string }[] = [
    { value: 'linear', label: fill(strings.scheduleLinear, lang) },
    { value: 'cosine', label: fill(strings.scheduleCosine, lang) },
  ];
  const samplerOptions: { value: Sampler; label: string }[] = [
    { value: 'ddpm', label: 'DDPM' },
    { value: 'ddim', label: 'DDIM' },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-view={params.view}
      data-regime={regime}
      data-share={final ? final.share.toFixed(3) : undefined}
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
          <div className="lab-chart-col" ref={boxRef}>
            <Segmented group="view" label={fill(strings.viewGroup, lang)} value={params.view} options={viewOptions} onChange={(view) => edit({ view })} />
            {cloudChart}

            {reverse ? (
              <>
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
                <Slider
                  id="k"
                  label={fill(strings.reverseStep, lang)}
                  value={Math.min(step, steps)}
                  min={0}
                  max={steps}
                  step={1}
                  format={(v) => `${v} / ${steps}`}
                  onChange={(k) => {
                    setPlaying(false);
                    setStep(k);
                  }}
                />
              </>
            ) : (
              timestepSlider
            )}

            <h4 className="lab-subtitle">{fill(strings.scheduleTitle, lang)}</h4>
            <ScheduleChart width={width} schedule={params.schedule} t={tNow} ariaLabel={scheduleAria} testId="lab-schedule-chart" />
            <p className="lab-hint">{fill(strings.scheduleCaption, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Segmented group="preset" label={fill(strings.presetGroup, lang)} value={params.preset} options={presetOptions} onChange={(preset) => edit({ preset })} />
              <Segmented
                group="schedule"
                label={fill(strings.scheduleGroup, lang)}
                value={params.schedule}
                options={scheduleOptions}
                onChange={(schedule) => edit({ schedule })}
              />
              {reverse && (
                <>
                  <Segmented group="sampler" label={fill(strings.samplerGroup, lang)} value={params.sampler} options={samplerOptions} onChange={(sampler) => edit({ sampler })} />
                  <Slider
                    id="steps"
                    label={fill(strings.stepsSlider, lang)}
                    value={params.stepsIndex}
                    min={0}
                    max={STEP_CHOICES.length - 1}
                    step={1}
                    format={(index) => String(STEP_CHOICES[index])}
                    onChange={(stepsIndex) => edit({ stepsIndex })}
                  />
                </>
              )}
              <label className="df-check">
                <input type="checkbox" checked={params.showScore} onChange={(event) => edit({ showScore: event.currentTarget.checked })} data-testid="df-score" />
                {fill(strings.showScore, lang)}
              </label>
            </div>

            <div data-testid="lab-status" className={`lk-badge ${status.className}`} role="status">
              <strong>{status.label}</strong>
              <span>{status.hint}</span>
            </div>

            <h4 className="lab-subtitle">{fill(reverse ? strings.readoutTitleReverse : strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />
            <p className="lab-hint">{fill(reverse ? strings.reverseHint : strings.forwardHint, lang)}</p>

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
