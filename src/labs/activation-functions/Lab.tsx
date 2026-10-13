import { useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import ActivationPlot, { type PlotCurve } from './ActivationPlot';
import SoftmaxBars from './SoftmaxBars';
import { activationIds, activations, sampleCurve, saturationZones, slopeProduct, softmax, type ActivationId } from './model';
import { DEPTH_RANGE, LOGIT_RANGE, TEMPERATURE_RANGE, X_RANGE, getScenario, scenarios, type ActParams } from './scenarios';
import { activationNames, fill, strings } from './strings';
import './activation.css';

const LAB_ID = 'activation-functions';
const DOMAIN: [number, number] = [X_RANGE.min, X_RANGE.max];
const fixed1 = (v: number) => v.toFixed(1);

// The curves and zones do not depend on any control: compute them once.
const CURVES = Object.fromEntries(
  activationIds.map((id) => [id, { f: sampleCurve(activations[id].f, DOMAIN[0], DOMAIN[1]), df: sampleCurve(activations[id].df, DOMAIN[0], DOMAIN[1]) }]),
) as Record<ActivationId, { f: [number, number][]; df: [number, number][] }>;
const ZONES = Object.fromEntries(activationIds.map((id) => [id, saturationZones(activations[id], DOMAIN)])) as Record<ActivationId, [number, number][]>;

const inZones = (zones: readonly (readonly [number, number])[], x: number) => zones.some(([a, b]) => x >= a && x <= b);

/** [min, max] of the y values of the given curves, clipped to [lo, hi] and padded. */
function yRange(curves: readonly (readonly [number, number])[][], lo: number, hi: number, padBottom = 0.08, padTop = 0.08): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const points of curves) {
    for (const [, y] of points) {
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  }
  min = Math.max(lo, min);
  max = Math.min(hi, max);
  const span = Math.max(max - min, 0.2);
  return [min - span * padBottom, max + span * padTop];
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<ActParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { x } = params;
  const edit = (changes: Partial<ActParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };

  const primaryId = params.active[0];
  const primary = activations[primaryId];
  const xText = fixed1(x);

  /* ---------------------------------- preview ------------------------------------------------- */
  if (!full) {
    const sigmoid = activations.sigmoid;
    const curves: PlotCurve[] = [
      { id: 'f', styleClass: 'ap-c-sigmoid', points: CURVES.sigmoid.f, label: 'σ(x)' },
      { id: 'df', styleClass: 'ap-c-derivative', points: CURVES.sigmoid.df, label: 'σ′(x)' },
    ];
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <ActivationPlot
          curves={curves}
          xDomain={DOMAIN}
          yDomain={[-0.08, 1.08]}
          bands={ZONES.sigmoid}
          cursorX={x}
          dots={[
            { x, y: sigmoid.f(x), styleClass: 'ap-c-sigmoid' },
            { x, y: sigmoid.df(x), styleClass: 'ap-c-derivative' },
          ]}
          tangent={{ x, y: sigmoid.f(x), slope: sigmoid.df(x) }}
          yLabel="σ, σ′"
          ariaLabel={fill(strings.previewAria, lang, { x: xText, f: formatNumber(sigmoid.f(x)), df: formatNumber(sigmoid.df(x)) })}
          testId="lab-chart"
        />
        <Slider id="x" label={fill(strings.x, lang)} value={x} min={X_RANGE.min} max={X_RANGE.max} step={X_RANGE.step} format={fixed1} onChange={(v) => edit({ x: v })} />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  /* ----------------------------------- full lab ------------------------------------------------ */
  const names = params.active.map((id) => fill(activationNames[id], lang)).join(', ');
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const fCurves: PlotCurve[] = params.active.map((id) => ({ id, styleClass: `ap-c-${id}`, points: CURVES[id].f, label: fill(activationNames[id], lang) }));
  const dCurves: PlotCurve[] = params.active.map((id) => ({ id, styleClass: `ap-c-${id}`, points: CURVES[id].df, label: fill(activationNames[id], lang) }));
  const fDomain = yRange(params.active.map((id) => CURVES[id].f), -1.5, 4);
  const dBase = yRange(params.active.map((id) => CURVES[id].df), -0.5, 1.5, 0, 0.08);
  const stripPad = ((6 * params.active.length + 8) / 150) * (dBase[1] - dBase[0]);
  const dDomain: [number, number] = [Math.min(dBase[0], 0) - stripPad, dBase[1]];

  const showChain = !params.showSoftmax;
  const probs = softmax(params.logits, params.temperature);
  const saturatedNow = params.active.map((id) => ({ id, saturated: inZones(ZONES[id], x) }));

  const readoutItems = [
    { label: 'x', value: xText, testId: 'readout-x' },
    ...params.active.flatMap((id) => [
      { label: `${activations[id].nameTex}(x)`, value: formatNumber(activations[id].f(x)), testId: `readout-f-${id}` },
      { label: `${activations[id].nameTex}'(x)`, value: formatNumber(activations[id].df(x)), testId: `readout-df-${id}` },
    ]),
    ...(showChain
      ? [{ label: `${primary.nameTex}'(x)^{${params.depth}}`, value: formatNumber(slopeProduct(primary, x, params.depth)), testId: 'readout-chain' }]
      : probs.map((p, i) => ({ label: `p_${i + 1}`, value: formatNumber(p), testId: `readout-p${i + 1}` }))),
  ];

  const legendItems = [
    ...params.active.map((id) => ({ swatchClass: `ap-sw-line ap-sw-${id}`, label: fill(activationNames[id], lang) })),
    { swatchClass: 'ap-sw-tangent', label: fill(strings.legendTangent, lang) },
    { swatchClass: 'ap-sw-cursor', label: fill(strings.legendCursor, lang) },
    { swatchClass: 'ap-sw-band', label: fill(strings.legendZone, lang) },
    ...(params.showSoftmax ? [{ swatchClass: 'ap-sw-bar', label: fill(strings.legendBar, lang) }] : []),
  ];

  const primarySaturated = saturatedNow[0].saturated;

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-saturated={primarySaturated} className="lab lab-full">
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
            <h4 className="lab-subtitle">{fill(strings.functionTitle, lang)}</h4>
            <ActivationPlot
              curves={fCurves}
              xDomain={DOMAIN}
              yDomain={fDomain}
              bands={ZONES[primaryId]}
              cursorX={x}
              dots={params.active.map((id) => ({ x, y: activations[id].f(x), styleClass: `ap-c-${id}` }))}
              tangent={{ x, y: primary.f(x), slope: primary.df(x) }}
              yLabel="f(x)"
              ariaLabel={fill(strings.functionAria, lang, { names, x: xText })}
              testId="lab-chart"
            />
            <h4 className="lab-subtitle">{fill(strings.derivativeTitle, lang)}</h4>
            <ActivationPlot
              curves={dCurves}
              xDomain={DOMAIN}
              yDomain={dDomain}
              bands={ZONES[primaryId]}
              strips={params.active.map((id) => ({ styleClass: `ap-c-${id}`, zones: ZONES[id], label: fill(activationNames[id], lang) }))}
              cursorX={x}
              dots={params.active.map((id) => ({ x, y: activations[id].df(x), styleClass: `ap-c-${id}` }))}
              yLabel="f′(x)"
              ariaLabel={fill(strings.derivativeAria, lang, { names, x: xText })}
              testId="lab-derivative-chart"
            />
            {params.showSoftmax && (
              <>
                <h4 className="lab-subtitle">{fill(strings.softmaxTitle, lang)}</h4>
                <SoftmaxBars
                  logits={params.logits}
                  probs={probs}
                  ariaLabel={fill(strings.softmaxAria, lang, {
                    t: formatNumber(params.temperature),
                    values: probs.map((p, i) => `p${i + 1} = ${formatNumber(p)}`).join(', '),
                  })}
                  testId="lab-softmax-chart"
                />
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider id="x" label={fill(strings.x, lang)} value={x} min={X_RANGE.min} max={X_RANGE.max} step={X_RANGE.step} format={fixed1} onChange={(v) => edit({ x: v })} />
              {showChain && (
                <Slider
                  id="depth"
                  label={fill(strings.depth, lang)}
                  value={params.depth}
                  min={DEPTH_RANGE.min}
                  max={DEPTH_RANGE.max}
                  step={DEPTH_RANGE.step}
                  format={(v) => String(v)}
                  onChange={(v) => edit({ depth: v })}
                />
              )}
              {params.showSoftmax && (
                <>
                  {([0, 1, 2] as const).map((i) => (
                    <Slider
                      key={i}
                      id={`z${i + 1}`}
                      label={fill(strings.logit, lang, { n: i + 1 })}
                      value={params.logits[i]}
                      min={LOGIT_RANGE.min}
                      max={LOGIT_RANGE.max}
                      step={LOGIT_RANGE.step}
                      format={fixed1}
                      onChange={(v) => {
                        const logits: [number, number, number] = [...params.logits];
                        logits[i] = v;
                        edit({ logits });
                      }}
                    />
                  ))}
                  <Slider
                    id="temperature"
                    label={fill(strings.temperature, lang)}
                    value={params.temperature}
                    min={TEMPERATURE_RANGE.min}
                    max={TEMPERATURE_RANGE.max}
                    scale="log"
                    onChange={(v) => edit({ temperature: v })}
                  />
                </>
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${primarySaturated ? 'slow' : 'converged'}`} role="status">
              <strong>
                {fill(activationNames[primaryId], lang)}: {fill(primarySaturated ? strings.saturated : strings.activeZone, lang)}
              </strong>
              <span>
                {fill(strings.satQuestion, lang)}{' '}
                {saturatedNow
                  .map(({ id, saturated }) => `${fill(activationNames[id], lang)}: ${fill(saturated ? strings.satYes : strings.satNo, lang)}`)
                  .join(' · ')}
              </span>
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
              howToRead={fill(strings.howToRead, lang) + (params.showSoftmax ? fill(strings.howToReadSoftmax, lang) : '')}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
