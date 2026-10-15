import { useEffect, useMemo, useRef } from 'react';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import BoundaryPlot from './BoundaryPlot';
import { BADGE, dash, type ToyViewProps } from './shared';
import { EPS_TRAIN_MAX } from './params';
import { fill, percent, strings, tex } from './strings';
import { TRAIN_STEPS, accuracy, robustAccuracy, vulnerable, type Trainer } from './toy';
import { useTrainRun } from './useTrainRun';

/** Steps of the run, for the “step k of n” texts. */
const STEP_BUTTON = 10;
/** While training runs, the robust accuracy (the costly metric) is refreshed every this many frames. */
const METRIC_EVERY = 10;

interface Metrics {
  clean: number;
  robust: number;
  flipped: boolean[];
}

export default function TrainView({ lang, params, edit, prompts, runKey, autoStart }: ToyViewProps) {
  const run = useTrainRun({ eps: params.epsTrain, attack: params.attack });
  const { pair, tick, data, playing, restart } = run;

  // Any change of ε, of the attack or a new guided prompt starts the two trainings again from the same initial weights.
  const key = `${params.epsTrain}|${params.attack}|${runKey}`;
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (previous.current === key) return;
    const mode = previous.current === null && !autoStart ? 'paused' : 'play';
    previous.current = key;
    restart({ eps: params.epsTrain, attack: params.attack }, mode);
  }, [key, restart, params.epsTrain, params.attack, runKey, autoStart]);

  const metricsKey = playing ? Math.floor(tick / METRIC_EVERY) : tick;
  const measure = (trainer: Trainer): Metrics => ({
    clean: accuracy(trainer.theta, trainer.h, data.test),
    robust: robustAccuracy(trainer.theta, trainer.h, data.test, params.epsTrain),
    flipped: vulnerable(trainer.theta, trainer.h, data.train, params.epsTrain),
  });
  const standard = useMemo(() => measure(pair.standard), [pair, metricsKey, playing, params.epsTrain]);
  const robust = useMemo(() => measure(pair.robust), [pair, metricsKey, playing, params.epsTrain]);

  const step = run.step;
  const started = step > 0;
  const title = step === 0 ? strings.trainReady : run.atEnd ? strings.trainDone : strings.trainRunning;
  const attackName = fill(params.attack === 'pgd' ? strings.trainPgd : strings.trainFgsm, lang);
  const value = (m: Metrics, key: 'clean' | 'robust') => (started ? percent(m[key]) : dash);
  const plotTitle = (t: typeof strings.standardTitle, m: Metrics) =>
    fill(strings.plotAria, lang, { title: fill(t, lang), k: step, n: TRAIN_STEPS, clean: started ? percent(m.clean) : dash, robust: started ? percent(m.robust) : dash });

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <div className="adv-row adv-row-2">
          <figure className="adv-panel">
            <figcaption className="adv-panel-title">{fill(strings.standardTitle, lang)}</figcaption>
            <BoundaryPlot
              theta={pair.standard.theta}
              version={tick}
              h={pair.standard.h}
              train={data.train}
              eps={params.epsTrain}
              showSquares={params.squares}
              flipped={standard.flipped}
              ariaLabel={plotTitle(strings.standardTitle, standard)}
              testId="lab-chart"
            />
          </figure>
          <figure className="adv-panel">
            <figcaption className="adv-panel-title">{fill(strings.adversarialTitle, lang)}</figcaption>
            <BoundaryPlot
              theta={pair.robust.theta}
              version={tick}
              h={pair.robust.h}
              train={data.train}
              eps={params.epsTrain}
              showSquares={params.squares}
              flipped={robust.flipped}
              ariaLabel={plotTitle(strings.adversarialTitle, robust)}
              testId="lab-chart-adversarial"
            />
          </figure>
        </div>
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={run.atEnd}
          step={step}
          total={TRAIN_STEPS}
          speed={run.speed}
          onPlayPause={() => {
            if (playing) return run.setPlaying(false);
            if (run.atEnd) restart({ eps: params.epsTrain, attack: params.attack }, 'play');
            else run.setPlaying(true);
          }}
          onStep={() => run.advance(STEP_BUTTON)}
          onReset={() => restart({ eps: params.epsTrain, attack: params.attack }, 'paused')}
          onSpeed={run.setSpeed}
        />
        <p className="adv-bar-note">{fill(strings.trainHint, lang)}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider id="eps-train" label={fill(strings.epsTrainSlider, lang)} value={params.epsTrain} min={0} max={EPS_TRAIN_MAX} step={0.05} format={(v) => v.toFixed(2)} onChange={(epsTrain) => edit({ epsTrain })} />
          <div className="adv-group">
            <p className="adv-subhead">{fill(strings.attackTitle, lang)}</p>
            <div className="adv-buttons" role="group" aria-label={fill(strings.attackTitle, lang)}>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.attack === 'fgsm'} data-attack="fgsm" onClick={() => edit({ attack: 'fgsm' })}>
                {fill(strings.trainFgsm, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.attack === 'pgd'} data-attack="pgd" onClick={() => edit({ attack: 'pgd' })}>
                {fill(strings.trainPgd, lang)}
              </button>
            </div>
          </div>
          <label className="adv-check">
            <input type="checkbox" checked={params.squares} onChange={(event) => edit({ squares: event.currentTarget.checked })} />
            <span>{fill(strings.squaresCheck, lang)}</span>
          </label>
        </div>

        <div data-testid="lab-status" className={`lk-badge ${run.atEnd ? BADGE.robust : BADGE.wrong}`} role="status" data-step={step}>
          <strong>{fill(title, lang)}</strong>
          <span>{fill(strings.trainStatusHint, lang, { k: step, n: TRAIN_STEPS, eps: params.epsTrain.toFixed(2), attack: attackName })}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: tex.step, value: `${step} / ${TRAIN_STEPS}`, testId: 'readout-step' },
            { label: tex.accStd, value: value(standard, 'clean'), testId: 'readout-acc-std' },
            { label: tex.robStd, value: value(standard, 'robust'), testId: 'readout-rob-std' },
            { label: tex.accAdv, value: value(robust, 'clean'), testId: 'readout-acc-adv' },
            { label: tex.robAdv, value: value(robust, 'robust'), testId: 'readout-rob-adv' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'adv-sw-c0', label: fill(strings.legendClass0, lang) },
            { swatchClass: 'adv-sw-c1', label: fill(strings.legendClass1, lang) },
            { swatchClass: 'adv-sw-edge', label: fill(strings.legendEdge, lang) },
            { swatchClass: 'adv-sw-sq', label: fill(strings.legendSquare, lang) },
            { swatchClass: 'adv-sw-sqflip', label: fill(strings.legendSquareFlip, lang) },
          ]}
          howToRead={fill(strings.howToReadTrain, lang)}
        />
      </div>
    </div>
  );
}
