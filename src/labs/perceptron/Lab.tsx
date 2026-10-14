import { useEffect, useMemo, useRef, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import PerceptronPlot from './PerceptronPlot';
import { biasThrough, datasets, misclassified, type Params } from './model';
import { AUTO_LIMIT, RANGES, getScenario, scenarios } from './scenarios';
import { advance, freshSession, runToEnd, type Session } from './session';
import { fill, strings } from './strings';
import './perceptron.css';

const LAB_ID = 'perceptron';
const fixed2 = (v: number) => v.toFixed(2);
/** Interval of the automatic training: one update per tick at first, then four, so XOR does not take a minute. */
const TICK_MS = 170;

/** `1.00 x₁ − 0.50 x₂ + 0.25` as TeX. */
function equationTex(p: Params): string {
  const term = (v: number, tail: string, first: boolean) => {
    const sign = v < 0 ? '-' : first ? '' : '+';
    return `${sign}${Math.abs(v).toFixed(2)}${tail}`;
  };
  return `${term(p.w1, String.raw`\,x_1`, true)} ${term(p.w2, String.raw`\,x_2`, false)} ${term(p.b, '', false)}`;
}


export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [datasetId, setDatasetId] = useState(first.params.dataset);
  // The preview is always AND with a correct line whose bias the learner slides.
  const [session, setSession] = useState<Session>(() =>
    freshSession(full ? { w1: first.params.w1, w2: first.params.w2, b: first.params.b } : { w1: 1, w2: 1, b: -1.5 }),
  );
  const [eta, setEta] = useState(first.params.eta);
  const [running, setRunning] = useState(false);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const samples = datasets[datasetId].samples;
  const sessionRef = useRef(session);
  sessionRef.current = session;

  const { params } = session;
  const wrong = useMemo(() => new Set(misclassified(params, samples)), [params, samples]);
  const n = samples.length;
  const ok = n - wrong.size;
  const classNames: [string, string] = [fill(strings.legendClass0, lang), fill(strings.legendClass1, lang)];
  const hasLine = params.w1 !== 0 || params.w2 !== 0;
  const ariaLabel = fill(hasLine ? strings.chartAria : strings.chartAriaNoLine, lang, {
    n,
    ok,
    eq: `${fixed2(params.w1)}·x₁ + ${fixed2(params.w2)}·x₂ + ${fixed2(params.b)}`,
  });

  // Automatic training: a few updates per tick until nothing is wrong or the limit is reached.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      let current = sessionRef.current;
      const perTick = current.updates < 12 ? 1 : 4;
      let finished = false;
      for (let k = 0; k < perTick; k++) {
        if (current.updates >= AUTO_LIMIT) {
          finished = true;
          break;
        }
        const next = advance(current, samples, eta);
        if (!next) {
          finished = true;
          break;
        }
        current = next;
      }
      if (current.updates >= AUTO_LIMIT) finished = true;
      if (finished) {
        current = { ...current, stuck: misclassified(current.params, samples).length > 0 };
        setRunning(false);
      }
      sessionRef.current = current;
      setSession(current);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running, samples, eta]);

  /** Sets the weights by hand: stops training and forgets its history. */
  const setWeights = (next: Params) => {
    setRunning(false);
    setAppliedPrompt(null);
    setSession(freshSession(next));
  };

  const chooseScenario = (id: ScenarioId) => {
    const s = getScenario(id);
    setScenarioId(id);
    setDatasetId(s.params.dataset);
    setEta(s.params.eta);
    setWeights({ w1: s.params.w1, w2: s.params.w2, b: s.params.b });
  };

  const tryPrompt = (index: number) => {
    const merged = { ...scenario.params, ...scenario.prompts[index].apply };
    setRunning(false);
    setDatasetId(merged.dataset);
    setEta(merged.eta);
    setSession(freshSession({ w1: merged.w1, w2: merged.w2, b: merged.b }));
    setAppliedPrompt(index);
  };

  const trainOne = () => {
    setRunning(false);
    setAppliedPrompt(null);
    const next = advance(session, samples, eta);
    if (next) setSession(next);
  };

  const trainAuto = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (wrong.size === 0) return;
    if (prefersReducedMotion()) setSession(runToEnd(session, samples, eta, AUTO_LIMIT));
    else setRunning(true);
  };

  const plot = (
    <PerceptronPlot
      samples={samples}
      params={params}
      trail={full ? session.trail : []}
      wrong={wrong}
      last={full ? session.last : null}
      onDrag={(x, y) => setWeights(biasThrough(params, x, y))}
      ariaLabel={ariaLabel}
      testId="lab-chart"
      classNames={classNames}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        {plot}
        <Slider
          id="b"
          label={fill(strings.bias, lang)}
          value={params.b}
          min={-2.5}
          max={0.5}
          step={0.05}
          format={fixed2}
          onChange={(b) => setWeights({ ...params, b })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const status = wrong.size === 0 ? 'all' : session.stuck ? 'stuck' : 'some';
  const statusText =
    status === 'all'
      ? fill(session.updates > 0 ? strings.statusAllAfter : strings.statusAll, lang, { n, k: session.updates })
      : status === 'stuck'
        ? fill(strings.statusStuck, lang, { n, e: wrong.size, k: session.updates })
        : fill(strings.statusSome, lang, { n, e: wrong.size });
  const badgeClass = status === 'all' ? 'converged' : status === 'stuck' ? 'oscillating' : 'slow';

  const legendItems = [
    { swatchClass: 'pc-swatch-circle', label: fill(strings.legendClass1, lang) },
    { swatchClass: 'pc-swatch-square', label: fill(strings.legendClass0, lang) },
    { swatchClass: 'pc-swatch-line', label: fill(strings.legendLine, lang) },
    { swatchClass: 'pc-swatch-region', label: fill(strings.legendRegion, lang) },
    { swatchClass: 'pc-swatch-arrow', label: fill(strings.legendArrow, lang) },
    { swatchClass: 'pc-swatch-ring', label: fill(strings.legendWrong, lang) },
    { swatchClass: 'pc-swatch-ring pc-solid', label: fill(strings.legendUpdated, lang) },
    { swatchClass: 'pc-swatch-trail', label: fill(strings.legendTrail, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-status={status} className="lab lab-full">
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula pc-equation" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: renderTex(String.raw`\hat y = \bigl[\,${equationTex(params)} \ge 0\,\bigr]`) }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            {plot}
            <p className="lab-hint">{fill(strings.dragHint, lang)}</p>
            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(strings.statusLabel[status], lang)}</strong>
              <span>{statusText}</span>
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="w1"
                label={fill(strings.w1, lang)}
                value={params.w1}
                min={RANGES.w.min}
                max={RANGES.w.max}
                step={RANGES.w.step}
                format={fixed2}
                onChange={(w1) => setWeights({ ...params, w1 })}
              />
              <Slider
                id="w2"
                label={fill(strings.w2, lang)}
                value={params.w2}
                min={RANGES.w.min}
                max={RANGES.w.max}
                step={RANGES.w.step}
                format={fixed2}
                onChange={(w2) => setWeights({ ...params, w2 })}
              />
              <Slider
                id="b"
                label={fill(strings.bias, lang)}
                value={params.b}
                min={RANGES.b.min}
                max={RANGES.b.max}
                step={RANGES.b.step}
                format={fixed2}
                onChange={(b) => setWeights({ ...params, b })}
              />
              <Slider
                id="eta"
                label={fill(strings.eta, lang)}
                value={eta}
                min={RANGES.eta.min}
                max={RANGES.eta.max}
                step={RANGES.eta.step}
                format={fixed2}
                onChange={setEta}
              />
            </div>

            <h4 className="lab-subtitle">{fill(strings.trainTitle, lang)}</h4>
            <div className="pc-train">
              <button type="button" className="lk-btn" onClick={trainOne} disabled={wrong.size === 0}>
                <span aria-hidden="true">⏭</span> {fill(strings.trainOne, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-primary" onClick={trainAuto} aria-pressed={running} disabled={wrong.size === 0 && !running}>
                <span aria-hidden="true">{running ? '⏸' : '▶'}</span> {running ? fill(strings.trainPause, lang) : fill(strings.trainAuto, lang)}
              </button>
              <button type="button" className="lk-btn" onClick={() => setWeights({ w1: 0, w2: 0, b: 0 })}>
                <span aria-hidden="true">⏮</span> {fill(strings.resetWeights, lang)}
              </button>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 'w_1', value: fixed2(params.w1), testId: 'readout-w1' },
                { label: 'w_2', value: fixed2(params.w2), testId: 'readout-w2' },
                { label: 'b', value: fixed2(params.b), testId: 'readout-b' },
                { label: String.raw`\text{${fill(strings.accuracyLabel, lang)}}`, value: `${ok}/${n} (${formatNumber((100 * ok) / n, 3)}%)`, testId: 'readout-accuracy' },
                { label: String.raw`\text{${fill(strings.updatesLabel, lang)}}`, value: String(session.updates), testId: 'readout-updates' },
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
