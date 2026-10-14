import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import { t } from '../../i18n';
import ContourPlot from '../../components/lab-kit/ContourPlot';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import { norm, objectives, run, type Vec2 } from './model';
import { LR_RANGE, getScenario, scenarios, type GdParams } from './scenarios';
import { fill, strings } from './strings';

const Surface3D = lazy(() => import('../../components/lab-kit/Surface3D'));

const LAB_ID = 'gradient-descent';
const round2 = (v: number) => Math.round(v * 100) / 100;
const formula = (tex: string) => renderTex(`f(x,y)=${tex}`, { throwOnError: false });

type Speed = 1 | 2 | 4;
type View = '2d' | '3d';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  // The preview is always the bowl: one round valley, the simplest picture of gradient descent.
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<GdParams>(firstScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [view, setView] = useState<View>('2d');
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const objective = objectives[params.objective];
  const result = useMemo(() => run(objective, params.start, params.lr), [objective, params.start, params.lr]);
  const lastIndex = result.points.length - 1;

  const [step, setStep] = useStepper(result.points.length, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = step >= lastIndex;

  // Autoplay the preview once; with reduced motion show the whole path at once.
  useEffect(() => {
    if (full) return;
    if (prefersReducedMotion()) setStep(lastIndex);
    else setPlaying(true);
    // Mount only: later changes of the run are handled by applyParams.
  }, []);

  /** Loads new parameters and restarts the run: animated, or straight to the final state with reduced motion. */
  const applyParams = useCallback(
    (next: GdParams, autoplay: boolean) => {
      const nextRun = run(objectives[next.objective], next.start, next.lr);
      setParams(next);
      if (prefersReducedMotion()) {
        setStep(nextRun.points.length - 1);
        setPlaying(false);
      } else {
        setStep(0);
        setPlaying(autoplay);
      }
    },
    [setStep],
  );

  const edit = (changes: Partial<GdParams>) => {
    setAppliedPrompt(null);
    applyParams({ ...params, ...changes }, !full || playing || atEnd);
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    applyParams(getScenario(id).params, false);
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    applyParams({ ...scenario.params, ...scenario.prompts[index].apply }, true);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  const f = useMemo(() => (x: number, y: number) => objective.f([x, y]), [objective]);
  const visiblePoints = useMemo(() => result.points.slice(0, step + 1), [result, step]);
  const point = result.points[step];
  const loss = result.losses[step];
  const gradient = result.gradients[step];

  const markers = [
    { at: params.start, kind: 'start' as const, label: fill(strings.legendStart, lang) },
    ...(step > 0 ? [{ at: point, kind: 'end' as const, label: fill(strings.legendEnd, lang) }] : []),
    ...objective.landmarks.map((l) => ({
      at: l.at,
      kind: l.kind,
      label: fill(l.kind === 'min' ? strings.legendMin : strings.legendSaddle, lang),
    })),
  ];
  const contourAria = fill(strings.contourAria, lang, {
    f: objective.tex.replace(/\\,/g, ' '),
    k: step,
    p: formatVec(point),
    loss: formatNumber(loss),
  });

  const onPick = (x: number, y: number) => edit({ start: [round2(x), round2(y)] as Vec2 });

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <ContourPlot
          f={f}
          domain={objective.domain}
          paths={[{ points: visiblePoints, className: 'lk-path', label: fill(strings.legendPath, lang) }]}
          markers={markers}
          ariaLabel={contourAria}
          testId="lab-chart"
        />
        <Slider
          id="lr"
          label={fill(strings.lr, lang)}
          value={params.lr}
          min={LR_RANGE.min}
          max={LR_RANGE.max}
          scale="log"
          onChange={(lr) => edit({ lr })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const lossPoints = result.losses.map((l, k) => [k, l] as const);
  const settledOnSaddle =
    result.outcome === 'converged' &&
    objective.landmarks.some((l) => l.kind === 'saddle' && norm([point[0] - l.at[0], point[1] - l.at[1]]) < 1e-3);
  const outcomeText = strings.outcome[result.outcome];
  const legendItems = [
    { swatchClass: 'lk-swatch-path', label: fill(strings.legendPath, lang) },
    { swatchClass: 'lk-swatch-start', label: fill(strings.legendStart, lang) },
    { swatchClass: 'lk-swatch-end', label: fill(strings.legendEnd, lang) },
    { swatchClass: 'lk-swatch-min', label: fill(strings.legendMin, lang) },
    ...(objective.landmarks.some((l) => l.kind === 'saddle')
      ? [{ swatchClass: 'lk-swatch-saddle', label: fill(strings.legendSaddle, lang) }]
      : []),
  ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-outcome={result.outcome}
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
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: formula(objective.tex) }} />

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
              <ContourPlot
                f={f}
                domain={objective.domain}
                paths={[{ points: visiblePoints, className: 'lk-path', label: fill(strings.legendPath, lang) }]}
                markers={markers}
                onPick={onPick}
                ariaLabel={contourAria}
                testId="lab-chart"
              />
            ) : (
              <Suspense fallback={<p className="lab-loading">{t(lang, 'lab.loading')}</p>}>
                <Surface3D
                  f={f}
                  domain={objective.domain}
                  path={visiblePoints}
                  ariaLabel={fill(strings.surfaceAria, lang, { f: objective.tex.replace(/\\,/g, ' ') })}
                  onError={() => setView('2d')}
                />
              </Suspense>
            )}
            {view === '2d' && <p className="lab-hint">{fill(strings.pickHint, lang)}</p>}

            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={lastIndex}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, lastIndex));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />

            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <Plot2D
              series={[{ points: lossPoints, className: 'lk-series-loss', label: fill(strings.lossAxisY, lang) }]}
              xLabel={fill(strings.lossAxisX, lang)}
              yLabel={fill(strings.lossAxisY, lang)}
              yScale="log"
              cursorX={step}
              ariaLabel={fill(strings.lossAria, lang)}
              testId="lab-loss-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="lr"
                label={fill(strings.lr, lang)}
                value={params.lr}
                min={LR_RANGE.min}
                max={LR_RANGE.max}
                scale="log"
                onChange={(lr) => edit({ lr })}
              />
              <Slider
                id="start-x"
                label={fill(strings.startX, lang)}
                value={params.start[0]}
                min={objective.domain.x[0]}
                max={objective.domain.x[1]}
                step={0.01}
                format={(v) => v.toFixed(2)}
                onChange={(x) => edit({ start: [x, params.start[1]] })}
              />
              <Slider
                id="start-y"
                label={fill(strings.startY, lang)}
                value={params.start[1]}
                min={objective.domain.y[0]}
                max={objective.domain.y[1]}
                step={0.01}
                format={(v) => v.toFixed(2)}
                onChange={(y) => edit({ start: [params.start[0], y] })}
              />
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${result.outcome}`} role="status" hidden={!atEnd}>
              <strong>{fill(outcomeText.label, lang)}</strong>
              <span>
                {settledOnSaddle ? fill(strings.saddleHint, lang) : fill(outcomeText.hint, lang, { n: lastIndex })}
              </span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\boldsymbol{\theta}_k`, value: formatVec(point), testId: 'readout-theta' },
                { label: String.raw`\mathcal{L}(\boldsymbol{\theta}_k)`, value: formatNumber(loss), testId: 'readout-loss' },
                { label: String.raw`\nabla\mathcal{L}`, value: formatVec(gradient), testId: 'readout-grad' },
                {
                  label: String.raw`\eta\,\nabla\mathcal{L}`,
                  value: formatVec([params.lr * gradient[0], params.lr * gradient[1]]),
                  testId: 'readout-update',
                },
                { label: 'k', value: String(step), testId: 'readout-step' },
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
