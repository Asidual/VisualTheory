import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import { t } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import GraphView from './GraphView';
import {
  backward,
  backwardTex,
  finiteDifference,
  forward,
  forwardTex,
  gradientStep,
  isDiverged,
  gradsAfter,
  graphs,
  leaves as leavesOf,
  localDerivativeTex,
  nodeOf,
  opNodes,
  phaseAt,
  plainName,
  texName,
  timeline,
  type BackStep,
  type Values,
} from './model';
import { ETA_RANGE, LEAF_SLIDERS, getScenario, promptParams, scenarios } from './scenarios';
import { fill, leafLabel, strings } from './strings';
import { labCss } from './styles';

const LAB_ID = 'backpropagation';
/** Milliseconds between two steps at speed 1×; the preview is a little quicker. */
const STEP_MS = 1100;
const PREVIEW_STEP_MS = 650;

type Speed = 1 | 2 | 4;

const fmt = (v: number) => formatNumber(v, 3);
const tex = (source: string) => renderTex(source, { throwOnError: false });
const math = (source: string) => <div className="bp-explain-math" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(source) }} />;
/** Negative numbers get brackets when they follow an operator: 0.727 + (-0.727). */
const bracketed = (v: number) => (v < 0 ? `(${fmt(v)})` : fmt(v));
const decimals = (step: number) => (step >= 1 ? 0 : String(step).split('.')[1]?.length ?? 0);

/** Number of earlier backward steps that already added something to `input`. */
function earlierContributions(steps: readonly BackStep[], stepIndex: number, input: string): number {
  return steps.slice(0, stepIndex).reduce((n, s) => n + s.contributions.filter((c) => c.input === input).length, 0);
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the first graph: the smallest complete forward + backward pass.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [leafValues, setLeafValues] = useState<Values>(firstScenario.params.leaves);
  const [eta, setEta] = useState(firstScenario.params.eta);
  const [stage, setStage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [diverged, setDiverged] = useState(false);

  const scenario = getScenario(scenarioId);
  const graph = graphs[scenario.graph];
  const values = useMemo(() => forward(graph, leafValues), [graph, leafValues]);
  const bw = useMemo(() => backward(graph, values), [graph, values]);
  const tl = useMemo(() => timeline(graph), [graph]);
  const ops = useMemo(() => opNodes(graph), [graph]);
  const { phase, forwardDone, backwardDone } = phaseAt(graph, stage);
  const known = useMemo(() => gradsAfter(bw.steps, backwardDone), [bw, backwardDone]);
  const atEnd = stage >= tl.total;

  // Discrete ticker: one stage per tick. It stops by itself at the end.
  useEffect(() => {
    if (!playing) return;
    const ms = (full ? STEP_MS : PREVIEW_STEP_MS) / speed;
    const id = window.setInterval(() => setStage((s) => Math.min(s + 1, tl.total)), ms);
    return () => window.clearInterval(id);
  }, [playing, speed, tl.total, full]);
  useEffect(() => {
    if (playing && stage >= tl.total) setPlaying(false);
  }, [playing, stage, tl.total]);

  /** Restarts the animation, or jumps to the final state with reduced motion. */
  const restart = (autoplay: boolean) => {
    if (prefersReducedMotion()) {
      setStage(tl.total);
      setPlaying(false);
    } else {
      setStage(0);
      setPlaying(autoplay);
    }
  };

  // The preview plays once on mount.
  useEffect(() => {
    if (!full) restart(true);
    // Mount only.
  }, []);

  const editLeaf = (id: string, value: number) => {
    setAppliedPrompt(null);
    setHistory([]);
    setDiverged(false);
    setLeafValues((current) => ({ ...current, [id]: value }));
    if (!full) restart(true);
  };

  const chooseScenario = (id: ScenarioId) => {
    const next = getScenario(id);
    setScenarioId(id);
    setLeafValues(next.params.leaves);
    setEta(next.params.eta);
    setAppliedPrompt(null);
    setHistory([]);
    setDiverged(false);
    setStage(0);
    setPlaying(false);
  };

  const tryPrompt = (index: number) => {
    const params = promptParams(scenario, index);
    setAppliedPrompt(index);
    setLeafValues(params.leaves);
    setEta(params.eta);
    setHistory([]);
    setDiverged(false);
    restart(true);
  };

  const update = () => {
    const next = gradientStep(graph, leafValues, bw.grads, eta);
    if (isDiverged(graph, next)) {
      // Keep the last finite values: never feed Infinity/NaN back into the lab.
      setDiverged(true);
      setPlaying(false);
      return;
    }
    const newLoss = forward(graph, next)[graph.output];
    setHistory(history.length > 0 ? [...history, newLoss] : [values[graph.output], newLoss]);
    setLeafValues(next);
    setPlaying(false);
    setStage(tl.forwardSteps);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStage(0);
    setPlaying(true);
  };

  const graphAria = full
    ? fill(strings.graphAria, lang, {
        tex: graph.plain,
        f: forwardDone,
        fn: tl.forwardSteps,
        b: backwardDone,
        bn: tl.backwardSteps,
      })
    : fill(strings.previewAria, lang, { k: stage, n: tl.total });

  const graphView = (
    <GraphView
      graph={graph}
      values={values}
      forwardDone={forwardDone}
      grads={known}
      backwardDone={backwardDone}
      backSteps={bw.steps}
      ariaLabel={graphAria}
      regionLabel={fill({ it: 'Grafo computazionale', en: 'Computational graph' }, lang)}
      testId="lab-chart"
    />
  );

  // ---- Preview -----------------------------------------------------------------------------------------
  if (!full) {
    const spec = LEAF_SLIDERS.w;
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" data-stage={stage} className="lab lab-preview bp-preview">
        <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: labCss }} />
        {graphView}
        <Slider
          id="w"
          label={fill(leafLabel('w'), lang)}
          value={leafValues.w}
          min={spec.min}
          max={spec.max}
          step={spec.step}
          format={(v) => v.toFixed(decimals(spec.step))}
          onChange={(v) => editLeaf('w', v)}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab ----------------------------------------------------------------------------------------
  const lossValue = values[graph.output];
  const forwardComplete = forwardDone >= tl.forwardSteps;
  const allLeaves = leavesOf(graph);
  const paramLeaves = allLeaves.filter((l) => l.param);
  const dataLeaves = allLeaves.filter((l) => !l.param);

  let explanation: ReactNode;
  if (backwardDone > 0) {
    const stepIndex = backwardDone - 1;
    const step = bw.steps[stepIndex];
    const node = nodeOf(graph, step.node);
    if (step.kind === 'seed') {
      explanation = (
        <>
          <p className="bp-explain-title">{fill(strings.explainSeedTitle, lang, { n: tl.backwardSteps })}</p>
          <p>{fill(strings.explainSeed, lang)}</p>
          {math(String.raw`\frac{\partial L}{\partial L} = 1`)}
        </>
      );
    } else {
      explanation = (
        <>
          <p className="bp-explain-title">{fill(strings.explainBackwardTitle, lang, { k: backwardDone, n: tl.backwardSteps, node: plainName(node.id) })}</p>
          <p>{fill(strings.explainUpstream, lang, { node: plainName(node.id), value: fmt(step.upstream) })}</p>
          {step.contributions.map((c, k) => {
            const earlier = earlierContributions(bw.steps, stepIndex, c.input);
            return (
              <div key={c.input}>
                {math(localDerivativeTex(node, k, c.local, fmt))}
                {math(backwardTex(node, c, graph.output, step.upstream, fmt))}
                {earlier > 0 && (
                  <p>{fill(strings.explainAccumulate, lang, { input: plainName(c.input), before: fmt(c.before), product: bracketed(c.product), after: fmt(c.after) })}</p>
                )}
              </div>
            );
          })}
          {phase === 'done' && <p>{fill(strings.explainDone, lang)}</p>}
        </>
      );
    }
  } else if (forwardDone > 0) {
    const node = ops[forwardDone - 1];
    explanation = (
      <>
        <p className="bp-explain-title">{fill(strings.explainForwardTitle, lang, { k: forwardDone, n: tl.forwardSteps, node: plainName(node.id) })}</p>
        {math(forwardTex(node, values, fmt))}
        {phase === 'forward-done' && <p>{fill(strings.explainForwardDone, lang, { loss: fmt(lossValue) })}</p>}
      </>
    );
  } else {
    explanation = <p>{fill(strings.explainStart, lang)}</p>;
  }

  const readoutItems = [
    ...allLeaves.map((l) => ({ label: texName(l.id), value: fmt(leafValues[l.id]), testId: `readout-${l.id}` })),
    { label: 'L', value: forwardComplete ? fmt(lossValue) : strings.notYet[lang], testId: 'readout-loss' },
    ...allLeaves.map((l) => ({
      label: String.raw`\partial L/\partial ${texName(l.id)}`,
      value: known[l.id] === undefined ? strings.notYet[lang] : fmt(known[l.id]),
      testId: `readout-grad-${l.id}`,
    })),
  ];

  const sliderFor = (id: string) => {
    const spec = LEAF_SLIDERS[id];
    return (
      <Slider
        key={id}
        id={id}
        label={fill(leafLabel(id), lang)}
        value={leafValues[id]}
        min={spec.min}
        max={spec.max}
        step={spec.step}
        format={(v) => v.toFixed(decimals(spec.step))}
        onChange={(v) => editLeaf(id, v)}
      />
    );
  };

  const legendItems = [
    { swatchClass: 'bp-sw-box bp-sw-data', label: fill(strings.legendData, lang) },
    { swatchClass: 'bp-sw-box bp-sw-param', label: fill(strings.legendParam, lang) },
    { swatchClass: 'bp-sw-box bp-sw-op', label: fill(strings.legendOp, lang) },
    { swatchClass: 'bp-sw-box bp-sw-forward', label: fill(strings.legendForward, lang) },
    { swatchClass: 'bp-sw-box bp-sw-backward', label: fill(strings.legendBackward, lang) },
    { swatchClass: 'bp-sw-edge', label: fill(strings.legendEdge, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-phase={phase} className="lab lab-full">
      <style suppressHydrationWarning dangerouslySetInnerHTML={{ __html: labCss }} />
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(graph.tex) }} />

        {graphView}

        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd}
          step={stage}
          total={tl.total}
          speed={speed}
          onPlayPause={togglePlay}
          onStep={() => {
            setPlaying(false);
            setStage(Math.min(stage + 1, tl.total));
          }}
          onReset={() => {
            setPlaying(false);
            setStage(0);
          }}
          onSpeed={setSpeed}
        />
        <div className="bp-actions">
          <button
            type="button"
            className="lk-btn"
            onClick={() => {
              setPlaying(false);
              setStage(Math.max(stage, tl.forwardSteps));
            }}
            disabled={forwardComplete}
          >
            {fill(strings.runForward, lang)}
          </button>
          <button
            type="button"
            className="lk-btn"
            onClick={() => {
              setPlaying(false);
              setStage(tl.total);
            }}
            disabled={atEnd}
          >
            {fill(strings.runBackward, lang)}
          </button>
          <button type="button" className="lk-btn lk-btn-primary" onClick={update} disabled={!atEnd || diverged} data-testid="bp-update">
            {fill(strings.update, lang)}
          </button>
        </div>
        <p className="bp-note">{fill(strings.updateHint, lang)}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.stepTitle, lang)}</h4>
            <div className="bp-explain" role="status" aria-live="polite" data-testid="bp-explanation">
              {explanation}
            </div>

            <details className="bp-details">
              <summary>{fill(strings.tableSummary, lang)}</summary>
              <div className="bp-table-wrap">
                <table className="bp-table" data-testid="bp-node-table">
                  <thead>
                    <tr>
                      <th>{fill(strings.tableNode, lang)}</th>
                      <th>{fill(strings.tableOp, lang)}</th>
                      <th className="num">{fill(strings.tableValue, lang)}</th>
                      <th className="num">{fill(strings.tableGrad, lang)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {graph.nodes.map((n) => {
                      const computedNode = n.op === 'leaf' || ops.findIndex((o) => o.id === n.id) < forwardDone;
                      return (
                        <tr key={n.id}>
                          <th scope="row">{plainName(n.id)}</th>
                          <td>{fill(strings.opName[n.op], lang)}</td>
                          <td className="num">{computedNode ? fmt(values[n.id]) : strings.notYet[lang]}</td>
                          <td className="num">{known[n.id] === undefined ? strings.notYet[lang] : fmt(known[n.id])}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>

            <h4 className="lab-subtitle">{fill(strings.checkTitle, lang)}</h4>
            {phase === 'done' ? (
              <div className="bp-table-wrap">
                <table className="bp-table" data-testid="bp-check-table">
                  <thead>
                    <tr>
                      <th>{fill(strings.checkLeaf, lang)}</th>
                      <th className="num">{fill(strings.checkBackprop, lang)}</th>
                      <th className="num">{fill(strings.checkNumeric, lang)}</th>
                      <th className="num">{fill(strings.checkGap, lang)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allLeaves.map((l) => {
                      const numeric = finiteDifference(graph, leafValues, l.id);
                      return (
                        <tr key={l.id}>
                          <th scope="row">{plainName(l.id)}</th>
                          <td className="num">{fmt(bw.grads[l.id])}</td>
                          <td className="num">{fmt(numeric)}</td>
                          <td className="num">{formatNumber(Math.abs(bw.grads[l.id] - numeric), 2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="bp-note">{fill(strings.checkPending, lang)}</p>
            )}

            {history.length >= 2 && (
              <>
                <h4 className="lab-subtitle">{fill(strings.historyTitle, lang)}</h4>
                <Plot2D
                  series={[{ points: history.map((l, k) => [k, l] as const), className: 'lk-series-loss', label: fill(strings.historyY, lang) }]}
                  xLabel={fill(strings.historyX, lang)}
                  yLabel={fill(strings.historyY, lang)}
                  ariaLabel={fill(strings.historyAria, lang)}
                  testId="lab-loss-chart"
                />
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <p className="bp-group-title">{fill(strings.paramsTitle, lang)}</p>
              {paramLeaves.map((l) => sliderFor(l.id))}
              <p className="bp-group-title">{fill(strings.dataTitle, lang)}</p>
              {dataLeaves.map((l) => sliderFor(l.id))}
              <Slider
                id="eta"
                label={fill(strings.eta, lang)}
                value={eta}
                min={ETA_RANGE.min}
                max={ETA_RANGE.max}
                step={ETA_RANGE.step}
                format={(v) => v.toFixed(2)}
                onChange={(v) => {
                  setEta(v);
                  setDiverged(false);
                  setAppliedPrompt(null);
                }}
              />
            </div>

            <div data-testid="lab-status" className={`lk-badge ${phase === 'done' ? 'lk-badge-converged' : 'lk-badge-slow'}`} role="status">
              <strong>{fill(strings.statusPhase[phase], lang)}</strong>
              <span>
                {t(lang, 'lab.stepOf', { k: stage, n: tl.total })}
                {forwardComplete ? ` · L = ${fmt(lossValue)}` : ''}
                {history.length > 0 ? ` · ${fill(strings.updateCount, lang, { n: history.length - 1 })}` : ''}
              </span>
            </div>

            {diverged && (
              <div data-testid="bp-diverged" className="lk-badge lk-badge-diverged" role="status">
                <strong>{fill(strings.divergedTitle, lang)}</strong>
                <span>{fill(strings.divergedText, lang)}</span>
              </div>
            )}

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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
