import { useMemo, useState } from 'react';
import { t } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { useScenarioData } from '../../components/lab-kit/precomputed';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import { labelledLayers } from './chart';
import LandscapePlot from './LandscapePlot';
import { GOOD_LOSS, LEVELS, nearestResidual, parseDataset, residualIndex, sliceStats, type Dataset } from './landscape';
import LogLines, { type LineSeries } from './LogLines';
import { BATCH, BETA_RANGE, DEPTH_RANGE, SEED, WIDTH, activations, compute, type Activation, type Result } from './model';
import { getScenario, previewParams, scenarios, type LabView, type RcParams } from './scenarios';
import { diagnoseGradient, diagnoseLandscape } from './status';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'residual-connections';
const MARKERS_UP_TO = 24;

const percent = (share: number) => String(Math.round(share * 100));
const layerList = (depth: number) => Array.from({ length: depth }, (_, i) => i + 1);

/** The gradient norms of the two networks as chart series (only the ones that are shown). */
function gradientSeries(result: Result, show: RcParams['show']): LineSeries[] {
  const xs = layerList(result.depth);
  const markers = result.depth <= MARKERS_UP_TO;
  const series: LineSeries[] = [];
  if (show !== 'residual') series.push({ key: 'plain', xs, ys: result.plain.norms, className: 'rc-line-plain', markers });
  if (show !== 'plain') series.push({ key: 'residual', xs, ys: result.residual.norms, className: 'rc-line-res', markers });
  return series;
}

function gradientAria(result: Result, show: RcParams['show'], params: RcParams, lang: Lang): string {
  const L = result.depth;
  const describe = (key: 'chartAriaPlain' | 'chartAriaResidual', net: Result['plain']) =>
    fill(strings[key], lang, { first: formatNumber(net.norms[0], 2), last: formatNumber(net.norms[L - 1], 2), L, r: formatNumber(net.ratio, 2) });
  return fill(strings.chartAria, lang, {
    L,
    act: fill(strings.activationNames[params.activation], lang),
    beta: formatNumber(params.beta, 2),
    plain: show !== 'residual' ? describe('chartAriaPlain', result.plain) : '',
    residual: show !== 'plain' ? describe('chartAriaResidual', result.residual) : '',
  });
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

// ---- Preview: one chart and one slider --------------------------------------------------------------------------

function PreviewLab({ lang }: { lang: Lang }) {
  const [depth, setDepth] = useState(previewParams.depth);
  const params: RcParams = { ...previewParams, depth };
  const result = useMemo(() => compute({ depth, activation: previewParams.activation, beta: previewParams.beta }), [depth]);
  const series = useMemo(() => gradientSeries(result, 'both'), [result]);
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <LogLines
        series={series}
        xMin={1}
        xMax={result.depth}
        xTicks={labelledLayers(result.depth).map((l) => ({ at: l, text: String(l) }))}
        xLabel={fill(strings.xLabel, lang)}
        xLabelSecond={fill(strings.xLabelBackward, lang)}
        ariaLabel={gradientAria(result, 'both', params, lang)}
        testId="lab-chart"
      />
      <Slider
        id="depth"
        label={fill(strings.depth, lang)}
        value={depth}
        min={DEPTH_RANGE.min}
        max={DEPTH_RANGE.max}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => setDepth(Math.round(v))}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

// ---- Full lab ---------------------------------------------------------------------------------------------------

function Segmented<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; text: string }[];
  onChange(value: T): void;
}) {
  return (
    <div className="rc-field">
      <p className="rc-segment-label" id={`rc-${id}-label`}>
        {label}
      </p>
      <div className="lab-toolbar" role="group" aria-labelledby={`rc-${id}-label`}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="lk-btn lk-btn-small"
            aria-pressed={value === option.value}
            data-value={option.value}
            onClick={() => onChange(option.value)}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const firstScenario = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<RcParams>(firstScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { depth, activation, beta, show, view } = params;
  const result = useMemo(() => compute({ depth, activation, beta }), [depth, activation, beta]);
  const L = result.depth;

  const { data, error } = useScenarioData<unknown>(LAB_ID, scenarioId);
  const dataset: Dataset | null = useMemo(() => parseDataset(data), [data]);
  const residualSurface = dataset ? nearestResidual(dataset.meta, beta) : null;
  const stats = useMemo(() => {
    if (!dataset || !residualSurface) return null;
    const size = dataset.meta.gridSize;
    return { plain: sliceStats(dataset.meta.surfaces.plain.loss, size), residual: sliceStats(residualSurface.loss, size) };
  }, [dataset, residualSurface]);

  const edit = (changes: Partial<RcParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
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

  const gradientView = view === 'gradient';
  const badFile = view === 'landscape' && (error || (data !== null && dataset === null));

  // Status badge: one sentence for the view that is open.
  let badge: 'converged' | 'slow' | 'diverged' = 'converged';
  let verdict = '';
  let hint = '';
  if (gradientView) {
    const d = diagnoseGradient(result, show);
    badge = d.badge;
    const names = d.regimes.map((r) => fill(strings.regimeNames[r], lang));
    verdict =
      show === 'both'
        ? fill(strings.verdictBoth, lang, { p: names[0], r: names[1] })
        : show === 'plain'
          ? fill(strings.verdictPlain, lang, { p: names[0] })
          : fill(strings.verdictResidual, lang, { r: names[0] });
    hint = fill(strings.hint[d.hint], lang, {
      rp: formatNumber(result.plain.ratio, 2),
      rr: formatNumber(result.residual.ratio, 2),
      tp: formatNumber(result.plain.total, 2),
      tr: formatNumber(result.residual.total, 2),
      rd: formatNumber(result.residual.deltaRatio, 2),
      tot: formatNumber(result.residual.total, 2),
    });
  } else if (stats) {
    const d = diagnoseLandscape(stats.plain, stats.residual);
    badge = d.badge;
    verdict = fill(strings.landscapeVerdict, lang, { good: GOOD_LOSS, a: percent(stats.plain.goodShare), b: percent(stats.residual.goodShare) });
    hint = fill(strings.landscapeHint[d.hint], lang);
  } else {
    verdict = badFile ? t(lang, 'lab.loadError') : fill(strings.loadingLandscape, lang);
    badge = 'slow';
  }

  const readoutItems = gradientView
    ? [
        { label: 'L', value: String(L), testId: 'readout-depth' },
        { label: String.raw`r_{\text{plain}}`, value: formatNumber(result.plain.ratio, 3), testId: 'readout-ratio-plain' },
        { label: String.raw`r_{\text{res}}`, value: formatNumber(result.residual.ratio, 3), testId: 'readout-ratio-residual' },
        { label: String.raw`\|\mathbf{g}\|_{\text{plain}}`, value: formatNumber(result.plain.total, 3), testId: 'readout-total-plain' },
        { label: String.raw`\|\mathbf{g}\|_{\text{res}}`, value: formatNumber(result.residual.total, 3), testId: 'readout-total-residual' },
      ]
    : stats
      ? [
          { label: String.raw`\mathcal{L}^{*}_{\text{plain}}`, value: formatNumber(stats.plain.center, 3), testId: 'readout-center-plain' },
          { label: String.raw`\mathcal{L}^{*}_{\text{res}}`, value: formatNumber(stats.residual.center, 3), testId: 'readout-center-residual' },
          { label: String.raw`\operatorname{med}\,\mathcal{L}_{\text{plain}}`, value: formatNumber(stats.plain.median, 3), testId: 'readout-median-plain' },
          { label: String.raw`\operatorname{med}\,\mathcal{L}_{\text{res}}`, value: formatNumber(stats.residual.median, 3), testId: 'readout-median-residual' },
          { label: String.raw`\Pr[\mathcal{L}\le ${GOOD_LOSS}]_{\text{plain}}`, value: `${percent(stats.plain.goodShare)}%`, testId: 'readout-good-plain' },
          { label: String.raw`\Pr[\mathcal{L}\le ${GOOD_LOSS}]_{\text{res}}`, value: `${percent(stats.residual.goodShare)}%`, testId: 'readout-good-residual' },
        ]
      : [{ label: 'L', value: String(L), testId: 'readout-depth' }];

  const legendItems = gradientView
    ? [
        ...(show !== 'residual' ? [{ swatchClass: 'rc-swatch-plain', label: fill(strings.legendPlain, lang) }] : []),
        ...(show !== 'plain' ? [{ swatchClass: 'rc-swatch-res', label: fill(strings.legendResidual, lang) }] : []),
      ]
    : [
        { swatchClass: 'rc-swatch-bands', label: fill(strings.legendBands, lang) },
        { swatchClass: 'lk-swatch-min', label: fill(strings.legendCenter, lang) },
        { swatchClass: 'rc-swatch-plain', label: fill(strings.legendPlain, lang) },
        { swatchClass: 'rc-swatch-res', label: fill(strings.legendResidual, lang) },
      ];

  const curveXs = dataset ? dataset.frames.map((f) => f.epoch) : [];
  const landscapeBody = (() => {
    if (badFile) return <p className="lab-loading" role="alert">{t(lang, 'lab.loadError')}</p>;
    if (!dataset || !residualSurface || !stats) return <p className="lab-loading">{fill(strings.loadingLandscape, lang)}</p>;
    const { meta } = dataset;
    const residualName = fill(strings.plotResidual, lang, { beta: residualSurface.beta });
    const describe = (name: string, s: typeof stats.plain) =>
      fill(strings.landscapeAria, lang, {
        name,
        center: formatNumber(s.center, 2),
        median: formatNumber(s.median, 2),
        share: percent(s.goodShare),
        good: GOOD_LOSS,
      });
    const ri = residualIndex(meta, residualSurface);
    const curvePlain = dataset.frames.map((f) => f.trainLoss);
    const curveResidual = dataset.frames.map((f) => f.residual[ri]);
    const steps = meta.steps;
    return (
      <>
        <div className="rc-plots">
          <div className="rc-plot">
            <p className="rc-plot-title">{fill(strings.plotPlain, lang)}</p>
            <LandscapePlot
              loss={meta.surfaces.plain.loss}
              size={meta.gridSize}
              half={meta.halfRange}
              levels={LEVELS}
              ariaLabel={describe(fill(strings.plotPlain, lang), stats.plain)}
              testId="lab-chart"
            />
          </div>
          <div className="rc-plot">
            <p className="rc-plot-title">{residualName}</p>
            <LandscapePlot
              loss={residualSurface.loss}
              size={meta.gridSize}
              half={meta.halfRange}
              levels={LEVELS}
              ariaLabel={describe(residualName, stats.residual)}
              testId="lab-chart-residual"
            />
          </div>
        </div>
        <p className="rc-note">
          {fill(strings.axisA, lang)} (→) · {fill(strings.axisB, lang)} (↑)
        </p>
        <p className="rc-note">
          {fill(strings.landscapeFixed, lang, {
            act: fill(strings.activationNames[meta.activation], lang),
            L: meta.depth,
            n: meta.nData,
            steps,
            beta: residualSurface.beta,
          })}
        </p>
        <h4 className="lab-subtitle">{fill(strings.curvesTitle, lang)}</h4>
        <LogLines
          series={[
            { key: 'plain', xs: curveXs, ys: curvePlain, className: 'rc-line-plain', markers: false },
            { key: 'residual', xs: curveXs, ys: curveResidual, className: 'rc-line-res', markers: false },
          ]}
          xMin={0}
          xMax={steps}
          xTicks={[0, 1, 2, 3].map((k) => ({ at: Math.round((k * steps) / 3), text: String(Math.round((k * steps) / 3)) }))}
          xLabel={fill(strings.curvesAxisX, lang)}
          ariaLabel={fill(strings.curvesAria, lang, {
            plain: formatNumber(curvePlain[curvePlain.length - 1], 2),
            residual: formatNumber(curveResidual[curveResidual.length - 1], 2),
          })}
          testId="lab-curves"
        />
      </>
    );
  })();

  const depthSlider = (
    <Slider
      id="depth"
      label={fill(strings.depth, lang)}
      value={depth}
      min={DEPTH_RANGE.min}
      max={DEPTH_RANGE.max}
      step={1}
      format={(v) => String(Math.round(v))}
      onChange={(v) => edit({ depth: Math.round(v) })}
    />
  );

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-view={view}
      data-regime-plain={result.plain.regime}
      data-regime-residual={result.residual.regime}
      className="lab lab-full"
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
            <Segmented<LabView>
              id="view"
              label={fill(strings.view, lang)}
              value={view}
              options={[
                { value: 'gradient', text: fill(strings.viewGradient, lang) },
                { value: 'landscape', text: fill(strings.viewLandscape, lang) },
              ]}
              onChange={(v) => edit({ view: v })}
            />
            <h4 className="lab-subtitle">{fill(gradientView ? strings.gradientTitle : strings.landscapeTitle, lang)}</h4>
            {gradientView ? (
              <>
                <LogLines
                  series={gradientSeries(result, show)}
                  xMin={1}
                  xMax={L}
                  xTicks={labelledLayers(L).map((l) => ({ at: l, text: String(l) }))}
                  xLabel={fill(strings.xLabel, lang)}
                  xLabelSecond={fill(strings.xLabelBackward, lang)}
                  ariaLabel={gradientAria(result, show, params, lang)}
                  testId="lab-chart"
                />
                <p className="rc-note">{fill(strings.fixedBatch, lang, { n: WIDTH, b: BATCH, s: SEED })}</p>
              </>
            ) : (
              landscapeBody
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {gradientView && depthSlider}
              {gradientView && (
                <Segmented<RcParams['show']>
                  id="show"
                  label={fill(strings.show, lang)}
                  value={show}
                  options={[
                    { value: 'plain', text: fill(strings.showPlain, lang) },
                    { value: 'both', text: fill(strings.showBoth, lang) },
                    { value: 'residual', text: fill(strings.showResidual, lang) },
                  ]}
                  onChange={(v) => edit({ show: v })}
                />
              )}
              {gradientView && (
                <Segmented<Activation>
                  id="activation"
                  label={fill(strings.activation, lang)}
                  value={activation}
                  options={activations.map((a) => ({ value: a, text: fill(strings.activationNames[a], lang) }))}
                  onChange={(v) => edit({ activation: v })}
                />
              )}
              <Slider
                id="beta"
                label={fill(strings.beta, lang)}
                value={beta}
                min={BETA_RANGE.min}
                max={BETA_RANGE.max}
                scale="log"
                format={(v) => formatNumber(v, 3)}
                onChange={(v) => edit({ beta: v })}
              />
              {gradientView && result.blocks === 0 && <p className="rc-note">{fill(strings.noBlocks, lang)}</p>}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badge}`} role="status">
              <strong>{verdict}</strong>
              {hint && <span>{hint}</span>}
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

            <Legend
              lang={lang}
              items={legendItems}
              howToRead={fill(gradientView ? strings.howToReadGradient : strings.howToReadLandscape, lang)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
