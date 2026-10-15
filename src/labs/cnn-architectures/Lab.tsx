import { useMemo, useState } from 'react';
import BarList, { type BarItem } from '../../components/lab-kit/BarList';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { Tex } from '../../components/lab-kit/tex';
import type { LabProps, ScenarioId } from '../types';
import BlockDiagram from './BlockDiagram';
import ScatterChart from './ScatterChart';
import { blocks } from './blocks';
import { MODELS, getModel, modelIndex, type ModelEntry, type ModelId } from './data';
import {
  AXES,
  CHANNEL_RANGE,
  KERNEL_RANGE,
  PHI_RANGE,
  REDUCTIONS,
  STACK_RANGE,
  calc,
  clampState,
  compound,
  equivalentPhi,
  frontierFor,
  groupDigits,
  round,
  type ArchState,
  type AxisId,
} from './model';
import { getScenario, previewParams, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'cnn-architectures';
const dash = '—';

/** Parameter counts above a million are written in millions so they fit in the bar chart. */
const barCount = (v: number): string => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : groupDigits(v));

const accText = (m: ModelEntry): string => (m.acc1 === null ? dash : `${m.acc1}%`);
const gflopsText = (m: ModelEntry): string => (m.gflops === null ? dash : String(m.gflops));

function detailOf(m: ModelEntry, lang: LabProps['lang'], withGflops: boolean): string {
  if (m.acc1 === null) return fill(strings.detailLeNet, lang, { year: m.year });
  const key = withGflops && m.gflops !== null ? strings.detailImageNetGflops : strings.detailImageNet;
  return fill(key, lang, { year: m.year, acc: round(m.acc1, 1), params: m.paramsM, gflops: m.gflops ?? dash });
}

const axisName = (axis: AxisId, lang: LabProps['lang']): string =>
  fill(axis === 'year' ? strings.chartXYear : axis === 'params' ? strings.chartXParams : strings.chartXGflops, lang);

const text = (en: string, it: string, lang: LabProps['lang']): string => (lang === 'it' ? it : en);

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [state, setState] = useState<ArchState>(full ? firstScenario.params : previewParams);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const model = getModel(state.model);
  const calcResult = useMemo(() => calc(state), [state]);
  const scaling = useMemo(() => compound(state.phi), [state.phi]);

  const edit = (changes: Partial<ArchState>) => {
    setState((current) => clampState({ ...current, ...changes }));
    setAppliedPrompt(null);
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setState(getScenario(id).params);
    setAppliedPrompt(null);
  };
  const tryPrompt = (index: number) => {
    setState(clampState({ ...scenario.params, ...scenario.prompts[index].apply }));
    setAppliedPrompt(index);
  };

  const frontierIds = state.frontier ? frontierFor(state.axis) : [];
  const chartAria = fill(strings.chartAria, lang, {
    n: MODELS.length,
    axis: axisName(state.axis, lang),
    name: model.name,
    detail: detailOf(model, lang, true),
    frontier:
      frontierIds.length > 0
        ? fill(strings.chartFrontierAria, lang, { names: frontierIds.map((id) => getModel(id).name).join(', ') })
        : '',
  });
  const tooltip = (id: ModelId): string => {
    const m = getModel(id);
    return `${m.name}: ${detailOf(m, lang, true)}`;
  };
  const scatterLabels = {
    x: axisName(state.axis, lang),
    y: fill(strings.chartY, lang),
    strip: state.axis === 'gflops' ? fill(strings.chartStripNoGflops, lang) : fill(strings.chartStrip, lang),
  };

  const modelSlider = (
    <Slider
      id="model"
      label={fill(strings.modelSlider, lang)}
      value={modelIndex(state.model)}
      min={0}
      max={MODELS.length - 1}
      step={1}
      format={(v) => MODELS[Math.round(v)].name}
      onChange={(v) => edit({ model: MODELS[Math.round(v)].id })}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <ScatterChart
          axis="year"
          selected={state.model}
          showFrontier={false}
          onSelect={(id) => edit({ model: id })}
          labels={{ ...scatterLabels, x: axisName('year', lang), strip: fill(strings.chartStrip, lang) }}
          ariaLabel={chartAria}
          tooltip={tooltip}
          compact
          testId="lab-chart"
        />
        {modelSlider}
        <p className="lab-hint" data-testid="preview-caption">
          {fill(strings.previewCaption, lang, { name: model.name, detail: detailOf(model, lang, false) })}
        </p>
      </div>
    );
  }

  // ---------------------------------------------------------------------------------------------------------
  // Full lab
  // ---------------------------------------------------------------------------------------------------------
  const axisButtons = (axes: readonly AxisId[]) => (
    <div className="ca-group">
      <p className="ca-group-label" id="ca-axis-label">
        {fill(strings.axisGroup, lang)}
      </p>
      <div className="lab-toolbar ca-toolbar" role="group" aria-labelledby="ca-axis-label">
        {axes.map((axis) => (
          <button
            key={axis}
            type="button"
            className="lk-btn lk-btn-small"
            data-axis={axis}
            aria-pressed={state.axis === axis}
            onClick={() => edit({ axis })}
          >
            {fill(axis === 'year' ? strings.axisYear : axis === 'params' ? strings.axisParams : strings.axisGflops, lang)}
          </button>
        ))}
      </div>
    </div>
  );

  const frontierButtons = (
    <div className="ca-group">
      <p className="ca-group-label" id="ca-frontier-label">
        {fill(strings.frontierGroup, lang)}
      </p>
      <div className="lab-toolbar ca-toolbar" role="group" aria-labelledby="ca-frontier-label">
        <button type="button" className="lk-btn lk-btn-small" data-frontier="on" aria-pressed={state.frontier} onClick={() => edit({ frontier: true })}>
          {fill(strings.frontierOn, lang)}
        </button>
        <button type="button" className="lk-btn lk-btn-small" data-frontier="off" aria-pressed={!state.frontier} onClick={() => edit({ frontier: false })}>
          {fill(strings.frontierOff, lang)}
        </button>
      </div>
    </div>
  );

  const scatter = (
    <ScatterChart
      axis={state.axis}
      selected={state.model}
      showFrontier={state.frontier}
      onSelect={(id) => edit({ model: id })}
      labels={scatterLabels}
      ariaLabel={chartAria}
      tooltip={tooltip}
      testId="lab-chart"
    />
  );

  const block = blocks[model.block];

  // --- easy: timeline ---------------------------------------------------------------------------------------
  const easyCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.timelineTitle, lang)}</h4>
      {axisButtons(AXES)}
      {scatter}
      <p className="ca-source">{fill(strings.notTable, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.blockTitle, lang)}</h4>
      <p className="ca-block-title">{block.title[lang]}</p>
      <BlockDiagram spec={block} lang={lang} testId="lab-block" />
      <p className="ca-caption">{block.caption[lang]}</p>
    </>
  );
  const easyReadout = [
    { label: String.raw`\text{${text('model', 'modello', lang)}}`, value: model.name, testId: 'readout-model' },
    { label: String.raw`\text{${text('year', 'anno', lang)}}`, value: String(model.year), testId: 'readout-year' },
    { label: String.raw`\text{top-1}`, value: accText(model), testId: 'readout-acc1' },
    { label: String.raw`\text{top-5}`, value: model.acc5 === null ? dash : `${model.acc5}%`, testId: 'readout-acc5' },
    { label: String.raw`\text{${text('params', 'param.', lang)}}`, value: `${model.paramsM}M`, testId: 'readout-params' },
    { label: String.raw`\text{GFLOPs}`, value: gflopsText(model), testId: 'readout-gflops' },
    { label: String.raw`\text{${text('layers', 'strati', lang)}}`, value: model.layers === null ? dash : String(model.layers), testId: 'readout-layers' },
  ];
  const easyStatus =
    model.acc1 === null
      ? { cls: 'slow', label: fill(strings.statusNoImageNet, lang), hint: fill(strings.statusNoImageNetHint, lang, { name: model.name }) }
      : { cls: 'converged', label: fill(strings.statusImageNet, lang), hint: fill(strings.statusImageNetHint, lang, { weights: model.weights ?? dash }) };
  const easyControls = (
    <div className="lab-controls">
      {modelSlider}
    </div>
  );
  const easyLegend = [
    { swatchClass: 'ca-sw-dot', label: fill(strings.legendDot, lang) },
    { swatchClass: 'ca-sw-selected', label: fill(strings.legendSelected, lang) },
    { swatchClass: 'ca-sw-hollow', label: fill(strings.legendHollow, lang) },
    { swatchClass: 'ca-sw-conv', label: fill(strings.legendConv, lang) },
    { swatchClass: 'ca-sw-pool', label: fill(strings.legendPool, lang) },
    { swatchClass: 'ca-sw-plain', label: fill(strings.legendPlain, lang) },
    { swatchClass: 'ca-sw-join', label: fill(strings.legendJoin, lang) },
    { swatchClass: 'ca-sw-skip', label: fill(strings.legendSkip, lang) },
  ];

  // --- medium: calculator -----------------------------------------------------------------------------------
  const barsA: BarItem[] = [
    { label: fill(strings.barSingle, lang, { k: state.k }), value: calcResult.single, className: 'ca-bar-base' },
    { label: fill(strings.barStack, lang, { n: state.n }), value: calcResult.stack, className: 'ca-bar-alt' },
  ];
  const barsB: BarItem[] = [
    { label: fill(strings.barBasic, lang), value: calcResult.basic, className: 'ca-bar-base' },
    { label: fill(strings.barBottleneck, lang), value: calcResult.bottleneck, className: 'ca-bar-alt' },
  ];
  const barsC: BarItem[] = [
    { label: fill(strings.barStandard, lang, { k: state.k }), value: calcResult.standard, className: 'ca-bar-base' },
    { label: fill(strings.barSeparable, lang), value: calcResult.separable, className: 'ca-bar-alt' },
  ];
  const mediumCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.calcATitle, lang)}</h4>
      <BarList
        items={barsA}
        format={barCount}
        testId="lab-bars-a"
        ariaLabel={fill(strings.barAriaA, lang, { k: state.k, n: state.n, single: groupDigits(calcResult.single), stack: groupDigits(calcResult.stack) })}
      />
      <p className="ca-note">{fill(strings.calcANote, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.calcBTitle, lang)}</h4>
      <BarList
        items={barsB}
        format={barCount}
        testId="lab-bars-b"
        ariaLabel={fill(strings.barAriaB, lang, { r: state.r, basic: groupDigits(calcResult.basic), bottleneck: groupDigits(calcResult.bottleneck) })}
      />
      <p className="ca-note">{fill(strings.calcBNote, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.calcCTitle, lang)}</h4>
      <BarList
        items={barsC}
        format={barCount}
        testId="lab-bars-c"
        ariaLabel={fill(strings.barAriaC, lang, { standard: groupDigits(calcResult.standard), separable: groupDigits(calcResult.separable) })}
      />
      <p className="ca-note">{fill(strings.calcCNote, lang)}</p>
    </>
  );
  const mediumReadout = [
    { label: String.raw`P_{k\times k}`, value: groupDigits(calcResult.single), testId: 'readout-single' },
    { label: String.raw`P_{\text{${text('stack', 'pila', lang)}}}`, value: groupDigits(calcResult.stack), testId: 'readout-stack' },
    { label: String.raw`P_{\text{${text('stack', 'pila', lang)}}}/P_{k\times k}`, value: round(calcResult.stackOverSingle, 3).toFixed(3), testId: 'readout-stack-ratio' },
    { label: String.raw`r_{k\times k}\,/\,r_{\text{${text('stack', 'pila', lang)}}}`, value: `${calcResult.singleRF} / ${calcResult.stackRF}`, testId: 'readout-rf' },
    { label: String.raw`P_{3\times3,3\times3}`, value: groupDigits(calcResult.basic), testId: 'readout-basic' },
    { label: String.raw`P_{\text{bottleneck}}`, value: groupDigits(calcResult.bottleneck), testId: 'readout-bottleneck' },
    { label: String.raw`P_{3\times3,3\times3}/P_{\text{bottleneck}}`, value: `${round(calcResult.basicOverBottleneck, 1).toFixed(1)}×`, testId: 'readout-bottleneck-ratio' },
    { label: String.raw`P_{\text{std}}`, value: groupDigits(calcResult.standard), testId: 'readout-standard' },
    { label: String.raw`P_{\text{sep}}`, value: groupDigits(calcResult.separable), testId: 'readout-separable' },
    { label: String.raw`P_{\text{std}}/P_{\text{sep}}`, value: `${round(calcResult.standardOverSeparable, 2).toFixed(2)}×`, testId: 'readout-separable-ratio' },
    { label: String.raw`1/C'+1/k^2`, value: round(calcResult.formulaRatio, 4).toFixed(4), testId: 'readout-formula' },
  ];
  const sameField = calcResult.singleRF === calcResult.stackRF;
  const mediumStatus = sameField
    ? { cls: 'converged', label: fill(strings.statusSameField, lang), hint: fill(strings.statusSameFieldHint, lang, { k: state.k }) }
    : { cls: 'slow', label: fill(strings.statusOtherField, lang), hint: fill(strings.statusOtherFieldHint, lang, { k: calcResult.singleRF, r: calcResult.stackRF }) };
  const mediumControls = (
    <div className="lab-controls">
      <Slider
        id="channels"
        label={fill(strings.sliderC, lang)}
        value={state.C}
        min={CHANNEL_RANGE.min}
        max={CHANNEL_RANGE.max}
        step={CHANNEL_RANGE.step}
        scale="log"
        format={(v) => String(Math.round(v))}
        onChange={(C) => edit({ C })}
      />
      <Slider
        id="kernel"
        label={fill(strings.sliderK, lang)}
        value={state.k}
        min={KERNEL_RANGE.min}
        max={KERNEL_RANGE.max}
        step={KERNEL_RANGE.step}
        format={(v) => `${Math.round(v)}×${Math.round(v)}`}
        onChange={(k) => edit({ k })}
      />
      <Slider
        id="stack"
        label={fill(strings.sliderN, lang)}
        value={state.n}
        min={STACK_RANGE.min}
        max={STACK_RANGE.max}
        step={STACK_RANGE.step}
        format={(v) => String(Math.round(v))}
        onChange={(n) => edit({ n })}
      />
      <Slider
        id="cout"
        label={fill(strings.sliderCout, lang)}
        value={state.cout}
        min={CHANNEL_RANGE.min}
        max={CHANNEL_RANGE.max}
        step={CHANNEL_RANGE.step}
        scale="log"
        format={(v) => String(Math.round(v))}
        onChange={(cout) => edit({ cout })}
      />
      <div className="ca-group">
        <p className="ca-group-label" id="ca-r-label">
          {fill(strings.reductionGroup, lang)}
        </p>
        <div className="lab-toolbar ca-toolbar" role="group" aria-labelledby="ca-r-label">
          {REDUCTIONS.map((r) => (
            <button key={r} type="button" className="lk-btn lk-btn-small" data-reduction={r} aria-pressed={state.r === r} onClick={() => edit({ r })}>
              {`C/${r}`}
            </button>
          ))}
        </div>
      </div>
      <div className="ca-group">
        <p className="ca-group-label" id="ca-bias-label">
          {fill(strings.biasGroup, lang)}
        </p>
        <div className="lab-toolbar ca-toolbar" role="group" aria-labelledby="ca-bias-label">
          <button type="button" className="lk-btn lk-btn-small" data-bias="on" aria-pressed={state.bias} onClick={() => edit({ bias: true })}>
            {fill(strings.yes, lang)}
          </button>
          <button type="button" className="lk-btn lk-btn-small" data-bias="off" aria-pressed={!state.bias} onClick={() => edit({ bias: false })}>
            {fill(strings.no, lang)}
          </button>
        </div>
      </div>
    </div>
  );
  const mediumLegend = [
    { swatchClass: 'ca-bar-base', label: fill(strings.legendBarBase, lang) },
    { swatchClass: 'ca-bar-alt', label: fill(strings.legendBarAlt, lang) },
  ];

  // --- hard: efficiency ---------------------------------------------------------------------------------------
  const scalingBars: BarItem[] = [
    { label: fill(strings.barDepth, lang), value: scaling.depth, className: 'ca-bar-alt' },
    { label: fill(strings.barWidth, lang), value: scaling.width, className: 'ca-bar-alt' },
    { label: fill(strings.barResolution, lang), value: scaling.resolution, className: 'ca-bar-alt' },
    { label: fill(strings.barFlops, lang), value: scaling.flops, reference: scaling.nominal, className: 'ca-bar-base' },
  ];
  const hardCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.frontierTitle, lang)}</h4>
      {axisButtons(['gflops', 'params'])}
      {scatter}
      <p className="ca-source">{fill(strings.notTable, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.scalingTitle, lang)}</h4>
      <BarList
        items={scalingBars}
        format={(v) => `×${round(v, 2)}`}
        testId="lab-scaling-bars"
        ariaLabel={fill(strings.scalingAria, lang, {
          phi: state.phi,
          depth: round(scaling.depth, 2),
          width: round(scaling.width, 2),
          resolution: round(scaling.resolution, 2),
          flops: round(scaling.flops, 1),
          nominal: scaling.nominal,
        })}
      />
      <div className="lab-formula">
        <Tex
          tex={String.raw`f_{\text{${text('depth', 'prof', lang)}}}=\alpha^{\varphi},\; f_{\text{${text('width', 'larg', lang)}}}=\beta^{\varphi},\; f_{\text{${text('res', 'ris', lang)}}}=\gamma^{\varphi}`}
        />
      </div>
      <div className="lab-formula">
        <Tex
          tex={String.raw`\text{FLOPs}\propto f_{\text{${text('depth', 'prof', lang)}}}f_{\text{${text('width', 'larg', lang)}}}^{2}f_{\text{${text('res', 'ris', lang)}}}^{2}=(\alpha\beta^{2}\gamma^{2})^{\varphi}`}
        />
      </div>
      <p className="ca-note">{fill(strings.scalingNote, lang)}</p>
    </>
  );
  const phiEq = equivalentPhi(state.model);
  const onFrontier = state.axis === 'year' ? null : frontierFor(state.axis).includes(state.model);
  const hardReadout = [
    { label: String.raw`\varphi`, value: String(state.phi), testId: 'readout-phi' },
    { label: String.raw`\alpha^{\varphi}`, value: `×${round(scaling.depth, 2)}`, testId: 'readout-depth' },
    { label: String.raw`\beta^{\varphi}`, value: `×${round(scaling.width, 2)}`, testId: 'readout-width' },
    { label: String.raw`\gamma^{\varphi}\cdot 224`, value: `${scaling.pixels} px`, testId: 'readout-pixels' },
    { label: String.raw`(\alpha\beta^{2}\gamma^{2})^{\varphi}`, value: `×${round(scaling.flops, 1)}`, testId: 'readout-flops' },
    { label: String.raw`2^{\varphi}`, value: `×${scaling.nominal}`, testId: 'readout-nominal' },
    { label: String.raw`\text{${text('model', 'modello', lang)}}`, value: model.name, testId: 'readout-model' },
    { label: String.raw`\text{top-1}`, value: accText(model), testId: 'readout-acc1' },
    { label: String.raw`\text{GFLOPs}`, value: gflopsText(model), testId: 'readout-gflops' },
    { label: String.raw`\text{${text('params', 'param.', lang)}}`, value: `${model.paramsM}M`, testId: 'readout-params' },
    { label: String.raw`\varphi_{\text{eq}}`, value: phiEq === null ? dash : round(phiEq, 2).toFixed(2), testId: 'readout-phi-eq' },
  ];
  const costWord = fill(state.axis === 'gflops' ? strings.costGflops : strings.costParams, lang);
  const hardStatus =
    onFrontier === null
      ? { cls: 'slow', label: fill(strings.statusNoFrontier, lang), hint: fill(strings.statusNoFrontierHint, lang) }
      : model.acc1 === null
        ? { cls: 'slow', label: fill(strings.statusNoImageNet, lang), hint: fill(strings.statusNoImageNetHint, lang, { name: model.name }) }
        : onFrontier
          ? { cls: 'converged', label: fill(strings.statusFrontier, lang), hint: fill(strings.statusFrontierHint, lang, { name: model.name, cost: costWord }) }
          : { cls: 'slow', label: fill(strings.statusDominated, lang), hint: fill(strings.statusDominatedHint, lang, { name: model.name, cost: costWord }) };
  const hardControls = (
    <div className="lab-controls">
      <Slider
        id="phi"
        label={fill(strings.sliderPhi, lang)}
        value={state.phi}
        min={PHI_RANGE.min}
        max={PHI_RANGE.max}
        step={PHI_RANGE.step}
        format={(v) => String(Math.round(v))}
        onChange={(phi) => edit({ phi })}
      />
      {modelSlider}
      {frontierButtons}
    </div>
  );
  const hardLegend = [
    { swatchClass: 'ca-sw-dot', label: fill(strings.legendDot, lang) },
    { swatchClass: 'ca-sw-selected', label: fill(strings.legendSelected, lang) },
    { swatchClass: 'ca-sw-frontier', label: fill(strings.legendFrontier, lang) },
    { swatchClass: 'ca-bar-alt', label: fill(strings.legendBarDim, lang) },
    { swatchClass: 'ca-bar-base', label: fill(strings.legendBarFlops, lang) },
  ];

  const panels = {
    easy: { charts: easyCharts, controls: easyControls, readout: easyReadout, status: easyStatus, legend: easyLegend, how: strings.howEasy },
    medium: { charts: mediumCharts, controls: mediumControls, readout: mediumReadout, status: mediumStatus, legend: mediumLegend, how: strings.howMedium },
    hard: { charts: hardCharts, controls: hardControls, readout: hardReadout, status: hardStatus, legend: hardLegend, how: strings.howHard },
  } as const;
  const panel = panels[scenarioId];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-scenario-id={scenarioId} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <div className="lab-grid">
          <div className="lab-chart-col">{panel.charts}</div>
          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            {panel.controls}
            <div data-testid="lab-status" className={`lk-badge lk-badge-${panel.status.cls}`} role="status">
              <strong>{panel.status.label}</strong>
              <span>{panel.status.hint}</span>
            </div>
            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={panel.readout} />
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
            <Legend lang={lang} items={panel.legend} howToRead={fill(panel.how, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
