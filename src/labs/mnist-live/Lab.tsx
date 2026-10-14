import { useMemo, useState, type ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import CurveChart from './CurveChart';
import { useMnistData, type MnistData } from './data';
import DrawPad from './DrawPad';
import {
  BRUSH_MAX,
  BRUSH_MIN,
  CELL,
  CLASSES,
  CONV1_CHANNELS,
  CONV1_SIZE,
  CONV2_CHANNELS,
  CONV2_SIZE,
  DRAW,
  FLAT,
  KERNEL,
  MASS_CENTRE,
  MAX_SHIFT,
  POOL1_SIZE,
  POOL2_SIZE,
  forward,
  maxOf,
  percent,
  preprocess,
  ranking,
  renderDrawing,
  touchesEdge,
  verdict,
  type Activations,
  type Point,
  type Stroke,
  type Verdict,
} from './model';
import { InputView, KernelView, MapStack, ProbBars } from './Panels';
import { findSample, type MnistParams, type Sample } from './scene';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { templateStrokes } from './templates';

const LAB_ID = 'mnist-live';
/** The preview always starts from the clean 3: the simplest picture of "a drawing in, ten probabilities out". */
const PREVIEW_SAMPLE = 'd3';

/** What the learner can change: the strokes are edited by drawing, the rest by the controls and the prompts. */
interface Drawing {
  sample: string | null;
  strokes: Stroke[];
  shift: [number, number];
  preprocessing: boolean;
  brush: number;
}

function drawingFromParams(params: MnistParams): Drawing {
  return {
    sample: params.sample,
    strokes: params.template ? templateStrokes(params.template.id, params.template.radius) : [],
    shift: [params.shift[0], params.shift[1]],
    preprocessing: params.preprocessing,
    brush: params.brush,
  };
}

/** The five states of the status badge: the four verdicts of the probabilities, plus the warning for inputs the network cannot be trusted on. */
type Status = Verdict | 'outside';

const BADGE: Record<Status, string> = {
  empty: 'lk-badge',
  confident: 'lk-badge lk-badge-converged',
  competing: 'lk-badge lk-badge-oscillating',
  unsure: 'lk-badge lk-badge-slow',
  outside: 'lk-badge lk-badge-slow',
};

/** Zero-filled stacks shown while nothing can be computed (no ink yet, or the weights are still loading). */
const BLANK: Activations = {
  conv1: new Float64Array(CONV1_CHANNELS * CONV1_SIZE * CONV1_SIZE),
  pool1: new Float64Array(CONV1_CHANNELS * POOL1_SIZE * POOL1_SIZE),
  conv2: new Float64Array(CONV2_CHANNELS * CONV2_SIZE * CONV2_SIZE),
  pool2: new Float64Array(FLAT),
  logits: new Float64Array(CLASSES),
  probabilities: new Float64Array(CLASSES),
};

const signed = (v: number): string => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0');

/** Everything computed from the drawing: the raster, what the network gets, and its answer. */
function useAnalysis(data: MnistData | null, drawing: Drawing) {
  const base: Sample | null = data ? findSample(data.samples, drawing.sample) : null;
  const [dx, dy] = drawing.shift;
  const raster = useMemo(() => renderDrawing(base?.pixels ?? null, drawing.strokes, { dx, dy }), [base, drawing.strokes, dx, dy]);
  const input = useMemo(() => preprocess(raster, DRAW, drawing.preprocessing), [raster, drawing.preprocessing]);
  const network = data?.network ?? null;
  const activations = useMemo(() => (network && !input.empty ? forward(network, input.image) : null), [network, input]);
  return { raster, input, activations };
}

function useDrawing(initial: MnistParams) {
  const [drawing, setDrawing] = useState<Drawing>(() => drawingFromParams(initial));

  const startStroke = (p: Point) =>
    setDrawing((d) => ({ ...d, strokes: [...d.strokes, { r: d.brush, points: [[p[0] - d.shift[0] * CELL, p[1] - d.shift[1] * CELL]] }] }));

  const extendStroke = (p: Point) =>
    setDrawing((d) => {
      const last = d.strokes[d.strokes.length - 1];
      if (!last) return d;
      const q: Point = [p[0] - d.shift[0] * CELL, p[1] - d.shift[1] * CELL];
      const previous = last.points[last.points.length - 1];
      if (Math.hypot(q[0] - previous[0], q[1] - previous[1]) < 2) return d;
      return { ...d, strokes: [...d.strokes.slice(0, -1), { ...last, points: [...last.points, q] }] };
    });

  return { drawing, setDrawing, startStroke, extendStroke };
}

function LoadState({ lang, status, retry }: { lang: LabProps['lang']; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="mn-state" role="status">
        <p>{fill(strings.loadingModel, lang)}</p>
      </div>
    );
  }
  return (
    <div className="mn-state mn-state-error" role="alert">
      <p>{fill(strings.loadErrorModel, lang)}</p>
      <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
        {fill(strings.retry, lang)}
      </button>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');
  const { state, retry } = useMnistData();
  const data = state.status === 'ready' ? state.data : null;

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [kernelIndex, setKernelIndex] = useState(0);
  const initial: MnistParams = full ? firstScenario.params : { ...firstScenario.params, sample: PREVIEW_SAMPLE };
  const { drawing, setDrawing, startStroke, extendStroke } = useDrawing(initial);
  const { raster, input, activations } = useAnalysis(data, drawing);

  const scenario = getScenario(scenarioId);
  const probabilities = activations?.probabilities ?? null;
  const [best, second] = probabilities ? ranking(probabilities) : [0, 1];
  const verdictOfProbabilities: Verdict = probabilities ? verdict(probabilities) : 'empty';
  const mass = input.mass;
  const offCentre = !drawing.preprocessing && mass !== null && Math.hypot(mass.x - MASS_CENTRE, mass.y - MASS_CENTRE) > 2;
  const clipped = touchesEdge(raster, DRAW);
  // Probabilities are only as good as the input is familiar: far from the centre and unprocessed, the badge says so.
  const kind: Status = offCentre && verdictOfProbabilities !== 'empty' ? 'outside' : verdictOfProbabilities;

  /** Any manual change: the guided prompt that was applied no longer describes what is on screen. */
  const edit = (change: (d: Drawing) => Drawing) => {
    setAppliedPrompt(null);
    setDrawing(change);
  };
  const load = (params: MnistParams) => setDrawing(drawingFromParams(params));
  const clear = () => edit((d) => ({ ...d, sample: null, strokes: [] }));
  const undo = () => edit((d) => ({ ...d, strokes: d.strokes.slice(0, -1) }));
  const pickSample = (id: string) => edit((d) => ({ ...d, sample: id, strokes: [] }));
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    load(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    load({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const drawState = probabilities
    ? fill(strings.drawStateInk, lang, { a: best, pa: percent(probabilities[best]) })
    : fill(strings.drawStateEmpty, lang);
  const pad = (
    <DrawPad
      raster={raster}
      box={drawing.preprocessing ? input.box : null}
      ariaLabel={fill(strings.drawAria, lang, { state: drawState })}
      testId="lab-chart"
      onStart={(p) => {
        setAppliedPrompt(null);
        startStroke(p);
      }}
      onMove={extendStroke}
      onEnd={() => {}}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" data-verdict={kind} className="lab lab-preview lab-mnist">
        <style>{css}</style>
        {pad}
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}
        <ProbBars probabilities={probabilities} lang={lang} />
        <p className="mn-caption" data-testid="lab-caption" role="status">
          {probabilities
            ? fill(strings.previewCaption, lang, { a: best, pa: percent(probabilities[best]) })
            : fill(state.status === 'ready' ? strings.previewEmpty : strings.waiting, lang)}
        </p>
        <div className="mn-toolbar">
          <button type="button" className="lk-btn lk-btn-small" onClick={clear}>
            {fill(strings.clear, lang)}
          </button>
        </div>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const act = activations ?? BLANK;
  const weights = data?.network.w1 ?? null;
  const kernel = weights ? weights.subarray(kernelIndex * KERNEL * KERNEL, (kernelIndex + 1) * KERNEL * KERNEL) : null;
  const bias = data?.network.b1[kernelIndex] ?? 0;
  const kernelSum = kernel ? kernel.reduce((s, v) => s + v, 0) : 0;
  let kernelPeak = 0;
  for (let i = 0; i < CONV1_SIZE * CONV1_SIZE; i++) kernelPeak = Math.max(kernelPeak, act.conv1[kernelIndex * CONV1_SIZE * CONV1_SIZE + i]);

  const samples = data?.samples ?? [];
  const clean = samples.filter((s) => s.kind === 'clean');
  const ambiguous = samples.filter((s) => s.kind === 'ambiguous');
  const rival = (s: Sample): number => ranking(s.probabilities).find((k) => k !== s.label) ?? s.prediction;
  const sampleButton = (s: Sample, text: string, aria: string) => (
    <button key={s.id} type="button" className="lk-btn lk-btn-small" aria-pressed={drawing.sample === s.id} aria-label={aria} data-sample={s.id} onClick={() => pickSample(s.id)}>
      {text}
    </button>
  );

  const hint = probabilities
    ? fill(strings.verdict[kind].hint, lang, {
        a: best,
        b: second,
        pa: percent(probabilities[best]),
        pb: percent(probabilities[second]),
      })
    : fill(strings.verdict.empty.hint, lang);

  const stats = data?.stats;
  const untrained = data?.curve.find((r) => r.epoch === 0);
  const last = data?.curve[data.curve.length - 1];
  const shiftedRow = stats?.shifted.find((s) => s.shift === 4) ?? stats?.shifted[stats.shifted.length - 1];

  const legendItems = [
    { swatchClass: 'lk-swatch-path', label: fill(strings.legendBox, lang) },
    { swatchClass: 'mn-swatch-viridis', label: fill(strings.legendMap, lang) },
    { swatchClass: 'mn-swatch-pos', label: fill(strings.legendPositive, lang) },
    { swatchClass: 'mn-swatch-neg', label: fill(strings.legendNegative, lang) },
    { swatchClass: 'mn-swatch-bar', label: fill(strings.legendBar, lang) },
  ];

  const stage = (title: string, maps: ReactNode) => (
    <div className="mn-stage">
      <h5 className="mn-stage-title">{title}</h5>
      {maps}
    </div>
  );

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-verdict={kind}
      data-prediction={probabilities ? best : undefined}
      className="lab lab-full lab-mnist"
    >
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}

        <div className="lab-grid">
          <div className="lab-chart-col">
            <div className="mn-top">
              <div className="mn-col">
                <h4 className="lab-subtitle">{fill(strings.drawTitle, lang)}</h4>
                {pad}
                <div className="mn-toolbar">
                  <button type="button" className="lk-btn lk-btn-small" onClick={clear}>
                    {fill(strings.clear, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" onClick={undo} disabled={drawing.strokes.length === 0}>
                    {fill(strings.undo, lang)}
                  </button>
                </div>
                <p className="lab-hint">{fill(strings.drawHint, lang)}</p>
              </div>
              <div className="mn-col">
                <h4 className="lab-subtitle">{fill(strings.inputTitle, lang)}</h4>
                <InputView image={input.image} mass={mass} lang={lang} testId="lab-input" />
                <h4 className="lab-subtitle">{fill(strings.probTitle, lang)}</h4>
                <ProbBars probabilities={probabilities} lang={lang} />
              </div>
            </div>

            <h4 className="lab-subtitle">{fill(strings.samplesTitle, lang)}</h4>
            <div className="mn-sample-group">
              <p className="mn-sample-label">{fill(strings.samplesClean, lang)}</p>
              <div className="mn-samples" role="group" aria-label={fill(strings.samplesClean, lang)}>
                {clean.map((s) => sampleButton(s, String(s.label), fill(strings.sampleClean, lang, { label: s.label })))}
              </div>
            </div>
            <div className="mn-sample-group">
              <p className="mn-sample-label">{fill(strings.samplesAmbiguous, lang)}</p>
              <div className="mn-samples" role="group" aria-label={fill(strings.samplesAmbiguous, lang)}>
                {ambiguous.map((s) =>
                  sampleButton(s, `${s.label}/${rival(s)}`, fill(strings.sampleAmbiguous, lang, { pair: `${s.label}/${rival(s)}`, label: s.label, rival: rival(s) })),
                )}
              </div>
            </div>

            <h4 className="lab-subtitle">{fill(strings.mapsTitle, lang)}</h4>
            {stage(
              fill(strings.stageConv1, lang),
              <MapStack
                values={act.conv1}
                count={CONV1_CHANNELS}
                size={CONV1_SIZE}
                max={maxOf(act.conv1)}
                stage={fill(strings.stageConv1, lang)}
                lang={lang}
                selected={kernelIndex}
                onPick={setKernelIndex}
              />,
            )}
            {stage(
              fill(strings.stagePool1, lang),
              <MapStack values={act.pool1} count={CONV1_CHANNELS} size={POOL1_SIZE} max={maxOf(act.pool1)} stage={fill(strings.stagePool1, lang)} lang={lang} />,
            )}
            {stage(
              fill(strings.stageConv2, lang),
              <MapStack values={act.conv2} count={CONV2_CHANNELS} size={CONV2_SIZE} max={maxOf(act.conv2)} stage={fill(strings.stageConv2, lang)} lang={lang} />,
            )}
            {stage(
              fill(strings.stagePool2, lang),
              <MapStack values={act.pool2} count={CONV2_CHANNELS} size={POOL2_SIZE} max={maxOf(act.pool2)} stage={fill(strings.stagePool2, lang)} lang={lang} />,
            )}
            <p className="lab-hint">{fill(strings.stageDense, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="shift-x"
                label={fill(strings.shiftX, lang)}
                value={drawing.shift[0]}
                min={-MAX_SHIFT}
                max={MAX_SHIFT}
                step={1}
                format={(v) => signed(Math.round(v))}
                onChange={(v) => edit((d) => ({ ...d, shift: [Math.round(v), d.shift[1]] }))}
              />
              <Slider
                id="shift-y"
                label={fill(strings.shiftY, lang)}
                value={drawing.shift[1]}
                min={-MAX_SHIFT}
                max={MAX_SHIFT}
                step={1}
                format={(v) => signed(Math.round(v))}
                onChange={(v) => edit((d) => ({ ...d, shift: [d.shift[0], Math.round(v)] }))}
              />
              <Slider
                id="brush"
                label={fill(strings.brush, lang)}
                value={drawing.brush}
                min={BRUSH_MIN}
                max={BRUSH_MAX}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit((d) => ({ ...d, brush: Math.round(v) }))}
              />
              <label className="mn-check">
                <input
                  type="checkbox"
                  checked={drawing.preprocessing}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    edit((d) => ({ ...d, preprocessing: checked }));
                  }}
                />
                <span>{fill(strings.preprocessing, lang)}</span>
              </label>
            </div>

            <div data-testid="lab-status" role="status" className={BADGE[kind]}>
              <strong>{fill(strings.verdict[kind].label, lang)}</strong>
              <span>{hint}</span>
            </div>
            {offCentre && <p className="mn-note">{fill(strings.offCentre, lang)}</p>}
            {clipped && <p className="mn-note">{fill(strings.clipped, lang)}</p>}

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`(\Delta x,\Delta y)`, value: `(${signed(drawing.shift[0])}, ${signed(drawing.shift[1])})`, testId: 'readout-shift' },
                { label: String.raw`\hat{c}`, value: probabilities ? String(best) : fill(strings.none, lang), testId: 'readout-digit' },
                { label: String.raw`p_{\hat{c}}`, value: probabilities ? percent(probabilities[best]) : fill(strings.none, lang), testId: 'readout-prob' },
                {
                  label: String.raw`p_1-p_2`,
                  value: probabilities ? formatNumber(probabilities[best] - probabilities[second], 3) : fill(strings.none, lang),
                  testId: 'readout-margin',
                },
                {
                  label: String.raw`(\bar{x},\bar{y})`,
                  value: mass ? `(${mass.x.toFixed(1)}, ${mass.y.toFixed(1)})` : fill(strings.none, lang),
                  testId: 'readout-mass',
                },
                {
                  label: String.raw`\mathrm{Acc}_{\mathrm{test}}`,
                  value: stats ? `${(stats.testAccuracy * 100).toFixed(2)}%` : fill(strings.none, lang),
                  testId: 'readout-acc',
                },
              ]}
            />

            <h4 className="lab-subtitle">{fill(strings.kernelTitle, lang, { k: kernelIndex + 1 })}</h4>
            {kernel ? (
              <>
                <KernelView weights={kernel} lang={lang} k={kernelIndex} />
                <p className="mn-caption" data-testid="lab-kernel-info">
                  {fill(strings.kernelInfo, lang, {
                    sum: formatNumber(kernelSum, 3),
                    bias: formatNumber(bias, 3),
                    max: probabilities ? formatNumber(kernelPeak, 3) : fill(strings.none, lang),
                  })}
                </p>
              </>
            ) : (
              <p className="lab-hint">{fill(strings.kernelPick, lang)}</p>
            )}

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

            <h4 className="lab-subtitle">{fill(strings.trainTitle, lang)}</h4>
            {stats && last && untrained ? (
              <>
                <p className="mn-train">
                  {fill(strings.trainSummary, lang, {
                    nTrain: stats.nTrain.toLocaleString(lang === 'it' ? 'it-IT' : 'en-US'),
                    nTest: stats.nTest.toLocaleString(lang === 'it' ? 'it-IT' : 'en-US'),
                    epochs: last.epoch,
                    acc: `${(stats.testAccuracy * 100).toFixed(2)}%`,
                    errors: stats.testErrors,
                    acc0: `${(untrained.testAccuracy * 100).toFixed(1)}%`,
                  })}
                </p>
                {shiftedRow && (
                  <p className="mn-train">
                    {fill(strings.trainShift, lang, { d: shiftedRow.shift, acc: `${(shiftedRow.accuracy * 100).toFixed(1)}%` })}
                  </p>
                )}
                <CurveChart rows={data?.curve ?? []} lang={lang} />
              </>
            ) : (
              <p className="lab-hint">{fill(strings.waiting, lang)}</p>
            )}

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}

