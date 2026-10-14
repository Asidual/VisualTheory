import { useEffect, useMemo, useState, type ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import Curves from './Curves';
import { MODEL_NAMES, prefetchModels, useDigits, useModel, type Digits, type LoadedModel } from './data';
import DigitPicker from './DigitPicker';
import ImageGrid from './ImageGrid';
import LatentPlane, { type Mark } from './LatentPlane';
import {
  PIXELS,
  STRIP,
  brightPixels,
  clamp,
  decode,
  interpolationStrips,
  lattice,
  lerp2,
  nearest,
  neighbourVote,
  priorSamples,
  separation,
  signedNumber,
  type ModelName,
  type Vec2,
} from './model';
import ReparamPanel from './ReparamPanel';
import { SEED, getScenario, scenarios, type VaeParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';

const LAB_ID = 'vae';
const IMAGE = 132;
const GRID = 9;
const PRIOR_COUNT = 16;
const Z_STEP = 0.05;
const BLANK = new Float64Array(PIXELS);
/** Stable arrays of blank images (shown while the data loads), so that the canvases are not repainted at every render. */
const BLANK_GRID: Float64Array[] = Array.from({ length: GRID * GRID }, () => BLANK);
const BLANK_STRIP: Float64Array[] = Array.from({ length: STRIP }, () => BLANK);
const BLANK_PRIOR: Float64Array[] = Array.from({ length: PRIOR_COUNT }, () => BLANK);
/** The value of beta of each model, as written on the buttons. */
const BETAS: Record<ModelName, string> = { low: '0.005', standard: '1', high: '12' };

const BADGE = {
  good: 'lk-badge lk-badge-converged',
  plain: 'lk-badge',
  warn: 'lk-badge lk-badge-slow',
} as const;

function LoadState({ lang, status, retry }: { lang: Lang; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="vae-state" role="status">
        <p>{fill(strings.loading, lang)}</p>
      </div>
    );
  }
  return (
    <div className="vae-state vae-state-error" role="alert">
      <p>{fill(strings.loadError, lang)}</p>
      <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
        {fill(strings.retry, lang)}
      </button>
    </div>
  );
}

const meanInk = (image: ArrayLike<number>): number => {
  let total = 0;
  for (let i = 0; i < image.length; i++) total += image[i];
  return total / image.length;
};

const percent = (v: number): string => `${Math.round(v * 100)}%`;

interface Assets {
  model: LoadedModel | null;
  digits: Digits | null;
  status: 'loading' | 'error' | 'ready';
  retry(): void;
}

/** The trained model that is selected and the digits that all three share, with one loading state for both. */
function useAssets(name: ModelName): Assets {
  const m = useModel(name);
  const d = useDigits();
  const model = m.state.status === 'ready' ? m.state.data : null;
  const digits = d.state.status === 'ready' ? d.state.data : null;
  const status = m.state.status === 'error' || d.state.status === 'error' ? 'error' : model && digits ? 'ready' : 'loading';
  return {
    model,
    digits,
    status,
    retry: () => {
      m.retry();
      d.retry();
    },
  };
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [p, setP] = useState<VaeParams>({ ...first.params });
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const { model, digits, status, retry } = useAssets(p.model);
  const { ref: boxRef, width: measured } = useMeasuredWidth<HTMLDivElement>(320, 200, 440);
  const width = full ? measured : Math.min(measured, 320);
  const scenario = getScenario(scenarioId);
  const hard = scenarioId === 'hard';

  useEffect(() => {
    if (full && hard) prefetchModels();
  }, [full, hard]);

  /** Any manual change: the guided prompt that was applied no longer describes what is on screen. */
  const set = (patch: Partial<VaeParams>) => {
    setAppliedPrompt(null);
    setP((s) => ({ ...s, ...patch }));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setP({ ...getScenario(id).params });
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setP({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  // ---- The cursor and what the decoder draws there ----
  const radius = model?.radius ?? 4;
  const z: Vec2 = [clamp(p.z[0], -radius, radius), clamp(p.z[1], -radius, radius)];
  const image = useMemo(() => (model ? decode(model.decoder, z) : BLANK), [model, z[0], z[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const points: readonly Vec2[] = model && digits ? model.mu : [];
  const labels: readonly number[] = digits?.labels ?? [];
  const near = useMemo(
    () => (model && digits ? { ...nearest(model.mu, z), vote: neighbourVote(model.mu, digits.labels, z, 5) } : null),
    [model, digits, z[0], z[1]], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const zText = { z1: signedNumber(z[0]), z2: signedNumber(z[1]) };
  const setZ = (v: Vec2) => set({ z: [v[0], v[1]] });

  // ---- Grid of decodings (map view only needs the dots) ----
  const gridZ = useMemo(() => lattice(radius, GRID), [radius]);
  const gridImages = useMemo(() => (model && full && p.view === 'grid' && scenarioId !== 'medium' ? gridZ.map((v) => decode(model.decoder, v)) : null), [model, full, p.view, scenarioId, gridZ]);
  const cellOf = (v: Vec2): number => {
    const col = clamp(Math.floor(((v[0] + radius) / (2 * radius)) * GRID), 0, GRID - 1);
    const row = clamp(Math.floor(((radius - v[1]) / (2 * radius)) * GRID), 0, GRID - 1);
    return row * GRID + col;
  };

  // ---- Interpolation (medium) ----
  const ends = useMemo(() => {
    if (!model || !digits) return null;
    const pa = digits.selected[p.a];
    const pb = digits.selected[p.b];
    if (pa === undefined || pb === undefined) return null;
    return { a: { mu: model.mu[pa], pixels: digits.pixels[p.a] }, b: { mu: model.mu[pb], pixels: digits.pixels[p.b] } };
  }, [model, digits, p.a, p.b]);
  const strips = useMemo(() => (model && ends && scenarioId === 'medium' ? interpolationStrips(model.decoder, ends.a, ends.b) : null), [model, ends, scenarioId]);
  const tIndex = clamp(Math.round(p.t * (STRIP - 1)), 0, STRIP - 1);
  const tq = tIndex / (STRIP - 1);
  const zt: Vec2 | null = ends ? lerp2(ends.a.mu, ends.b.mu, tq) : null;
  const nLat = strips ? brightPixels(strips.latent[tIndex], 0.5) : null;
  const nPix = strips ? brightPixels(strips.pixel[tIndex], 0.5) : null;

  // ---- Prior samples and measurements of the model (hard) ----
  const priorZ = useMemo(() => priorSamples(SEED, p.priorDraw, PRIOR_COUNT), [p.priorDraw]);
  const priorImages = useMemo(() => (model && hard && full ? priorZ.map((v) => decode(model.decoder, v)) : null), [model, hard, full, priorZ]);
  const metrics = useMemo(() => {
    if (!model || !digits || !hard) return null;
    return {
      inside: model.mu.filter((m) => Math.hypot(m[0], m[1]) < 2).length / model.mu.length,
      separation: separation(model.mu, digits.labels, 5),
    };
  }, [model, digits, hard]);

  const none = fill(strings.none, lang);
  const loadView = status === 'ready' ? null : <LoadState lang={lang} status={status} retry={retry} />;
  const perClass = digits?.perClass ?? 10;

  // ---- Pieces of the interface ----
  const zSliders = (
    <div className="lab-controls">
      <Slider id="z1" label={fill(strings.z1, lang)} value={z[0]} min={-radius} max={radius} step={Z_STEP} format={(v) => signedNumber(v)} onChange={(v) => set({ z: [v, z[1]] })} />
      {full && <Slider id="z2" label={fill(strings.z2, lang)} value={z[1]} min={-radius} max={radius} step={Z_STEP} format={(v) => signedNumber(v)} onChange={(v) => set({ z: [z[0], v] })} />}
    </div>
  );

  const decodedFigure = (caption: string, images: Float64Array, aria: string, testId?: string) => (
    <figure className="vae-figure">
      <ImageGrid images={[images]} cols={1} width={IMAGE} gap={0} label={aria} testId={testId} />
      <figcaption className="vae-figcap">{caption}</figcaption>
    </figure>
  );

  const decodedAria = fill(strings.decodedAria, lang, zText);
  const decodedCaption = fill(strings.decodedCaption, lang, zText);

  // ---- Preview ----
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" data-ready={status === 'ready'} className="lab lab-preview lab-vae">
        <style>{css}</style>
        <div ref={boxRef} className="vae-box">
          <LatentPlane
            size={width}
            radius={radius}
            points={points}
            labels={labels}
            focus={null}
            cursor={z}
            onCursor={setZ}
            showPrior
            ariaLabel={fill(strings.planeAria, lang, { n: points.length, ...zText })}
            testId="lab-chart"
          />
        </div>
        {loadView}
        <div className="vae-big">
          {decodedFigure(decodedCaption, image, decodedAria, 'lab-decoded')}
          <div className="vae-col" style={{ flex: '1 1 10rem' }}>
            {zSliders}
            <p className="vae-caption" data-testid="lab-caption" role="status">
              {near ? fill(strings.previewCaption, lang, zText) : fill(strings.waiting, lang)}
            </p>
          </div>
        </div>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab: views of the chart column ----
  const viewToggle = (
    <div className="vae-toolbar">
      <span className="vae-toolbar-label">{fill(strings.viewLabel, lang)}</span>
      <div className="vae-keys" role="group" aria-label={fill(strings.viewLabel, lang)}>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={p.view === 'map'} data-view="map" onClick={() => set({ view: 'map' })}>
          {fill(strings.viewMap, lang)}
        </button>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={p.view === 'grid'} data-view="grid" onClick={() => set({ view: 'grid' })}>
          {fill(strings.viewGrid, lang)}
        </button>
      </div>
    </div>
  );

  const focusKeys = (
    <div className="vae-toolbar">
      <span className="vae-toolbar-label">{fill(strings.focusLabel, lang)}</span>
      <div className="vae-keys" role="group" aria-label={fill(strings.focusLabel, lang)}>
        <button type="button" className="lk-btn lk-btn-small vae-key-all" aria-pressed={p.focus === null} aria-label={fill(strings.focusAllAria, lang)} onClick={() => set({ focus: null })}>
          {fill(strings.focusAll, lang)}
        </button>
        {Array.from({ length: 10 }, (_, c) => (
          <button key={c} type="button" className="lk-btn lk-btn-small" aria-pressed={p.focus === c} aria-label={fill(strings.focusClass, lang, { c })} data-focus={c} onClick={() => set({ focus: p.focus === c ? null : c })}>
            <span className={`vae-dotchip vae-c${c}`} aria-hidden="true" />
            {c}
          </button>
        ))}
      </div>
    </div>
  );

  const mapOrGrid: ReactNode =
    p.view === 'grid' ? (
      <ImageGrid
        images={gridImages ?? BLANK_GRID}
        cols={GRID}
        width={width}
        gap={2}
        selected={cellOf(z)}
        onPick={(i) => setZ(gridZ[i])}
        label={fill(strings.gridAria, lang, { lo: signedNumber(-radius, 1), hi: signedNumber(radius, 1) })}
        testId="lab-chart"
      />
    ) : (
      <LatentPlane
        size={width}
        radius={radius}
        points={points}
        labels={labels}
        focus={p.focus}
        cursor={z}
        onCursor={setZ}
        rings={hard ? priorZ : []}
        showPrior
        ariaLabel={fill(strings.planeAria, lang, { n: points.length, ...zText })}
        testId="lab-chart"
      />
    );

  const walk = (
    <>
      <h4 className="lab-subtitle">{fill(strings.mapTitle, lang)}</h4>
      {viewToggle}
      {p.view === 'map' && focusKeys}
      {mapOrGrid}
      <p className="lab-hint">{fill(p.view === 'grid' ? strings.gridHint : strings.mapHint, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.moveTitle, lang)}</h4>
      <div className="vae-big">
        {decodedFigure(decodedCaption, image, decodedAria, 'lab-decoded')}
        <div className="vae-col" style={{ flex: '1 1 12rem' }}>
          {zSliders}
        </div>
      </div>
    </>
  );

  const betaSwitch = (
    <>
      <h4 className="lab-subtitle">{fill(strings.modelTitle, lang)}</h4>
      <div className="vae-keys vae-beta" role="group" aria-label={fill(strings.modelTitle, lang)}>
        {MODEL_NAMES.map((name) => (
          <button key={name} type="button" className="lk-btn lk-btn-small" aria-pressed={p.model === name} aria-label={fill(strings.betaAria, lang, { beta: BETAS[name] })} data-model={name} onClick={() => set({ model: name })}>
            {fill(strings.betaButton, lang, { beta: BETAS[name] })}
          </button>
        ))}
      </div>
    </>
  );

  const stripWidth = width;
  const interpolation = (
    <>
      <DigitPicker lang={lang} label={fill(strings.pickA, lang)} value={p.a} perClass={perClass} onChange={(i) => set({ a: i })} testId="pick-a" />
      <DigitPicker lang={lang} label={fill(strings.pickB, lang)} value={p.b} perClass={perClass} onChange={(i) => set({ b: i })} testId="pick-b" />
      <h4 className="lab-subtitle">{fill(strings.mapTitle, lang)}</h4>
      <LatentPlane
          size={width}
          radius={radius}
          points={points}
          labels={labels}
          focus={p.focus}
          cursor={zt}
          segment={ends ? [ends.a.mu, ends.b.mu] : null}
          marks={ends ? ([{ id: 'a', z: ends.a.mu, text: fill(strings.markA, lang) }, { id: 'b', z: ends.b.mu, text: fill(strings.markB, lang) }] satisfies Mark[]) : []}
          showPrior
          ariaLabel={fill(strings.planeAriaStatic, lang, { n: points.length, t: tq })}
          testId="lab-chart"
        />
      <h4 className="lab-subtitle">{fill(strings.interpTitle, lang)}</h4>
      <Slider id="t" label={fill(strings.t, lang)} value={tq} min={0} max={1} step={1 / (STRIP - 1)} format={(v) => String(Number(v.toFixed(3)))} onChange={(v) => set({ t: v })} />
      <figure className="vae-figure">
        <ImageGrid
          images={strips?.latent ?? BLANK_STRIP}
          cols={STRIP}
          width={stripWidth}
          gap={2}
          selected={tIndex}
          onPick={(i) => set({ t: i / (STRIP - 1) })}
          label={fill(strings.stripLatentAria, lang)}
          testId="strip-latent"
        />
        <figcaption className="vae-figcap">{fill(strings.stripLatent, lang)}</figcaption>
      </figure>
      <figure className="vae-figure">
        <ImageGrid
          images={strips?.pixel ?? BLANK_STRIP}
          cols={STRIP}
          width={stripWidth}
          gap={2}
          selected={tIndex}
          onPick={(i) => set({ t: i / (STRIP - 1) })}
          label={fill(strings.stripPixelAria, lang)}
          testId="strip-pixel"
        />
        <figcaption className="vae-figcap">{fill(strings.stripPixel, lang)}</figcaption>
      </figure>
      <p className="lab-hint">{fill(strings.stripHint, lang)}</p>
      <div className="vae-big">
        {decodedFigure(fill(strings.imgLatentAt, lang, { t: String(Number(tq.toFixed(3))) }), strips?.latent[tIndex] ?? BLANK, fill(strings.imgLatentAt, lang, { t: String(Number(tq.toFixed(3))) }), 'lab-decoded')}
        {decodedFigure(fill(strings.imgPixelAt, lang, { t: String(Number(tq.toFixed(3))) }), strips?.pixel[tIndex] ?? BLANK, fill(strings.imgPixelAt, lang, { t: String(Number(tq.toFixed(3))) }), 'lab-crossfade')}
      </div>
    </>
  );

  const priorSection = hard ? (
    <>
      <h4 className="lab-subtitle">{fill(strings.priorTitle, lang)}</h4>
      <div className="vae-big">
        <ImageGrid images={priorImages ?? BLANK_PRIOR} cols={4} width={Math.min(width, 280)} gap={2} label={fill(strings.priorAria, lang, { k: p.priorDraw + 1 })} testId="prior-samples" />
        <div className="vae-col" style={{ flex: '1 1 10rem' }}>
          <button type="button" className="lk-btn" data-testid="prior-new" onClick={() => set({ priorDraw: p.priorDraw + 1 })}>
            {fill(strings.newSamples, lang)}
          </button>
          <p className="vae-caption">{fill(strings.priorHint, lang, { k: p.priorDraw + 1 })}</p>
        </div>
      </div>
      <h4 className="lab-subtitle">{fill(strings.curvesTitle, lang)}</h4>
      {model ? (
        <>
          <Curves rows={model.curves} lang={lang} />
          <p className="vae-caption">
            {fill(strings.trainSummary, lang, {
              beta: BETAS[model.name],
              epochs: model.epochs,
              recon: model.test.recon.toFixed(1),
              kl: model.test.kl.toFixed(2),
              elbo: model.test.negElbo.toFixed(1),
              obj: model.test.objective.toFixed(1),
            })}
          </p>
        </>
      ) : (
        <p className="lab-hint">{fill(strings.waiting, lang)}</p>
      )}
    </>
  ) : null;

  // ---- Status and readout ----
  let badge: string = BADGE.plain;
  let statusLabel = none;
  let statusHint = '';
  let readoutItems: { label: string; value: string; testId: string }[] = [];
  let readoutHint = '';
  if (scenarioId === 'medium') {
    const ends0 = tIndex === 0 || tIndex === STRIP - 1;
    statusLabel = fill(strings.statusPath, lang);
    statusHint =
      nLat === null || nPix === null
        ? fill(strings.waiting, lang)
        : ends0
          ? fill(strings.statusPathEnds, lang)
          : fill(strings.statusPathMiddle, lang, { lat: nLat, px: nPix });
    badge = BADGE.plain;
    const dist = ends ? Math.hypot(ends.a.mu[0] - ends.b.mu[0], ends.a.mu[1] - ends.b.mu[1]) : null;
    readoutItems = [
      { label: fill(strings.rdT, lang), value: String(Number(tq.toFixed(3))), testId: 'readout-t' },
      { label: fill(strings.rdAB, lang), value: dist === null ? none : dist.toFixed(2), testId: 'readout-dist' },
      { label: fill(strings.rdBrightLatent, lang), value: nLat === null ? none : String(nLat), testId: 'readout-lat' },
      { label: fill(strings.rdBrightPixel, lang), value: nPix === null ? none : String(nPix), testId: 'readout-px' },
    ];
    readoutHint = fill(strings.readoutHintMedium, lang);
  } else {
    if (hard) {
      const key = p.model === 'low' ? 'Low' : p.model === 'high' ? 'High' : 'Standard';
      statusLabel = fill(strings[`status${key}` as 'statusLow' | 'statusStandard' | 'statusHigh'], lang);
      statusHint = fill(strings[`status${key}Hint` as 'statusLowHint' | 'statusStandardHint' | 'statusHighHint'], lang);
      badge = p.model === 'standard' ? BADGE.good : BADGE.warn;
      readoutItems = [
        { label: fill(strings.rdBeta, lang), value: BETAS[p.model], testId: 'readout-beta' },
        { label: fill(strings.rdRecon, lang), value: model ? model.test.recon.toFixed(1) : none, testId: 'readout-recon' },
        { label: fill(strings.rdKl, lang), value: model ? model.test.kl.toFixed(2) : none, testId: 'readout-kl' },
        { label: fill(strings.rdInside, lang), value: metrics ? percent(metrics.inside) : none, testId: 'readout-inside' },
        { label: fill(strings.rdSeparation, lang), value: metrics ? percent(metrics.separation) : none, testId: 'readout-separation' },
      ];
      readoutHint = fill(strings.readoutHintHard, lang, { n: points.length });
    } else {
      const d = near?.distance ?? null;
      const dText = d === null ? '' : d.toFixed(2);
      if (d === null) {
        statusLabel = fill(strings.waiting, lang);
      } else if (d <= 0.04 * radius) {
        statusLabel = fill(strings.statusOn, lang);
        statusHint = fill(strings.statusOnHint, lang, { d: dText });
        badge = BADGE.good;
      } else if (d <= 0.12 * radius) {
        statusLabel = fill(strings.statusNear, lang);
        statusHint = fill(strings.statusNearHint, lang, { d: dText });
      } else {
        statusLabel = fill(strings.statusFar, lang);
        statusHint = fill(strings.statusFarHint, lang, { d: dText });
        badge = BADGE.warn;
      }
      readoutItems = [
        { label: fill(strings.rdZ1, lang), value: signedNumber(z[0]), testId: 'readout-z1' },
        { label: fill(strings.rdZ2, lang), value: signedNumber(z[1]), testId: 'readout-z2' },
        { label: fill(strings.rdNorm, lang), value: Math.hypot(z[0], z[1]).toFixed(2), testId: 'readout-norm' },
        { label: fill(strings.rdNeighbours, lang), value: near ? `${near.vote.label} (${near.vote.count}/5)` : none, testId: 'readout-neighbours' },
        { label: fill(strings.rdDistance, lang), value: dText || none, testId: 'readout-distance' },
      ];
      readoutHint = fill(strings.readoutHintEasy, lang);
    }
  }

  const legendItems = [
    { swatchClass: 'vae-sw-dots', label: fill(strings.legendClasses, lang) },
    ...(scenarioId === 'medium'
      ? [{ swatchClass: 'vae-sw-line', label: fill(strings.legendLine, lang) }]
      : [{ swatchClass: 'vae-sw-prior', label: fill(strings.legendPrior, lang) }]),
    { swatchClass: 'vae-sw-cursor', label: fill(strings.legendCursor, lang) },
    ...(hard ? [{ swatchClass: 'vae-sw-ring', label: fill(strings.legendRing, lang) }] : []),
    { swatchClass: 'vae-sw-ink', label: fill(strings.legendInk, lang) },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-ready={status === 'ready'}
      data-model={p.model}
      data-view={p.view}
      data-z={`${z[0].toFixed(2)},${z[1].toFixed(2)}`}
      data-ink={meanInk(scenarioId === 'medium' ? (strips?.latent[tIndex] ?? BLANK) : image).toFixed(4)}
      className="lab lab-full lab-vae"
    >
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {loadView}
        <div className="lab-grid">
          <div ref={boxRef} className="lab-chart-col">
            {hard && betaSwitch}
            {scenarioId === 'medium' ? interpolation : walk}
            {priorSection}
          </div>
          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.statusTitle, lang)}</h4>
            <div data-testid="lab-status" role="status" className={badge}>
              <strong>{statusLabel}</strong>
              <span>{statusHint}</span>
            </div>
            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />
            <p className="vae-caption">{readoutHint}</p>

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

            <ReparamPanel lang={lang} model={model} digits={digits} digit={p.digit} draw={p.draw} onDigit={(i) => set({ digit: i })} onDraw={() => set({ draw: p.draw + 1 })} />

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
            <p className="vae-caption">{fill(strings.credit, lang)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
