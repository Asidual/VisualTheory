import { useCallback, useEffect, useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { usePrefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import Cloud3D from './Cloud3D';
import { useDigits } from './data';
import {
  buildDataset,
  cloudPoints,
  datasetKey,
  fadeFor,
  classColor,
  hueColors,
  makeJob,
  percent,
  pointColors,
  principalAxes,
} from './helpers';
import Map2D from './Map2D';
import {
  K_NEIGHBOURS,
  NOISE_RANGE,
  PITCH_RANGE,
  TSNE_ITERATIONS,
  THIN_RANGE,
  clusterGeometry,
  effectivePerplexity,
  keptForPoint,
  makeRoll,
  nearestNeighbours,
  neighbourhoodPreserved,
  sameLabelShare,
  type Dataset,
} from './model';
import { DEFAULT_VIEW, PERPLEXITY_STEPS, PREVIEW, getScenario, scenarios, type LsParams, type View } from './scenarios';
import { className, datasetTitles, fill, strings } from './strings';
import { useRun, type Speed } from './useRun';
import './latent-spaces.css';

const LAB_ID = 'latent-spaces';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

// ---------------------------------------------------------------------------------------------------
// Preview: the swiss roll, from the PCA map (iteration 0) to the t-SNE map, one slider
// ---------------------------------------------------------------------------------------------------

function PreviewLab({ lang }: { lang: Lang }) {
  const reduced = usePrefersReducedMotion();
  const data = useMemo(() => makeRoll(PREVIEW.noise), []);
  const colors = useMemo(() => hueColors(data.hue as Float64Array), [data]);
  const fade = useMemo(() => fadeFor(data, null), [data]);
  const job = useMemo(() => makeJob(data, PREVIEW.perplexity, { frameEvery: 10 }), [data]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [counter] = useRun(job, { wantTsne: true, playing: true, speed: 2, reducedMotion: reduced, runId: 0, onEnd: () => undefined });

  // With reduced motion nothing animates: the PCA map stays until the whole run is done, then the final map shows.
  const target = chosen ?? (reduced ? (job.done ? TSNE_ITERATIONS : 0) : Infinity);
  const frame = useMemo(() => {
    let best = job.frames[0];
    for (const f of job.frames) if (f.iteration <= target) best = f;
    return best;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, counter, target]);
  const nn = useMemo(
    () => (job.truth ? neighbourhoodPreserved(job.truth, nearestNeighbours(frame.map, data.n, 2), data.n) : 0),
    [job, frame, data.n],
  );
  const computing = reduced && !job.done;

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" data-iteration={frame.iteration} className="lab lab-preview">
      <Map2D
        map={frame.map}
        n={data.n}
        colors={colors}
        fade={fade}
        probe={-1}
        neighbours={[]}
        axes="none"
        dot={3}
        testId="lab-chart"
        ariaLabel={fill(strings.previewAria, lang, { t: frame.iteration, nn: percent(nn, 0) })}
        emptyText={fill(strings.previewComputing, lang)}
      />
      <Slider
        id="iteration"
        label={fill(strings.previewSlider, lang)}
        value={frame.iteration}
        min={0}
        max={TSNE_ITERATIONS}
        step={10}
        format={(v) => String(Math.round(v))}
        onChange={(v) => setChosen(Math.round(v / 10) * 10)}
      />
      <p className="ls-preview-status" role="status" data-testid="lab-status">
        {computing ? fill(strings.previewComputing, lang) : fill(strings.previewStatus, lang, { t: frame.iteration, total: TSNE_ITERATIONS })}
      </p>
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------
// Full lab
// ---------------------------------------------------------------------------------------------------

function LoadState({ lang, status, retry }: { lang: Lang; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="ls-state" role="status">
        <p>{fill(strings.loading, lang)}</p>
      </div>
    );
  }
  return (
    <div className="ls-state ls-state-error" role="alert">
      <p>{fill(strings.loadError, lang)}</p>
      <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
        {fill(strings.retry, lang)}
      </button>
    </div>
  );
}

interface ToggleProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(value: T): void;
  testId?: string;
}

/** A group of buttons where exactly one is pressed (a two-way switch with real buttons: keyboard and screen-reader friendly). */
function Toggle<T extends string>({ label, value, options, onChange, testId }: ToggleProps<T>) {
  return (
    <div className="ls-toggle" role="group" aria-label={label} data-testid={testId}>
      {options.map((option) => (
        <button key={option.value} type="button" className="lk-btn lk-btn-small" aria-pressed={value === option.value} data-value={option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const reduced = usePrefersReducedMotion();
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<LsParams>(first.params);
  const [view3, setView3] = useState(DEFAULT_VIEW[first.params.dataset]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<Speed>(2);
  const [runId, setRunId] = useState(0);

  const scenario = getScenario(scenarioId);
  const wantTsne = params.view === 'tsne';

  // data
  const { state: digitsState, retry: retryDigits } = useDigits(params.dataset === 'digits');
  const digitsData = digitsState.status === 'ready' ? digitsState.data : null;
  const key = datasetKey(params);
  const data: Dataset | null = useMemo(
    () => buildDataset(params, digitsData),
    // the data set is rebuilt only when what defines it changes (not when the perplexity or the view does)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.dataset, key, digitsData],
  );
  const n = data?.n ?? 600;
  const job = useMemo(() => (data ? makeJob(data, params.perplexity) : null), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new perplexity restarts t-SNE from the PCA map
  useEffect(() => {
    if (!job || effectivePerplexity(params.perplexity, job.n) === job.perplexity) return;
    job.setPerplexity(params.perplexity);
    setPlaying(true);
    setRunId((r) => r + 1);
  }, [job, params.perplexity]);

  const [counter, publish] = useRun(job, { wantTsne, playing, speed, reducedMotion: reduced, runId, onEnd: () => setPlaying(false) });

  // ---- derived state, recomputed when the job moves ----
  const pca = job?.pca ?? null;
  const pcaMap = useMemo(() => (job && pca ? job.pcaMap() : null), [job, pca]);
  const pcaNeighbours = useMemo(() => (pcaMap && data ? nearestNeighbours(pcaMap, data.n, 2) : null), [pcaMap, data]);
  const hideTsne = Boolean(job) && reduced && wantTsne && !job?.done;
  const snapshot = useMemo(() => {
    if (!job || !data || !job.map || !job.truth) return null;
    const started = job.iteration >= 1;
    const mapCopy = job.map.slice(); // the job changes its map in place: React needs a new object to redraw
    const neighbours = started && !(reduced && !job.done) ? nearestNeighbours(mapCopy, data.n, 2) : null;
    return { iteration: job.iteration, kl: job.kl, map: mapCopy, neighbours, done: job.done };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, data, counter, runId, reduced]);

  const truth = job?.truth ?? null;
  const labels = data?.labels ?? null;
  const nnPca = truth && pcaNeighbours && data ? neighbourhoodPreserved(truth, pcaNeighbours, data.n) : null;
  const nnTsne = truth && snapshot?.neighbours && data ? neighbourhoodPreserved(truth, snapshot.neighbours, data.n) : null;
  const clsPca = labels && pcaNeighbours && data ? sameLabelShare(pcaNeighbours, labels, data.n) : null;
  const clsTsne = labels && snapshot?.neighbours && data ? sameLabelShare(snapshot.neighbours, labels, data.n) : null;

  const shownMap = params.view === 'pca' ? pcaMap : hideTsne ? null : (snapshot?.map ?? null);
  const shownNeighbours = params.view === 'pca' ? pcaNeighbours : (snapshot?.neighbours ?? pcaNeighbours);

  // the sizes and gaps of the three clusters, in the map shown and in the data (the lab's pitfall numbers)
  const isClusters = data?.id === 'clusters';
  const geometryData = useMemo(() => (data && isClusters ? clusterGeometry(data.x, 3) : null), [data, isClusters]);
  const geometryMap = isClusters && shownMap ? clusterGeometry(shownMap, 2) : null;

  const probe = Math.min(params.probe, n - 1);
  const probeTruth = useMemo(() => (truth ? Array.from(truth.subarray(probe * K_NEIGHBOURS, (probe + 1) * K_NEIGHBOURS)) : []), [truth, probe]);
  const probeKept = truth && shownNeighbours ? keptForPoint(truth, shownNeighbours, probe) : null;

  const colors = useMemo(() => (data ? pointColors(data) : []), [data]);
  const fade = useMemo(() => fadeFor(data, highlight), [data, highlight]);
  const points3 = useMemo(() => (data ? cloudPoints(data, job) : null), [data, job, pca]); // eslint-disable-line react-hooks/exhaustive-deps
  const axes = useMemo(() => (data ? principalAxes(data, job) : []), [data, job, pca]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- editing ----
  // stable callbacks: the 3D chart is memoized and must not redraw 600 points at every animation frame of t-SNE
  const rotate = useCallback((yaw: number, pitch: number) => setView3({ yaw, pitch }), []);
  const pick = useCallback((i: number) => setParams((current) => ({ ...current, probe: i })), []);
  const edit = (changes: Partial<LsParams>) => {
    setAppliedPrompt(null);
    if (changes.dataset && changes.dataset !== params.dataset) {
      setView3(DEFAULT_VIEW[changes.dataset]);
      setHighlight(null);
    }
    setPlaying(true);
    setParams((current) => ({ ...current, ...changes }));
  };

  const chooseScenario = (id: ScenarioId) => {
    const next = getScenario(id);
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(next.params);
    setView3(DEFAULT_VIEW[next.params.dataset]);
    setHighlight(null);
    setPlaying(true);
  };

  const tryPrompt = (index: number) => {
    const prompt = scenario.prompts[index];
    const next = { ...scenario.params, ...prompt.apply };
    setAppliedPrompt(index);
    if (next.dataset !== params.dataset) {
      setView3(DEFAULT_VIEW[next.dataset]);
      setHighlight(null);
    }
    setParams(next);
    setPlaying(true);
  };

  const iteration = snapshot?.iteration ?? 0;
  const atEnd = iteration >= TSNE_ITERATIONS;
  const restartRun = () => {
    if (!job || job.basePending) return;
    job.restart();
    setPlaying(true);
    setRunId((r) => r + 1);
  };
  const onPlayPause = () => {
    if (!job) return;
    if (atEnd) return restartRun();
    setPlaying((p) => !p);
  };
  const onStep = () => {
    if (!job || job.done) return;
    setPlaying(false);
    job.advanceIterations(1);
    publish();
  };

  // ---- text ----
  const shares = pca ? pca.variances.map((v) => v / pca.total) : null;
  const both = shares ? shares[0] + shares[1] : null;
  const pcaStatus = shares && both !== null && nnPca !== null ? fill(strings.statusPca, lang, { pc1: percent(shares[0]), pc2: percent(shares[1]), both: percent(both), nn: percent(nnPca) }) : fill(strings.computing, lang);
  let status: string;
  if (!data) status = fill(strings.statusWaiting, lang);
  else if (params.view === 'pca') status = pcaStatus;
  else if (hideTsne || !snapshot || !pca) status = fill(strings.computingTsne, lang);
  else if (iteration === 0) status = fill(strings.statusTsneStart, lang);
  else if (atEnd && nnTsne !== null && nnPca !== null) status = fill(strings.statusTsneDone, lang, { total: TSNE_ITERATIONS, kl: formatNumber(snapshot.kl ?? 0, 3), nn: percent(nnTsne), pca: percent(nnPca) });
  else status = fill(strings.statusTsne, lang, { t: iteration, total: TSNE_ITERATIONS, kl: formatNumber(snapshot.kl ?? 0, 3), nn: nnTsne === null ? '—' : percent(nnTsne) });

  const dash = '—';
  const whatCloud = fill(params.dataset === 'digits' ? strings.panelComponents : strings.panelCloud, lang);
  const cloudAria = fill(strings.cloudAria, lang, { what: `${whatCloud} (${fill(datasetTitles[params.dataset], lang)})`, n, yaw: view3.yaw, pitch: view3.pitch });
  const mapAria =
    params.view === 'pca'
      ? fill(strings.mapAriaPca, lang, { n, nn: nnPca === null ? dash : percent(nnPca, 0) })
      : fill(strings.mapAriaTsne, lang, { n, t: iteration, nn: nnTsne === null ? dash : percent(nnTsne, 0) });

  const colourText = params.dataset === 'cloud' ? strings.colourCloud : params.dataset === 'roll' ? strings.colourRoll : strings.colourClasses;
  const legendItems = [
    { swatchClass: 'ls-sw-probe', label: fill(strings.legendProbe, lang) },
    { swatchClass: 'ls-sw-neighbour', label: fill(strings.legendNeighbours, lang) },
    { swatchClass: 'ls-sw-axis', label: fill(strings.legendAxes, lang) },
    { swatchClass: 'ls-sw-colour', label: fill(colourText, lang) },
  ];

  const primary = scenario.primary;
  const sliders = {
    thin: (
      <Slider key="thin" id="thin" label={fill(strings.thin, lang)} value={params.thin} min={THIN_RANGE.min} max={THIN_RANGE.max} step={THIN_RANGE.step} format={(v) => v.toFixed(2)} onChange={(thin) => edit({ thin })} />
    ),
    noise: (
      <Slider key="noise" id="noise" label={fill(strings.noise, lang)} value={params.noise} min={NOISE_RANGE.min} max={NOISE_RANGE.max} step={NOISE_RANGE.step} format={(v) => v.toFixed(2)} onChange={(noise) => edit({ noise })} />
    ),
    perplexity: (
      <Slider key="perplexity" id="perplexity" label={fill(strings.perplexity, lang)} value={params.perplexity} min={PERPLEXITY_STEPS.min} max={PERPLEXITY_STEPS.max} step={PERPLEXITY_STEPS.step} format={(v) => String(Math.round(v))} onChange={(perplexity) => edit({ perplexity: Math.round(perplexity) })} />
    ),
  };

  const classes = data?.classes ?? 0;
  const showSteps = wantTsne && Boolean(job);

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-view={params.view}
      data-dataset={params.dataset}
      data-iteration={iteration}
      data-tsne-done={snapshot?.done ? 'true' : 'false'}
      className="lab lab-full ls-lab"
    >
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="ls-note">{fill(strings.umapNote, lang)}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            {scenarioId === 'hard' && (
              <div className="ls-field">
                <span className="ls-field-label">{fill(strings.dataTitle, lang)}</span>
                <Toggle
                  label={fill(strings.dataTitle, lang)}
                  value={params.dataset === 'digits' ? 'digits' : 'clusters'}
                  options={[
                    { value: 'clusters', label: fill(strings.clustersBtn, lang) },
                    { value: 'digits', label: fill(strings.digitsBtn, lang) },
                  ]}
                  onChange={(dataset) => edit({ dataset, probe: dataset === 'digits' ? 0 : 150 })}
                  testId="dataset-toggle"
                />
              </div>
            )}

            {params.dataset === 'digits' && <p className="lab-hint">{fill(strings.mnistCredit, lang)}</p>}
            {params.dataset === 'digits' && digitsState.status !== 'ready' && digitsState.status !== 'idle' && <LoadState lang={lang} status={digitsState.status} retry={retryDigits} />}

            <div className="ls-panels">
              <section className="ls-panel">
                <h4 className="lab-subtitle">{whatCloud}</h4>
                <Cloud3D
                  points={points3}
                  n={n}
                  colors={colors}
                  fade={fade}
                  axes={axes}
                  yaw={view3.yaw}
                  pitch={view3.pitch}
                  probe={probe}
                  neighbours={probeTruth}
                  ariaLabel={cloudAria}
                  emptyText={fill(digitsState.status === 'loading' ? strings.loading : strings.computing, lang)}
                  onRotate={rotate}
                  onPick={pick}
                />
              </section>
              <section className="ls-panel">
                <h4 className="lab-subtitle">{fill(strings.panelMap, lang)}</h4>
                <Toggle
                  label={fill(strings.mapChoice, lang)}
                  value={params.view}
                  options={[
                    { value: 'pca', label: fill(strings.viewPca, lang) },
                    { value: 'tsne', label: fill(strings.viewTsne, lang) },
                  ]}
                  onChange={(view: View) => edit({ view })}
                  testId="view-toggle"
                />
                <Map2D
                  map={shownMap}
                  n={n}
                  colors={colors}
                  fade={fade}
                  probe={probe}
                  neighbours={probeTruth}
                  axes={params.view === 'pca' ? 'pca' : 'none'}
                  ariaLabel={mapAria}
                  emptyText={fill(hideTsne ? strings.computingTsne : digitsState.status === 'loading' ? strings.loading : strings.computing, lang)}
                  testId="lab-chart"
                  onPick={pick}
                />
              </section>
            </div>
            <p className="lab-hint">{fill(strings.dragHint, lang)}</p>
            {params.view === 'tsne' && <p className="lab-hint">{fill(strings.noAxesNote, lang)}</p>}

            {showSteps && (
              <div className="ls-run">
                <h4 className="lab-subtitle">{fill(strings.runTitle, lang)}</h4>
                <StepControls
                  lang={lang}
                  playing={playing && !reduced && !atEnd}
                  atEnd={atEnd}
                  step={iteration}
                  total={TSNE_ITERATIONS}
                  speed={speed}
                  onPlayPause={onPlayPause}
                  onStep={onStep}
                  onReset={restartRun}
                  onSpeed={setSpeed}
                />
              </div>
            )}

            {classes > 0 && (
              <div className="ls-key" role="group" aria-label={fill(strings.highlight, lang)}>
                <span className="ls-field-label">{fill(strings.highlight, lang)}</span>
                <ul className="ls-classes">
                  {Array.from({ length: classes }, (_, c) => (
                    <li key={c}>
                      <button type="button" className="ls-class" aria-pressed={highlight === c} onClick={() => setHighlight(highlight === c ? null : c)}>
                        <span className="ls-class-dot" aria-hidden="true" style={{ background: classColor(c, classes) }} />
                        {className(params.dataset, c)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <h4 className="lab-subtitle">{fill(strings.barsTitle, lang)}</h4>
            <BarList
              items={
                shares
                  ? [
                      ...shares.slice(0, 3).map((share, k) => ({ label: `PC${k + 1}`, value: Math.round(share * 1000) / 10 })),
                      ...(1 - shares[0] - shares[1] - shares[2] > 0.0005 ? [{ label: fill(strings.barsRest, lang), value: Math.round((1 - shares[0] - shares[1] - shares[2]) * 1000) / 10, className: 'ls-bar-rest' }] : []),
                    ]
                  : [
                      { label: 'PC1', value: 0 },
                      { label: 'PC2', value: 0 },
                      { label: 'PC3', value: 0 },
                    ]
              }
              domain={[0, 100]}
              format={(v) => `${v.toFixed(1)} %`}
              ariaLabel={fill(strings.barsAria, lang)}
              testId="lab-bars"
            />
          </div>

          <div className="lab-side-col">
            <p className="ls-status" role="status" data-testid="lab-status">
              {status}
            </p>
            {probeKept !== null && <p className="lab-hint">{fill(strings.probeLine, lang, { i: probe, k: probeKept })}</p>}

            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {sliders[primary]}
              {primary !== 'perplexity' && wantTsne && sliders.perplexity}
              <Slider id="yaw" label={fill(strings.yaw, lang)} value={view3.yaw} min={0} max={355} step={5} format={(v) => `${Math.round(v)}°`} onChange={(yaw) => setView3((v) => ({ ...v, yaw: Math.round(yaw) }))} />
              <Slider
                id="pitch"
                label={fill(strings.pitch, lang)}
                value={view3.pitch}
                min={PITCH_RANGE.min}
                max={PITCH_RANGE.max}
                step={5}
                format={(v) => `${Math.round(v)}°`}
                onChange={(pitch) => setView3((v) => ({ ...v, pitch: Math.round(pitch) }))}
              />
              <Slider id="probe" label={fill(strings.probe, lang)} value={probe} min={0} max={n - 1} step={1} format={(v) => String(Math.round(v))} onChange={(i) => setParams((current) => ({ ...current, probe: Math.round(i) }))} />
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\mathrm{PC}_1`, value: shares ? `${percent(shares[0])} %` : dash, testId: 'readout-pc1' },
                { label: String.raw`\mathrm{PC}_2`, value: shares ? `${percent(shares[1])} %` : dash, testId: 'readout-pc2' },
                { label: String.raw`\mathrm{PC}_{1+2}`, value: both !== null ? `${percent(both)} %` : dash, testId: 'readout-pc12' },
                { label: String.raw`t`, value: iteration >= 1 && !hideTsne ? String(iteration) : dash, testId: 'readout-iteration' },
                { label: String.raw`D_{\mathrm{KL}}`, value: snapshot && snapshot.kl !== null && iteration >= 1 && !hideTsne ? formatNumber(snapshot.kl, 3) : dash, testId: 'readout-kl' },
                { label: String.raw`\mathrm{NN}_{\mathrm{PCA}}`, value: nnPca !== null ? `${percent(nnPca)} %` : dash, testId: 'readout-nn-pca' },
                { label: String.raw`\mathrm{NN}_{t\text{-SNE}}`, value: nnTsne !== null && !hideTsne ? `${percent(nnTsne)} %` : dash, testId: 'readout-nn-tsne' },
                ...(labels
                  ? [
                      { label: String.raw`\mathrm{class}_{\mathrm{PCA}}`, value: clsPca !== null ? `${percent(clsPca)} %` : dash, testId: 'readout-class-pca' },
                      { label: String.raw`\mathrm{class}_{t\text{-SNE}}`, value: clsTsne !== null && !hideTsne ? `${percent(clsTsne)} %` : dash, testId: 'readout-class-tsne' },
                    ]
                  : []),
                ...(isClusters
                  ? [
                      { label: String.raw`r_{\mathrm{B}}/r_{\mathrm{A}}`, value: geometryMap && geometryData ? `${geometryMap.radiusRatio.toFixed(2)} (${geometryData.radiusRatio.toFixed(2)})` : dash, testId: 'readout-radius-ratio' },
                      { label: String.raw`d_{\mathrm{BC}}/d_{\mathrm{AB}}`, value: geometryMap && geometryData ? `${geometryMap.gapRatio.toFixed(2)} (${geometryData.gapRatio.toFixed(2)})` : dash, testId: 'readout-gap-ratio' },
                    ]
                  : []),
              ]}
            />
            {isClusters && <p className="lab-hint">{fill(strings.geometryHint, lang)}</p>}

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
