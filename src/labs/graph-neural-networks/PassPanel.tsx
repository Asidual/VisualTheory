import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import { darkTextOn, heatColor } from '../../components/lab-kit/Heatmap';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { N } from './data';
import GraphView, { type NodeVisual } from './GraphView';
import { AGGS, MAX_ROUNDS, passState, type Agg, type PassParams } from './passing';
import { passScenario, SOURCE_RANGE } from './scenarios';
import { fill, strings } from './strings';
import { useSteps } from './useSteps';

type Speed = 1 | 2 | 4;

const aggLabel = { sum: strings.aggSum, mean: strings.aggMean, max: strings.aggMax } as const;
/** Rounds per second at speed 1: slow enough to see the colours move. */
const ROUNDS_PER_SECOND = 1.5;

export function passNodes(state: ReturnType<typeof passState>, params: PassParams): NodeVisual[] {
  return Array.from({ length: N }, (_, i) => {
    const color = heatColor(state.maxValue > 0 ? state.values[i] / state.maxValue : 0, [0, 1], 'sequential');
    return {
      fill: color,
      textDark: darkTextOn(color),
      thick: state.field[i],
      square: i === params.source,
      observed: i === params.observed,
    };
  });
}

export default function PassPanel({ lang }: { lang: Lang }) {
  const { prompts } = passScenario;
  const first = passScenario.params;
  const [base, setBase] = useState<Omit<PassParams, 'round'>>({ source: first.source, observed: first.observed, agg: first.agg, selfLoop: first.selfLoop });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [step, setStep] = useSteps(MAX_ROUNDS, first.round, ROUNDS_PER_SECOND, { playing, speed, onEnd: () => setPlaying(false) });

  const params: PassParams = { ...base, round: step };
  const state = useMemo(() => passState(params), [base, step]);
  const atEnd = step >= MAX_ROUNDS;

  const edit = (changes: Partial<Omit<PassParams, 'round'>>) => {
    setBase({ ...base, ...changes });
    setAppliedPrompt(null);
  };

  const tryPrompt = (index: number) => {
    const { round, ...rest } = { ...first, ...prompts[index].apply };
    setBase(rest);
    setPlaying(false);
    setStep(round);
    setAppliedPrompt(index);
  };

  const heard = state.observedValue > 0;
  const lost = !heard && base.source === base.observed;
  const word = (n: number, it: [string, string], en: [string, string]) => (lang === 'it' ? it : en)[n === 1 ? 0 : 1];
  const vars = {
    s: base.source,
    c: base.observed,
    k: step,
    d: state.distance,
    v: formatNumber(state.observedValue, 3),
    ed: word(state.distance, ['arco', 'archi'], ['edge', 'edges']),
    ek: word(step, ['arco', 'archi'], ['edge', 'edges']),
    rk: word(step, ['round', 'round'], ['round', 'rounds']),
    rd: word(state.distance, ['round', 'round'], ['round is', 'rounds are']),
  };
  const aria = fill(strings.passAria, lang, {
    k: step,
    agg: fill(aggLabel[base.agg], lang).toLowerCase(),
    loop: fill(base.selfLoop ? strings.on : strings.off, lang).toLowerCase(),
    s: base.source,
    n: state.reached,
    c: base.observed,
    v: formatNumber(state.observedValue, 3),
    f: state.fieldSize,
  });

  const labels =
    lang === 'it'
      ? { round: String.raw`\text{round}`, reached: String.raw`\text{raggiunti}`, field: String.raw`\text{campo}` }
      : { round: String.raw`\text{round}`, reached: String.raw`\text{reached}`, field: String.raw`\text{field}` };

  return (
    <div className="lab-grid" data-regime={heard ? 'heard' : 'waiting'}>
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.passGraphTitle, lang)}</h4>
        <GraphView
          nodes={passNodes(state, params)}
          ariaLabel={aria}
          testId="lab-chart"
          onPick={(node) => edit({ source: node })}
        />
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd}
          step={step}
          total={MAX_ROUNDS}
          speed={speed}
          onPlayPause={() => {
            if (playing) return setPlaying(false);
            // With reduced motion there is no animation: Play shows the final state at once.
            if (prefersReducedMotion()) return setStep(MAX_ROUNDS);
            if (atEnd) setStep(0);
            setPlaying(true);
          }}
          onStep={() => {
            setPlaying(false);
            setStep(Math.min(step + 1, MAX_ROUNDS));
          }}
          onReset={() => {
            setPlaying(false);
            setStep(0);
          }}
          onSpeed={setSpeed}
        />
        <p className="gnn-note">{step === 0 ? fill(strings.passNote0, lang) : state.distance === 0 ? fill(strings.passNoteSame, lang) : fill(strings.passNoteDist, lang, vars)}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="source"
            label={fill(strings.source, lang)}
            value={base.source}
            min={SOURCE_RANGE.min}
            max={SOURCE_RANGE.max}
            step={1}
            format={(v) => String(Math.round(v))}
            onChange={(source) => edit({ source: Math.round(source) })}
          />
          <Slider
            id="observed"
            label={fill(strings.observed, lang)}
            value={base.observed}
            min={SOURCE_RANGE.min}
            max={SOURCE_RANGE.max}
            step={1}
            format={(v) => String(Math.round(v))}
            onChange={(observed) => edit({ observed: Math.round(observed) })}
          />
          <div className="gnn-field">
            <p className="gnn-segment-label" id="gnn-agg-label">
              {fill(strings.aggregation, lang)}
            </p>
            <div className="lab-toolbar gnn-group" role="group" aria-labelledby="gnn-agg-label">
              {AGGS.map((agg: Agg) => (
                <button key={agg} type="button" className="lk-btn lk-btn-small" aria-pressed={base.agg === agg} data-agg={agg} onClick={() => edit({ agg })}>
                  {fill(aggLabel[agg], lang)}
                </button>
              ))}
            </div>
          </div>
          <div className="gnn-field">
            <p className="gnn-segment-label" id="gnn-loop-label">
              {fill(strings.selfLoop, lang)}
            </p>
            <div className="lab-toolbar gnn-group" role="group" aria-labelledby="gnn-loop-label">
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={base.selfLoop} data-loop="on" onClick={() => edit({ selfLoop: true })}>
                {fill(strings.on, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={!base.selfLoop} data-loop="off" onClick={() => edit({ selfLoop: false })}>
                {fill(strings.off, lang)}
              </button>
            </div>
          </div>
        </div>

        <div data-testid="lab-status" className={`lk-badge lk-badge-${heard ? 'converged' : 'slow'}`} role="status">
          <strong>{fill(heard ? strings.passHeard : lost ? strings.passLost : strings.passWaiting, lang)}</strong>
          <span>{fill(heard ? strings.passHeardHint : lost ? strings.passLostHint : strings.passWaitingHint, lang, vars)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: labels.round, value: `${step} / ${MAX_ROUNDS}`, testId: 'readout-round' },
            { label: String.raw`s`, value: String(base.source), testId: 'readout-source' },
            { label: String.raw`c`, value: String(base.observed), testId: 'readout-observed' },
            { label: labels.reached, value: String(state.reached), testId: 'readout-reached' },
            { label: labels.field, value: String(state.fieldSize), testId: 'readout-field' },
            { label: String.raw`h_c`, value: formatNumber(state.observedValue, 3), testId: 'readout-value' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">
          {prompts.map((prompt, index) => (
            <GuidedPrompt
              key={index}
              lang={lang}
              text={prompt.text[lang]}
              explanation={prompt.explanation[lang]}
              applied={appliedPrompt === index}
              onApply={() => tryPrompt(index)}
            />
          ))}
        </div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'gnn-sw-heat', label: fill(strings.legendHeat, lang) },
            { swatchClass: 'gnn-sw-ring', label: fill(strings.legendField, lang) },
            { swatchClass: 'gnn-sw-square', label: fill(strings.legendSource, lang) },
            { swatchClass: 'gnn-sw-obs', label: fill(strings.legendObserved, lang) },
            { swatchClass: 'gnn-sw-edge', label: fill(strings.legendEdge, lang) },
          ]}
          howToRead={fill(strings.passHowToRead, lang)}
        />
      </div>
    </div>
  );
}
