import { useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import GearsDiagram from './GearsDiagram';
import SlopePlot from './SlopePlot';
import { derivative, gears, isFlat, sampleCurve, secantSlope, value, yDomainOf, inner, type ChainParams } from './model';
import { A_RANGE, B_RANGE, H_RANGE, T_STEP, getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import './derivatives.css';

const LAB_ID = 'derivatives-chain-rule';
const fixed2 = (v: number) => v.toFixed(2);
const fixed1 = (v: number) => v.toFixed(1);
const tex = (source: string) => renderTex(source, { throwOnError: false });

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the parabola with a single slider: the simplest picture of "slope at a point".
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<ChainParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const v = scenario.variable;

  const curve = useMemo(
    () => sampleCurve(params, scenario.domain),
    // The curve depends on the function and on its inner gear only, not on the point or on h.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.fn, params.a, params.b, scenario.domain],
  );
  const yDomain = useMemo(() => yDomainOf(curve), [curve]);

  const edit = (changes: Partial<ChainParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };

  const slope = derivative(params);
  const y = value(params, params.t);
  const tangent = { x: params.t, y, slope };

  /* ---------------------------------- preview ------------------------------------------------- */
  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <SlopePlot
          curve={curve}
          xDomain={scenario.domain}
          yDomain={yDomain}
          tangent={tangent}
          xLabel="x"
          ariaLabel={fill(strings.previewAria, lang, { t: fixed2(params.t), slope: formatNumber(slope) })}
          testId="lab-chart"
        />
        <Slider
          id="t"
          label={fill(strings.pointX, lang)}
          value={params.t}
          min={scenario.domain[0]}
          max={scenario.domain[1]}
          step={T_STEP}
          format={fixed2}
          onChange={(t) => edit({ t })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  /* ----------------------------------- full lab ------------------------------------------------ */
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const secant = secantSlope(params);
  const g = gears(params);
  const flat = isFlat(slope);
  const t2 = params.t + params.h;
  const secantPoint = { x: t2, y: value(params, t2), slope: secant };

  const curveAria = fill(strings.curveAria, lang, {
    formula: scenario.plain,
    v,
    t: fixed2(params.t),
    y: formatNumber(y),
    slope: formatNumber(slope),
    h: formatNumber(params.h),
    secant: formatNumber(secant),
  });
  const gearsAria = fill(strings.gearsAria, lang, {
    v,
    dt: formatNumber(g.dt),
    du: formatNumber(g.du),
    dy: formatNumber(g.dy),
    g: formatNumber(g.gPrime),
    f: formatNumber(g.fPrime),
    actual: formatNumber(g.dyActual),
  });

  const legendItems = [
    { swatchClass: 'dcr-sw-line dcr-sw-curve', label: fill(strings.legendCurve, lang) },
    { swatchClass: 'dcr-sw-line dcr-sw-tangent', label: fill(strings.legendTangent, lang) },
    { swatchClass: 'dcr-sw-line dcr-sw-secant', label: fill(strings.legendSecant, lang) },
    { swatchClass: 'dcr-sw-dot dcr-sw-p', label: fill(strings.legendPoint, lang) },
    { swatchClass: 'dcr-sw-dot dcr-sw-q', label: fill(strings.legendPoint2, lang) },
    { swatchClass: 'dcr-sw-bar', label: fill(strings.legendBar, lang, { v }) },
    { swatchClass: 'dcr-sw-bar-out', label: fill(strings.legendBarActual, lang) },
    { swatchClass: 'dcr-sw-cog', label: fill(strings.legendCog, lang) },
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-flat={flat}
      className="lab lab-full"
    >
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: tex(scenario.tex) }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
            <SlopePlot
              curve={curve}
              xDomain={scenario.domain}
              yDomain={yDomain}
              tangent={tangent}
              secant={secantPoint}
              xLabel={v}
              ariaLabel={curveAria}
              testId="lab-chart"
            />
            <h4 className="lab-subtitle">{fill(strings.gearsTitle, lang)}</h4>
            <GearsDiagram
              gears={g}
              variable={v}
              cogInnerLabel={fill(strings.cogInner, lang)}
              cogOuterLabel={fill(strings.cogOuter, lang)}
              actualLabel={fill(strings.barActual, lang)}
              ariaLabel={gearsAria}
              testId="lab-gears"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="t"
                label={fill(v === 'w' ? strings.pointW : strings.pointX, lang)}
                value={params.t}
                min={scenario.domain[0]}
                max={scenario.domain[1]}
                step={T_STEP}
                format={fixed2}
                onChange={(t) => edit({ t })}
              />
              <Slider
                id="h"
                label={fill(strings.h, lang)}
                value={params.h}
                min={H_RANGE.min}
                max={H_RANGE.max}
                scale="log"
                onChange={(h) => edit({ h })}
              />
              {scenario.controls.includes('a') && (
                <Slider
                  id="a"
                  label={fill(v === 'w' ? strings.inputX : strings.gainA, lang)}
                  value={params.a}
                  min={A_RANGE.min}
                  max={A_RANGE.max}
                  step={A_RANGE.step}
                  format={fixed1}
                  onChange={(a) => edit({ a })}
                />
              )}
              {scenario.controls.includes('b') && (
                <Slider
                  id="b"
                  label={fill(strings.biasB, lang)}
                  value={params.b}
                  min={B_RANGE.min}
                  max={B_RANGE.max}
                  step={B_RANGE.step}
                  format={fixed1}
                  onChange={(b) => edit({ b })}
                />
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${flat ? 'slow' : 'converged'}`} role="status">
              <strong>
                {flat
                  ? fill(strings.statusFlatLabel, lang)
                  : fill(strings.statusActiveLabel, lang, { slope: formatNumber(slope) })}
              </strong>
              <span>
                {flat
                  ? fill(strings.statusFlatHint, lang, { v })
                  : fill(strings.statusActiveHint, lang, { v, slope: formatNumber(Math.abs(slope)) })}
              </span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: v, value: fixed2(params.t), testId: 'readout-t' },
                { label: 'y', value: formatNumber(y), testId: 'readout-y' },
                { label: 'u', value: formatNumber(inner(params, params.t)), testId: 'readout-u' },
                { label: String.raw`\dfrac{\Delta y}{h}`, value: formatNumber(secant), testId: 'readout-secant' },
                { label: String.raw`\dfrac{dy}{d${v}}`, value: formatNumber(slope), testId: 'readout-derivative' },
                { label: String.raw`g'`, value: formatNumber(g.gPrime), testId: 'readout-g' },
                { label: String.raw`f'(u)`, value: formatNumber(g.fPrime), testId: 'readout-f' },
                { label: String.raw`f'(u)\cdot g'`, value: formatNumber(g.product), testId: 'readout-product' },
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
