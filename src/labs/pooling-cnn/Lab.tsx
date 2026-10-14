import { useEffect, useMemo, useState } from 'react';
import { interpolateViridis } from 'd3';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import MapView from './MapView';
import {
  LAST_STAGE,
  MAX_KERNELS,
  MAX_SHIFT,
  MIN_KERNELS,
  classIds,
  classSymbols,
  clampCell,
  compareShift,
  cumulativeParams,
  imageIds,
  kernelIds,
  lenetSplit,
  maxOf,
  paramSplit,
  poolModes,
  pooledSide,
  reduceWindow,
  run,
  stageIds,
  stageParams,
  stageRange,
  stageShape,
  trueClass,
  windowSize,
  windowValues,
  type Matrix,
  type NetParams,
  type ParamSplit,
  type PoolMode,
} from './model';
import { getScenario, scenarios, type PoolParams } from './scenarios';
import { fill, formatInt, strings } from './strings';
import { css } from './styles';
import { useStageClock } from './useStageClock';

const LAB_ID = 'pooling-cnn';
/** The preview stops after the pooling stage. */
const PREVIEW_LAST = 3;
const FLAT_COLUMNS = 49;

type Speed = 1 | 2 | 4;

/** Rounds floating-point dust (1e-16 instead of 0) so nothing shows meaningless digits. */
const clean = (v: number): number => (Math.abs(v) < 1e-9 ? 0 : v);
const show = (v: number): string => formatNumber(clean(v));

const grayColor = (v: number): string => {
  const g = Math.round(255 * Math.min(1, Math.max(0, v)));
  return `rgb(${g},${g},${g})`;
};

function viridisColor(min: number, max: number): (v: number) => string {
  const span = max - min;
  return (v) => interpolateViridis(span < 1e-12 ? 0 : Math.min(1, Math.max(0, (v - min) / span)));
}

const shapeText = (shape: number[]): string => shape.join(' × ');

/** Horizontal bar whose width is a fraction in [0, 1]. */
function Bar({ fraction, className }: { fraction: number; className?: string }) {
  const width = `${Math.round(Math.min(1, Math.max(0, fraction)) * 1000) / 10}%`;
  return (
    <span className="lp-bar-track" aria-hidden="true">
      <span className={`lp-bar-fill${className ? ` ${className}` : ''}`} style={{ width }} />
    </span>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  // The preview is always the cross with max pooling by default: the simplest picture of "keep the strongest value".
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<PoolParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const lastStage = full ? LAST_STAGE : PREVIEW_LAST;
  const [stage, setStage] = useStageClock(lastStage, {
    initial: full ? firstScenario.params.stage : 0,
    playing,
    speed,
    onEnd: () => setPlaying(false),
  });
  const atEnd = stage >= lastStage;

  // Preview autoplay: one run through the stages on mount; with reduced motion show the final state instead.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) setStage(PREVIEW_LAST);
    else setPlaying(true);
    // Mount only: later changes are handled by edit().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scenario = getScenario(scenarioId);
  const kernelCount = Math.min(MAX_KERNELS, Math.max(MIN_KERNELS, params.kernels));
  const channel = Math.min(params.channel, kernelCount - 1);
  const net: NetParams = { image: params.image, pool: params.pool, kernels: kernelCount, dx: params.dx, dy: params.dy };
  const pipeline = useMemo(() => run(net), [net.image, net.pool, net.kernels, net.dx, net.dy]); // eslint-disable-line react-hooks/exhaustive-deps
  const shifted = params.dx !== 0 || params.dy !== 0;
  const comparison = useMemo(
    () => (shifted ? compareShift(net) : null),
    [shifted, net.image, net.pool, net.kernels, net.dx, net.dy], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pick = clampCell(params.pick, params.pool);
  const cell = hover ? clampCell(hover, params.pool) : pick;
  const side = pooledSide(params.pool);
  const ws = windowSize(params.pool);

  /** Changes the settings. The preview replays the stages from the ReLU on; the full lab keeps the stage. */
  const edit = (changes: Partial<PoolParams>) => {
    setAppliedPrompt(null);
    setParams((previous) => ({ ...previous, ...changes }));
    if (!full) {
      if (prefersReducedMotion()) {
        setStage(PREVIEW_LAST);
        setPlaying(false);
      } else {
        setStage(2);
        setPlaying(true);
      }
    }
  };

  const load = (next: PoolParams) => {
    setParams(next);
    setStage(next.stage);
    setPlaying(false);
    setHover(null);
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

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStage(0);
    setPlaying(true);
  };

  // ---- Scales -----------------------------------------------------------------------------------
  const convMap = pipeline.conv[channel];
  const actMap = pipeline.act[channel];
  const pooledMap = pipeline.pooled[channel];
  const convPeak = Math.max(1e-9, ...convMap.flat().map(Math.abs));
  const actPeak = Math.max(1e-9, ...pipeline.act.map((m) => maxOf(m.flat())));
  const convColor = viridisColor(-convPeak, convPeak);
  const actColor = viridisColor(0, actPeak);

  const imageName = fill(strings.imageLong[params.image], lang);
  const channelName = fill(strings.kernelName[kernelIds[channel]], lang);
  const rangeText = (m: Matrix): string => {
    const values = m.flat();
    return fill(strings.range, lang, { min: show(Math.min(...values)), max: show(Math.max(...values)) });
  };
  const rangeParts = (m: Matrix) => {
    const values = m.flat();
    return { min: show(Math.min(...values)), max: show(Math.max(...values)) };
  };
  const stageName = (s: number): string => fill(strings.stageTitle[stageIds[s]], lang);

  const windowBox = { row: cell[0] * ws, col: cell[1] * ws, size: ws };
  const pooledCellValue = pooledMap[cell[0]][cell[1]];

  // ---- Preview ----------------------------------------------------------------------------------
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-pool">
        <style>{css}</style>
        <div className="lp-strip">
          <figure className="lp-fig">
            <MapView
              matrix={pipeline.image}
              side={16}
              scale={1}
              color={grayColor}
              ariaLabel={fill(strings.previewAria, lang, { image: imageName })}
              testId="lab-chart"
            />
            <figcaption>
              <span className="lp-fig-title">{fill(strings.stageShort.input, lang)}</span>
            </figcaption>
          </figure>
          <figure className="lp-fig">
            <MapView
              matrix={stage >= 2 ? actMap : null}
              side={14}
              scale={14 / 16}
              color={actColor}
              ariaLabel={fill(strings.mapAria, lang, { stage: stageName(2), side: 14, channel: channelName, ...rangeParts(actMap) })}
            />
            <figcaption>
              <span className="lp-fig-title">{fill(strings.stageShort.relu, lang)}</span>
            </figcaption>
          </figure>
          <figure className="lp-fig">
            <MapView
              matrix={stage >= 3 ? pooledMap : null}
              side={side}
              scale={side / 16}
              color={actColor}
              ariaLabel={fill(strings.mapAria, lang, { stage: stageName(3), side, channel: channelName, ...rangeParts(pooledMap) })}
            />
            <figcaption>
              <span className="lp-fig-title">{fill(strings.stageShort.pool, lang)}</span>
            </figcaption>
          </figure>
        </div>
        <label className="lp-select">
          <span>{fill(strings.poolLabel, lang)}</span>
          <select value={params.pool} onChange={(event) => edit({ pool: event.currentTarget.value as PoolMode })}>
            {poolModes.map((id) => (
              <option key={id} value={id}>
                {fill(strings.poolName[id], lang)}
              </option>
            ))}
          </select>
        </label>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- Full lab ---------------------------------------------------------------------------------
  const own = paramSplit(kernelCount, params.pool);
  const lenet: ParamSplit = lenetSplit();
  const pct = (share: number) => (Math.round(share * 1000) / 10).toFixed(1);
  const truth = trueClass(params.image);
  const predictedIndex = classIds.indexOf(pipeline.predicted);
  const topProb = pipeline.probs[predictedIndex];
  const statusKind = truth === null ? 'slow' : truth === pipeline.predicted ? 'converged' : 'diverged';
  const statusHint =
    truth === null
      ? fill(strings.statusNone, lang)
      : fill(truth === pipeline.predicted ? strings.statusRight : strings.statusWrong, lang, {
          label: classSymbols[truth],
        });
  const classText = fill(strings.statusValue, lang, {
    symbol: classSymbols[pipeline.predicted],
    name: fill(strings.className[pipeline.predicted], lang),
    pct: Math.round(topProb * 100),
  });
  const range = stageRange(pipeline, stage, channel);
  const sourceWindow = windowValues(actMap, cell[0], cell[1]);
  const windowGrid = params.pool === 'none' ? [[actMap[cell[0]][cell[1]]]] : sourceWindow;

  const figureStage = (index: number) => (stage === index ? ' lp-current' : '');
  const flatRows = Math.ceil(pipeline.flat.length / FLAT_COLUMNS);

  const legendItems = [
    { swatchClass: 'lk-swatch-path', label: fill(strings.legendWindow, lang) },
    { swatchClass: 'lp-swatch-gray', label: fill(strings.legendGray, lang) },
    { swatchClass: 'lp-swatch-viridis', label: fill(strings.legendViridis, lang) },
    { swatchClass: 'lp-swatch-same', label: fill(strings.legendSame, lang) },
    { swatchClass: 'lp-swatch-changed', label: fill(strings.legendChanged, lang) },
    { swatchClass: 'lp-swatch-pending', label: fill(strings.legendPending, lang) },
  ];

  const segmented = (
    label: string,
    items: { id: string; text: string; pressed: boolean; onClick(): void }[],
    testId: string,
  ) => (
    <div className="lp-group" role="group" aria-label={label} data-testid={testId}>
      <span className="lp-group-label" aria-hidden="true">
        {label}
      </span>
      <div className="lp-seg">
        {items.map((item) => (
          <button key={item.id} type="button" className="lk-btn lk-btn-small" aria-pressed={item.pressed} data-value={item.id} onClick={item.onClick}>
            {item.text}
          </button>
        ))}
      </div>
    </div>
  );

  const cellLabel = (m: Matrix | null, index: number): Matrix | null => (stage >= index ? m : null);

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-predicted={pipeline.predicted}
      data-stage={stageIds[stage]}
      className="lab lab-full lab-pool"
    >
      <style>{css}</style>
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
            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={stage}
              total={LAST_STAGE}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStage(Math.min(stage + 1, LAST_STAGE));
              }}
              onReset={() => {
                setPlaying(false);
                setStage(0);
              }}
              onSpeed={setSpeed}
            />

            <div className="lp-strip lp-strip-full" data-testid="lab-pipeline">
              <figure className={`lp-fig${figureStage(0)}`}>
                <MapView
                  matrix={pipeline.image}
                  side={16}
                  scale={1}
                  color={grayColor}
                  ariaLabel={fill(strings.inputAria, lang, { image: imageName, dx: params.dx, dy: params.dy })}
                  testId="lab-chart"
                />
                <figcaption>
                  <span className="lp-fig-title">{stageName(0)}</span>
                </figcaption>
              </figure>
              <figure className={`lp-fig${figureStage(1)}`}>
                <MapView
                  matrix={cellLabel(convMap, 1)}
                  side={14}
                  scale={1}
                  color={convColor}
                  ariaLabel={fill(strings.mapAria, lang, { stage: stageName(1), side: 14, channel: channelName, ...rangeParts(convMap) })}
                  testId="lab-conv-map"
                />
                <figcaption>
                  <span className="lp-fig-title">{stageName(1)}</span>
                  <span>{stage >= 1 ? rangeText(convMap) : fill(strings.pending, lang)}</span>
                </figcaption>
              </figure>
              <figure className={`lp-fig${figureStage(2)}`}>
                <MapView
                  matrix={cellLabel(actMap, 2)}
                  side={14}
                  scale={1}
                  color={actColor}
                  box={windowBox}
                  marks={comparison?.map.cells[channel]}
                  ariaLabel={fill(strings.mapAria, lang, { stage: stageName(2), side: 14, channel: channelName, ...rangeParts(actMap) })}
                  testId="lab-relu-map"
                />
                <figcaption>
                  <span className="lp-fig-title">{stageName(2)}</span>
                  <span>{stage >= 2 ? rangeText(actMap) : fill(strings.pending, lang)}</span>
                </figcaption>
              </figure>
              <figure className={`lp-fig${figureStage(3)}`}>
                <MapView
                  matrix={cellLabel(pooledMap, 3)}
                  side={side}
                  scale={1}
                  color={actColor}
                  box={{ row: cell[0], col: cell[1], size: 1 }}
                  marks={comparison?.pool.cells[channel]}
                  onCell={(r, c) => edit({ pick: [r, c] })}
                  onHover={(next) =>
                    setHover((previous) =>
                      previous === next || (previous && next && previous[0] === next[0] && previous[1] === next[1]) ? previous : next,
                    )
                  }
                  ariaLabel={fill(strings.pooledAria, lang, {
                    stage: stageName(3),
                    side,
                    channel: channelName,
                    ...rangeParts(pooledMap),
                    row: cell[0],
                    col: cell[1],
                    value: show(pooledCellValue),
                  })}
                  testId="lab-pooled-map"
                />
                <figcaption>
                  <span className="lp-fig-title">{stageName(3)}</span>
                  <span>
                    {stage < 3
                      ? fill(strings.pending, lang)
                      : params.pool === 'none'
                        ? fill(strings.poolOff, lang)
                        : rangeText(pooledMap)}
                  </span>
                </figcaption>
              </figure>
            </div>
            <p className="lab-hint">{fill(strings.pickHint, lang)}</p>

            <div className="lp-panels">
              <div className="lp-panel" data-testid="lab-window">
                <h4 className="lab-subtitle">{fill(strings.windowTitle, lang)}</h4>
                <table className="lp-win" aria-label={fill(strings.windowTitle, lang)}>
                  <tbody>
                    {windowGrid.map((row, r) => (
                      <tr key={r}>
                        {row.map((v, c) => (
                          <td key={c}>{show(v)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="lp-result" data-testid="window-result">
                  {fill(strings.windowResult[params.pool], lang, {
                    value: show(params.pool === 'none' ? windowGrid[0][0] : reduceWindow(windowGrid, params.pool)),
                  })}
                </p>
                <p className="lp-note">
                  {params.pool === 'none'
                    ? fill(strings.windowCaptionNone, lang, { row: cell[0], col: cell[1] })
                    : fill(strings.windowCaption, lang, {
                        row: cell[0],
                        col: cell[1],
                        channel: channelName,
                        r0: cell[0] * ws,
                        c0: cell[1] * ws,
                      })}
                </p>
              </div>

              <div className="lp-panel" data-testid="lab-compare">
                <h4 className="lab-subtitle">{fill(strings.compareTitle, lang)}</h4>
                {comparison ? (
                  <>
                    <p data-testid="compare-map">
                      {fill(strings.compareMap, lang, { same: comparison.map.same, active: comparison.map.active })}
                    </p>
                    {params.pool !== 'none' && (
                      <p data-testid="compare-pool">
                        {fill(strings.comparePool, lang, { same: comparison.pool.same, active: comparison.pool.active })}
                      </p>
                    )}
                    <p className="lp-note" data-testid="compare-class">
                      {fill(strings.compareClass, lang, {
                        base: classSymbols[comparison.baseClass],
                        pct: Math.round(comparison.baseProb * 100),
                      })}
                    </p>
                  </>
                ) : (
                  <p className="lp-note">{fill(strings.compareNoShift, lang)}</p>
                )}
              </div>
            </div>

            <div className={`lp-fig${figureStage(4)}`}>
              <h4 className="lab-subtitle">{stageName(4)}</h4>
              {stage >= 4 ? (
                <svg
                  className="lp-flat"
                  viewBox={`0 0 ${FLAT_COLUMNS} ${flatRows}`}
                  role="img"
                  aria-label={fill(strings.flatAria, lang, { n: pipeline.flat.length })}
                  data-testid="lab-flat"
                  shapeRendering="crispEdges"
                >
                  {pipeline.flat.map((v, k) => (
                    <rect key={k} x={k % FLAT_COLUMNS} y={Math.floor(k / FLAT_COLUMNS)} width={1} height={1} fill={actColor(v)} />
                  ))}
                </svg>
              ) : (
                <p className="lp-note">{fill(strings.pending, lang)}</p>
              )}
              <p className="lp-note">{fill(strings.flattenCaption, lang, { n: formatInt(pipeline.flat.length, lang) })}</p>
            </div>

            <div className={`lp-fig${figureStage(5)}`}>
              <h4 className="lab-subtitle">{stageName(5)}</h4>
              {stage >= 5 ? (
                <ul className="lp-bars" data-testid="lab-scores">
                  {classIds.map((id, index) => (
                    <li key={id} className={`lp-bar-row${index === predictedIndex ? ' lp-best' : ''}`}>
                      <span>
                        {classSymbols[id]} · {fill(strings.className[id], lang)}
                      </span>
                      <Bar fraction={pipeline.probs[index]} />
                      <span className="lp-bar-value" data-testid={`prob-${id}`}>
                        {Math.round(pipeline.probs[index] * 100)}%
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="lp-note">{fill(strings.pending, lang)}</p>
              )}
            </div>
            <p className="lp-honest">{fill(strings.honest, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="stage"
                label={fill(strings.stageSlider, lang)}
                value={stage}
                min={0}
                max={LAST_STAGE}
                step={1}
                format={(v) => fill(strings.stageShort[stageIds[Math.round(v)]], lang)}
                onChange={(v) => {
                  setPlaying(false);
                  setStage(Math.round(v));
                }}
              />
              <Slider
                id="kernels"
                label={fill(strings.kernelsSlider, lang)}
                value={kernelCount}
                min={MIN_KERNELS}
                max={MAX_KERNELS}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit({ kernels: Math.round(v), channel: Math.min(channel, Math.round(v) - 1) })}
              />
              <Slider
                id="dx"
                label={fill(strings.dxSlider, lang)}
                value={params.dx}
                min={0}
                max={MAX_SHIFT}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit({ dx: Math.round(v) })}
              />
              <Slider
                id="dy"
                label={fill(strings.dySlider, lang)}
                value={params.dy}
                min={0}
                max={MAX_SHIFT}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit({ dy: Math.round(v) })}
              />
              <Slider
                id="row"
                label={fill(strings.rowSlider, lang)}
                value={pick[0]}
                min={0}
                max={side - 1}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit({ pick: [Math.round(v), pick[1]] })}
              />
              <Slider
                id="col"
                label={fill(strings.colSlider, lang)}
                value={pick[1]}
                min={0}
                max={side - 1}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => edit({ pick: [pick[0], Math.round(v)] })}
              />
            </div>

            {segmented(
              fill(strings.imageGroup, lang),
              imageIds.map((id) => ({
                id,
                text: fill(strings.image[id], lang),
                pressed: params.image === id,
                onClick: () => edit({ image: id }),
              })),
              'group-image',
            )}
            {segmented(
              fill(strings.poolGroup, lang),
              poolModes.map((id) => ({
                id,
                text: fill(strings.poolName[id], lang),
                pressed: params.pool === id,
                onClick: () => edit({ pool: id }),
              })),
              'group-pool',
            )}
            {segmented(
              fill(strings.channelGroup, lang),
              kernelIds.slice(0, kernelCount).map((id, index) => ({
                id,
                text: fill(strings.kernelShort[id], lang),
                pressed: channel === index,
                onClick: () => edit({ channel: index }),
              })),
              'group-channel',
            )}

            <div data-testid="lab-status" role="status" className={`lk-badge lk-badge-${statusKind}`} hidden={stage < LAST_STAGE}>
              <strong>
                {fill(strings.statusTitle, lang)}: {classText}
              </strong>
              <span>{statusHint}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: fill(strings.rShape, lang), value: shapeText(stageShape(stage, kernelCount, params.pool)), testId: 'readout-shape' },
                { label: fill(strings.rRange, lang), value: `${show(range.min)}, ${show(range.max)}`, testId: 'readout-range' },
                { label: fill(strings.rCell, lang), value: show(pooledCellValue), testId: 'readout-cell' },
                {
                  label: fill(strings.rParams, lang),
                  value: formatInt(cumulativeParams(stage, kernelCount, params.pool), lang),
                  testId: 'readout-params',
                },
                {
                  label: fill(strings.rClass, lang),
                  value: stage >= LAST_STAGE ? classText : fill(strings.notYet, lang),
                  testId: 'readout-class',
                },
              ]}
            />

            <h4 className="lab-subtitle">{fill(strings.paramsTitle, lang)}</h4>
            <table className="lp-table" data-testid="lab-params">
              <thead>
                <tr>
                  <th scope="col">{fill(strings.colLayer, lang)}</th>
                  <th scope="col">{fill(strings.colShape, lang)}</th>
                  <th scope="col">{fill(strings.colParams, lang)}</th>
                </tr>
              </thead>
              <tbody>
                {stageIds.map((id, index) => (
                  <tr key={id} aria-current={index === stage ? 'true' : undefined}>
                    <td>{fill(strings.stageShort[id], lang)}</td>
                    <td className="lp-shape">{shapeText(stageShape(index, kernelCount, params.pool))}</td>
                    <td data-testid={`params-${id}`}>{formatInt(stageParams(index, kernelCount, params.pool), lang)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2}>{fill(strings.total, lang)}</td>
                  <td data-testid="params-total">{formatInt(own.total, lang)}</td>
                </tr>
              </tfoot>
            </table>
            <p className="lp-note">{fill(strings.paramsNote, lang)}</p>

            <h4 className="lab-subtitle">{fill(strings.shareTitle, lang)}</h4>
            <ul className="lp-bars" data-testid="lab-share">
              <li className="lp-bar-row">
                <span>{fill(strings.shareOwn, lang)}</span>
                <Bar fraction={own.fcShare} className="lp-fill-fc" />
                <span className="lp-bar-value" data-testid="share-own">
                  {pct(own.fcShare)}%
                </span>
              </li>
              <li className="lp-bar-row">
                <span>{fill(strings.shareLenet, lang)}</span>
                <Bar fraction={lenet.fcShare} className="lp-fill-fc" />
                <span className="lp-bar-value" data-testid="share-lenet">
                  {pct(lenet.fcShare)}%
                </span>
              </li>
            </ul>
            <p className="lp-note">
              {fill(strings.shareOwn, lang)}: {fill(strings.shareLine, lang, { conv: formatInt(own.conv, lang), fc: formatInt(own.fc, lang), pct: pct(own.fcShare) })}
              <br />
              LeNet-5: {fill(strings.shareLine, lang, { conv: formatInt(lenet.conv, lang), fc: formatInt(lenet.fc, lang), pct: pct(lenet.fcShare) })}
            </p>
            <p className="lp-note">{fill(strings.lenetNote, lang)}</p>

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
