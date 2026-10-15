import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import { useStepper } from '../../components/lab-kit/useAnimation';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import type { Lang } from '../../i18n';
import CurvesChart from './CurvesChart';
import FitChart, { FIT_Y_DOMAIN } from './FitChart';
import { MAX_EPOCHS, augmentedSet, fitAt, trackEarlyStopping } from './early';
import { RANGES, type LabParams, type LabPrompt } from './scenarios';
import { fill, strings } from './strings';
import { earlyResult } from './view';

type Speed = 1 | 2 | 4;

interface Props {
  lang: Lang;
  data: { n: number; seed: number };
  params: LabParams;
  prompts: LabPrompt[];
  appliedPrompt: number | null;
  onEdit(changes: Partial<LabParams>): void;
  onTry(index: number): void;
}

const f4 = (v: number) => v.toFixed(4);

/** The early-stopping view: training curves, patience window, best and stop epoch, and the fitted polynomial. */
export default function EarlyPanel({ lang, data, params, prompts, appliedPrompt, onEdit, onTry }: Props) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(320, 240, 640);
  const { run, tracking: final } = useMemo(() => earlyResult(data, params), [data, params]);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);

  const total = final.stopEpoch;
  // The lab opens on the finished run: "Play" replays it from epoch 0.
  const [step, setStep] = useStepper(total + 1, { playing, speed, onEnd: () => setPlaying(false), initial: MAX_EPOCHS });
  const atEnd = step >= total;
  const now = useMemo(() => trackEarlyStopping(run.valLoss, params.patience, params.minDelta, step), [run, params.patience, params.minDelta, step]);

  const showEnd = () => {
    setPlaying(false);
    setStep(MAX_EPOCHS);
  };
  const edit = (changes: Partial<LabParams>) => {
    showEnd();
    onEdit(changes);
  };
  const tryPrompt = (index: number) => {
    showEnd();
    onTry(index);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  const training = useMemo(() => augmentedSet(run.data, params.sigma, params.copies), [run, params.sigma, params.copies]);
  const nowFit = useMemo(() => fitAt(run, step), [run, step]);
  const bestFit = useMemo(() => (now.bestEpoch > 0 ? fitAt(run, now.bestEpoch) : null), [run, now.bestEpoch]);
  const clipped = nowFit.some((v) => Math.abs(v) > FIT_Y_DOMAIN[1]);

  const started = step > 0;
  const dash = '—';
  const valAt = (e: number) => formatNumber(run.valLoss[e]);
  const stateKey = run.diverged && atEnd ? 'diverged' : !started ? 'start' : !atEnd ? 'running' : final.stopped ? 'stopped' : 'notStopped';
  const badgeKind = stateKey === 'stopped' ? 'converged' : stateKey === 'diverged' ? 'diverged' : 'slow';
  const hintVars = {
    best: now.bestEpoch,
    w: now.wait,
    p: params.patience,
    delta: formatNumber(params.minDelta),
    stop: final.stopEpoch,
    val: final.bestEpoch > 0 ? f4(run.valLoss[final.bestEpoch]) : dash,
    end: f4(run.valLoss[run.epochs]),
  };
  const outcomeText = !started
    ? fill(strings.lossAriaStart, lang)
    : !atEnd
      ? fill(strings.lossAriaRunning, lang, { best: now.bestEpoch })
      : final.stopped
        ? fill(strings.lossAriaStopped, lang, { stop: final.stopEpoch, best: final.bestEpoch })
        : fill(strings.lossAriaNotStopped, lang, { stop: final.stopEpoch, best: final.bestEpoch });
  const lossAria = fill(strings.lossAria, lang, {
    t: step,
    train: formatNumber(run.trainLoss[step]),
    val: formatNumber(run.valLoss[step]),
    outcome: outcomeText,
  });
  const fitAria = fill(strings.fitAria, lang, {
    t: step,
    restored: now.bestEpoch > 0 ? fill(strings.fitAriaRestored, lang, { best: now.bestEpoch }) : fill(strings.fitAriaNone, lang),
  });
  const label = (key: keyof typeof strings.readoutLabels) => strings.readoutLabels[key][lang];
  const legend = strings.earlyLegend;
  const legendItems = [
    { swatchClass: 'lk-swatch-line aes-sw-train', label: fill(legend.train, lang) },
    { swatchClass: 'lk-swatch-line aes-sw-val', label: fill(legend.val, lang) },
    { swatchClass: 'lk-swatch-dashed aes-sw-val', label: fill(legend.ghost, lang) },
    { swatchClass: 'lk-swatch-dashed aes-sw-floor', label: fill(legend.floor, lang) },
    { swatchClass: 'lk-swatch-band aes-sw-band', label: fill(legend.patience, lang) },
    { swatchClass: 'aes-sw-best', label: fill(legend.best, lang) },
    { swatchClass: 'aes-sw-stop', label: fill(legend.stop, lang) },
    { swatchClass: 'aes-sw-truth', label: fill(legend.truth, lang) },
    { swatchClass: 'aes-sw-train-pt', label: fill(legend.trainPoints, lang) },
    ...(params.copies > 0 ? [{ swatchClass: 'aes-sw-copy', label: fill(legend.copies, lang) }] : []),
    { swatchClass: 'aes-sw-val-pt', label: fill(legend.valPoints, lang) },
    { swatchClass: 'lk-swatch-line aes-sw-fit', label: fill(legend.fit, lang) },
    { swatchClass: 'lk-swatch-dashed aes-sw-fit-best', label: fill(legend.fitBest, lang) },
  ];

  return (
    <div className="aes-panel" data-view="early" data-best={final.bestEpoch} data-stop={final.stopEpoch} data-stopped={final.stopped ? 'yes' : 'no'}>
      <div className="aes-controls">
        <Slider
          id="patience"
          label={fill(strings.patienceLabel, lang)}
          value={params.patience}
          min={RANGES.patience.min}
          max={RANGES.patience.max}
          step={RANGES.patience.step}
          format={(v) => String(v)}
          onChange={(patience) => edit({ patience })}
        />
        <Slider
          id="min-delta"
          label={fill(strings.minDeltaLabel, lang)}
          value={params.minDelta}
          min={RANGES.minDelta.min}
          max={RANGES.minDelta.max}
          step={RANGES.minDelta.step}
          onChange={(minDelta) => edit({ minDelta })}
        />
        <Slider
          id="sigma"
          label={fill(strings.sigmaLabel, lang)}
          value={params.sigma}
          min={RANGES.sigma.min}
          max={RANGES.sigma.max}
          step={RANGES.sigma.step}
          onChange={(sigma) => edit({ sigma })}
        />
        <Slider
          id="copies"
          label={fill(strings.copiesLabel, lang)}
          value={params.copies}
          min={RANGES.copies.min}
          max={RANGES.copies.max}
          step={RANGES.copies.step}
          format={(v) => String(v)}
          onChange={(copies) => edit({ copies })}
        />
        <Slider
          id="eta"
          label={fill(strings.etaLabel, lang)}
          value={params.eta}
          min={RANGES.eta.min}
          max={RANGES.eta.max}
          step={RANGES.eta.step}
          onChange={(eta) => edit({ eta })}
        />
      </div>
      <p className="aes-note">{fill(strings.jitterNote, lang)}</p>

      <div className="lab-grid">
        <div className="lab-chart-col">
          <div ref={ref} className="aes-chart-box">
            <h4 className="lab-subtitle">{fill(strings.lossTitle, lang)}</h4>
            <CurvesChart lang={lang} width={width} run={run} epoch={step} now={now} final={final} ariaLabel={lossAria} testId="lab-chart" />

            <h4 className="lab-subtitle">{fill(strings.playerTitle, lang)}</h4>
            <StepControls
              lang={lang}
              playing={playing}
              atEnd={atEnd}
              step={step}
              total={total}
              speed={speed}
              onPlayPause={togglePlay}
              onStep={() => {
                setPlaying(false);
                setStep(Math.min(step + 1, total));
              }}
              onReset={() => {
                setPlaying(false);
                setStep(0);
              }}
              onSpeed={setSpeed}
            />
            <Slider
              id="epoch"
              label={fill(strings.epochSlider, lang)}
              value={step}
              min={0}
              max={Math.max(1, total)}
              step={1}
              format={(v) => String(v)}
              onChange={(v) => {
                setPlaying(false);
                setStep(v);
              }}
            />

            <h4 className="lab-subtitle">{fill(strings.fitTitle, lang)}</h4>
            <FitChart width={width} data={run.data} training={training} now={nowFit} best={bestFit} ariaLabel={fitAria} testId="lab-fit-chart" />
            {clipped && <p className="aes-note">{fill(strings.clipNote, lang)}</p>}
          </div>
        </div>

        <div className="lab-side-col">
          <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeKind}`} role="status">
            <strong>{fill(strings.badge[stateKey].label, lang, hintVars)}</strong>
            <span>{fill(strings.badge[stateKey].hint, lang, hintVars)}</span>
          </div>

          <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
          <Readout
            items={[
              { label: label('epoch'), value: fill(strings.epochValue, lang, { t: step, stop: total }), testId: 'readout-epoch' },
              { label: label('train'), value: started ? formatNumber(run.trainLoss[step]) : dash, testId: 'readout-train' },
              { label: label('val'), value: started ? formatNumber(run.valLoss[step]) : dash, testId: 'readout-val' },
              { label: label('best'), value: now.bestEpoch > 0 ? String(now.bestEpoch) : dash, testId: 'readout-best' },
              { label: label('wait'), value: started ? fill(strings.waitValue, lang, { w: now.wait, p: params.patience }) : dash, testId: 'readout-wait' },
              { label: label('valBest'), value: now.bestEpoch > 0 ? valAt(now.bestEpoch) : dash, testId: 'readout-val-best' },
              { label: label('valEnd'), value: atEnd && started ? valAt(run.epochs) : dash, testId: 'readout-val-end' },
            ]}
          />
          <p className="aes-note">{fill(strings.readoutNote, lang)}</p>

          <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
          <div className="lab-prompts">
            {prompts.map((prompt, index) => (
              <GuidedPrompt
                key={index}
                lang={lang}
                text={prompt.text[lang]}
                explanation={prompt.explanation[lang]}
                applied={appliedPrompt === index}
                onApply={() => tryPrompt(index)}
              />
            ))}
          </div>

          <Legend lang={lang} items={legendItems} howToRead={fill(strings.earlyHowToRead, lang)} />
        </div>
      </div>
    </div>
  );
}
