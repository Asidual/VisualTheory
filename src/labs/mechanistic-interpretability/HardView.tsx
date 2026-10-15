import { useEffect, useMemo, useState } from 'react';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import ArrowPlot, { type ArrowVec } from './ArrowPlot';
import { Prompts, type ViewProps } from './Frame';
import { N_FEATURES } from './model';
import { RECOVERED_COS, SAE_BLOCK, SAE_BLOCKS, TRUE_W, newSae, saeMetrics, saeVerdict, trainSaeBlocks, type SaeState } from './sae';
import { K_RANGE, LAMBDA_RANGE, SEED_RANGE, hardScenario, type HardParams } from './scenarios';
import { fill, strings } from './strings';
import { useTrainer } from './useTrainer';

const dash = '—';
const create = (p: HardParams) => () => newSae({ k: p.k, lambda: p.lambda, seed: p.seed });
const featureLabels = Array.from({ length: N_FEATURES }, (_, i) => String(i + 1));

export default function HardView({ lang, onOutcome }: ViewProps) {
  const scenario = hardScenario;
  const [params, setParams] = useState<HardParams>(scenario.params);
  const [applied, setApplied] = useState<number | null>(null);
  const trainer = useTrainer<SaeState>(SAE_BLOCKS, trainSaeBlocks);
  const { start } = trainer;

  useEffect(() => {
    start(create(scenario.params), false);
  }, [start, scenario.params]);

  const edit = (changes: Partial<HardParams>) => {
    const next = { ...params, ...changes };
    setApplied(null);
    setParams(next);
    start(create(next), true);
  };
  const tryPrompt = (index: number) => {
    const next = { ...scenario.params, ...scenario.prompts[index].apply };
    setApplied(index);
    setParams(next);
    start(create(next), true);
  };

  const initial = useMemo(() => newSae({ k: params.k, lambda: params.lambda, seed: params.seed }), [params]);
  const model = trainer.state ?? initial;
  const steps = trainer.state ? trainer.steps : 0;
  const started = steps > 0;
  const updates = steps * SAE_BLOCK;
  const metrics = useMemo(() => saeMetrics(model), [model, steps]);
  const done = trainer.atEnd && trainer.state !== null;
  const verdict = saeVerdict(params.k, metrics.recovered, metrics.l0);
  const badge = strings.hardBadge[verdict];

  const vectors: ArrowVec[] = [
    ...TRUE_W[0].map((_, i) => ({ id: `t${i}`, x: TRUE_W[0][i], y: TRUE_W[1][i], label: String(i + 1), kind: 'ray' as const })),
    ...model.Wdec[0].flatMap((_, j) =>
      metrics.dead[j] ? [] : [{ id: `l${j}`, x: model.Wdec[0][j], y: model.Wdec[1][j], label: '', kind: 'arrow' as const }],
    ),
  ];
  const lossPoints = useMemo(
    () => model.history.slice(0, steps + 1).map((v, b) => [b * SAE_BLOCK, Math.max(v, 1e-6)] as const),
    [model, steps],
  );
  const rowLabels = Array.from({ length: params.k }, (_, j) => `L${j + 1}`);

  const legendItems = [
    { swatchClass: 'lk-swatch-dashed mi-c-muted', label: fill(strings.legend.trueDir, lang) },
    { swatchClass: 'lk-swatch-line mi-c-accent', label: fill(strings.legend.learned, lang) },
    { swatchClass: 'lk-swatch-line lk-series-loss', label: fill(strings.legend.recon, lang) },
  ];

  const outcome = done ? verdict : 'training';
  useEffect(() => {
    onOutcome(outcome);
  }, [onOutcome, outcome]);

  return (
    <>
      <div className="lab-grid">
        <div className="lab-chart-col">
          <h4 className="lab-subtitle">{fill(strings.hardArrowsTitle, lang)}</h4>
          <ArrowPlot
            vectors={vectors}
            extent={1.3}
            ariaLabel={fill(strings.hardArrowsAria, lang, { t: updates, rec: metrics.recovered })}
            testId="lab-chart"
          />
          <StepControls
            lang={lang}
            playing={trainer.playing}
            atEnd={trainer.atEnd}
            step={steps}
            total={SAE_BLOCKS}
            speed={trainer.speed}
            onPlayPause={trainer.toggle}
            onStep={trainer.stepOnce}
            onReset={trainer.reset}
            onSpeed={trainer.setSpeed}
          />
          <p className="mi-caption">{fill(strings.hardStepHint, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.cosTitle, lang)}</h4>
          <Heatmap
            values={metrics.cos}
            rowLabels={rowLabels}
            colLabels={featureLabels}
            colCaption={fill(strings.cosColCaption, lang)}
            scheme="diverging"
            domain={[-1, 1]}
            maxCell={44}
            scaleLabel={fill(strings.cosScale, lang)}
            ariaLabel={fill(strings.cosAria, lang, { k: params.k, rec: metrics.recovered, dead: metrics.deadCount })}
            testId="lab-cos-map"
          />
          <p className="mi-caption">{fill(strings.cosCaption, lang, { thr: RECOVERED_COS })}</p>

          <h4 className="lab-subtitle">{fill(strings.hardLossTitle, lang)}</h4>
          <Plot2D
            series={[{ points: lossPoints, className: 'lk-series-loss', label: fill(strings.hardLossAxisY, lang) }]}
            xLabel={fill(strings.lossAxisX, lang)}
            yLabel={fill(strings.hardLossAxisY, lang)}
            yScale="log"
            cursorX={updates}
            ariaLabel={fill(strings.hardLossAria, lang)}
            testId="lab-loss-chart"
          />
        </div>

        <div className="lab-side-col">
          <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
          <div className="lab-controls">
            <Slider
              id="k"
              label={fill(strings.kLabel, lang)}
              value={params.k}
              min={K_RANGE.min}
              max={K_RANGE.max}
              step={K_RANGE.step}
              format={(v) => String(Math.round(v))}
              onChange={(k) => edit({ k })}
            />
            <Slider
              id="lambda"
              label={fill(strings.lambdaLabel, lang)}
              value={params.lambda}
              min={LAMBDA_RANGE.min}
              max={LAMBDA_RANGE.max}
              scale="log"
              onChange={(lambda) => edit({ lambda })}
            />
            <Slider
              id="seed"
              label={fill(strings.seedLabel, lang)}
              value={params.seed}
              min={SEED_RANGE.min}
              max={SEED_RANGE.max}
              step={SEED_RANGE.step}
              format={(v) => String(Math.round(v))}
              onChange={(seed) => edit({ seed })}
            />
          </div>

          <div data-testid="lab-status" className={`lk-badge ${verdict === 'ok' ? 'lk-badge-converged' : 'lk-badge-slow'}`} role="status" hidden={!done}>
            <strong>{fill(badge.label, lang)}</strong>
            <span>{fill(badge.hint, lang)}</span>
          </div>

          <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
          <Readout
            items={[
              { label: 't', value: started ? String(updates) : dash, testId: 'readout-updates' },
              { label: String.raw`n_{\mathrm{found}}`, value: started ? `${metrics.recovered} / ${N_FEATURES}` : dash, testId: 'readout-found' },
              { label: String.raw`n_{\mathrm{dead}}`, value: started ? String(metrics.deadCount) : dash, testId: 'readout-dead' },
              { label: 'L_0', value: started ? formatNumber(metrics.l0, 2) : dash, testId: 'readout-l0' },
              { label: String.raw`\mathrm{MSE}`, value: started ? formatNumber(metrics.recon, 2) : dash, testId: 'readout-mse' },
            ]}
          />
          <p className="mi-caption">{fill(strings.hardReadoutNote, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
          <Prompts lang={lang} prompts={scenario.prompts} applied={applied} onApply={tryPrompt} scenarioId="hard" />

          <Legend lang={lang} items={legendItems} howToRead={fill(strings.hardHowToRead, lang)} />
        </div>
      </div>
    </>
  );
}
