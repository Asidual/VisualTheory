import { useCallback, useEffect, useMemo, useState } from 'react';
import { interpolateViridis } from 'd3';
import type { Lang } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import GridMap from './GridMap';
import KernelEditor from './KernelEditor';
import {
  KERNEL_SIZE,
  OUT_SIZE,
  classifyKernel,
  clampIndex,
  correlate2d,
  dot,
  effectiveKernel,
  fromStep,
  makeImage,
  matchPreset,
  mse,
  patchAt,
  presetIds,
  presets,
  products,
  toStep,
  valueRange,
  type Kernel,
  type Matrix,
  type PresetId,
} from './model';
import { getScenario, scenarios, type ConvParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useScan } from './useScan';

const LAB_ID = 'convolution';
const TOTAL = OUT_SIZE * OUT_SIZE;
const LAST = TOTAL - 1;

type Speed = 1 | 2 | 4;

/** Rounds floating-point dust (1e-16 instead of 0) so the readout never shows meaningless digits. */
const clean = (v: number): number => (Math.abs(v) < 1e-12 ? 0 : v);
const show = (v: number): string => formatNumber(clean(v));

const grayColor = (v: number): string => {
  const g = Math.round(255 * Math.min(1, Math.max(0, v)));
  return `rgb(${g},${g},${g})`;
};

function viridisColor(min: number, max: number): (v: number) => string {
  const span = max - min;
  return (v) => interpolateViridis(span < 1e-12 ? 0.5 : Math.min(1, Math.max(0, (v - min) / span)));
}

/** A 3x3 matrix as a small table (values in row-major order). */
function Grid3({ lang, label, values }: { lang: Lang; label: string; values: readonly number[] }) {
  return (
    <figure>
      <table className="lc-table" aria-label={fill(strings.gridAria, lang, { what: label })}>
        <tbody>
          {[0, 1, 2].map((r) => (
            <tr key={r}>
              {[0, 1, 2].map((c) => (
                <td key={c}>{show(values[r * KERNEL_SIZE + c])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  // The preview is always the square with a Sobel kernel: the simplest picture of "a pattern detector".
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<ConvParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  // Full lab: starts with the whole map visible and the window parked on an interesting pixel.
  // Preview: starts empty and fills in while the window scans (see the mount effect).
  const [showAll, setShowAll] = useState(full);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const [step, setStep] = useScan(TOTAL, full ? toStep(...firstScenario.params.at) : 0, {
    playing,
    speed,
    onEnd: () => {
      setPlaying(false);
      setShowAll(true);
    },
  });
  const atEnd = step >= LAST;
  const [row, col] = fromStep(step);

  // Preview autoplay: one scan on mount; with reduced motion show the finished map instead.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) {
      setShowAll(true);
      setStep(toStep(...firstScenario.params.at));
    } else {
      setPlaying(true);
    }
    // Mount only: later restarts are handled by edit().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const image = useMemo(() => makeImage(params.image), [params.image]);
  const output = useMemo(() => correlate2d(image, params.kernel, params.flip), [image, params.kernel, params.flip]);
  const targetMap = useMemo<Matrix | null>(() => (params.target ? correlate2d(image, params.target) : null), [image, params.target]);
  // With a target, both maps share the target's color scale so equal colors mean equal values.
  const range = useMemo(() => valueRange(targetMap ?? output), [targetMap, output]);
  const outputRange = useMemo(() => valueRange(output), [output]);
  const colorOf = useMemo(() => viridisColor(range.min, range.max), [range]);

  const effective: Kernel = effectiveKernel(params.kernel, params.flip);
  const patch = patchAt(image, row, col);
  const terms = products(patch, effective);
  const value = dot(patch, effective);
  const error = targetMap ? mse(output, targetMap) : null;
  const kind = classifyKernel(params.kernel);
  const preset = matchPreset(params.kernel);
  const hit = error !== null && error < 1e-9;

  /** Jumps to a position and stops the animation. */
  const moveTo = useCallback(
    (r: number, c: number) => {
      setPlaying(false);
      setStep(toStep(clampIndex(r), clampIndex(c)));
    },
    [setStep],
  );

  /** Changes the parameters. The preview replays its scan; the full lab keeps the window where it is. */
  const edit = (changes: Partial<ConvParams>) => {
    setAppliedPrompt(null);
    setParams((previous) => ({ ...previous, ...changes }));
    if (!full) {
      if (prefersReducedMotion()) {
        setShowAll(true);
        setPlaying(false);
      } else {
        setShowAll(false);
        setStep(0);
        setPlaying(true);
      }
    }
  };

  const load = (next: ConvParams) => {
    setParams(next);
    setPlaying(false);
    setShowAll(true);
    setStep(toStep(...next.at));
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
    if (showAll || atEnd) {
      setStep(0);
      setShowAll(false);
    }
    setPlaying(true);
  };

  const revealed = (r: number, c: number) => showAll || toStep(r, c) <= step;
  const kernelName = fill(strings.presetShort[preset ?? 'custom'], lang);

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-conv">
        <style>{css}</style>
        <div className="lc-maps">
          <figure className="lc-map">
            <GridMap
              matrix={image}
              color={grayColor}
              window={{ row, col, size: KERNEL_SIZE }}
              ariaLabel={fill(strings.previewAria, lang, { kernel: kernelName, row, col })}
              testId="lab-chart"
            />
            <figcaption>{fill(strings.inputTitle, lang)}</figcaption>
          </figure>
          <figure className="lc-map">
            <GridMap
              matrix={output}
              color={colorOf}
              revealed={revealed}
              window={{ row, col, size: 1 }}
              ariaLabel={fill(strings.outputAria, lang, {
                min: show(outputRange.min),
                max: show(outputRange.max),
                row,
                col,
                value: show(value),
              })}
            />
            <figcaption>{fill(strings.outputTitle, lang)}</figcaption>
          </figure>
        </div>
        <label className="lc-select">
          <span>{fill(strings.presetLabel, lang)}</span>
          <select
            value={preset ?? 'identity'}
            onChange={(event) => edit({ kernel: presets[event.currentTarget.value as PresetId] })}
          >
            {presetIds.map((id) => (
              <option key={id} value={id}>
                {fill(strings.preset[id], lang)}
              </option>
            ))}
          </select>
        </label>
        <div className="lc-calc">
          <Grid3 lang={lang} label={fill(strings.kernelLabel, lang)} values={params.kernel} />
        </div>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const legendItems = [
    { swatchClass: 'lk-swatch-path', label: fill(strings.legendWindow, lang) },
    { swatchClass: 'lc-swatch-gray', label: fill(strings.legendGray, lang) },
    { swatchClass: 'lc-swatch-viridis', label: fill(strings.legendViridis, lang) },
    { swatchClass: 'lc-swatch-empty', label: fill(strings.legendEmpty, lang) },
  ];
  const statusText = error === null ? strings.kind[kind] : null;
  const sumText = formatNumber(clean(params.kernel.reduce((s, k) => s + k, 0)));

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-kernel-kind={kind}
      data-matched={error === null ? undefined : String(hit)}
      className="lab lab-full lab-conv"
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
            <div className="lc-maps">
              <figure className="lc-map">
                <GridMap
                  matrix={image}
                  color={grayColor}
                  window={{ row, col, size: KERNEL_SIZE }}
                  onPick={(r, c) => moveTo(r - 1, c - 1)}
                  ariaLabel={fill(strings.inputAria, lang, { row, col })}
                  testId="lab-chart"
                />
                <figcaption>
                  <span className="lc-map-title">{fill(strings.inputTitle, lang)}</span>
                </figcaption>
              </figure>
              <figure className="lc-map">
                <GridMap
                  matrix={output}
                  color={colorOf}
                  revealed={revealed}
                  window={{ row, col, size: 1 }}
                  onPick={moveTo}
                  ariaLabel={fill(strings.outputAria, lang, {
                    min: show(outputRange.min),
                    max: show(outputRange.max),
                    row,
                    col,
                    value: show(value),
                  })}
                  testId="lab-output-map"
                />
                <figcaption>
                  <span className="lc-map-title">{fill(strings.outputTitle, lang)}</span>
                  <span>{fill(strings.range, lang, { min: show(outputRange.min), max: show(outputRange.max) })}</span>
                </figcaption>
              </figure>
              {targetMap && (
                <figure className="lc-map">
                  <GridMap
                    matrix={targetMap}
                    color={colorOf}
                    window={{ row, col, size: 1 }}
                    onPick={moveTo}
                    ariaLabel={fill(strings.targetAria, lang, { min: show(range.min), max: show(range.max) })}
                    testId="lab-target-map"
                  />
                  <figcaption>
                    <span className="lc-map-title">{fill(strings.targetTitle, lang)}</span>
                    <span>{fill(strings.range, lang, { min: show(range.min), max: show(range.max) })}</span>
                  </figcaption>
                </figure>
              )}
            </div>
            <p className="lab-hint">{fill(strings.pickHint, lang)}</p>

            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={LAST}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setShowAll(false);
                setStep(Math.min(step + 1, LAST));
              }}
              onReset={() => {
                setPlaying(false);
                setShowAll(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />

            <h4 className="lab-subtitle">{fill(strings.stepTitle, lang)}</h4>
            <div className="lc-calc" data-testid="lab-calc">
              <Grid3 lang={lang} label={fill(strings.patchLabel, lang)} values={patch} />
              <span className="lc-op" aria-hidden="true">
                ⊙
              </span>
              <Grid3
                lang={lang}
                label={fill(params.flip ? strings.kernelFlippedLabel : strings.kernelLabel, lang)}
                values={effective}
              />
              <span className="lc-op" aria-hidden="true">
                =
              </span>
              <Grid3 lang={lang} label={fill(strings.productsLabel, lang)} values={terms} />
              <p className="lc-sum" data-testid="lab-sum">
                {fill(strings.sumLine, lang, { sum: show(value) })}
              </p>
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="row"
                label={fill(strings.row, lang)}
                value={row}
                min={0}
                max={OUT_SIZE - 1}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(r) => moveTo(r, col)}
              />
              <Slider
                id="col"
                label={fill(strings.col, lang)}
                value={col}
                min={0}
                max={OUT_SIZE - 1}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(c) => moveTo(row, c)}
              />
            </div>

            <h4 className="lab-subtitle">{fill(strings.kernelTitle, lang)}</h4>
            <div className="lc-presets" role="group" aria-label={fill(strings.presetsTitle, lang)}>
              {presetIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="lk-btn lk-btn-small"
                  aria-pressed={preset === id}
                  data-preset={id}
                  onClick={() => edit({ kernel: presets[id] })}
                >
                  {fill(strings.preset[id], lang)}
                </button>
              ))}
            </div>
            <KernelEditor lang={lang} kernel={params.kernel} onChange={(kernel) => edit({ kernel })} />
            <label className="lc-check">
              <input type="checkbox" checked={params.flip} onChange={(event) => edit({ flip: event.currentTarget.checked })} />
              <span>{fill(strings.flip, lang)}</span>
            </label>

            <div
              data-testid="lab-status"
              role="status"
              className={`lk-badge${error === null ? '' : hit ? ' lk-badge-converged' : ' lk-badge-slow'}`}
            >
              <strong>{statusText ? fill(statusText.label, lang) : fill(hit ? strings.matchLabel : strings.missLabel, lang)}</strong>
              <span>
                {statusText
                  ? fill(statusText.hint, lang, { sum: sumText })
                  : fill(hit ? strings.matchHint : strings.missHint, lang)}
              </span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`(i,\,j)`, value: `(${row}, ${col})`, testId: 'readout-pos' },
                { label: String.raw`\mathbf{k}^{\top}\mathbf{p}`, value: show(value), testId: 'readout-dot' },
                { label: String.raw`\textstyle\sum_{u,v}K_{uv}`, value: sumText, testId: 'readout-ksum' },
                {
                  label: String.raw`\min Y,\ \max Y`,
                  value: `${show(outputRange.min)}, ${show(outputRange.max)}`,
                  testId: 'readout-range',
                },
                ...(error === null
                  ? []
                  : [{ label: String.raw`\mathrm{MSE}`, value: show(error), testId: 'readout-error' }]),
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
