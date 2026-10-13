import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import LayerHistograms from './LayerHistograms';
import {
  CONSTANT_WEIGHT,
  GAIN_RANGE,
  MAX_DEPTH,
  MIN_DEPTH,
  activationIds,
  classifyRegime,
  forward,
  initIds,
  weightStd,
  type InitParams,
} from './model';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'weight-init';
const pct = (share: number) => `${(share * 100).toFixed(share === 0 ? 0 : share < 0.001 ? 2 : 1)}%`;
const gainText = (v: number) => `×${formatNumber(v, 3)}`;

const PREVIEW_PARAMS: InitParams = { init: 'xavier', activation: 'tanh', depth: 6, gain: 1 };

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<InitParams>(full ? firstScenario.params : PREVIEW_PARAMS);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { init, activation, depth, gain } = params;
  const result = useMemo(() => forward({ init, activation, depth, gain }), [init, activation, depth, gain]);
  const regime = classifyRegime(result, activation);
  const first = result.layers[0];
  const last = result.layers[result.layers.length - 1];

  const edit = (changes: Partial<InitParams>) => {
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

  const chartAria = fill(strings.chartAria, lang, {
    depth,
    init: fill(strings.init[init], lang),
    activation: fill(strings.activation[activation], lang),
    std: formatNumber(last.std, 2),
    regime: fill(strings.regimeShort[regime], lang),
  });
  const chart = (
    <LayerHistograms layers={result.layers} activation={activation} lang={lang} ariaLabel={chartAria} compact={!full} testId="lab-chart" />
  );

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        {chart}
        <Slider
          id="gain"
          label={fill(strings.gainPreview, lang)}
          value={gain}
          min={GAIN_RANGE.min}
          max={GAIN_RANGE.max}
          scale="log"
          format={gainText}
          onChange={(value) => edit({ gain: value })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const tanh = activation === 'tanh';
  const weightValue =
    init === 'constant'
      ? fill(strings.weightConstant, lang, { w: formatNumber(CONSTANT_WEIGHT * gain, 3) })
      : formatNumber(weightStd(init, gain), 3);
  const legendItems = [
    { swatchClass: 'wi-swatch-bar', label: fill(strings.legendBars, lang) },
    { swatchClass: 'wi-swatch-edge', label: fill(tanh ? strings.legendEdgeTanh : strings.legendDead, lang) },
    ...(tanh ? [] : [{ swatchClass: 'wi-swatch-over', label: fill(strings.legendOverflow, lang) }]),
  ];
  const regimeText = strings.regime[regime];
  const badgeClass =
    regime === 'stable' ? 'converged' : regime === 'vanishing' ? 'slow' : regime === 'symmetric' ? 'oscillating' : 'diverged';

  const segmented = <T extends string>(
    label: string,
    options: readonly T[],
    value: T,
    nameOf: (option: T) => string,
    onPick: (option: T) => void,
  ) => (
    <div className="wi-field">
      <p className="wi-field-label">{label}</p>
      <div className="lab-toolbar wi-seg" role="group" aria-label={label}>
        {options.map((option) => (
          <button key={option} type="button" className="lk-btn lk-btn-small" aria-pressed={value === option} onClick={() => onPick(option)}>
            {nameOf(option)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} className="lab lab-full">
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
            <h4 className="lab-subtitle">{fill(strings.chartTitle, lang)}</h4>
            {chart}
            <p className="wi-setup">{fill(strings.setupNote, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="depth"
                label={fill(strings.depth, lang)}
                value={depth}
                min={MIN_DEPTH}
                max={MAX_DEPTH}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(value) => edit({ depth: Math.round(value) })}
              />
              <Slider
                id="gain"
                label={fill(strings.gain, lang)}
                value={gain}
                min={GAIN_RANGE.min}
                max={GAIN_RANGE.max}
                scale="log"
                format={gainText}
                onChange={(value) => edit({ gain: value })}
              />
              {segmented(fill(strings.initLabel, lang), initIds, init, (option) => fill(strings.init[option], lang), (option) => edit({ init: option }))}
              {segmented(
                fill(strings.activationLabel, lang),
                activationIds,
                activation,
                (option) => fill(strings.activation[option], lang),
                (option) => edit({ activation: option }),
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`L`, value: String(depth), testId: 'readout-depth' },
                { label: String.raw`\sigma_w`, value: weightValue, testId: 'readout-weight' },
                { label: String.raw`\sigma_1`, value: formatNumber(first.std, 3), testId: 'readout-std-first' },
                { label: String.raw`\sigma_L`, value: formatNumber(last.std, 3), testId: 'readout-std-last' },
                {
                  label: tanh ? String.raw`P\bigl(|a^{(L)}|>0.99\bigr)` : String.raw`P\bigl(a^{(L)}=0\bigr)`,
                  value: pct(last.flagged),
                  testId: 'readout-flagged',
                },
                { label: `\\#\\,\\text{${fill(strings.readoutDistinct, lang)}}`, value: `${result.distinctUnits} / 100`, testId: 'readout-distinct' },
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

            <Legend lang={lang} items={legendItems} howToRead={fill(tanh ? strings.howToReadTanh : strings.howToReadRelu, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
