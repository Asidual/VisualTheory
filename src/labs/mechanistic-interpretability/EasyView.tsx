import { useEffect, useId, useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { Tex } from '../../components/lab-kit/tex';
import ArrowPlot, { type ArrowVec } from './ArrowPlot';
import { Prompts, type ViewProps } from './Frame';
import { N_FEATURES, easyRun, neuronFeatureCount, presetIds } from './model';
import { BIAS_RANGE, STRENGTH_RANGE, easyScenario, type EasyParams } from './scenarios';
import { fill, strings } from './strings';

const two = (v: number) => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2));
const featureLabels = Array.from({ length: N_FEATURES }, (_, i) => String(i + 1));
const barLabels = ['f₁', 'f₂', 'f₃', 'f₄', 'f₅'];

export default function EasyView({ lang, onOutcome }: ViewProps) {
  const scenario = easyScenario;
  const [params, setParams] = useState<EasyParams>(scenario.params);
  const [applied, setApplied] = useState<number | null>(null);
  const ids = { preset: useId(), features: useId(), neuron: useId() };

  const run = useMemo(
    () => easyRun(params.preset, params.active, params.strength, params.bias),
    [params.preset, params.active, params.strength, params.bias],
  );
  const edit = (changes: Partial<EasyParams>) => {
    setApplied(null);
    setParams((p) => ({ ...p, ...changes }));
  };
  const tryPrompt = (index: number) => {
    setApplied(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };
  const toggle = (i: number) => edit({ active: params.active.map((a, k) => (k === i ? !a : a)) });

  const presetName = strings.presets[params.preset][lang];
  const activeList = params.active.flatMap((a, i) => (a ? [i + 1] : []));
  const zeroColumns = run.W[0].flatMap((_, i) => (Math.hypot(run.W[0][i], run.W[1][i]) < 0.04 ? [i + 1] : []));
  const vectors: ArrowVec[] = run.W[0].map((_, i) => ({
    id: `f${i}`,
    x: run.W[0][i],
    y: run.W[1][i],
    label: String(i + 1),
    kind: params.active[i] ? 'active' : 'arrow',
  }));
  const neuronWeights = run.W[params.neuron];
  const reads = neuronFeatureCount(run.W, params.neuron);
  const neuronKind = reads === 0 ? strings.silent[lang] : reads === 1 ? strings.monosemantic[lang] : strings.polysemantic[lang];

  const legendItems = [
    { swatchClass: 'lk-swatch-line mi-c-accent', label: fill(strings.legend.arrow, lang) },
    { swatchClass: 'lk-swatch-line mi-c-path mi-sw-thick', label: fill(strings.legend.active, lang) },
    { swatchClass: 'lk-swatch-dashed mi-c-muted', label: fill(strings.legend.circle, lang) },
    { swatchClass: 'lk-swatch-bar lk-bar-default', label: fill(strings.legend.bars, lang) },
    { swatchClass: 'mi-sw-outline', label: fill(strings.legend.input, lang) },
  ];

  const outcome = `ghost-${run.ghost > 0.05 ? 'yes' : 'no'}`;
  useEffect(() => {
    onOutcome(outcome);
  }, [onOutcome, outcome]);

  return (
    <>
      <div className="lab-grid">
        <div className="lab-chart-col">
          <h4 className="lab-subtitle">{fill(strings.arrowsTitle, lang)}</h4>
          <ArrowPlot
            vectors={vectors}
            note={zeroColumns.length > 0 ? fill(strings.noArrow, lang, { list: zeroColumns.join(', ') }) : undefined}
            ariaLabel={fill(strings.arrowsAria, lang, {
              preset: presetName,
              on: activeList.length > 0 ? activeList.join(', ') : fill(strings.none, lang),
            })}
            testId="lab-chart"
          />

          <h4 className="lab-subtitle">{fill(strings.ioTitle, lang)}</h4>
          <BarList
            items={run.out.map((v, i) => ({ label: barLabels[i], value: v, reference: run.x[i] > 0 ? run.x[i] : undefined }))}
            domain={[0, 1.6]}
            format={(v) => v.toFixed(2)}
            ariaLabel={fill(strings.ioAria, lang, { outs: run.out.map(two).join(', '), ins: run.x.map(two).join(', ') })}
            testId="lab-io-chart"
          />
          <p className="mi-caption">{fill(strings.ioCaption, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.gramTitle, lang)}</h4>
          <Heatmap
            values={run.G}
            rowLabels={featureLabels}
            colLabels={featureLabels}
            scheme="diverging"
            domain={[-1, 1]}
            scaleLabel={fill(strings.gramScale, lang)}
            ariaLabel={fill(strings.gramAria, lang, { preset: presetName })}
            testId="lab-gram"
          />
          <p className="mi-caption">{fill(strings.gramCaption, lang)}</p>
        </div>

        <div className="lab-side-col">
          <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
          <div className="lab-controls">
            <div className="mi-control">
              <p className="mi-control-label" id={ids.features}>
                {fill(strings.featuresLabel, lang)}
              </p>
              <div className="mi-group mi-feature-toggles" role="group" aria-labelledby={ids.features}>
                {params.active.map((on, i) => (
                  <button
                    key={i}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={on}
                    aria-label={fill(strings.featureButton, lang, { i: i + 1 })}
                    data-feature={i + 1}
                    onClick={() => toggle(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <Slider
              id="strength"
              label={fill(strings.strengthLabel, lang)}
              value={params.strength}
              min={STRENGTH_RANGE.min}
              max={STRENGTH_RANGE.max}
              step={STRENGTH_RANGE.step}
              format={(v) => v.toFixed(2)}
              onChange={(strength) => edit({ strength })}
            />
            <Slider
              id="bias"
              label={fill(strings.biasLabel, lang)}
              value={params.bias}
              min={BIAS_RANGE.min}
              max={BIAS_RANGE.max}
              step={BIAS_RANGE.step}
              format={(v) => v.toFixed(2)}
              onChange={(bias) => edit({ bias })}
            />
            <div className="mi-control">
              <p className="mi-control-label" id={ids.preset}>
                {fill(strings.presetLabel, lang)}
              </p>
              <div className="mi-group" role="group" aria-labelledby={ids.preset}>
                {presetIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.preset === id}
                    data-preset={id}
                    onClick={() => edit({ preset: id })}
                  >
                    {strings.presets[id][lang]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
          <Readout
            items={[
              { label: String.raw`\lVert\mathbf{x}-\mathbf{x}'\rVert^2`, value: formatNumber(run.error, 3), testId: 'readout-error' },
              { label: String.raw`x'_{\mathrm{off}}`, value: formatNumber(run.ghost, 2), testId: 'readout-ghost' },
            ]}
          />
          <p className="mi-caption">{fill(strings.easyReadoutNote, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.neuronTitle, lang)}</h4>
          <div className="mi-control">
            <p className="mi-control-label" id={ids.neuron}>
              {fill(strings.neuronLabel, lang)}
            </p>
            <div className="mi-group" role="group" aria-labelledby={ids.neuron}>
              {([0, 1] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="lk-btn lk-btn-small"
                  aria-pressed={params.neuron === n}
                  data-neuron={n + 1}
                  onClick={() => edit({ neuron: n })}
                >
                  {fill(strings.neuronButton, lang, { n: n + 1 })}
                </button>
              ))}
            </div>
          </div>
          <BarList
            items={neuronWeights.map((w, i) => ({ label: barLabels[i], value: w }))}
            domain={[-1.1, 1.1]}
            format={(v) => v.toFixed(2)}
            ariaLabel={fill(strings.neuronAria, lang, { n: params.neuron + 1, w: neuronWeights.map(two).join(', ') })}
            testId="lab-neuron-chart"
          />
          <p className="mi-caption" data-testid="neuron-caption">
            {fill(strings.neuronCaption, lang, { n: params.neuron + 1 })}
          </p>
          {/* Same look as Readout, but without its data-testid: the generic e2e test expects one lab-readout per view. */}
          <dl className="lk-readout">
            <div className="lk-readout-row">
              <Tex as="dt" tex={String.raw`n_{\mathrm{read}}`} output="htmlAndMathml" />
              <dd data-testid="readout-reads">{`${reads} / ${N_FEATURES}`}</dd>
            </div>
          </dl>
          <p className="mi-caption">{fill(strings.neuronMono, lang, { count: reads, kind: neuronKind })}</p>

          <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
          <Prompts lang={lang} prompts={scenario.prompts} applied={applied} onApply={tryPrompt} scenarioId="easy" />

          <Legend lang={lang} items={legendItems} howToRead={fill(strings.easyHowToRead, lang)} />
        </div>
      </div>
    </>
  );
}
