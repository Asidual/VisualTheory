import { useMemo, useState, type ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Histogram from '../../components/lab-kit/Histogram';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { presets, quality, qualityLevel, type PresetId } from '../diffusion/model';
import type { LabProps, ScenarioId } from '../types';
import {
  CHANGE_SAMPLES,
  CHANGE_SEED,
  densityAt,
  densityCurve,
  pushForward,
  sampleZ,
  slopeAt,
  stretchCurve,
  type MapId,
} from './change';
import {
  COUPLING_POINTS,
  HEAT_MAX,
  LAYER_COUNT,
  cloudAtStage,
  gaussianCloud,
  logNormal2,
  transport,
  warpGrid,
} from './coupling';
import FieldChart, { DOMAIN as FIELD_DOMAIN, type Trail } from './FieldChart';
import {
  EULER_CHOICES,
  POINTS,
  eulerRun,
  highlightIndices,
  noiseSamples,
  positionsAt,
  targetSamples,
  trailUpTo,
  velocity,
  conditionalPoint,
} from './matching';
import { RANGES, getScenario, scenarios, toCouplingParams, toMapParams, type FlowsParams } from './scenarios';
import Segmented from './Segmented';
import { fill, presetLabel, stepUnit, strings } from './strings';
import { css } from './styles';
import WarpChart from './WarpChart';

const LAB_ID = 'flows';
const PREVIEW_STEPS_INDEX = EULER_CHOICES.length - 1;
const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;
/** A tiny value printed as 1e-17 would look like a result; it is a zero. */
const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : v);
const num = (v: number) => formatNumber(clean(v));
const pct = (share: number) => `${Math.round(share * 100)}%`;
const DASH = '—';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'hard');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<FlowsParams>(
    full ? firstScenario.params : { ...firstScenario.params, preset: 'ring', stepsIndex: PREVIEW_STEPS_INDEX, t: 0.5, field: true, conditional: false },
  );
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const { ref: boxRef, width } = useMeasuredWidth<HTMLDivElement>(340, 240, 560);

  const scenario = getScenario(scenarioId);
  const view = full ? params.view : 'matching';

  const edit = (changes: Partial<FlowsParams>) => {
    setAppliedPrompt(null);
    setParams((previous) => ({ ...previous, ...changes }));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  // ---- Easy: change of variables ----------------------------------------------------------------------------------
  const mapParams = useMemo(() => toMapParams(params), [params.map, params.a, params.b, params.bend, params.s1, params.s2, params.s3, params.s4]);
  const zSamples = useMemo(() => sampleZ(CHANGE_SAMPLES, CHANGE_SEED), []);
  const xSamples = useMemo(() => pushForward(mapParams, zSamples), [mapParams, zSamples]);
  const curve = useMemo(() => densityCurve(mapParams, -6, 6), [mapParams]);
  const stretch = useMemo(() => stretchCurve(mapParams, -6, 6), [mapParams]);
  const xStar = r1(params.point);
  const density = densityAt(mapParams, xStar);
  const slopeStar = slopeAt(mapParams, density.z);

  // ---- Medium: coupling flow --------------------------------------------------------------------------------------
  const couplingParams = useMemo(() => toCouplingParams(params), [params.a1, params.b1, params.phi, params.a3, params.b3]);
  const baseCloud = useMemo(() => gaussianCloud(COUPLING_POINTS), []);
  const stage = Math.min(LAYER_COUNT, Math.max(0, params.layer));
  const grid = useMemo(() => warpGrid(couplingParams, stage), [couplingParams, stage]);
  const moved = useMemo(() => cloudAtStage(couplingParams, baseCloud, stage), [couplingParams, baseCloud, stage]);
  const point1 = useMemo(() => transport(couplingParams, [baseCloud[0], baseCloud[1]]), [couplingParams, baseCloud]);
  const cumulative = point1.logDets.slice(0, stage).reduce((a, b) => a + b, 0);
  const lnPz = logNormal2([baseCloud[0], baseCloud[1]]);
  const lnPStage = lnPz - cumulative;

  // ---- Hard: flow matching ----------------------------------------------------------------------------------------
  const preset = presets[params.preset];
  const steps = EULER_CHOICES[Math.min(EULER_CHOICES.length - 1, Math.max(0, params.stepsIndex))];
  const run = useMemo(() => (view === 'matching' ? eulerRun(preset, steps) : null), [view, preset, steps]);
  const noise = useMemo(() => noiseSamples(POINTS), []);
  const ids = useMemo(() => highlightIndices(noise), [noise]);
  const targets = useMemo(() => targetSamples(preset), [preset]);
  const time = Math.min(1, Math.max(0, params.t));
  const cloud = useMemo(() => (run ? positionsAt(run, time) : new Float64Array(0)), [run, time]);
  const trails = useMemo<Trail[]>(() => (run ? ids.map((i) => ({ points: trailUpTo(run, i, time) })) : []), [run, ids, time]);
  const arrows = useMemo(() => {
    if (view !== 'matching' || !params.field) return new Float64Array(0);
    const n = Math.max(5, Math.min(10, Math.floor(width / 48)));
    const cell = (2 * FIELD_DOMAIN) / n;
    const out = new Float64Array(4 * n * n);
    let count = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const cx = -FIELD_DOMAIN + (i + 0.5) * cell;
        const cy = -FIELD_DOMAIN + (j + 0.5) * cell;
        const [vx, vy] = velocity([cx, cy], time, preset);
        const magnitude = Math.hypot(vx, vy);
        if (!(magnitude > 0) || !Number.isFinite(magnitude)) continue;
        const length = cell * 0.8 * (1 - Math.exp(-magnitude / 1.5));
        const ux = vx / magnitude;
        const uy = vy / magnitude;
        out[4 * count] = cx - (ux * length) / 2;
        out[4 * count + 1] = cy - (uy * length) / 2;
        out[4 * count + 2] = ux * length;
        out[4 * count + 3] = uy * length;
        count += 1;
      }
    }
    return out.subarray(0, 4 * count);
  }, [view, params.field, width, time, preset]);
  const conditional = useMemo(() => {
    if (view !== 'matching' || !params.conditional || !run) return undefined;
    const segments = new Float64Array(4 * ids.length);
    const markers = new Float64Array(2 * ids.length);
    ids.forEach((i, h) => {
      const x0: [number, number] = [run.states[0][2 * i], run.states[0][2 * i + 1]];
      const x1: [number, number] = [targets[2 * i], targets[2 * i + 1]];
      segments.set([x0[0], x0[1], x1[0], x1[1]], 4 * h);
      markers.set(conditionalPoint(x0, x1, time), 2 * h);
    });
    return { segments, markers };
  }, [view, params.conditional, run, ids, targets, time]);

  const currentQuality = useMemo(() => (run ? quality(cloud, preset) : null), [run, cloud, preset]);
  const finalQuality = useMemo(() => (run ? quality(run.states[run.steps], preset) : null), [run, preset]);
  const level = finalQuality ? qualityLevel(finalQuality.share) : 'poor';
  const stepNow = Math.min(steps, Math.floor(time * steps + 1e-9));
  const meanRadius = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < cloud.length / 2; i++) sum += Math.hypot(cloud[2 * i], cloud[2 * i + 1]);
    return cloud.length > 0 ? sum / (cloud.length / 2) : 0;
  }, [cloud]);
  const point1Now: [number, number] = [cloud[2 * ids[0]] ?? 0, cloud[2 * ids[0] + 1] ?? 0];
  const vNow = view === 'matching' ? velocity(point1Now, time, preset) : ([0, 0] as const);

  // ---- Preview ----------------------------------------------------------------------------------------------------
  const timeSlider = (
    <Slider
      id="t"
      label={fill(strings.timeSlider, lang)}
      value={r2(time)}
      min={RANGES.t.min}
      max={RANGES.t.max}
      step={RANGES.t.step}
      format={(v) => v.toFixed(2)}
      onChange={(t) => edit({ t: r2(t) })}
    />
  );

  const fieldAria = fill(strings.fieldAria, lang, {
    n: steps,
    unit: stepUnit(steps, lang),
    t: time.toFixed(2),
    share: pct(currentQuality?.share ?? 0),
    count: POINTS,
    p: formatVec([clean(point1Now[0]), clean(point1Now[1])]),
  });

  const fieldChart = (testId: string, ariaLabel: string) => (
    <FieldChart
      size={width}
      preset={preset}
      cloud={cloud}
      trails={trails}
      arrows={arrows}
      conditional={conditional}
      zoneRadius={3 * preset.sigma}
      ariaLabel={ariaLabel}
      testId={testId}
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <div ref={boxRef} className="fl-box">
          {fieldChart('lab-chart', fill(strings.previewAria, lang, { count: POINTS, t: time.toFixed(2), n: steps, unit: stepUnit(steps, lang) }))}
        </div>
        {timeSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab: per-view pieces ----------------------------------------------------------------------------------
  const mapNames = strings.mapName;
  const mapName = fill(mapNames[params.map], lang);

  let regime: string;
  let status: { className: string; label: string; hint: string };
  let readoutItems: { label: string; value: string; testId: string }[];
  let legendItems: { swatchClass: string; label: string }[];
  let howToRead: string;
  let hint: string;
  let chartColumn: ReactNode;
  let controls: ReactNode;

  if (view === 'change') {
    regime = slopeStar > 1.05 ? 'stretch' : slopeStar < 0.95 ? 'squeeze' : 'neutral';
    const key = regime as 'stretch' | 'squeeze' | 'neutral';
    status = {
      className: `fl-status-${key}`,
      label: fill(strings.changeStatus[key].label, lang),
      hint: fill(strings.changeStatus[key].hint, lang, { slope: num(slopeStar), px: num(density.px) }),
    };
    readoutItems = [
      { label: String.raw`x^{*}`, value: num(xStar), testId: 'readout-x' },
      { label: String.raw`z^{*}`, value: num(density.z), testId: 'readout-z' },
      { label: String.raw`f'(z^{*})`, value: num(slopeStar), testId: 'readout-slope' },
      { label: String.raw`\ln p(z^{*})`, value: num(density.logPz), testId: 'readout-logpz' },
      { label: String.raw`\ln|\mathrm{d}z/\mathrm{d}x|`, value: num(density.logJac), testId: 'readout-logjac' },
      { label: String.raw`\ln p(x^{*})`, value: num(density.logPx), testId: 'readout-logpx' },
      { label: String.raw`p(x^{*})`, value: num(density.px), testId: 'readout-px' },
    ];
    legendItems = [
      { swatchClass: 'lk-swatch-band lk-bar-default', label: fill(strings.changeLegend.bars, lang) },
      { swatchClass: 'lk-swatch-line lk-path', label: fill(strings.changeLegend.curve, lang) },
      { swatchClass: 'lk-swatch-line lk-series-loss', label: fill(strings.changeLegend.stretch, lang) },
      { swatchClass: 'fl-swatch-cursor', label: fill(strings.changeLegend.cursor, lang) },
    ];
    howToRead = fill(strings.changeHowToRead, lang);
    hint = fill(strings.changeHint, lang);
    chartColumn = (
      <>
        <h4 className="lab-subtitle">{fill(strings.densityTitle, lang)}</h4>
        <Histogram
          samples={xSamples}
          domain={[-6, 6]}
          bins={40}
          yMax={1.4}
          curves={[{ points: curve, className: 'lk-path', label: fill(strings.changeLegend.curve, lang) }]}
          xLabel={fill(strings.histX, lang)}
          yLabel={fill(strings.histY, lang)}
          ariaLabel={fill(strings.histAria, lang, { n: CHANGE_SAMPLES, map: mapName, x: num(xStar), px: num(density.px) })}
          testId="lab-chart"
        />
        <Slider
          id="point"
          label={fill(strings.pointX, lang)}
          value={xStar}
          min={RANGES.point.min}
          max={RANGES.point.max}
          step={RANGES.point.step}
          format={(v) => num(r1(v))}
          onChange={(point) => edit({ point: r1(point) })}
        />
        <h4 className="lab-subtitle">{fill(strings.stretchTitle, lang)}</h4>
        <Plot2D
          series={[{ points: stretch, className: 'lk-series-loss', label: fill(strings.changeLegend.stretch, lang) }]}
          xLabel={fill(strings.stretchX, lang)}
          yLabel={fill(strings.stretchY, lang)}
          cursorX={xStar}
          ariaLabel={fill(strings.stretchAria, lang, { x: num(xStar), slope: num(slopeStar) })}
          testId="lab-stretch-chart"
        />
      </>
    );
    controls = (
      <>
        <Segmented
          group="map"
          label={fill(strings.mapGroup, lang)}
          value={params.map}
          options={(['affine', 'sshape', 'spline'] as MapId[]).map((value) => ({
            value,
            label: fill(value === 'affine' ? strings.mapAffine : value === 'sshape' ? strings.mapSshape : strings.mapSpline, lang),
          }))}
          onChange={(map) => edit({ map })}
        />
        {params.map === 'affine' && (
          <>
            <Slider id="a" label={fill(strings.scaleA, lang)} value={params.a} min={RANGES.a.min} max={RANGES.a.max} step={RANGES.a.step} format={(v) => num(r2(v))} onChange={(a) => edit({ a: r2(a) })} />
            <Slider id="b" label={fill(strings.shiftB, lang)} value={params.b} min={RANGES.b.min} max={RANGES.b.max} step={RANGES.b.step} format={(v) => num(r1(v))} onChange={(b) => edit({ b: r1(b) })} />
          </>
        )}
        {params.map === 'sshape' && (
          <Slider id="bend" label={fill(strings.bendC, lang)} value={params.bend} min={RANGES.bend.min} max={RANGES.bend.max} step={RANGES.bend.step} format={(v) => num(r1(v))} onChange={(bend) => edit({ bend: r1(bend) })} />
        )}
        {params.map === 'spline' && (
          <>
            {(
              [
                ['s1', strings.slope1],
                ['s2', strings.slope2],
                ['s3', strings.slope3],
                ['s4', strings.slope4],
              ] as const
            ).map(([key, label]) => (
              <Slider
                key={key}
                id={key}
                label={fill(label, lang)}
                value={params[key]}
                min={RANGES.slope.min}
                max={RANGES.slope.max}
                step={RANGES.slope.step}
                format={(v) => num(r1(v))}
                onChange={(value) => edit({ [key]: r1(value) } as Partial<FlowsParams>)}
              />
            ))}
          </>
        )}
      </>
    );
  } else if (view === 'coupling') {
    const total = cumulative;
    regime = stage === 0 ? 'base' : Math.abs(total) < 0.05 ? 'preserving' : total > 0 ? 'expanding' : 'contracting';
    const key = regime as 'base' | 'preserving' | 'expanding' | 'contracting';
    status = {
      className: `fl-status-${key}`,
      label: fill(strings.couplingStatus[key].label, lang),
      hint: fill(strings.couplingStatus[key].hint, lang, { sum: num(total), lnp: num(lnPStage) }),
    };
    const ld = (l: number) => (stage > l ? num(point1.logDets[l]) : DASH);
    readoutItems = [
      { label: String.raw`\ell`, value: `${stage} / ${LAYER_COUNT}`, testId: 'readout-layer' },
      { label: String.raw`\ln|\det J_1|`, value: ld(0), testId: 'readout-ld1' },
      { label: String.raw`\ln|\det J_2|`, value: ld(1), testId: 'readout-ld2' },
      { label: String.raw`\ln|\det J_3|`, value: ld(2), testId: 'readout-ld3' },
      { label: String.raw`\textstyle\sum\ln|\det J|`, value: stage > 0 ? num(total) : DASH, testId: 'readout-ldtot' },
      { label: String.raw`\mathbf{z}_\ell`, value: formatVec(point1.positions[stage].map(clean)), testId: 'readout-pos' },
      { label: String.raw`\ln p(\mathbf{z})`, value: num(lnPz), testId: 'readout-lnpz' },
      { label: String.raw`\ln p(\mathbf{z}_\ell)`, value: num(lnPStage), testId: 'readout-lnpx' },
    ];
    legendItems = [
      { swatchClass: 'fl-swatch-grid', label: fill(strings.couplingLegend.grid, lang) },
      { swatchClass: 'fl-swatch-major', label: fill(strings.couplingLegend.major, lang) },
      { swatchClass: 'fl-swatch-sample', label: fill(strings.couplingLegend.points, lang) },
      { swatchClass: 'fl-swatch-point1', label: fill(strings.couplingLegend.point1, lang) },
      ...(params.heat
        ? [
            { swatchClass: 'fl-swatch-expand', label: fill(strings.couplingLegend.expand, lang) },
            { swatchClass: 'fl-swatch-contract', label: fill(strings.couplingLegend.contract, lang) },
          ]
        : []),
    ];
    howToRead = fill(strings.couplingHowToRead, lang);
    hint = fill(strings.couplingHint, lang);
    const aria = params.heat
      ? fill(strings.warpAria, lang, { l: stage, n: COUPLING_POINTS, p: formatVec(point1.positions[stage].map(clean)), lo: `−${HEAT_MAX}`, hi: `+${HEAT_MAX}` })
      : fill(strings.warpAriaNoHeat, lang, { l: stage, n: COUPLING_POINTS, p: formatVec(point1.positions[stage].map(clean)) });
    chartColumn = (
      <>
        <h4 className="lab-subtitle">{fill(strings.warpTitle, lang)}</h4>
        <WarpChart
          size={width}
          vertices={grid.vertices}
          cellLogDet={params.heat ? grid.cellLogDet : null}
          samples={moved}
          point={0}
          colorBarLabel={fill(strings.warpScale, lang)}
          ariaLabel={aria}
          testId="lab-chart"
        />
        <Slider
          id="layer"
          label={fill(strings.layerSlider, lang)}
          value={stage}
          min={0}
          max={LAYER_COUNT}
          step={1}
          format={(v) => fill(strings.layerFormat, lang, { l: v })}
          onChange={(layer) => edit({ layer: Math.round(layer) })}
        />
      </>
    );
    controls = (
      <>
        <Slider id="a1" label={fill(strings.scale1, lang)} value={params.a1} min={RANGES.scale.min} max={RANGES.scale.max} step={RANGES.scale.step} format={(v) => num(r1(v))} onChange={(a1) => edit({ a1: r1(a1) })} />
        <Slider id="b1" label={fill(strings.shift1, lang)} value={params.b1} min={RANGES.shift.min} max={RANGES.shift.max} step={RANGES.shift.step} format={(v) => num(r1(v))} onChange={(b1) => edit({ b1: r1(b1) })} />
        <Slider id="phi" label={fill(strings.angle2, lang)} value={params.phi} min={RANGES.phi.min} max={RANGES.phi.max} step={RANGES.phi.step} format={(v) => String(Math.round(v))} onChange={(phi) => edit({ phi: Math.round(phi) })} />
        <Slider id="a3" label={fill(strings.scale3, lang)} value={params.a3} min={RANGES.scale.min} max={RANGES.scale.max} step={RANGES.scale.step} format={(v) => num(r1(v))} onChange={(a3) => edit({ a3: r1(a3) })} />
        <Slider id="b3" label={fill(strings.shift3, lang)} value={params.b3} min={RANGES.shift.min} max={RANGES.shift.max} step={RANGES.shift.step} format={(v) => num(r1(v))} onChange={(b3) => edit({ b3: r1(b3) })} />
        <label className="fl-check">
          <input type="checkbox" checked={params.heat} onChange={(event) => edit({ heat: event.currentTarget.checked })} data-testid="fl-heat" />
          {fill(strings.heatCheck, lang)}
        </label>
      </>
    );
  } else {
    regime = level;
    const badge = level === 'good' ? 'converged' : level === 'blurry' ? 'slow' : 'diverged';
    status = {
      className: `lk-badge-${badge}`,
      label: fill(strings.matchingStatus[level].label, lang),
      hint: fill(strings.matchingStatus[level].hint, lang, { share: pct(finalQuality?.share ?? 0), n: steps, unit: stepUnit(steps, lang) }),
    };
    readoutItems = [
      { label: 't', value: time.toFixed(2), testId: 'readout-t' },
      { label: String.raw`k / N`, value: `${stepNow} / ${steps}`, testId: 'readout-step' },
      { label: String.raw`\mathbf{x}`, value: formatVec([clean(point1Now[0]), clean(point1Now[1])]), testId: 'readout-x' },
      { label: String.raw`\mathbf{v}`, value: formatVec([clean(vNow[0]), clean(vNow[1])]), testId: 'readout-v' },
      { label: String.raw`\bar r`, value: num(meanRadius), testId: 'readout-radius' },
      { label: String.raw`q_{\le 3\sigma}`, value: pct(currentQuality?.share ?? 0), testId: 'readout-share' },
      { label: String.raw`q_{\le 3\sigma}(1)`, value: pct(finalQuality?.share ?? 0), testId: 'readout-final' },
    ];
    legendItems = [
      { swatchClass: 'fl-swatch-sample', label: fill(strings.matchingLegend.cloud, lang) },
      { swatchClass: 'fl-swatch-ring', label: fill(strings.matchingLegend.ring, lang) },
      { swatchClass: 'fl-swatch-path', label: fill(strings.matchingLegend.path, lang) },
      ...(params.field ? [{ swatchClass: 'fl-swatch-arrow', label: fill(strings.matchingLegend.arrow, lang) }] : []),
      ...(params.conditional
        ? [
            { swatchClass: 'fl-swatch-cond', label: fill(strings.matchingLegend.conditional, lang) },
            { swatchClass: 'fl-swatch-marker', label: fill(strings.matchingLegend.marker, lang) },
          ]
        : []),
    ];
    howToRead = fill(strings.matchingHowToRead, lang);
    hint = fill(strings.matchingHint, lang);
    chartColumn = (
      <>
        <h4 className="lab-subtitle">{fill(strings.fieldTitle, lang)}</h4>
        {fieldChart('lab-chart', fieldAria)}
        {timeSlider}
      </>
    );
    controls = (
      <>
        <Segmented
          group="preset"
          label={fill(strings.presetGroup, lang)}
          value={params.preset}
          options={(['two', 'ring', 'smiley'] as PresetId[]).map((id) => ({ value: id, label: fill(presetLabel[id], lang) }))}
          onChange={(preset) => edit({ preset })}
        />
        <Slider
          id="steps"
          label={fill(strings.eulerSlider, lang)}
          value={params.stepsIndex}
          min={0}
          max={EULER_CHOICES.length - 1}
          step={1}
          format={(index) => String(EULER_CHOICES[Math.round(index)])}
          onChange={(stepsIndex) => edit({ stepsIndex: Math.round(stepsIndex) })}
        />
        <label className="fl-check">
          <input type="checkbox" checked={params.field} onChange={(event) => edit({ field: event.currentTarget.checked })} data-testid="fl-field" />
          {fill(strings.fieldCheck, lang)}
        </label>
        <label className="fl-check">
          <input type="checkbox" checked={params.conditional} onChange={(event) => edit({ conditional: event.currentTarget.checked })} data-testid="fl-conditional" />
          {fill(strings.conditionalCheck, lang)}
        </label>
      </>
    );
  }

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-view={view}
      data-regime={regime}
      data-share={view === 'matching' && finalQuality ? finalQuality.share.toFixed(3) : undefined}
      className="lab lab-full"
    >
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col" ref={boxRef}>
            {chartColumn}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">{controls}</div>

            <div data-testid="lab-status" className={`lk-badge ${status.className}`} role="status">
              <strong>{status.label}</strong>
              <span>{status.hint}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />
            <p className="lab-hint">{hint}</p>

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

            <Legend lang={lang} items={legendItems} howToRead={howToRead} />
          </div>
        </div>
      </div>
    </div>
  );
}
