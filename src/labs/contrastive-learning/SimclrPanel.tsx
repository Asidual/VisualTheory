import { useCallback, useRef, useState } from 'react';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import CircleChart, { type CircleDot } from './CircleChart';
import { SHAPES, SIMCLR_PICK, simclrColor } from './palette';
import Prompts from './Prompts';
import { medium } from './scenarios';
import { BATCH_RANGE, SIMCLR, SimclrTrainer, TAU_RANGE, type SimclrParams } from './simclr';
import { fill, strings } from './strings';
import { useTrainer, type Speed } from './useTrainer';

export type SimclrRegime = 'start' | 'spread' | 'clumped' | 'collapsed';

/** Qualitative state of a run, from the uniformity of the embeddings (0 = one point, −1.57 = uniform circle). */
export function simclrRegime(steps: number, unif: number, align: number): SimclrRegime {
  if (steps === 0) return 'start';
  if (unif > -0.15) return 'collapsed';
  if (unif > -1.0 && align < 0.2) return 'clumped';
  return 'spread';
}

const createTrainer = () => new SimclrTrainer();
const BADGE: Record<SimclrRegime, string> = {
  start: 'lk-badge-slow',
  spread: 'lk-badge-converged',
  clumped: 'lk-badge-oscillating',
  collapsed: 'lk-badge-diverged',
};

export default function SimclrPanel({ lang }: { lang: Lang }) {
  const [params, setParams] = useState<SimclrParams>(medium.params);
  const [speed, setSpeed] = useState<Speed>(1);
  const [applied, setApplied] = useState<number | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const advance = useCallback((t: SimclrTrainer) => void t.step(paramsRef.current), [paramsRef]);
  const { trainer, playing, setPlaying, stepOnce, restart, togglePlay, atEnd } = useTrainer(createTrainer, advance, {
    total: SIMCLR.steps,
    speed,
  });

  const edit = (changes: Partial<SimclrParams>) => {
    setApplied(null);
    setParams({ ...params, ...changes });
  };

  const last = trainer.last;
  const z = trainer.embed();
  const labels = trainer.data.labels;
  const dots: CircleDot[] = z.map((at, i) => ({
    at,
    color: simclrColor(labels[i]),
    shape: SHAPES[labels[i] % SHAPES.length],
    r: 3.5,
  }));
  const regime = simclrRegime(trainer.steps, last.unif, last.align);
  const [badgeTitle, badgeText] = strings.regime[regime][lang];

  const series = (pick: (m: (typeof trainer.history)[number]) => number) => trainer.history.map((m, k) => [k, pick(m)] as const);
  const dash = (v: number) => (trainer.steps === 0 ? '—' : formatNumber(v));
  const classes = SHAPES.map((_, k) => k);
  const legendItems = [
    ...classes.map((k) => ({ swatchClass: `cl-swatch-c${SIMCLR_PICK[k]} cl-swatch-${SHAPES[k]}`, label: fill(strings.className, lang, { k: k + 1 }) })),
    { swatchClass: 'lk-swatch-line cl-series-acc', label: fill(strings.legendSeriesAcc, lang) },
    { swatchClass: 'lk-swatch-dashed cl-series-unif', label: fill(strings.legendSeriesUnif, lang) },
    { swatchClass: 'lk-swatch-dashed cl-swatch-dotted cl-series-align', label: fill(strings.legendSeriesAlign, lang) },
  ];

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.circleTitle, lang)}</h4>
        <CircleChart
          dots={dots}
          testId="lab-chart"
          ariaLabel={fill(strings.simclrAria, lang, {
            k: trainer.steps,
            n: z.length,
            align: formatNumber(last.align),
            unif: formatNumber(last.unif),
            acc: (last.acc * 100).toFixed(0),
          })}
        />
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd}
          step={trainer.steps}
          total={SIMCLR.steps}
          speed={speed}
          onPlayPause={togglePlay}
          onStep={() => {
            setPlaying(false);
            stepOnce();
          }}
          onReset={() => restart(false)}
          onSpeed={setSpeed}
        />
        <h4 className="lab-subtitle">{fill(strings.curvesTitle, lang)}</h4>
        <Plot2D
          series={[
            { points: series((m) => m.acc), className: 'cl-series-acc', label: fill(strings.seriesAcc, lang) },
            { points: series((m) => m.unif), className: 'cl-series-unif', label: fill(strings.seriesUnif, lang) },
            { points: series((m) => m.align), className: 'cl-series-align', label: fill(strings.seriesAlign, lang) },
          ]}
          xLabel={fill(strings.curvesX, lang)}
          yLabel={fill(strings.curvesY, lang)}
          cursorX={trainer.steps}
          cursorAll
          ariaLabel={fill(strings.curvesAria, lang)}
          testId="lab-curves"
        />
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider id="tau" label={fill(strings.tau, lang)} value={params.tau} min={TAU_RANGE.min} max={TAU_RANGE.max} scale="log" onChange={(v) => edit({ tau: v })} />
          <Slider
            id="batch"
            label={fill(strings.batch, lang)}
            value={params.batch}
            min={BATCH_RANGE.min}
            max={BATCH_RANGE.max}
            step={BATCH_RANGE.step}
            format={(v) => fill(strings.batchValue, lang, { n: v })}
            onChange={(v) => edit({ batch: v })}
          />
          <button type="button" className="lk-btn cl-toggle" aria-pressed={!params.negatives} onClick={() => edit({ negatives: !params.negatives })}>
            {fill(strings.noNegatives, lang)}
          </button>
        </div>

        <div data-testid="lab-status" className={`lk-badge ${BADGE[regime]}`} role="status">
          <strong>{badgeTitle}</strong>
          <span>{badgeText}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`\mathcal{L}`, value: dash(last.loss), testId: 'readout-loss' },
            { label: String.raw`\mathcal{L}_{\mathrm{align}}`, value: formatNumber(last.align), testId: 'readout-align' },
            { label: String.raw`\mathcal{L}_{\mathrm{unif}}`, value: formatNumber(last.unif), testId: 'readout-unif' },
            { label: String.raw`\text{5-NN}`, value: `${(last.acc * 100).toFixed(0)} %`, testId: 'readout-acc' },
            { label: 'k', value: `${trainer.steps} / ${SIMCLR.steps}`, testId: 'readout-step' },
          ]}
        />
        <p className="cl-note">{fill(strings.uniformRef, lang)}</p>

        <Prompts
          lang={lang}
          prompts={medium.prompts}
          scenarioId="medium"
          applied={applied}
          onApply={(index) => {
            setApplied(index);
            setParams({ ...medium.params, ...medium.prompts[index].apply });
            restart(true);
          }}
        />

        <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToReadMedium, lang)} />
      </div>
    </div>
  );
}
