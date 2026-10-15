import { useMemo, useState, type ReactNode } from 'react';
import BarList from '../../components/lab-kit/BarList';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { useMnistData } from '../mnist-live/data';
import DrawPad from '../mnist-live/DrawPad';
import { BRUSH_DEFAULT, forward, type Point, type Stroke } from '../mnist-live/model';
import { css as drawPadCss } from '../mnist-live/styles';
import type { LabProps, ScenarioId } from '../types';
import { MapPanel, outlinePath, type PatchBox, type ViewScheme } from './MapPanel';
import { INPUT, OCCLUSION_SIZES, argMax, peak, percent, ranking, total, type MapKind, type Method } from './model';
import { getScenario, previewParams, scenarios } from './scenarios';
import { ASCENT_STEPS, MAP_KINDS, cellValuesFit, cosine, findSample, inkMask, mapOf, sampleImage, type CnnParams } from './scene';
import { fill, levelNames, mapTitles, methodLabels, scaleNotes, strings } from './strings';
import { css } from './styles';
import { useAnalysis } from './useAnalysis';

const LAB_ID = 'cnn-interpretability';
const METHOD_ORDER: readonly Method[] = ['saliency', 'gradxinput', 'occlusion', 'gradcam', 'ascent'];
const SCHEME: Record<MapKind, ViewScheme> = { saliency: 'sequential', gradxinput: 'diverging', occlusion: 'diverging', gradcam: 'sequential' };
const BLANK = new Float64Array(INPUT * INPUT);
const GRAY_DOMAIN = [0, 1] as const;
const dash = '—';

type Speed = 1 | 2 | 4;
type StatusKey = keyof typeof strings.status;
type Badge = 'neutral' | 'converged' | 'slow' | 'oscillating';

const BADGE: Record<Badge, string> = {
  neutral: 'lk-badge',
  converged: 'lk-badge lk-badge-converged',
  slow: 'lk-badge lk-badge-slow',
  oscillating: 'lk-badge lk-badge-oscillating',
};

const signed = (v: number, digits = 1): string => (v < 0 ? `−${Math.abs(v).toFixed(digits)}` : `+${v.toFixed(digits)}`);
const two = (v: number): string => (Number.isFinite(v) ? (v < 0 ? '−' : '') + Math.abs(v).toFixed(2) : dash);

/** Domain of the colour scale of a map: [0, max] for the non-negative ones, [−m, m] for the signed ones. */
function domainOf(map: ArrayLike<number>, scheme: ViewScheme): readonly [number, number] {
  const m = peak(map);
  return scheme === 'diverging' ? [-m, m] : [0, m];
}

/** The occlusion patch that lowers the score the most, as a rectangle clipped to the image (pixels). */
function bestPatch(map: ArrayLike<number>, size: number): PatchBox | null {
  const at = argMax(map);
  if (!(map[at] > 0)) return null;
  const gx = Math.floor((at % INPUT) / 2);
  const gy = Math.floor(Math.floor(at / INPUT) / 2);
  const left = 2 * gx + 1 - size / 2;
  const top = 2 * gy + 1 - size / 2;
  return { x0: Math.max(0, left), y0: Math.max(0, top), x1: Math.min(INPUT, left + size), y1: Math.min(INPUT, top + size) };
}

/**
 * The 8 x 8 weighted sum before the ReLU. Its numbers (`−0.0029`, `7.3e-4`) are wider than a cell on a phone, where
 * the kit prints them anyway and they overlap: they are shown only when the longest one fits. The box is measured
 * with the same clamp as the kit Heatmap, so both agree on the cell size.
 */
function RawMap({ raw, scaleLabel, ariaLabel }: { raw: ArrayLike<number>; scaleLabel: string; ariaLabel: string }) {
  const { ref, width } = useMeasuredWidth(360, 220, 640);
  return (
    <div ref={ref}>
      <Heatmap
        values={Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => raw[8 * r + c]))}
        scheme="diverging"
        digits={2}
        showValues={cellValuesFit(raw, 8, width)}
        scaleLabel={scaleLabel}
        ariaLabel={ariaLabel}
        testId="lab-raw"
      />
    </div>
  );
}

function LoadState({ lang, status, retry }: { lang: LabProps['lang']; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="ci-state" role="status">
        <p>{fill(strings.loading, lang)}</p>
      </div>
    );
  }
  return (
    <div className="ci-state ci-state-error" role="alert">
      <p>{fill(strings.loadError, lang)}</p>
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
  const [params, setParams] = useState<CnnParams>(full ? firstScenario.params : previewParams);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [showOutline, setShowOutline] = useState(true);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [step, setStep] = useStepper(ASCENT_STEPS + 1, { playing, speed, onEnd: () => setPlaying(false), initial: params.step });

  const scenario = getScenario(scenarioId);
  const { raster, image, act, best, second, c, maps, sanity, run } = useAnalysis(data, params, strokes);
  const outline = useMemo(() => (image && showOutline ? outlinePath(inkMask(image)) : null), [image, showOutline]);

  /** Any manual change: the guided prompt that was applied no longer describes what is on screen, and a run starts over. */
  const edit = (patch: Partial<CnnParams>) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...patch }));
    setPlaying(false);
    setStep(0);
  };
  const load = (next: CnnParams) => {
    setParams(next);
    setStrokes([]);
    setPlaying(false);
    setStep(next.step);
  };
  const pickSample = (id: string) => {
    setStrokes([]);
    edit({ sample: id, cls: null });
  };
  const clear = () => {
    setStrokes([]);
    edit({ sample: '', cls: null });
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    load(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    load({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const startStroke = (p: Point) => {
    setAppliedPrompt(null);
    setStrokes((s) => [...s, { r: BRUSH_DEFAULT, points: [[p[0], p[1]]] }]);
  };
  const extendStroke = (p: Point) =>
    setStrokes((s) => {
      const last = s[s.length - 1];
      if (!last) return s;
      const previous = last.points[last.points.length - 1];
      if (Math.hypot(p[0] - previous[0], p[1] - previous[1]) < 2) return s;
      return [...s.slice(0, -1), { ...last, points: [...last.points, p] }];
    });

  const method = params.method;
  const ascending = method === 'ascent';
  const kind: MapKind | null = method === 'ascent' ? null : method;
  const probabilities = act?.probabilities ?? null;
  const dashOr = (value: string): string => (act ? value : dash);

  // ---- The map panels ------------------------------------------------------------------------
  const map = kind && maps ? mapOf(maps, kind) : null;
  const scheme = kind ? SCHEME[kind] : 'gray';
  const emptyCam = kind === 'gradcam' && maps !== null && maps.gradcam.map.every((v) => v === 0);
  const patch = kind === 'occlusion' && map ? bestPatch(map, params.patch) : null;
  const randomMap = kind && sanity ? mapOf(sanity.maps, kind) : null;
  const realDigit = data && ascending ? findSample(data.samples, `d${c}`) : null;
  const stepImage = run ? run.images[Math.min(step, ASCENT_STEPS)] : null;
  const stepProbabilities = useMemo(() => (data && stepImage ? forward(data.network, stepImage).probabilities : null), [data, stepImage]);
  const showStep = step > 0;

  const mapPanel = (title: string, values: ArrayLike<number> | null, extra: { patch?: PatchBox | null; outlineOn?: boolean; testId?: string } = {}) => {
    const shown = values ?? BLANK;
    const domain = kind ? domainOf(shown, scheme) : GRAY_DOMAIN;
    return (
      <MapPanel
        title={title}
        values={shown}
        domain={domain}
        scheme={scheme}
        outline={extra.outlineOn === false ? null : outline}
        patch={extra.patch ?? null}
        scaleNote={kind ? fill(scaleNotes[kind], lang) : undefined}
        label={fill(strings.mapAria, lang, { title, c, note: kind ? fill(scaleNotes[kind], lang) : '' })}
        testId={extra.testId}
      />
    );
  };

  const inputPanel = (
    <MapPanel
      title={fill(strings.inputPanel, lang)}
      values={image ?? BLANK}
      domain={GRAY_DOMAIN}
      scheme="gray"
      outline={null}
      patch={patch}
      scaleNote={fill(strings.grayNote, lang)}
      label={fill(strings.inputAria, lang)}
      testId="lab-input"
    />
  );

  // ---- Preview -------------------------------------------------------------------------------
  if (!full) {
    const cam = maps?.gradcam;
    const cells = cam ? cam.map.filter((v) => v > 0).length : 0;
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" data-class={act ? c : undefined} data-cells={cam ? cells : undefined} className="lab lab-preview lab-cnni">
        <style>{css}</style>
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}
        <div className="ci-row">
          {inputPanel}
          <MapPanel
            title={fill(mapTitles.gradcam, lang)}
            values={cam?.big ?? BLANK}
            domain={domainOf(cam?.big ?? BLANK, 'sequential')}
            scheme="sequential"
            outline={outline}
            scaleNote={fill(scaleNotes.gradcam, lang)}
            label={fill(strings.mapAria, lang, { title: fill(mapTitles.gradcam, lang), c, note: fill(scaleNotes.gradcam, lang) })}
            testId="lab-chart"
          />
        </div>
        <Slider
          id="class"
          label={fill(strings.classSlider, lang)}
          value={c}
          min={0}
          max={9}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => edit({ cls: Math.round(v) })}
        />
        <p className="ci-caption" data-testid="lab-caption" role="status">
          {act && cam
            ? `${fill(strings.caption, lang, { c, z: formatNumber(act.logits[c], 3), p: percent(act.probabilities[c]) })} ${fill(strings.previewCells, lang, { k: cells })}`
            : fill(strings.waiting, lang)}
        </p>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Status badge --------------------------------------------------------------------------
  let statusKey: StatusKey;
  let badge: Badge;
  let hint: string;
  const rho = kind && sanity ? sanity.rho[kind] : NaN;
  if (ascending) {
    const pc = run ? run.probs[Math.min(step, ASCENT_STEPS)] : 0;
    if (!showStep) {
      statusKey = 'idle';
      badge = 'slow';
      hint = fill(strings.idleHint, lang, { start: fill(params.start === 'blank' ? strings.startBlankName : strings.startNoiseName, lang) });
    } else if (pc >= 0.99) {
      statusKey = 'fooled';
      badge = 'oscillating';
      hint = fill(strings.fooledHint, lang, { c, p: percent(pc) });
    } else {
      statusKey = 'run';
      badge = 'slow';
      hint = fill(strings.runHint, lang, { t: step, n: ASCENT_STEPS, c, p: percent(pc) });
    }
  } else if (!act) {
    statusKey = 'none';
    badge = 'neutral';
    hint = fill(strings.noInput, lang);
  } else if (sanity && kind) {
    if (!Number.isFinite(rho)) {
      statusKey = 'empty';
      badge = 'slow';
      hint = fill(strings.undefinedHint, lang);
    } else if (rho >= 0.9) {
      statusKey = 'same';
      badge = 'oscillating';
      hint = fill(strings.sameHint, lang, { rho: two(rho) });
    } else {
      statusKey = 'changes';
      badge = 'converged';
      hint = fill(strings.changesHint, lang, { rho: two(rho) });
    }
  } else if (emptyCam) {
    statusKey = 'empty';
    badge = 'slow';
    hint = fill(strings.emptyHint, lang);
  } else {
    statusKey = 'neutral';
    badge = 'neutral';
    hint = fill(strings.hints[method], lang);
  }

  // ---- Readout -------------------------------------------------------------------------------
  const atStep = Math.min(step, ASCENT_STEPS);
  const stepBest = stepProbabilities ? ranking(stepProbabilities)[0] : 0;
  const realImage = realDigit ? sampleImage(realDigit) : null;
  const readoutItems = ascending
    ? [
        { label: 't', value: fill(strings.stepValue, lang, { t: atStep, n: ASCENT_STEPS }), testId: 'readout-step' },
        { label: 'c', value: String(c), testId: 'readout-class' },
        { label: String.raw`z_c(\mathbf{x}_t)`, value: showStep && run ? formatNumber(run.scores[atStep], 3) : dash, testId: 'readout-score' },
        { label: String.raw`p_c(\mathbf{x}_t)`, value: showStep && run ? percent(run.probs[atStep]) : dash, testId: 'readout-prob' },
        { label: String.raw`\hat c(\mathbf{x}_t)`, value: showStep && stepProbabilities ? String(stepBest) : dash, testId: 'readout-pred' },
        { label: String.raw`\cos`, value: showStep && stepImage && realImage ? formatNumber(cosine(stepImage, realImage), 2) : dash, testId: 'readout-cos' },
      ]
    : [
        { label: String.raw`\hat c`, value: dashOr(String(best)), testId: 'readout-pred' },
        { label: String.raw`p_{\hat c}`, value: act ? percent(act.probabilities[best]) : dash, testId: 'readout-prob' },
        { label: String.raw`\hat c_2`, value: act ? `${second} · ${percent(act.probabilities[second])}` : dash, testId: 'readout-second' },
        { label: 'c', value: String(c), testId: 'readout-class' },
        { label: String.raw`z_c`, value: act ? formatNumber(act.logits[c], 3) : dash, testId: 'readout-score' },
        metricItem(),
        ...(sanity
          ? [
              { label: String.raw`\hat c'`, value: String(ranking(sanity.act.probabilities)[0]), testId: 'readout-rand-pred' },
              { label: String.raw`p'`, value: percent(sanity.act.probabilities[ranking(sanity.act.probabilities)[0]]), testId: 'readout-rand-prob' },
              { label: String.raw`\rho`, value: two(rho), testId: 'readout-rho' },
            ]
          : []),
      ];

  function metricItem(): { label: string; value: string; testId: string } {
    const testId = 'readout-metric';
    if (!maps || !act) return { label: metricLabel(), value: dash, testId };
    switch (method) {
      case 'saliency':
        return { label: metricLabel(), value: formatNumber(peak(maps.saliency), 3), testId };
      case 'gradxinput':
        return { label: metricLabel(), value: signed(total(maps.gradxinput)), testId };
      case 'occlusion':
        return { label: metricLabel(), value: maps.occlusion ? formatNumber(Math.max(...maps.occlusion.map), 3) : dash, testId };
      default:
        return { label: metricLabel(), value: fill(strings.cellsValue, lang, { k: maps.gradcam.map.filter((v) => v > 0).length }), testId };
    }
  }
  function metricLabel(): string {
    switch (method) {
      case 'saliency':
        return String.raw`\max|g|`;
      case 'gradxinput':
        return String.raw`\sum g x`;
      case 'occlusion':
        return String.raw`\max\Delta z`;
      default:
        return String.raw`n_{+}`;
    }
  }

  // ---- Pieces of the page --------------------------------------------------------------------
  const samples = data?.samples ?? [];
  const clean = samples.filter((s) => s.kind === 'clean');
  const ambiguous = samples.filter((s) => s.kind === 'ambiguous');
  const rival = (s: (typeof samples)[number]): number => ranking(s.probabilities).find((k) => k !== s.label) ?? s.prediction;
  const sampleButton = (s: (typeof samples)[number], text: string, aria: string) => (
    <button key={s.id} type="button" className="lk-btn lk-btn-small" aria-pressed={params.sample === s.id && strokes.length === 0} aria-label={aria} data-sample={s.id} onClick={() => pickSample(s.id)}>
      {text}
    </button>
  );

  const drawState = act ? fill(strings.drawStateInk, lang, { a: best, pa: percent(act.probabilities[best]) }) : fill(strings.drawStateEmpty, lang);

  const sanityItems = sanity
    ? MAP_KINDS.map((k) => ({
        label: fill(k === 'saliency' ? strings.sanityShort : k === 'gradxinput' ? strings.sanityGxi : k === 'occlusion' ? strings.sanityOcc : strings.sanityCam, lang),
        value: sanity.rho[k],
      }))
    : [];

  const curve = run
    ? [
        { points: [[0, 0], [ASCENT_STEPS, 1]] as const, className: 'ci-hidden', label: '' },
        { points: run.probs.slice(0, atStep + 1).map((p, t) => [t, p] as const), className: 'lk-series-loss', label: fill(strings.curveTitle, lang) },
      ]
    : [];

  const reducedJump = () => {
    if (prefersReducedMotion()) {
      setPlaying(false);
      setStep(ASCENT_STEPS);
      return true;
    }
    return false;
  };

  const legendItems = [
    { swatchClass: 'ci-swatch-seq', label: fill(strings.legendSeq, lang) },
    { swatchClass: 'ci-swatch-div', label: fill(strings.legendDiv, lang) },
    { swatchClass: 'ci-swatch-gray', label: fill(strings.legendGray, lang) },
    { swatchClass: 'ci-swatch-outline', label: fill(strings.legendOutline, lang) },
    { swatchClass: 'ci-swatch-patch', label: fill(strings.legendPatch, lang) },
  ];

  const group = (title: string, children: ReactNode) => (
    <div className="ci-group" role="group" aria-label={title}>
      <p className="ci-subhead">{title}</p>
      {children}
    </div>
  );

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-method={method}
      data-class={act || ascending ? c : undefined}
      data-prediction={act ? best : undefined}
      data-status={statusKey}
      data-rho={sanity && Number.isFinite(rho) ? rho.toFixed(2) : undefined}
      className="lab lab-full lab-mnist lab-cnni"
    >
      <style>{drawPadCss}</style>
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.pickTitle, lang)}</h4>
            <div className="ci-pick">
              <div className="ci-col">
                <DrawPad
                  raster={raster}
                  box={null}
                  ariaLabel={fill(strings.drawAria, lang, { state: drawState })}
                  testId="lab-draw"
                  onStart={startStroke}
                  onMove={extendStroke}
                  onEnd={() => {}}
                />
                <div className="ci-toolbar">
                  <button type="button" className="lk-btn lk-btn-small" onClick={clear}>
                    {fill(strings.clear, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" onClick={() => setStrokes((s) => s.slice(0, -1))} disabled={strokes.length === 0}>
                    {fill(strings.undo, lang)}
                  </button>
                </div>
                <p className="lab-hint">{fill(strings.drawHint, lang)}</p>
              </div>
              <div className="ci-col">
                <div className="ci-group">
                  <p className="ci-subhead">{fill(strings.samplesClean, lang)}</p>
                  <div className="mn-samples" role="group" aria-label={fill(strings.samplesClean, lang)}>
                    {clean.map((s) => sampleButton(s, String(s.label), fill(strings.sampleClean, lang, { label: s.label })))}
                  </div>
                </div>
                <div className="ci-group">
                  <p className="ci-subhead">{fill(strings.samplesAmbiguous, lang)}</p>
                  <div className="mn-samples" role="group" aria-label={fill(strings.samplesAmbiguous, lang)}>
                    {ambiguous.map((s) =>
                      sampleButton(s, `${s.label}/${rival(s)}`, fill(strings.sampleAmbiguous, lang, { pair: `${s.label}/${rival(s)}`, label: s.label, rival: rival(s) })),
                    )}
                  </div>
                </div>
              </div>
            </div>

            <h4 className="lab-subtitle">{fill(strings.methodTitle, lang)}</h4>
            <div className="ci-methods" role="group" aria-label={fill(strings.methodTitle, lang)}>
              {METHOD_ORDER.map((m) => (
                <button key={m} type="button" className="lk-btn lk-btn-small" aria-pressed={method === m} data-method={m} onClick={() => edit({ method: m })}>
                  {fill(methodLabels[m], lang)}
                </button>
              ))}
            </div>
            <Slider
              id="class"
              label={fill(strings.classSlider, lang)}
              value={c}
              min={0}
              max={9}
              step={1}
              format={(v) => String(Math.round(v))}
              onChange={(v) => edit({ cls: Math.round(v) })}
            />
            {act && !ascending && <p className="lab-hint">{fill(strings.predictedNote, lang, { a: best })}</p>}

            <h4 className="lab-subtitle">{fill(ascending ? strings.ascentTitle : strings.mapsTitle, lang)}</h4>
            {ascending || !kind ? (
              <div className="ci-row">
                <MapPanel
                  title={fill(strings.imagePanel, lang, { t: atStep })}
                  values={stepImage ?? BLANK}
                  domain={GRAY_DOMAIN}
                  scheme="gray"
                  outline={null}
                  scaleNote={fill(strings.grayNote, lang)}
                  label={fill(strings.imagePanel, lang, { t: atStep })}
                  testId="lab-chart"
                />
                <MapPanel
                  title={fill(strings.realPanel, lang, { c })}
                  values={realImage ?? BLANK}
                  domain={GRAY_DOMAIN}
                  scheme="gray"
                  outline={null}
                  scaleNote={fill(strings.grayNote, lang)}
                  label={fill(strings.realPanel, lang, { c })}
                />
              </div>
            ) : (
              <div className="ci-row">
                {inputPanel}
                {sanity ? (
                  <>
                    {mapPanel(`${fill(mapTitles[kind], lang)} · ${fill(strings.trainedPanel, lang)}`, map, { testId: 'lab-chart' })}
                    {mapPanel(`${fill(mapTitles[kind], lang)} · ${fill(strings.randomPanel, lang)}`, randomMap, { testId: 'lab-chart-random' })}
                  </>
                ) : (
                  mapPanel(fill(mapTitles[kind], lang), map, { testId: 'lab-chart' })
                )}
              </div>
            )}
            <p className="ci-caption" data-testid="lab-caption" role="status">
              {ascending
                ? fill(strings.captionAscent, lang, { c, t: atStep, n: ASCENT_STEPS })
                : act
                  ? fill(strings.caption, lang, { c, z: formatNumber(act.logits[c], 3), p: percent(act.probabilities[c]) })
                  : fill(strings.noInput, lang)}
            </p>
            {emptyCam && act && <p className="ci-note">{fill(strings.emptyMap, lang, { c })}</p>}

            {ascending && (
              <>
                <StepControls
                  lang={lang}
                  playing={playing}
                  atEnd={step >= ASCENT_STEPS}
                  step={atStep}
                  total={ASCENT_STEPS}
                  speed={speed}
                  onPlayPause={() => {
                    if (reducedJump()) return;
                    if (step >= ASCENT_STEPS) {
                      setStep(0);
                      setPlaying(true);
                    } else setPlaying(!playing);
                  }}
                  onStep={() => {
                    setPlaying(false);
                    setStep((s) => Math.min(ASCENT_STEPS, s + 1));
                  }}
                  onReset={() => {
                    setPlaying(false);
                    setStep(0);
                  }}
                  onSpeed={setSpeed}
                />
                <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
                <div className="ci-chart">
                  <Plot2D series={curve} xLabel="t" yLabel="p" cursorX={atStep} ariaLabel={fill(strings.curveTitle, lang)} testId="lab-curve" />
                </div>
                <h4 className="lab-subtitle">{fill(strings.probTitle, lang)}</h4>
                <div className="ci-chart">
                  <BarList
                    items={Array.from({ length: 10 }, (_, k) => ({ label: String(k), value: showStep && stepProbabilities ? stepProbabilities[k] : NaN }))}
                    domain={[0, 1]}
                    format={percent}
                    highlight={c}
                    ariaLabel={fill(strings.probTitle, lang)}
                    testId="lab-bars"
                  />
                </div>
              </>
            )}

            {!ascending && act && (
              <>
                <h4 className="lab-subtitle">{fill(strings.probTitle, lang)}</h4>
                <div className="ci-chart">
                  <BarList
                    items={Array.from({ length: 10 }, (_, k) => ({ label: String(k), value: act.probabilities[k] }))}
                    domain={[0, 1]}
                    format={percent}
                    highlight={c}
                    ariaLabel={fill(strings.probTitle, lang)}
                    testId="lab-bars"
                  />
                </div>
              </>
            )}

            {kind === 'gradcam' && maps && act && (
              <>
                <h4 className="lab-subtitle">{fill(strings.camTitle, lang)}</h4>
                <p className="lab-hint">{fill(strings.camAlpha, lang)}</p>
                <div className="ci-chart">
                  <Heatmap
                    values={[0, 1, 2, 3].map((r) => Array.from(maps.gradcam.alpha.slice(4 * r, 4 * r + 4)))}
                    rowLabels={[0, 1, 2, 3].map((r) => `${4 * r + 1}–${4 * r + 4}`)}
                    scheme="diverging"
                    digits={3}
                    scaleLabel={fill(strings.alphaScale, lang)}
                    ariaLabel={fill(strings.alphaAria, lang)}
                    testId="lab-alpha"
                  />
                </div>
                <p className="lab-hint">{fill(strings.camRaw, lang)}</p>
                <div className="ci-chart">
                  <RawMap raw={maps.gradcam.raw} scaleLabel={fill(strings.rawScale, lang)} ariaLabel={fill(strings.rawAria, lang)} />
                </div>
              </>
            )}

            {!ascending && (
              <>
                <h4 className="lab-subtitle">{fill(strings.sanityTitle, lang)}</h4>
                {sanity ? (
                  <>
                    <p className="lab-hint">{fill(strings.sanityBars, lang)}</p>
                    <div className="ci-chart">
                      <BarList
                        items={sanityItems}
                        domain={[-1, 1]}
                        format={(v) => two(v)}
                        highlight={kind ? MAP_KINDS.indexOf(kind) : undefined}
                        ariaLabel={fill(strings.sanityBarsAria, lang)}
                        testId="lab-sanity"
                      />
                    </div>
                    <p className="lab-hint">{fill(strings.sanityNote, lang)}</p>
                  </>
                ) : (
                  <p className="lab-hint">{fill(strings.sanityOff, lang)}</p>
                )}
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {method === 'occlusion' && (
                <Slider
                  id="patch"
                  label={fill(strings.patchSlider, lang)}
                  value={params.patch}
                  min={OCCLUSION_SIZES[0]}
                  max={OCCLUSION_SIZES[OCCLUSION_SIZES.length - 1]}
                  step={2}
                  format={(v) => String(Math.round(v))}
                  onChange={(v) => edit({ patch: Math.round(v) })}
                />
              )}
              {ascending && (
                <>
                  <Slider
                    id="lambda"
                    label={fill(strings.lambdaSlider, lang)}
                    value={params.lambda}
                    min={0}
                    max={0.5}
                    step={0.05}
                    format={(v) => v.toFixed(2)}
                    onChange={(v) => edit({ lambda: v })}
                  />
                  <Slider
                    id="jitter"
                    label={fill(strings.jitterSlider, lang)}
                    value={params.jitter}
                    min={0}
                    max={4}
                    step={1}
                    format={(v) => String(Math.round(v))}
                    onChange={(v) => edit({ jitter: Math.round(v) })}
                  />
                  {group(
                    fill(strings.startTitle, lang),
                    <div className="ci-methods">
                      {(['blank', 'noise'] as const).map((s) => (
                        <button key={s} type="button" className="lk-btn lk-btn-small" aria-pressed={params.start === s} data-start={s} onClick={() => edit({ start: s })}>
                          {fill(s === 'blank' ? strings.startBlank : strings.startNoise, lang)}
                        </button>
                      ))}
                    </div>,
                  )}
                </>
              )}
              {!ascending && (
                <Slider
                  id="level"
                  label={fill(strings.levelSlider, lang)}
                  value={params.randomize}
                  min={0}
                  max={3}
                  step={1}
                  format={(v) => fill(levelNames[Math.round(v)], lang)}
                  onChange={(v) => edit({ randomize: Math.round(v) })}
                />
              )}
              {(ascending || params.randomize > 0) && (
                <Slider id="seed" label={fill(strings.seedSlider, lang)} value={params.seed} min={1} max={9} step={1} format={(v) => String(Math.round(v))} onChange={(v) => edit({ seed: Math.round(v) })} />
              )}
              {!ascending && params.randomize > 0 &&
                group(
                  fill(strings.compareTitle, lang),
                  <div className="ci-methods">
                    {(['abs', 'signed'] as const).map((m) => (
                      <button key={m} type="button" className="lk-btn lk-btn-small" aria-pressed={params.compare === m} data-compare={m} onClick={() => edit({ compare: m })}>
                        {fill(m === 'abs' ? strings.compareAbs : strings.compareSigned, lang)}
                      </button>
                    ))}
                  </div>,
                )}
              {!ascending && (
                <label className="ci-check">
                  <input type="checkbox" checked={showOutline} onChange={(event) => setShowOutline(event.currentTarget.checked)} />
                  <span>{fill(strings.outlineCheck, lang)}</span>
                </label>
              )}
            </div>

            <div data-testid="lab-status" role="status" className={BADGE[badge]}>
              <strong>{fill(strings.status[statusKey], lang)}</strong>
              <span>{hint}</span>
            </div>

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
