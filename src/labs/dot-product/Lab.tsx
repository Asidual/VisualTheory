import { useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import DotPlot, { type Which } from './DotPlot';
import { ANGLE_RANGE, LEN_RANGE, measure, snap, type DotParams, type Polar } from './model';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import './dot-product.css';

const LAB_ID = 'dot-product';

// Preview: a fixed arrow a and an arrow b whose angle the learner changes.
const PREVIEW_PARAMS: DotParams = { aAngle: 20, aLen: 3, bAngle: 70, bLen: 2.5 };

const formula = () => renderTex(
  String.raw`\mathbf{a}\cdot\mathbf{b}=\|\mathbf{a}\|\,\|\mathbf{b}\|\cos\varphi \qquad \cos\varphi=\frac{\mathbf{a}\cdot\mathbf{b}}{\|\mathbf{a}\|\,\|\mathbf{b}\|}`,
  { throwOnError: false },
);

const degrees = (v: number) => `${Math.round(v * 10) / 10}°`;
const oneDecimal = (v: number) => v.toFixed(1);
const vec = (v: readonly [number, number]) => formatVec([snap(v[0]), snap(v[1])]);

/** Rounds a dragged arrow to the grid of the sliders: whole degrees, tenths of a unit. */
function snapToSliders(polar: Polar): Polar {
  const angle = Math.round(polar.angle) % 360;
  const len = Math.min(LEN_RANGE.max, Math.max(LEN_RANGE.min, Math.round(polar.len * 10) / 10));
  return { angle, len };
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<DotParams>(full ? first.params : PREVIEW_PARAMS);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const m = useMemo(() => measure(params), [params]);

  const edit = (changes: Partial<DotParams>) => {
    setAppliedPrompt(null);
    setParams((current) => ({ ...current, ...changes }));
  };

  const onDrag = (which: Which, polar: Polar) => {
    const { angle, len } = snapToSliders(polar);
    edit(which === 'a' ? { aAngle: angle, aLen: len } : { bAngle: angle, bLen: len });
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

  const ariaLabel = fill(strings.chartAria, lang, {
    la: oneDecimal(params.aLen),
    aa: params.aAngle,
    lb: oneDecimal(params.bLen),
    ba: params.bAngle,
    phi: formatNumber(m.angle),
    dot: formatNumber(m.dot),
    cos: formatNumber(m.cos),
    proj: formatNumber(m.proj),
  });

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <DotPlot a={m.a} b={m.b} projPoint={m.projPoint} angle={m.angle} ariaLabel={ariaLabel} testId="lab-chart" />
        <Slider
          id="angle-b"
          label={fill(strings.bAngle, lang)}
          value={params.bAngle}
          min={ANGLE_RANGE.min}
          max={ANGLE_RANGE.max}
          step={1}
          format={degrees}
          onChange={(bAngle) => edit({ bAngle })}
        />
        <p className="lab-hint" data-testid="preview-values">
          {fill(strings.previewHint, lang, { phi: formatNumber(m.angle), cos: formatNumber(m.cos), dot: formatNumber(m.dot) })}
        </p>
      </div>
    );
  }

  const legendItems = [
    { swatchClass: 'lab-dot-product-sw-a', label: fill(strings.legendA, lang) },
    { swatchClass: 'lab-dot-product-sw-b', label: fill(strings.legendB, lang) },
    { swatchClass: 'lab-dot-product-sw-proj', label: fill(strings.legendProj, lang) },
    { swatchClass: 'lab-dot-product-sw-perp', label: fill(strings.legendPerp, lang) },
    { swatchClass: 'lab-dot-product-sw-arc', label: fill(strings.legendArc, lang) },
  ];
  const relation = strings.relation[m.relation];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-relation={m.relation} className="lab lab-full">
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-hint">{fill(strings.formulaCaption, lang)}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: formula() }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <DotPlot a={m.a} b={m.b} projPoint={m.projPoint} angle={m.angle} onDrag={onDrag} ariaLabel={ariaLabel} testId="lab-chart" />
            <p className="lab-hint">{fill(strings.pickHint, lang)}</p>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="angle-a"
                label={fill(strings.aAngle, lang)}
                value={params.aAngle}
                min={ANGLE_RANGE.min}
                max={ANGLE_RANGE.max}
                step={1}
                format={degrees}
                onChange={(aAngle) => edit({ aAngle })}
              />
              <Slider
                id="len-a"
                label={fill(strings.aLen, lang)}
                value={params.aLen}
                min={LEN_RANGE.min}
                max={LEN_RANGE.max}
                step={0.1}
                format={oneDecimal}
                onChange={(aLen) => edit({ aLen })}
              />
              <Slider
                id="angle-b"
                label={fill(strings.bAngle, lang)}
                value={params.bAngle}
                min={ANGLE_RANGE.min}
                max={ANGLE_RANGE.max}
                step={1}
                format={degrees}
                onChange={(bAngle) => edit({ bAngle })}
              />
              <Slider
                id="len-b"
                label={fill(strings.bLen, lang)}
                value={params.bLen}
                min={LEN_RANGE.min}
                max={LEN_RANGE.max}
                step={0.1}
                format={oneDecimal}
                onChange={(bLen) => edit({ bLen })}
              />
            </div>

            <div data-testid="lab-status" className="lk-badge lab-dot-product-badge" data-relation={m.relation} role="status">
              <strong>{fill(relation.label, lang)}</strong>
              <span>{fill(relation.hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\mathbf{a}`, value: vec(m.a), testId: 'readout-a' },
                { label: String.raw`\mathbf{b}`, value: vec(m.b), testId: 'readout-b' },
                { label: String.raw`\mathbf{a}\cdot\mathbf{b}`, value: formatNumber(m.dot), testId: 'readout-dot' },
                { label: String.raw`\|\mathbf{a}\|`, value: formatNumber(m.normA), testId: 'readout-norm-a' },
                { label: String.raw`\|\mathbf{b}\|`, value: formatNumber(m.normB), testId: 'readout-norm-b' },
                { label: String.raw`\cos\varphi`, value: formatNumber(m.cos), testId: 'readout-cos' },
                { label: String.raw`\varphi`, value: degrees(m.angle), testId: 'readout-angle' },
                {
                  label: String.raw`\dfrac{\mathbf{a}\cdot\mathbf{b}}{\|\mathbf{a}\|}`,
                  value: formatNumber(m.proj),
                  testId: 'readout-proj',
                },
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
