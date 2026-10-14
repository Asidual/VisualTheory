import { useEffect, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import MatrixView from './MatrixView';
import NetworkDiagram, { shortNumber, type Selection } from './NetworkDiagram';
import { forward, formatShape, inactiveCount, layerShapes, networks, neuronBreakdown, paramCount, type Network } from './model';
import { BATCH_RANGE, INPUT_RANGE, getScenario, scenarios, type MlpParams } from './scenarios';
import { fill, strings } from './strings';
import './mlp.css';

const LAB_ID = 'mlp';
const STEP_MS = 900;
const CLASS_NAMES: Record<string, string[]> = { classifier: ['A', 'B'], deep: ['1', '2', '3'] };

type Speed = 1 | 2 | 4;

const tex = (s: string, display = false) => renderTex(s, { throwOnError: false, displayMode: display });
/** A number inside TeX: rounded to 2 decimals. */
const n2 = (v: number) => String(Math.round(v * 100) / 100);
const fixed2 = (v: number) => v.toFixed(2);

function activationName(net: Network, layer: number, lang: LabProps['lang']): string {
  if (layer === net.sizes.length - 1) return fill(net.output === 'softmax' ? strings.actSoftmax : strings.actIdentity, lang);
  return fill(net.hidden === 'relu' ? strings.actReLU : strings.actTanh, lang);
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  // The preview is always the XOR network with x₂ = 1: sliding x₁ makes the output go from 1 to 0.
  const [params, setParams] = useState<MlpParams>(full ? first.params : { network: 'xor', x: [0.5, 1], batch: 1, step: 2 });
  const [selected, setSelected] = useState<Selection>({ layer: 1, index: 0 });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const net = networks[params.network];
  const L = net.sizes.length - 1;
  const trace = useMemo(() => forward(net, params.x), [net, params.x]);

  // Forward-pass animation: reveal one layer per tick.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setParams((p) => {
        if (p.step >= L) return p;
        return { ...p, step: p.step + 1 };
      });
    }, STEP_MS / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, L]);
  useEffect(() => {
    if (playing && params.step >= L) setPlaying(false);
  }, [playing, params.step, L]);

  const edit = (changes: Partial<MlpParams>) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
  };
  const setInput = (index: number, value: number) => {
    const x = params.x.slice();
    x[index] = value;
    edit({ x });
  };

  const layerTitles = net.sizes.map((size, l) =>
    l === 0
      ? `${fill(strings.layerInput, lang)} (${size})`
      : l === L
        ? `${fill(strings.layerOutput, lang)} (${size}, ${activationName(net, l, lang)})`
        : `${fill(strings.layerHidden, lang, { l })} (${size}, ${activationName(net, l, lang)})`,
  );
  const neuronLabel = (l: number, j: number, computed: boolean) =>
    computed
      ? fill(strings.neuronAria, lang, { j: j + 1, l, z: shortNumber(trace.layers[l - 1].z[j]), a: shortNumber(trace.layers[l - 1].a[j]) })
      : fill(strings.neuronAriaPending, lang, { j: j + 1, l });
  const diagramAria = fill(strings.diagramAria, lang, {
    sizes: net.sizes.join('-'),
    layers: net.sizes.length,
    out: formatVec(trace.output),
  });

  /* ---------------------------------- preview -------------------------------------------------- */
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <NetworkDiagram
          net={net}
          trace={trace}
          step={L}
          selected={null}
          interactive={false}
          layerTitles={layerTitles}
          neuronLabel={neuronLabel}
          ariaLabel={diagramAria}
          regionLabel={fill(strings.diagramRegion, lang)}
          testId="lab-chart"
        />
        <Slider
          id="x1"
          label={fill(strings.input, lang, { n: '₁' })}
          value={params.x[0]}
          min={0}
          max={1}
          step={0.05}
          format={fixed2}
          onChange={(v) => edit({ x: [v, params.x[1]] })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  /* ------------------------------------ full lab ------------------------------------------------ */
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setPlaying(false);
    setSelected({ layer: 1, index: 0 });
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setPlaying(false);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (prefersReducedMotion()) {
      edit({ step: L });
      return;
    }
    if (params.step >= L) edit({ step: 0 });
    setPlaying(true);
  };

  const sel = selected.layer <= L ? selected : { layer: 1, index: 0 };
  const breakdown = neuronBreakdown(net, trace, sel.layer, sel.index);
  const isOutput = sel.layer === L;
  const shapes = layerShapes(net.sizes, sel.layer, params.batch);
  const shapeSummary = `${formatShape(shapes.W)} · ${formatShape(shapes.A)} = ${formatShape(shapes.Z)}`;

  const j = sel.index + 1;
  const termsTex = breakdown.terms.map((term) => `(${n2(term.weight)})(${n2(term.input)})`).join(' + ');
  const sumTex = String.raw`\begin{aligned} z^{(${sel.layer})}_{${j}} &= \sum_{k} W^{(${sel.layer})}_{${j}k}\, a^{(${sel.layer - 1})}_{k} + b^{(${sel.layer})}_{${j}} \\ &= ${termsTex} + (${n2(breakdown.bias)}) \\ &= ${n2(breakdown.z)} \end{aligned}`;
  const activationTex = isOutput
    ? net.output === 'softmax'
      ? String.raw`a^{(${sel.layer})}_{${sel.index + 1}} = \frac{e^{z_{${sel.index + 1}}}}{\sum_i e^{z_i}} = ${n2(breakdown.a)}`
      : String.raw`a^{(${sel.layer})}_{${sel.index + 1}} = z^{(${sel.layer})}_{${sel.index + 1}} = ${n2(breakdown.a)}`
    : net.hidden === 'relu'
      ? String.raw`a^{(${sel.layer})}_{${sel.index + 1}} = \mathrm{ReLU}(${n2(breakdown.z)}) = ${n2(breakdown.a)}`
      : String.raw`a^{(${sel.layer})}_{${sel.index + 1}} = \tanh(${n2(breakdown.z)}) = ${n2(breakdown.a)}`;

  const aPrev = sel.layer === 1 ? trace.input : trace.layers[sel.layer - 2].a;
  const matrixTex = String.raw`\underbrace{\mathbf{Z}^{(${sel.layer})}}_{${shapes.Z[0]}\times ${shapes.Z[1]}} = \underbrace{\mathbf{W}^{(${sel.layer})}}_{${shapes.W[0]}\times ${shapes.W[1]}}\;\underbrace{\mathbf{A}^{(${sel.layer - 1})}}_{${shapes.A[0]}\times ${shapes.A[1]}} + \underbrace{\mathbf{b}^{(${sel.layer})}}_{${shapes.b[0]}\times ${shapes.b[1]}}`;
  const more = params.batch > 1;

  const hiddenTotal = net.sizes.slice(1, L).reduce((a, b) => a + b, 0);
  const hiddenOff = net.hidden === 'relu' ? Array.from({ length: L - 1 }, (_, i) => inactiveCount(trace, i + 1)).reduce((a, b) => a + b, 0) : 0;
  const best = trace.output.indexOf(Math.max(...trace.output));
  const classNames = CLASS_NAMES[params.network];
  const statusMain =
    net.output === 'softmax' && classNames
      ? `${fill(strings.statusClass, lang)}: ${classNames[best]} (p = ${formatNumber(trace.output[best])})`
      : `${fill(strings.statusOutput, lang)}: ŷ = ${formatVec(trace.output)}`;
  const statusOff = net.hidden === 'relu' ? ` · ${fill(strings.statusOff, lang)}: ${hiddenOff}/${hiddenTotal}` : '';

  const legendItems = [
    { swatchClass: 'mlp-sw-pos', label: fill(strings.legendPositive, lang) },
    { swatchClass: 'mlp-sw-neg', label: fill(strings.legendNegative, lang) },
    { swatchClass: 'mlp-sw-on', label: fill(strings.legendOn, lang) },
    ...(net.hidden === 'relu' ? [{ swatchClass: 'mlp-sw-off', label: fill(strings.legendOff, lang) }] : []),
    { swatchClass: 'mlp-sw-sel', label: fill(strings.legendSelected, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" className="lab lab-full">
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
            <NetworkDiagram
              net={net}
              trace={trace}
              step={params.step}
              selected={sel}
              interactive
              onSelect={setSelected}
              layerTitles={layerTitles}
              neuronLabel={neuronLabel}
              ariaLabel={diagramAria}
              regionLabel={fill(strings.diagramRegion, lang)}
              testId="lab-chart"
            />
            <p className="lab-hint">{fill(strings.selectHint, lang)}</p>

            <h4 className="lab-subtitle">{fill(strings.stepTitle, lang)}</h4>
            <StepControls
              lang={lang}
              playing={playing}
              atEnd={params.step >= L}
              step={params.step}
              total={L}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                edit({ step: Math.min(L, params.step + 1) });
              }}
              onReset={() => {
                setPlaying(false);
                edit({ step: 0 });
              }}
              onSpeed={setSpeed}
            />

            <div className="mlp-panel" data-testid="mlp-neuron-panel">
              <p className="mlp-panel-title">
                {fill(strings.computeTitle, lang)}: {fill(strings.neuronTitle, lang, { j: sel.index + 1, l: sel.layer })}
              </p>
              {sel.layer > params.step && <p className="mlp-note">{fill(strings.notYet, lang)}</p>}
              <div className="mlp-eq" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(sumTex, true) }} />
              <div className="mlp-eq" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(activationTex, true) }} />
            </div>

            <div className="mlp-panel" data-testid="mlp-matrix-panel">
              <p className="mlp-panel-title">{fill(strings.matrixTitle, lang)}</p>
              <div className="mlp-eq" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(matrixTex, true) }} />
              <div className="mlp-matrices">
                <MatrixView
                  values={net.weights[sel.layer - 1]}
                  label={`W${sel.layer} ${formatShape(shapes.W)}`}
                  highlightRow={sel.index}
                  caption={`W⁽${sel.layer}⁾ · ${formatShape(shapes.W)}`}
                />
                <span className="mlp-op" aria-hidden="true">
                  ×
                </span>
                <MatrixView
                  values={aPrev.map((v) => [v])}
                  label={`A${sel.layer - 1} ${formatShape(shapes.A)}`}
                  caption={`A⁽${sel.layer - 1}⁾ · ${formatShape(shapes.A)}`}
                  moreColumns={more}
                />
                <span className="mlp-op" aria-hidden="true">
                  +
                </span>
                <MatrixView
                  values={net.biases[sel.layer - 1].map((v) => [v])}
                  label={`b${sel.layer} ${formatShape(shapes.b)}`}
                  highlightRow={sel.index}
                  caption={`b⁽${sel.layer}⁾ · ${formatShape(shapes.b)}`}
                />
                <span className="mlp-op" aria-hidden="true">
                  =
                </span>
                <MatrixView
                  values={trace.layers[sel.layer - 1].z.map((v) => [v])}
                  label={`Z${sel.layer} ${formatShape(shapes.Z)}`}
                  highlightRow={sel.index}
                  caption={`Z⁽${sel.layer}⁾ · ${formatShape(shapes.Z)}`}
                  moreColumns={more}
                />
              </div>
              {more && <p className="mlp-note">{fill(strings.batchNote, lang, { b: params.batch })}</p>}
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {params.x.map((value, i) => (
                <Slider
                  key={i}
                  id={`x${i + 1}`}
                  label={fill(strings.input, lang, { n: String.fromCharCode(0x2080 + i + 1) })}
                  value={value}
                  min={INPUT_RANGE.min}
                  max={INPUT_RANGE.max}
                  step={INPUT_RANGE.step}
                  format={fixed2}
                  onChange={(v) => setInput(i, v)}
                />
              ))}
              {params.network !== 'xor' && (
                <Slider
                  id="batch"
                  label={fill(strings.batch, lang)}
                  value={params.batch}
                  min={BATCH_RANGE.min}
                  max={BATCH_RANGE.max}
                  step={BATCH_RANGE.step}
                  format={(v) => String(v)}
                  onChange={(v) => edit({ batch: v })}
                />
              )}
            </div>

            <div data-testid="lab-status" className="lk-badge" role="status">
              <strong>{statusMain}</strong>
              <span>{statusOff.replace(/^ · /, '') || net.sizes.join('-')}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\mathbf{x}`, value: formatVec(params.x), testId: 'readout-x' },
                { label: String.raw`\hat{\mathbf{y}}`, value: formatVec(trace.output), testId: 'readout-y' },
                { label: String.raw`\#\boldsymbol{\theta}`, value: `${paramCount(net.sizes)} (${net.sizes.join('-')})`, testId: 'readout-params' },
                { label: String.raw`\mathbf{W}^{(${sel.layer})}\mathbf{A}^{(${sel.layer - 1})}`, value: shapeSummary, testId: 'readout-shapes' },
                { label: String.raw`k`, value: `${params.step}/${L}`, testId: 'readout-step' },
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
