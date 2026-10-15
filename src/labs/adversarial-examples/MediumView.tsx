import { useEffect, useMemo, useState } from 'react';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { usePrefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import { ImageRow, Probabilities } from './AttackPanels';
import { CURVE_EPS, difference } from './model';
import SamplePicker from './SamplePicker';
import { BADGE, dash, type ViewProps } from './shared';
import { ALPHA_RANGE, EPS_MAX, EPS_STEP, STEPS_RANGE } from './params';
import { fill, percent, strings, tex } from './strings';
import { outcomeOf, usePgd, type Outcome } from './useAttacks';
import { useCurve } from './useCurve';

type Speed = 1 | 2 | 4;
/** The kit's stepper runs 20 steps/s at speed 1; a PGD step must last long enough to be watched (0.5 s at 1×, 0.125 s at 4×). */
const SPEED_UNIT = 0.1;

/** Medium scenario: PGD with its projection, targeted or not, and the accuracy-versus-ε curves. */
export default function MediumView({ lang, data, params, edit, prompts, loadState, failed }: ViewProps) {
  const run = usePgd(data, params);
  const reduced = usePrefersReducedMotion();
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const total = params.steps + 1;
  const [step, setStep] = useStepper(total, { playing, speed: speed * SPEED_UNIT, onEnd: () => setPlaying(false), initial: params.steps });
  const last = total - 1;

  // A new run (other digit, ε, α, K, target...) opens on its last image: the result first, the walk through it on demand.
  useEffect(() => {
    setPlaying(false);
    setStep(Number.MAX_SAFE_INTEGER);
  }, [run, setStep]);

  const current = run ? run.steps[Math.min(step, last)] : null;
  const delta = useMemo(() => (run && current ? difference(current.x, run.x) : null), [run, current]);
  const outcome: Outcome | null = run && current ? outcomeOf(run.clean, current, run.label, params.targeted ? { target: params.target } : undefined) : null;

  const curve = useCurve(data, true);
  const curvePoints = (kind: 'random' | 'fgsm' | 'pgd') =>
    CURVE_EPS.flatMap((eps, i) => {
      const count = curve.counts[kind][i];
      return count === null ? [] : [[eps, (100 * count) / (data?.samples.length || 1)] as const];
    });
  const epsIndex = CURVE_EPS.findIndex((e) => Math.abs(e - params.eps) < 1e-9);
  const countAt = (kind: 'random' | 'fgsm' | 'pgd') => (epsIndex >= 0 ? curve.counts[kind][epsIndex] : null);
  const curveReady = epsIndex >= 0 && countAt('random') !== null && countAt('fgsm') !== null && countAt('pgd') !== null;
  const computing = curve.done < curve.total;
  const curveCaption = data
    ? curveReady
      ? fill(strings.curveAt, lang, { eps: params.eps.toFixed(2), random: countAt('random') ?? dash, fgsm: countAt('fgsm') ?? dash, pgd: countAt('pgd') ?? dash })
      : epsIndex < 0
        ? fill(strings.curveNoPoint, lang)
        : fill(strings.curveComputing, lang, { done: Math.round((100 * curve.done) / (curve.total || 1)) })
    : fill(strings.waiting, lang);

  const status = (() => {
    if (failed && !run) return { title: fill(strings.statusError, lang), hint: fill(strings.statusErrorHint, lang) };
    if (!run || !current || !outcome) return { title: fill(strings.statusWaiting, lang), hint: fill(strings.statusWaitingHint, lang) };
    const vars = { pred: current.prediction, p: percent(current.confidence), label: run.label, before: run.clean.prediction };
    if (outcome === 'robust') return { title: fill(strings.statusRobust, lang), hint: fill(strings.statusRobustHint, lang, vars) };
    if (outcome === 'fooled') return { title: fill(strings.statusFooled, lang), hint: fill(params.targeted ? strings.statusFooledTargetHint : strings.statusFooledHint, lang, vars) };
    return { title: fill(strings.statusWrong, lang), hint: fill(strings.statusWrongHint, lang, vars) };
  })();

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (reduced) return setStep(last); // no animation: the last image
    if (step >= last) setStep(0);
    setPlaying(true);
  };

  const lossPoints = run ? run.steps.map((s, t) => [t, s.loss] as const) : [];
  const lossLabel = fill(params.targeted ? strings.lossAxisYTargeted : strings.lossAxisYUntargeted, lang);

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.imagesTitle, lang)}</h4>
        <ImageRow lang={lang} x={run?.x ?? null} delta={delta} xAdv={current?.x ?? null} />
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={step >= last}
          step={Math.min(step, last)}
          total={last}
          speed={speed}
          onPlayPause={togglePlay}
          onStep={() => {
            setPlaying(false);
            setStep(Math.min(step + 1, last));
          }}
          onReset={() => {
            setPlaying(false);
            setStep(0);
          }}
          onSpeed={setSpeed}
        />
        <h4 className="lab-subtitle">{fill(strings.probTitle, lang)}</h4>
        <Probabilities lang={lang} before={run?.clean.probabilities ?? null} after={current?.probabilities ?? null} prediction={current?.prediction ?? null} />

        <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
        <div className="adv-chart">
          <Plot2D
            series={[{ points: lossPoints, className: 'lk-series-loss', label: lossLabel }]}
            xLabel={fill(strings.lossAxisX, lang)}
            yLabel={lossLabel}
            yScale="log"
            cursorX={Math.min(step, last)}
            ariaLabel={fill(strings.lossAria, lang, { k: Math.min(step, last) })}
            testId="lab-loss-chart"
          />
        </div>

        <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
        <div className="adv-chart">
          <Plot2D
            series={[
              { points: curvePoints('random'), className: 'adv-s-random', label: fill(strings.attackRandom, lang) },
              { points: curvePoints('fgsm'), className: 'adv-s-fgsm', label: fill(strings.attackFgsm, lang) },
              { points: curvePoints('pgd'), className: 'adv-s-pgd', label: fill(strings.attackPgd, lang) },
            ]}
            xLabel={fill(strings.curveAxisX, lang)}
            yLabel={`${fill(strings.curveAxisY, lang)} (%)`}
            cursorX={epsIndex >= 0 ? params.eps : undefined}
            cursorAll
            ariaLabel={fill(strings.curveAria, lang)}
            testId="lab-curve"
          />
        </div>
        <p className="adv-caption" role="status" data-testid="lab-curve-caption" data-computing={computing ? 'true' : 'false'}>
          {curveCaption}
        </p>
        <p className="adv-bar-note">{fill(strings.curveSettings, lang)}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider id="eps" label={fill(strings.epsSlider, lang)} value={params.eps} min={0} max={EPS_MAX} step={EPS_STEP} format={(v) => v.toFixed(2)} onChange={(eps) => edit({ eps })} />
          <Slider id="alpha" label={fill(strings.alphaSlider, lang)} value={params.alpha} min={ALPHA_RANGE.min} max={ALPHA_RANGE.max} step={0.005} format={(v) => v.toFixed(3)} onChange={(alpha) => edit({ alpha })} />
          <Slider id="steps" label={fill(strings.stepsSlider, lang)} value={params.steps} min={STEPS_RANGE.min} max={STEPS_RANGE.max} step={1} format={(v) => String(Math.round(v))} onChange={(steps) => edit({ steps })} />
          <label className="adv-check">
            <input type="checkbox" checked={params.targeted} onChange={(event) => edit({ targeted: event.currentTarget.checked })} />
            <span>{fill(strings.targetedCheck, lang)}</span>
          </label>
          {params.targeted && (
            <Slider id="target" label={fill(strings.targetSlider, lang)} value={params.target} min={0} max={9} step={1} format={(v) => String(Math.round(v))} onChange={(target) => edit({ target })} />
          )}
          <SamplePicker lang={lang} samples={data?.samples ?? []} value={params.sample} onPick={(sample) => edit({ sample })} />
        </div>
        {loadState}

        <div data-testid="lab-status" className={`lk-badge ${outcome ? BADGE[outcome] : failed ? 'lk-badge-diverged' : 'lk-badge-slow'}`} role="status">
          <strong>{status.title}</strong>
          <span>{status.hint}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: tex.step, value: current ? `${Math.min(step, last)} / ${last}` : dash, testId: 'readout-step' },
            { label: tex.linf, value: current ? formatNumber(current.linf, 3) : dash, testId: 'readout-linf' },
            { label: tex.l2, value: current ? formatNumber(current.l2, 3) : dash, testId: 'readout-l2' },
            { label: tex.pred, value: current ? String(current.prediction) : dash, testId: 'readout-pred' },
            { label: tex.predProb, value: current ? percent(current.confidence) : dash, testId: 'readout-conf' },
            { label: tex.loss, value: current ? formatNumber(current.loss, 3) : dash, testId: 'readout-loss' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'adv-sw-gray', label: fill(strings.legendGray, lang) },
            { swatchClass: 'adv-sw-div', label: fill(strings.legendDelta, lang) },
            { swatchClass: 'lk-swatch-bar lk-bar-default', label: fill(strings.legendBar, lang) },
            { swatchClass: 'adv-sw-ref', label: fill(strings.legendRef, lang) },
            { swatchClass: 'lk-swatch-line lk-series-loss', label: fill(strings.legendLoss, lang) },
            { swatchClass: 'adv-sw-dotted adv-s-random', label: fill(strings.legendRandom, lang) },
            { swatchClass: 'adv-sw-dashed adv-s-fgsm', label: fill(strings.legendFgsm, lang) },
            { swatchClass: 'adv-sw-thick adv-s-pgd', label: fill(strings.legendPgd, lang) },
          ]}
          howToRead={fill(strings.howToReadMedium, lang)}
        />
      </div>
    </div>
  );
}
