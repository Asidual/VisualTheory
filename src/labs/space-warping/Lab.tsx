import { useEffect, useMemo, useState } from 'react';
import EpochPlayer from '../../components/lab-kit/EpochPlayer';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { useScenarioData, type PrecomputedFile } from '../../components/lab-kit/precomputed';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import { t } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import WarpPlot from './WarpPlot';
import type { WarpFile, WarpFrame } from './data.schema';
import { boundarySegments, describeStage, gridLines, stageCount } from './model';
import { STAGE_MAX, STAGE_STEP, getScenario, scenarios, type WarpParams } from './scenarios';
import { fill, strings } from './strings';
import { computeView, type WarpView } from './view';
import './space-warping.css';

const LAB_ID = 'space-warping';
/** Frames per second of the epoch player at speed 1. */
const FRAME_MS = 60;

type Payload = Pick<WarpFrame, 'valLoss' | 'accuracy' | 'valAccuracy' | 'layers'>;
type Loaded = PrecomputedFile<Payload>;
type Meta = WarpFile['meta'];

const fixed2 = (v: number) => v.toFixed(2);
const percent = (v: number) => String(Math.round(v * 1000) / 10);

interface Computed extends WarpView {
  frame: Loaded['frames'][number];
  index: number;
  total: number;
  hiddenLayers: number;
  meta: Meta;
}

/** Everything that depends on the data, the epoch, the stage and the activation switch. */
function useComputed(data: Loaded | null, frameIndex: number | null, stage: number, linear: boolean): Computed | null {
  const meta = data ? (data.meta as unknown as Meta) : null;
  const total = data?.frames.length ?? 0;
  const index = total === 0 ? 0 : Math.min(frameIndex === null ? total - 1 : frameIndex, total - 1);
  const frame = data && total > 0 ? data.frames[index] : null;
  const layers = frame?.layers ?? null;

  const baseLines = useMemo(() => (meta ? gridLines(meta.domain, 12, 40) : []), [meta]);
  // The boundary in the input plane depends on the epoch and on the activation switch, not on the stage.
  const segments = useMemo(() => (meta && layers ? boundarySegments(layers, meta.domain, 64, linear) : []), [meta, layers, linear]);

  return useMemo(() => {
    if (!meta || !frame || !layers) return null;
    return { ...computeView(meta, layers, stage, linear, baseLines, segments), frame, index, total, hiddenLayers: stageCount(layers) / 2, meta };
  }, [meta, frame, layers, index, total, stage, linear, baseLines, segments]);
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  // The preview is the XOR scenario, starting at stage 0 so that sliding the stage unfolds the plane.
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'medium');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<WarpParams>(full ? first.params : { ...first.params, stage: 0 });
  const [frameIndex, setFrameIndex] = useState<number | null>(null); // null = the last saved epoch
  const [playing, setPlaying] = useState(false);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { data, error } = useScenarioData<Payload>(LAB_ID, scenarioId);
  const computed = useComputed(data, frameIndex, params.stage, params.linear);
  const stageMax = STAGE_MAX[scenarioId];

  // Epoch player: advance one saved frame per tick, and stop on the last one.
  const total = computed?.total ?? 0;
  const currentIndex = computed?.index ?? 0;
  useEffect(() => {
    if (!playing || total === 0) return;
    const id = window.setInterval(() => {
      setFrameIndex((current) => Math.min((current === null ? total - 1 : current) + 1, total - 1));
    }, FRAME_MS);
    return () => window.clearInterval(id);
  }, [playing, total]);
  useEffect(() => {
    if (playing && total > 0 && currentIndex >= total - 1) setPlaying(false);
  }, [playing, total, currentIndex]);

  const stageName = (stage: number, hidden: number): string => {
    const d = describeStage(stage, hidden);
    if (d.kind === 'input') return fill(strings.stageInput, lang);
    if (d.kind === 'affine') return fill(strings.stageAffine, lang, { l: d.layer });
    return fill(params.linear ? strings.stageActivationLinear : strings.stageActivation, lang, { l: d.layer });
  };
  const hidden = computed?.hiddenLayers ?? stageMax / 2;

  const setStage = (stage: number) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, stage }));
  };

  /* ---------------------------------- preview -------------------------------------------------- */
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        {computed ? (
          <WarpPlot
            points={computed.points}
            lines={computed.lines}
            boundary={computed.boundary}
            view={computed.view}
            ariaLabel={fill(strings.chartAria, lang, {
              t: fixed2(params.stage),
              stage: stageName(params.stage, hidden),
              epoch: computed.frame.epoch,
              n: computed.points.length,
              acc: percent(computed.frame.accuracy),
            })}
            testId="lab-chart"
          />
        ) : (
          <svg className="sw-plot" viewBox="0 0 400 400" role="img" aria-label={error ? t(lang, 'lab.loadError') : t(lang, 'lab.loading')} data-testid="lab-chart">
            <rect className="sw-bg" width={400} height={400} />
          </svg>
        )}
        <Slider id="stage" label={fill(strings.stage, lang)} value={params.stage} min={0} max={stageMax} step={STAGE_STEP} format={fixed2} onChange={setStage} />
        <p className="lab-hint">{error ? t(lang, 'lab.loadError') : fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  /* ------------------------------------ full lab ------------------------------------------------ */
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setPlaying(false);
    setFrameIndex(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    const merged = { ...scenario.params, ...scenario.prompts[index].apply };
    setAppliedPrompt(index);
    setPlaying(false);
    setFrameIndex(merged.frame === 'first' ? 0 : null);
    setParams(merged);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (total === 0) return;
    if (prefersReducedMotion()) {
      setFrameIndex(null);
      return;
    }
    // From the end (or any frame) restart from the beginning.
    setFrameIndex(0);
    setPlaying(true);
  };

  const meta = computed?.meta;
  const frame = computed?.frame;
  const baseline = meta?.linearBaseline.accuracy;
  const separable = computed ? computed.bestLine >= 0.99 : false;

  const legendItems = [
    { swatchClass: 'sw-sw-circle', label: fill(strings.legendClass1, lang) },
    { swatchClass: 'sw-sw-square', label: fill(strings.legendClass0, lang) },
    { swatchClass: 'sw-sw-val', label: fill(strings.legendVal, lang) },
    { swatchClass: 'sw-sw-grid', label: fill(strings.legendGrid, lang) },
    { swatchClass: 'sw-sw-axis-x', label: fill(strings.legendAxisX, lang) },
    { swatchClass: 'sw-sw-axis-y', label: fill(strings.legendAxisY, lang) },
    { swatchClass: 'sw-sw-boundary', label: fill(strings.legendBoundary, lang) },
  ];

  const lossSeries = data
    ? [
        { points: data.frames.map((f) => [Math.log10(f.epoch + 1), f.trainLoss] as const), className: 'lk-series-loss', label: fill(strings.seriesTrain, lang) },
        { points: data.frames.map((f) => [Math.log10(f.epoch + 1), f.valLoss] as const), className: 'sw-series-val', label: fill(strings.seriesVal, lang) },
      ]
    : [];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-loaded={computed ? 'true' : 'false'} className="lab lab-full">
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
            {computed ? (
              <WarpPlot
                points={computed.points}
                lines={computed.lines}
                boundary={computed.boundary}
                view={computed.view}
                ariaLabel={fill(strings.chartAria, lang, {
                  t: fixed2(params.stage),
                  stage: stageName(params.stage, hidden),
                  epoch: computed.frame.epoch,
                  n: computed.points.length,
                  acc: percent(computed.frame.accuracy),
                })}
                testId="lab-chart"
              />
            ) : (
              <svg className="sw-plot" viewBox="0 0 400 400" role="img" aria-label={error ? t(lang, 'lab.loadError') : t(lang, 'lab.loading')} data-testid="lab-chart">
                <rect className="sw-bg" width={400} height={400} />
              </svg>
            )}
            {error && (
              <p role="alert" className="lab-hint">
                {t(lang, 'lab.loadError')}
              </p>
            )}
            {!computed && !error && <p className="lab-loading">{fill(strings.loading, lang)}</p>}

            <Slider id="stage" label={fill(strings.stage, lang)} value={params.stage} min={0} max={stageMax} step={STAGE_STEP} format={fixed2} onChange={setStage} />
            <p className="sw-stage-name" aria-live="polite">
              {stageName(params.stage, hidden)}
            </p>
            <label className="sw-check">
              <input
                type="checkbox"
                checked={params.linear}
                onChange={(event) => {
                  setAppliedPrompt(null);
                  setParams({ ...params, linear: event.currentTarget.checked });
                }}
              />
              {fill(strings.linear, lang)}
            </label>

            {computed && (
              <EpochPlayer
                lang={lang}
                frame={computed.index}
                total={computed.total}
                playing={playing}
                onFrame={(i) => {
                  setPlaying(false);
                  setFrameIndex(i);
                }}
                onPlayPause={togglePlay}
              />
            )}

            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <Plot2D
              series={lossSeries}
              xLabel={fill(strings.lossAxisX, lang)}
              yLabel={fill(strings.lossAxisY, lang)}
              yScale="log"
              cursorX={frame ? Math.log10(frame.epoch + 1) : undefined}
              ariaLabel={fill(strings.lossAria, lang)}
              testId="lab-loss-chart"
            />
          </div>

          <div className="lab-side-col">
            <div
              data-testid="lab-status"
              className={`lk-badge lk-badge-${computed ? (separable ? 'converged' : 'slow') : 'slow'}`}
              role="status"
            >
              <strong>{computed ? fill(separable ? strings.statusSeparable : strings.statusNot, lang) : fill(strings.loading, lang)}</strong>
              {computed && baseline !== undefined && (
                <span>{fill(strings.statusLine, lang, { here: percent(computed.bestLine), input: percent(baseline) })}</span>
              )}
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 't', value: `${fixed2(params.stage)}`, testId: 'readout-stage' },
                { label: String.raw`\text{${fill(strings.rowEpoch, lang)}}`, value: frame ? String(frame.epoch) : '…', testId: 'readout-epoch' },
                { label: String.raw`\mathcal{L}_{\mathrm{train}}`, value: frame ? formatNumber(frame.trainLoss) : '…', testId: 'readout-loss' },
                { label: String.raw`\mathcal{L}_{\mathrm{val}}`, value: frame ? formatNumber(frame.valLoss) : '…', testId: 'readout-val-loss' },
                { label: String.raw`\text{${fill(strings.rowAccuracy, lang)}}`, value: frame ? `${percent(frame.accuracy)}%` : '…', testId: 'readout-accuracy' },
                { label: String.raw`\text{${fill(strings.rowValAccuracy, lang)}}`, value: frame ? `${percent(frame.valAccuracy)}%` : '…', testId: 'readout-val-accuracy' },
                { label: String.raw`\text{${fill(strings.rowBestLine, lang)}}`, value: computed ? `${percent(computed.bestLine)}%` : '…', testId: 'readout-best-line' },
                { label: String.raw`\text{${fill(strings.rowCeiling, lang)}}`, value: baseline !== undefined ? `${percent(baseline)}%` : '…', testId: 'readout-ceiling' },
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
