import { useEffect, useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import ArrowPlot, { type ArrowVec } from './ArrowPlot';
import { Prompts, type ViewProps } from './Frame';
import { REPRESENTED_NORM, TOY_BLOCK, TOY_BLOCKS, columnNorm, newToy, representedCount, trainToyBlocks, type ToyState } from './model';
import { DECAY_RANGE, SEED_RANGE, SPARSITY_RANGE, mediumScenario, type MediumParams } from './scenarios';
import { fill, strings } from './strings';
import { useTrainer } from './useTrainer';

const dash = '—';
const create = (p: MediumParams) => () => newToy({ sparsity: p.sparsity, decay: p.decay, seed: p.seed });

export default function MediumView({ lang, onOutcome }: ViewProps) {
  const scenario = mediumScenario;
  const [params, setParams] = useState<MediumParams>(scenario.params);
  const [applied, setApplied] = useState<number | null>(null);
  const trainer = useTrainer<ToyState>(TOY_BLOCKS, trainToyBlocks);
  const { start } = trainer;

  // The lab opens on the finished training; "Play" replays it from the start.
  useEffect(() => {
    start(create(scenario.params), false);
  }, [start, scenario.params]);

  const edit = (changes: Partial<MediumParams>) => {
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

  // Before the first effect (and in the server render) show the untrained model of the current settings.
  const initial = useMemo(() => newToy({ sparsity: params.sparsity, decay: params.decay, seed: params.seed }), [params]);
  const model = trainer.state ?? initial;
  const steps = trainer.state ? trainer.steps : 0;
  const started = steps > 0;
  const represented = representedCount(model.W);
  const norms = Array.from({ length: model.W[0].length }, (_, i) => columnNorm(model.W, i));
  const updates = steps * TOY_BLOCK;

  const vectors: ArrowVec[] = norms.map((norm, i) => ({
    id: `f${i}`,
    x: model.W[0][i],
    y: model.W[1][i],
    label: String(i + 1),
    kind: norm >= REPRESENTED_NORM ? 'arrow' : 'dim',
  }));
  const lossPoints = useMemo(
    () => model.history.slice(0, steps + 1).map((v, b) => [b * TOY_BLOCK, Math.max(v, 1e-6)] as const),
    [model, steps],
  );
  const repList = norms.flatMap((n, i) => (n >= REPRESENTED_NORM ? [i + 1] : []));
  const badgeKey = represented <= 2 ? 'two' : represented < 5 ? 'pairs' : 'all';
  const badge = strings.mediumBadge[badgeKey];
  const done = trainer.atEnd && trainer.state !== null;

  const legendItems = [
    { swatchClass: 'lk-swatch-line mi-c-accent', label: fill(strings.legend.represented, lang) },
    { swatchClass: 'mi-sw-dotted mi-c-muted', label: fill(strings.legend.notRepresented, lang) },
    { swatchClass: 'lk-swatch-dashed mi-c-muted', label: fill(strings.legend.circle, lang) },
    { swatchClass: 'lk-swatch-bar lk-bar-default', label: fill(strings.legend.norm, lang) },
    { swatchClass: 'lk-swatch-line lk-series-loss', label: fill(strings.legend.loss, lang) },
  ];

  const outcome = done ? `represented-${represented}` : 'training';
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
            ariaLabel={fill(strings.mediumArrowsAria, lang, {
              t: updates,
              s: params.sparsity.toFixed(2),
              a: params.decay.toFixed(2),
              rep: repList.length > 0 ? repList.join(', ') : fill(strings.none, lang),
            })}
            testId="lab-chart"
          />
          <StepControls
            lang={lang}
            playing={trainer.playing}
            atEnd={trainer.atEnd}
            step={steps}
            total={TOY_BLOCKS}
            speed={trainer.speed}
            onPlayPause={trainer.toggle}
            onStep={trainer.stepOnce}
            onReset={trainer.reset}
            onSpeed={trainer.setSpeed}
          />
          <p className="mi-caption">{fill(strings.stepHint, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
          <Plot2D
            series={[{ points: lossPoints, className: 'lk-series-loss', label: fill(strings.lossAxisY, lang) }]}
            xLabel={fill(strings.lossAxisX, lang)}
            yLabel={fill(strings.lossAxisY, lang)}
            yScale="log"
            cursorX={updates}
            ariaLabel={fill(strings.lossAria, lang)}
            testId="lab-loss-chart"
          />
        </div>

        <div className="lab-side-col">
          <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
          <div className="lab-controls">
            <Slider
              id="sparsity"
              label={fill(strings.sparsityLabel, lang)}
              value={params.sparsity}
              min={SPARSITY_RANGE.min}
              max={SPARSITY_RANGE.max}
              step={SPARSITY_RANGE.step}
              format={(v) => v.toFixed(2)}
              onChange={(sparsity) => edit({ sparsity })}
            />
            <Slider
              id="decay"
              label={fill(strings.decayLabel, lang)}
              value={params.decay}
              min={DECAY_RANGE.min}
              max={DECAY_RANGE.max}
              step={DECAY_RANGE.step}
              format={(v) => v.toFixed(2)}
              onChange={(decay) => edit({ decay })}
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

          <div data-testid="lab-status" className="lk-badge lk-badge-converged" role="status" hidden={!done}>
            <strong>{fill(badge.label, lang, { n: represented })}</strong>
            <span>{fill(badge.hint, lang)}</span>
          </div>

          <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
          <Readout
            items={[
              { label: 't', value: started ? String(updates) : dash, testId: 'readout-updates' },
              { label: String.raw`\mathcal{L}`, value: started ? formatNumber(model.history[steps], 3) : dash, testId: 'readout-loss' },
              { label: String.raw`n_{\mathrm{rep}}`, value: started ? `${represented} / 5` : dash, testId: 'readout-rep' },
            ]}
          />

          <h4 className="lab-subtitle">{fill(strings.normsTitle, lang)}</h4>
          <BarList
            items={norms.map((norm, i) => ({
              label: `f${'₁₂₃₄₅'[i]} · I ${model.imp[i].toFixed(2)}`,
              value: norm,
              className: norm >= REPRESENTED_NORM ? 'lk-bar-default' : 'mi-bar-dim',
            }))}
            domain={[0, 1.3]}
            format={(v) => v.toFixed(2)}
            ariaLabel={fill(strings.normsAria, lang, { norms: norms.map((n) => n.toFixed(2)).join(', ') })}
            testId="lab-norms-chart"
          />
          <p className="mi-caption">{fill(strings.normsCaption, lang, { thr: REPRESENTED_NORM })}</p>

          <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
          <Prompts lang={lang} prompts={scenario.prompts} applied={applied} onApply={tryPrompt} scenarioId="medium" />

          <Legend lang={lang} items={legendItems} howToRead={fill(strings.mediumHowToRead, lang)} />
        </div>
      </div>
    </>
  );
}
