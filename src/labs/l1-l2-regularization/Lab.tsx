import { useEffect, useMemo, useRef, useState } from 'react';
import ContourPlot from '../../components/lab-kit/ContourPlot';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import { dataLoss, type Penalty } from './model';
import { LAMBDA_RANGE, MIX_RANGE, featureStyles, getScenario, scenarios, type RegParams } from './scenarios';
import { fill, penaltyNames, strings, type StatusKind } from './strings';
import { computeView, domainHalfWidth, narrowData, narrowTrail, widePath } from './view';
import './l1l2.css';

const LAB_ID = 'l1-l2-regularization';
const PREVIEW_SCENARIO: ScenarioId = 'medium';
const PREVIEW_FINAL_LAMBDA = 1;
const PREVIEW_START_LOG = -2.5;
const PREVIEW_MS = 4500;
const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
const sub = (n: number) => String(n).replace(/\d/g, (d) => SUBSCRIPTS[Number(d)]);
const fmt = (v: number) => formatNumber(v === 0 ? 0 : v, 3);
const penalties: Penalty[] = ['l1', 'l2', 'elastic'];

function statusKind(lambda: number, zeros: number): StatusKind {
  if (zeros >= 2) return 'allZero';
  if (zeros === 1) return 'sparse';
  return lambda < 0.003 ? 'none' : 'shrunk';
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : PREVIEW_SCENARIO);

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<RegParams>(
    full ? firstScenario.params : { ...firstScenario.params, penalty: 'l1', lambda: PREVIEW_FINAL_LAMBDA },
  );
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const touched = useRef(false);

  const scenario = getScenario(scenarioId);
  const view = useMemo(() => computeView(scenarioId, params), [scenarioId, params]);

  // The preview sweeps λ once from almost nothing to its final value; with reduced motion it stays on the final state.
  useEffect(() => {
    if (full || prefersReducedMotion()) return;
    let frame = 0;
    const start = performance.now();
    const endLog = Math.log10(PREVIEW_FINAL_LAMBDA);
    const tick = (now: number) => {
      if (touched.current) return;
      const progress = Math.min(1, (now - start) / PREVIEW_MS);
      const eased = 1 - (1 - progress) ** 2;
      const lambda = 10 ** (PREVIEW_START_LOG + (endLog - PREVIEW_START_LOG) * eased);
      setParams((p) => ({ ...p, lambda: progress >= 1 ? PREVIEW_FINAL_LAMBDA : Number(lambda.toPrecision(3)) }));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [full]);

  const edit = (changes: Partial<RegParams>) => {
    touched.current = true;
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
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

  const data = narrowData(scenarioId);
  const half = domainHalfWidth(scenarioId);
  const domain = useMemo(() => ({ x: [-half, half] as [number, number], y: [-half, half] as [number, number] }), [half]);
  const loss = useMemo(() => (x: number, y: number) => dataLoss(data, [x, y]), [data]);
  const trail = useMemo(() => narrowTrail(scenarioId, params.penalty, params.mix), [scenarioId, params.penalty, params.mix]);
  const penaltyName = fill(penaltyNames[params.penalty], lang);
  const thetaText = view.theta.map(fmt);

  const contourPaths = [
    { points: view.ball, className: 'l1l2-halo', label: '' },
    { points: view.ball, className: 'l1l2-ball', label: fill(strings.legendBall, lang) },
    { points: view.level, className: 'l1l2-halo', label: '' },
    { points: view.level, className: 'l1l2-level', label: fill(strings.legendLevel, lang) },
    { points: trail, className: 'l1l2-halo', label: '' },
    { points: trail, className: 'l1l2-trail', label: fill(strings.legendTrail, lang) },
  ];
  const contourMarkers = [
    { at: [view.ols[0], view.ols[1]] as const, kind: 'min' as const, label: fill(strings.legendMin, lang) },
    { at: [view.theta[0], view.theta[1]] as const, kind: 'start' as const, label: fill(strings.legendEnd, lang) },
  ];
  const contourAria = fill(strings.contourAria, lang, { penalty: penaltyName, t1: thetaText[0], t2: thetaText[1], z: view.zeros });

  if (!full) {
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <ContourPlot
          f={loss}
          domain={domain}
          paths={contourPaths}
          markers={contourMarkers}
          levels={12}
          levelSpacing="quantile"
          ariaLabel={contourAria}
          testId="lab-chart"
        />
        <Slider
          id="lambda"
          label={fill(strings.lambda, lang)}
          value={params.lambda}
          min={LAMBDA_RANGE.min}
          max={LAMBDA_RANGE.max}
          scale="log"
          onChange={(lambda) => edit({ lambda })}
        />
        <p className="lab-hint" role="status">
          {fill(strings.previewState, lang, { t1: thetaText[0], t2: thetaText[1], z: view.zeros })}
        </p>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const wide = widePath(scenarioId, params.penalty, params.mix);
  const styles = featureStyles(scenario.wide);
  const series = styles.map((style, j) => ({
    points: wide.logLambdas.map((x, i) => [x, wide.thetas[i][j]] as const),
    className: `l1l2-s-${style.cls} l1l2-dash${Math.min(style.dash, 3)}`,
    label: `x${sub(j + 1)}`,
  }));
  const kind = statusKind(params.lambda, view.zeros);
  const zeroIndex = view.theta[0] === 0 ? 'θ₁' : 'θ₂';
  const status = strings.status[kind];

  const legendItems = [
    { swatchClass: 'l1l2-sw-contour', label: fill(strings.legendContour, lang) },
    { swatchClass: 'lk-swatch-min', label: fill(strings.legendMin, lang) },
    { swatchClass: 'lk-swatch-start', label: fill(strings.legendEnd, lang) },
    { swatchClass: 'l1l2-sw-ball', label: fill(strings.legendBall, lang) },
    { swatchClass: 'l1l2-sw-level', label: fill(strings.legendLevel, lang) },
    { swatchClass: 'l1l2-sw-trail', label: fill(strings.legendTrail, lang) },
    ...scenario.pathLegend.map((item) => ({ swatchClass: `l1l2-sw-${item.cls}`, label: item.label[lang] })),
    { swatchClass: 'l1l2-sw-cursor', label: fill(strings.legendCursor, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-status={kind} className="lab lab-full">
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
            <h4 className="lab-subtitle">{fill(strings.contourTitle, lang)}</h4>
            <ContourPlot
              f={loss}
              domain={domain}
              paths={contourPaths}
              markers={contourMarkers}
              levels={12}
              levelSpacing="quantile"
              ariaLabel={contourAria}
              testId="lab-chart"
            />
            <p className="lab-hint">{fill(strings.axesHint, lang)}</p>

            <h4 className="lab-subtitle">{fill(strings.pathTitle, lang)}</h4>
            <Plot2D
              series={series}
              xLabel={fill(strings.pathXLabel, lang)}
              yLabel={fill(strings.pathYLabel, lang)}
              cursorX={Math.log10(params.lambda)}
              ariaLabel={fill(strings.pathAria, lang, { penalty: penaltyName, z: view.zerosWide })}
              testId="lab-path-chart"
            />
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <div className="lab-toolbar l1l2-penalty" role="group" aria-label={fill(strings.penaltyGroup, lang)}>
                {penalties.map((penalty) => (
                  <button
                    key={penalty}
                    type="button"
                    className="lk-btn lk-btn-small"
                    aria-pressed={params.penalty === penalty}
                    data-penalty={penalty}
                    onClick={() => edit({ penalty })}
                  >
                    {fill(penaltyNames[penalty], lang)}
                  </button>
                ))}
              </div>
              <Slider
                id="lambda"
                label={fill(strings.lambda, lang)}
                value={params.lambda}
                min={LAMBDA_RANGE.min}
                max={LAMBDA_RANGE.max}
                scale="log"
                onChange={(lambda) => edit({ lambda })}
              />
              {params.penalty === 'elastic' && (
                <Slider
                  id="mix"
                  label={fill(strings.mix, lang)}
                  value={params.mix}
                  min={MIX_RANGE.min}
                  max={MIX_RANGE.max}
                  step={MIX_RANGE.step}
                  format={(v) => v.toFixed(2)}
                  onChange={(mix) => edit({ mix })}
                />
              )}
            </div>

            <div data-testid="lab-status" className={`lk-badge l1l2-badge-${kind}`} role="status">
              <strong>{fill(status.label, lang)}</strong>
              <span>{fill(status.hint, lang, { w: zeroIndex })}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: String.raw`\theta_1`, value: fmt(view.theta[0]), testId: 'readout-theta1' },
                { label: String.raw`\theta_2`, value: fmt(view.theta[1]), testId: 'readout-theta2' },
                { label: String.raw`\mathcal{L}`, value: fmt(view.loss), testId: 'readout-loss' },
                { label: String.raw`\lambda\,R(\boldsymbol{\theta})`, value: fmt(view.penaltyValue), testId: 'readout-penalty' },
                { label: String.raw`\#\{\theta_j=0\}`, value: String(view.zeros), testId: 'readout-zeros' },
                { label: String.raw`\#\{\theta_j=0\}_{p=8}`, value: String(view.zerosWide), testId: 'readout-zeros-wide' },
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
