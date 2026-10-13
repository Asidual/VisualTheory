import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import BarChart from './BarChart';
import {
  BATCH,
  CLIP_RANGE,
  DEPTH_RANGE,
  SCALE_RANGE,
  SEED,
  WIDTH,
  activations,
  compute,
  type Activation,
} from './model';
import { getScenario, previewParams, scenarios, type VgParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'vanishing-exploding';

type Quantity = 'weights' | 'delta';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<VgParams>(full ? firstScenario.params : previewParams);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<Quantity>('weights');

  const scenario = getScenario(scenarioId);
  const result = useMemo(() => compute(params), [params]);
  const L = result.depth;

  const edit = (changes: Partial<VgParams>) => {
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

  const depthSlider = (
    <Slider
      id="depth"
      label={fill(strings.depth, lang)}
      value={params.depth}
      min={DEPTH_RANGE.min}
      max={DEPTH_RANGE.max}
      step={1}
      format={(v) => String(Math.round(v))}
      onChange={(depth) => edit({ depth: Math.round(depth) })}
    />
  );

  const activationName = fill(strings.activationNames[params.activation], lang);
  const showDelta = full && quantity === 'delta';
  const values = showDelta ? result.deltaNorms : result.norms;
  const shownRatio = showDelta ? result.deltaRatio : result.ratio;
  const chartAria = fill(showDelta ? strings.chartAriaDelta : strings.chartAriaWeights, lang, {
    L,
    act: activationName,
    first: formatNumber(values[0], 2),
    last: formatNumber(values[L - 1], 2),
    r: formatNumber(shownRatio, 2),
    total: formatNumber(result.totalBefore, 2),
  });

  const chart = (
    <BarChart
      values={values}
      overlay={full && !showDelta && params.clip ? result.clippedNorms : undefined}
      totals={
        full && !showDelta
          ? { before: result.totalBefore, after: result.totalAfter, clip: params.clip, threshold: params.threshold }
          : undefined
      }
      xLabel={fill(strings.xLabel, lang)}
      xLabelBackward={fill(strings.xLabelBackward, lang)}
      totalLabel={fill(strings.totalLabel, lang)}
      beforeLabel={fill(strings.beforeLabel, lang)}
      afterLabel={fill(strings.afterLabel, lang)}
      thresholdLabel={fill(strings.thresholdLabel, lang)}
      ariaLabel={chartAria}
      regionLabel={fill(strings.regionLabel, lang)}
      testId="lab-chart"
    />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        {chart}
        {depthSlider}
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const regimeText = strings.regime[result.regime];
  const badgeClass = result.regime === 'balanced' ? 'converged' : result.regime === 'vanishing' ? 'slow' : 'diverged';
  const legendItems = [
    { swatchClass: 'vg-swatch-raw', label: fill(strings.legendRaw, lang) },
    ...(params.clip
      ? [
          { swatchClass: 'vg-swatch-clipped', label: fill(strings.legendClipped, lang) },
          { swatchClass: 'vg-swatch-tau', label: fill(strings.legendTau, lang) },
        ]
      : []),
  ];
  const clipNote = !params.clip
    ? null
    : result.clipped
      ? fill(strings.clippedNote, lang, {
          f: formatNumber(result.clipFactor, 2),
          before: formatNumber(result.totalBefore, 3),
          after: formatNumber(result.totalAfter, 3),
        })
      : fill(strings.clipIdleNote, lang, { total: formatNumber(result.totalBefore, 3) });

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={result.regime} className="lab lab-full">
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
            <div className="vg-field">
              <p className="vg-segment-label" id="vg-quantity-label">
                {fill(strings.quantity, lang)}
              </p>
              <div className="lab-toolbar" role="group" aria-labelledby="vg-quantity-label">
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={quantity === 'weights'} onClick={() => setQuantity('weights')}>
                  {fill(strings.quantityWeights, lang)}
                </button>
                <button type="button" className="lk-btn lk-btn-small" aria-pressed={quantity === 'delta'} onClick={() => setQuantity('delta')}>
                  {fill(strings.quantityDelta, lang)}
                </button>
              </div>
            </div>
            <h4 className="lab-subtitle">{fill(showDelta ? strings.chartTitleDelta : strings.chartTitleWeights, lang)}</h4>
            {chart}
            <p className="vg-note">{fill(strings.fixedBatch, lang, { n: WIDTH, b: BATCH, s: SEED })}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {depthSlider}
              <div className="vg-field">
                <p className="vg-segment-label" id="vg-activation-label">
                  {fill(strings.activation, lang)}
                </p>
                <div className="lab-toolbar" role="group" aria-labelledby="vg-activation-label">
                  {activations.map((a: Activation) => (
                    <button
                      key={a}
                      type="button"
                      className="lk-btn lk-btn-small"
                      aria-pressed={params.activation === a}
                      data-activation={a}
                      onClick={() => edit({ activation: a })}
                    >
                      {fill(strings.activationNames[a], lang)}
                    </button>
                  ))}
                </div>
              </div>
              <Slider
                id="scale"
                label={fill(strings.scale, lang)}
                value={params.scale}
                min={SCALE_RANGE.min}
                max={SCALE_RANGE.max}
                scale="log"
                format={(v) => `× ${formatNumber(v, 3)}`}
                onChange={(scale) => edit({ scale })}
              />
              <div className="vg-field">
                <p className="vg-segment-label" id="vg-clip-label">
                  {fill(strings.clipping, lang)}
                </p>
                <div className="lab-toolbar" role="group" aria-labelledby="vg-clip-label">
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={!params.clip} data-clip="off" onClick={() => edit({ clip: false })}>
                    {fill(strings.clipOff, lang)}
                  </button>
                  <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.clip} data-clip="on" onClick={() => edit({ clip: true })}>
                    {fill(strings.clipOn, lang)}
                  </button>
                </div>
              </div>
              {params.clip && (
                <Slider
                  id="threshold"
                  label={fill(strings.threshold, lang)}
                  value={params.threshold}
                  min={CLIP_RANGE.min}
                  max={CLIP_RANGE.max}
                  scale="log"
                  onChange={(threshold) => edit({ threshold })}
                />
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>
                {fill(regimeText.hint, lang, {
                  r: formatNumber(result.ratio, 2),
                  rd: formatNumber(result.deltaRatio, 2),
                  total: formatNumber(result.totalBefore, 2),
                })}
              </span>
            </div>
            {clipNote && <p className="vg-clip-line">{clipNote}</p>}

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 'L', value: String(L), testId: 'readout-depth' },
                { label: String.raw`\hat{\rho}`, value: formatNumber(result.rhoPredicted, 3), testId: 'readout-rho-predicted' },
                { label: String.raw`\rho`, value: formatNumber(result.rhoMeasured, 3), testId: 'readout-rho' },
                { label: String.raw`r=\frac{\|\mathbf{g}^{(1)}\|}{\|\mathbf{g}^{(L)}\|}`, value: formatNumber(result.ratio, 3), testId: 'readout-ratio' },
                {
                  label: String.raw`r_{\delta}=\frac{\|\boldsymbol{\delta}^{(1)}\|}{\|\boldsymbol{\delta}^{(L)}\|}`,
                  value: formatNumber(result.deltaRatio, 3),
                  testId: 'readout-ratio-delta',
                },
                { label: String.raw`\|\mathbf{g}\|`, value: formatNumber(result.totalBefore, 3), testId: 'readout-total-before' },
                { label: String.raw`\|\mathbf{g}\|_{\text{clip}}`, value: formatNumber(result.totalAfter, 3), testId: 'readout-total-after' },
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
