import { useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import MatrixPlot from './MatrixPlot';
import { ROTATION_90, TEST_POINT, apply, classify, det, imageOfI, imageOfJ, totalMatrix, type Mat2, type Order } from './model';
import { ENTRY_RANGE, PREVIEW_B_RANGE, PREVIEW_MATRIX, getScenario, scenarios, type VmParams } from './scenarios';
import { fill, strings } from './strings';
import './vectors-matrices.css';

const LAB_ID = 'vectors-matrices';
const fixed2 = (v: number) => v.toFixed(2);
/** Number for TeX and text: 3 significant digits, no negative zero. */
const num = (v: number) => formatNumber(Math.abs(v) < 5e-10 ? 0 : v);

const pmatrix = (m: Mat2) => String.raw`\begin{pmatrix}${num(m.a)}&${num(m.b)}\\${num(m.c)}&${num(m.d)}\end{pmatrix}`;
const column = (v: readonly [number, number]) => String.raw`\begin{pmatrix}${num(v[0])}\\${num(v[1])}\end{pmatrix}`;
const matrixText = (m: Mat2) => `[[${num(m.a)}, ${num(m.b)}], [${num(m.c)}, ${num(m.d)}]]`;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<VmParams>(first.params);
  // The preview only moves one entry (b) of a fixed matrix.
  const [previewB, setPreviewB] = useState(PREVIEW_MATRIX.b);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const composing = full && scenarioId === 'hard';

  const drawn: Mat2 = full ? totalMatrix(params.m, params.compose, params.order) : { ...PREVIEW_MATRIX, b: previewB };
  const composed = full && params.compose;
  const image = apply(drawn, TEST_POINT);
  const D = det(drawn);
  const regime = classify(drawn);

  const edit = (changes: Partial<VmParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  const editEntry = (entry: keyof Mat2, value: number) => edit({ m: { ...params.m, [entry]: value } });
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
    matrix: matrixText(drawn),
    i: formatVec(imageOfI(drawn)),
    j: formatVec(imageOfJ(drawn)),
    p: formatVec(image),
    det: num(D),
  });
  const labels = {
    i: fill(strings.labelI, lang),
    j: fill(strings.labelJ, lang),
    x: fill(strings.labelX, lang),
    image: fill(composed ? strings.labelImageComposed : strings.labelImage, lang),
  };

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <MatrixPlot m={drawn} testPoint={TEST_POINT} detailed={false} labels={labels} ariaLabel={chartAria} testId="lab-chart" />
        <Slider
          id="b"
          label={fill(strings.previewB, lang)}
          value={previewB}
          min={PREVIEW_B_RANGE.min}
          max={PREVIEW_B_RANGE.max}
          step={PREVIEW_B_RANGE.step}
          format={fixed2}
          onChange={setPreviewB}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const matrixName = composed ? String.raw`\mathbf{T}` : String.raw`\mathbf{M}`;
  const compositionTex = composed
    ? params.order === 'afterF'
      ? String.raw`\mathbf{T}=\mathbf{M}\mathbf{F}=${pmatrix(params.m)}${pmatrix(ROTATION_90)}=${pmatrix(drawn)}`
      : String.raw`\mathbf{T}=\mathbf{F}\mathbf{M}=${pmatrix(ROTATION_90)}${pmatrix(params.m)}=${pmatrix(drawn)}`
    : String.raw`\mathbf{M}=${pmatrix(drawn)}`;
  const pointTex = String.raw`${matrixName}\mathbf{x}=${pmatrix(drawn)}${column(TEST_POINT)}=${column(image)}`;
  const regimeText = strings.regime[regime];
  const badgeClass = { collapsed: 'diverged', flipped: 'oscillating', preserved: 'converged', stretched: 'slow', shrunk: 'slow' }[regime];
  const detText = num(D);
  const legendItems = [
    { swatchClass: 'vm-swatch-ref', label: fill(strings.legendRef, lang) },
    { swatchClass: 'vm-swatch-grid', label: fill(strings.legendGrid, lang) },
    { swatchClass: 'vm-swatch-i', label: fill(strings.legendI, lang) },
    { swatchClass: 'vm-swatch-j', label: fill(strings.legendJ, lang) },
    { swatchClass: 'vm-swatch-square', label: fill(strings.legendSquare, lang) },
    ...(D < 0 ? [{ swatchClass: 'vm-swatch-flipped', label: fill(strings.legendSquareFlipped, lang) }] : []),
    { swatchClass: 'vm-swatch-point', label: fill(strings.legendPoint, lang) },
    { swatchClass: 'vm-swatch-image', label: fill(strings.legendImage, lang) },
  ];
  const orders: { id: Order; label: string }[] = [
    { id: 'afterF', label: fill(strings.composeAfter, lang) },
    { id: 'beforeF', label: fill(strings.composeBefore, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} className="lab lab-full">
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
            <MatrixPlot m={drawn} testPoint={TEST_POINT} detailed labels={labels} ariaLabel={chartAria} testId="lab-chart" />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <p className="vm-note">{fill(strings.controlsNote, lang)}</p>
            <div className="lab-controls">
              <Slider id="a" label={fill(strings.entryA, lang)} value={params.m.a} {...ENTRY_RANGE} format={fixed2} onChange={(v) => editEntry('a', v)} />
              <Slider id="b" label={fill(strings.entryB, lang)} value={params.m.b} {...ENTRY_RANGE} format={fixed2} onChange={(v) => editEntry('b', v)} />
              <Slider id="c" label={fill(strings.entryC, lang)} value={params.m.c} {...ENTRY_RANGE} format={fixed2} onChange={(v) => editEntry('c', v)} />
              <Slider id="d" label={fill(strings.entryD, lang)} value={params.m.d} {...ENTRY_RANGE} format={fixed2} onChange={(v) => editEntry('d', v)} />
            </div>

            {composing && (
              <div className="vm-compose">
                <h4 className="lab-subtitle">{fill(strings.composeTitle, lang)}</h4>
                <div className="vm-compose-row">
                  <button
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.compose}
                    data-testid="vm-compose"
                    onClick={() => edit({ compose: !params.compose })}
                  >
                    {fill(strings.composeToggle, lang)}
                  </button>
                </div>
                <div className="vm-compose-row" role="group" aria-label={fill(strings.composeOrder, lang)}>
                  {orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className="lk-btn lk-btn-small"
                      aria-pressed={params.compose && params.order === o.id}
                      disabled={!params.compose}
                      data-testid={`vm-order-${o.id}`}
                      onClick={() => edit({ order: o.id })}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass}`} role="status">
              <strong>{fill(regimeText.label, lang, { det: detText })}</strong>
              <span>{fill(regimeText.hint, lang, { det: detText, abs: num(Math.abs(D)) })}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.equationTitle, lang)}</h4>
            <EquationBox lines={[compositionTex, pointTex]} label={fill(strings.equationTitle, lang)} />

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`${matrixName}\hat{\imath}`, value: formatVec(imageOfI(drawn)), testId: 'readout-i' },
                { label: String.raw`${matrixName}\hat{\jmath}`, value: formatVec(imageOfJ(drawn)), testId: 'readout-j' },
                { label: String.raw`${matrixName}\mathbf{x}`, value: formatVec(image), testId: 'readout-image' },
                { label: String.raw`\det ${matrixName}`, value: detText, testId: 'readout-det' },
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

/** Matrix equations in KaTeX; the box scrolls sideways on narrow screens instead of widening the page. */
function EquationBox({ lines, label }: { lines: string[]; label: string }) {
  return (
    <div className="vm-equation" tabIndex={0} role="region" aria-label={label}>
      {lines.map((tex, i) => (
        <div key={i} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: renderTex(tex) }} />
      ))}
    </div>
  );
}
