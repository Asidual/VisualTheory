import { Suspense, lazy, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import { t } from '../../i18n';
import ContourPlot from '../../components/lab-kit/ContourPlot';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import type { LabProps, ScenarioId } from '../types';
import Overlay from './Overlay';
import { buildOverlay } from './geometry';
import {
  angleToMinimum,
  clampToDomain,
  directionalDerivative,
  norm,
  objectives,
  pointOnEllipse,
  PREVIEW_LEVEL,
  relation,
  type Objective,
  type Vec2,
} from './model';
import { PHI_RANGE, getScenario, scenarios, type GradientParams } from './scenarios';
import { fill, strings } from './strings';
import './gradient.css';

const Surface3D = lazy(() => import('../../components/lab-kit/Surface3D'));

const LAB_ID = 'gradient';
/** A click on the chart snaps to a 0.05 grid, so it lands on readable coordinates (e.g. -1.00, not -0.99). */
const snapPick = (v: number) => Number((Math.round(v * 20) / 20).toFixed(2));
const formula = (tex: string) => renderTex(`f(x,y)=${tex}`, { throwOnError: false });
const plain = (tex: string) => tex.replace(/\\,/g, ' ');
const degrees = (v: number) => `${Math.round(v)}°`;

type View = '2d' | '3d';

function chartMarkers(obj: Objective, point: Vec2, lang: LabProps['lang']) {
  return [
    ...obj.landmarks.map((l) => ({
      at: l.at,
      kind: l.kind,
      label: fill(l.kind === 'min' ? strings.legendMin : strings.legendSaddle, lang),
    })),
    { at: point, kind: 'end' as const, label: fill(strings.legendPoint, lang) },
  ];
}

function Preview({ lang }: Pick<LabProps, 'lang'>) {
  const obj = objectives.ellipse;
  const [position, setPosition] = useState(40);
  const point = pointOnEllipse(PREVIEW_LEVEL, position);
  const f = useMemo(() => (x: number, y: number) => obj.f([x, y]), [obj]);
  const overlay = buildOverlay(obj, point, null);
  const g = obj.grad(point);

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <div className="lab-gradient-stage">
        <ContourPlot
          f={f}
          domain={obj.domain}
          markers={chartMarkers(obj, point, lang)}
          ariaLabel={fill(strings.contourAria, lang, {
            f: plain(obj.tex),
            x: formatNumber(point[0]),
            y: formatNumber(point[1]),
            value: formatNumber(obj.f(point)),
            grad: formatVec(g),
            norm: formatNumber(norm(g)),
          })}
          testId="lab-chart"
        />
        <Overlay overlay={overlay} detailed={false} />
      </div>
      <Slider
        id="position"
        label={fill(strings.previewSlider, lang)}
        value={position}
        min={0}
        max={360}
        step={1}
        format={degrees}
        onChange={setPosition}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  if (mode !== 'full') return <Preview lang={lang} />;
  return <FullLab lang={lang} initialScenario={initialScenario} />;
}

function FullLab({ lang, initialScenario }: Pick<LabProps, 'lang' | 'initialScenario'>) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<GradientParams>(first.params);
  const [view, setView] = useState<View>('2d');
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const obj = objectives[params.objective];
  const point: Vec2 = [params.x, params.y];

  const edit = (changes: Partial<GradientParams>) => {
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
  const onPick = (x: number, y: number) => {
    const [px, py] = clampToDomain(obj, [snapPick(x), snapPick(y)]);
    edit({ x: px, y: py });
  };

  const chartF = useMemo(() => (x: number, y: number) => obj.display(obj.f([x, y])), [obj]);
  const surfaceF = useMemo(() => (x: number, y: number) => obj.f([x, y]), [obj]);
  const surfacePath = useMemo(() => [[params.x, params.y] as Vec2], [params.x, params.y]);

  const value = obj.f(point);
  const g = obj.grad(point);
  const gradNorm = norm(g);
  const directional = directionalDerivative(obj, point, params.phi);
  const angle = angleToMinimum(obj, point);
  const state = relation(obj, point, params.phi);
  const overlay = buildOverlay(obj, point, params.phi);

  const contourAria =
    gradNorm < 1e-6
      ? fill(strings.contourAriaFlat, lang, { f: plain(obj.tex), x: formatNumber(point[0]), y: formatNumber(point[1]), value: formatNumber(value) })
      : fill(strings.contourAria, lang, {
          f: plain(obj.tex),
          x: formatNumber(point[0]),
          y: formatNumber(point[1]),
          value: formatNumber(value),
          grad: formatVec(g),
          norm: formatNumber(gradNorm),
        });

  const legendItems = [
    { swatchClass: 'lk-swatch-end', label: fill(strings.legendPoint, lang) },
    { swatchClass: 'lab-gradient-sw-grad', label: fill(strings.legendGradient, lang) },
    { swatchClass: 'lab-gradient-sw-px', label: fill(strings.legendPartialX, lang) },
    { swatchClass: 'lab-gradient-sw-py', label: fill(strings.legendPartialY, lang) },
    { swatchClass: 'lab-gradient-sw-dir', label: fill(strings.legendDirection, lang) },
    { swatchClass: 'lab-gradient-sw-tangent', label: fill(strings.legendTangent, lang) },
    ...obj.landmarks.slice(0, 1).map((l) =>
      l.kind === 'min'
        ? { swatchClass: 'lk-swatch-min', label: fill(strings.legendMin, lang) }
        : { swatchClass: 'lk-swatch-saddle', label: fill(strings.legendSaddle, lang) },
    ),
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-relation={state} className="lab lab-full">
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: formula(obj.tex) }} />

        <div className="lab-grid">
          <div className="lab-chart-col">
            <div className="lab-toolbar" role="group" aria-label={t(lang, 'lab.view2d') + ' / ' + t(lang, 'lab.view3d')}>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === '2d'} onClick={() => setView('2d')}>
                {t(lang, 'lab.view2d')}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === '3d'} onClick={() => setView('3d')}>
                {t(lang, 'lab.view3d')}
              </button>
            </div>

            {view === '2d' ? (
              <div className="lab-gradient-stage">
                <ContourPlot
                  f={chartF}
                  domain={obj.domain}
                  markers={chartMarkers(obj, point, lang)}
                  onPick={onPick}
                  ariaLabel={contourAria}
                  testId="lab-chart"
                />
                <Overlay overlay={overlay} detailed />
              </div>
            ) : (
              <Suspense fallback={<p className="lab-loading">{t(lang, 'lab.loading')}</p>}>
                <Surface3D
                  f={surfaceF}
                  domain={obj.domain}
                  path={surfacePath}
                  ariaLabel={fill(strings.surfaceAria, lang, { f: plain(obj.tex) })}
                  onError={() => setView('2d')}
                />
              </Suspense>
            )}
            {view === '2d' && <p className="lab-hint">{fill(strings.pickHint, lang)}</p>}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="point-x"
                label={fill(strings.startX, lang)}
                value={params.x}
                min={obj.domain.x[0]}
                max={obj.domain.x[1]}
                step={0.01}
                format={(v) => v.toFixed(2)}
                onChange={(x) => edit({ x })}
              />
              <Slider
                id="point-y"
                label={fill(strings.startY, lang)}
                value={params.y}
                min={obj.domain.y[0]}
                max={obj.domain.y[1]}
                step={0.01}
                format={(v) => v.toFixed(2)}
                onChange={(y) => edit({ y })}
              />
              <Slider
                id="direction"
                label={fill(strings.direction, lang)}
                value={params.phi}
                min={PHI_RANGE.min}
                max={PHI_RANGE.max}
                step={1}
                format={degrees}
                onChange={(phi) => edit({ phi })}
              />
            </div>

            <h4 className="lab-subtitle">{fill(strings.statusTitle, lang)}</h4>
            <div data-testid="lab-status" className={`lk-badge lab-gradient-state-${state}`} role="status">
              <strong>{fill(strings.relation[state].label, lang)}</strong>
              <span>{fill(strings.relation[state].hint, lang)}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`f(x,y)`, value: formatNumber(value), testId: 'readout-f' },
                { label: String.raw`\partial f/\partial x`, value: formatNumber(g[0]), testId: 'readout-fx' },
                { label: String.raw`\partial f/\partial y`, value: formatNumber(g[1]), testId: 'readout-fy' },
                { label: String.raw`\|\nabla f\|`, value: formatNumber(gradNorm), testId: 'readout-norm' },
                { label: String.raw`D_{\mathbf{u}} f`, value: formatNumber(directional), testId: 'readout-directional' },
                {
                  label: String.raw`\angle\bigl(-\nabla f,\ \mathbf{x}^{*}-\mathbf{x}\bigr)`,
                  value: angle === null ? fill(strings.noMinimum, lang) : degrees(angle),
                  testId: 'readout-angle',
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
