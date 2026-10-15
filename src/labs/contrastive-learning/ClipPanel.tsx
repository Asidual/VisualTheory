import { useCallback, useRef, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import CircleChart, { type CircleDot, type CircleLink } from './CircleChart';
import { CLIP, CLIP_TAU_RANGE, ClipTrainer, testImages, type ClipParams } from './clip';
import { classColor } from './palette';
import Prompts from './Prompts';
import { DEFAULT_TEST_IMAGE, hard } from './scenarios';
import { classNames, fill, promptTemplate, strings } from './strings';
import { useTrainer, type Speed } from './useTrainer';

const createTrainer = () => new ClipTrainer();
const percent = (p: number) => (p * 100).toFixed(1);
const probText = (p: number) => (p < 0.0005 ? '<0.001' : p.toFixed(3));

export default function ClipPanel({ lang }: { lang: Lang }) {
  const [params, setParams] = useState<ClipParams>(hard.params);
  const [speed, setSpeed] = useState<Speed>(1);
  const [applied, setApplied] = useState<number | null>(null);
  const [img, setImg] = useState(DEFAULT_TEST_IMAGE);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const advance = useCallback((t: ClipTrainer) => void t.step(paramsRef.current), []);
  const { trainer, playing, setPlaying, stepOnce, restart, togglePlay, atEnd } = useTrainer(createTrainer, advance, {
    total: CLIP.steps,
    speed,
  });

  const names = classNames[lang];
  const { labels } = testImages();
  const nTest = labels.length;
  const last = trainer.last;
  const started = trainer.steps > 0;

  const z = trainer.embedTest();
  const prompts = trainer.prompts();
  const probs = trainer.zeroShotProbs(z[img], params.tau);
  const predicted = probs.indexOf(Math.max(...probs));
  const truth = labels[img];

  const dots: CircleDot[] = [
    ...z.map((at, i) => ({ at, color: classColor(labels[i]), r: i === img ? 6 : 3, selected: i === img })),
    ...prompts.map((at, c) => ({ at, color: classColor(c), kind: 'prompt' as const, r: 7, label: names[c] })),
  ];
  const links: CircleLink[] = prompts.map((to, c) => ({
    from: z[img],
    to,
    width: Math.round((1 + 6 * probs[c]) * 10) / 10,
    positive: c === truth,
  }));

  const batch = trainer.batch;
  const batchLabels = batch.classes.map((c) => names[c]);
  const bars = probs.map((p, c) => ({ label: names[c], value: p, className: `cl-bar-c${c}` }));

  const legendItems = [
    ...names.map((name, c) => ({ swatchClass: `cl-swatch-c${c}`, label: name })),
    { swatchClass: 'cl-swatch-prompt', label: fill(strings.promptDot, lang) },
    { swatchClass: 'cl-swatch-pos', label: fill(strings.legendLinkPos, lang) },
    { swatchClass: 'cl-swatch-neg', label: fill(strings.legendLinkNeg, lang) },
  ];

  const status = started
    ? fill(strings.statusClip, lang, {
        k: trainer.steps,
        acc: percent(last.zeroShot),
        img: img + 1,
        pred: names[predicted],
        p: percent(probs[predicted]),
        truth: names[truth],
      })
    : fill(strings.statusClipStart, lang, { acc: percent(last.zeroShot) });

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.circleTitle, lang)}</h4>
        <CircleChart
          dots={dots}
          links={links}
          testId="lab-chart"
          ariaLabel={fill(strings.clipAria, lang, {
            k: trainer.steps,
            n: nTest,
            acc: percent(last.zeroShot),
            loss: started ? formatNumber(last.loss) : '—',
          })}
        />
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd}
          step={trainer.steps}
          total={CLIP.steps}
          speed={speed}
          onPlayPause={togglePlay}
          onStep={() => {
            setPlaying(false);
            stepOnce();
          }}
          onReset={() => restart(false)}
          onSpeed={setSpeed}
        />
        <h4 className="lab-subtitle">{fill(strings.matrixTitleClip, lang)}</h4>
        <Heatmap
          values={batch.sims}
          rowLabels={batchLabels}
          colLabels={batchLabels}
          scheme="diverging"
          domain={[-1, 1]}
          scaleLabel={fill(strings.cosine, lang)}
          ariaLabel={fill(strings.clipMatrixAria, lang)}
          testId="lab-matrix"
        />
        <h4 className="lab-subtitle">{fill(strings.zeroShotTitle, lang)}</h4>
        <BarList
          items={bars}
          domain={[0, 1]}
          highlight={truth}
          format={probText}
          ariaLabel={fill(strings.zeroAria, lang, {
            k: img + 1,
            truth: names[truth],
            list: probs.map((p, c) => `${names[c]}: ${probText(p)}`).join(', '),
          })}
          testId="lab-bars"
        />
        <p className="cl-prompt-line">{fill(strings.promptLine, lang, { prompt: fill(promptTemplate, lang, { class: names[predicted] }) })}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="tau"
            label={fill(strings.tau, lang)}
            value={params.tau}
            min={CLIP_TAU_RANGE.min}
            max={CLIP_TAU_RANGE.max}
            scale="log"
            onChange={(v) => {
              setApplied(null);
              setParams({ tau: v });
            }}
          />
          <Slider
            id="image"
            label={fill(strings.testImage, lang)}
            value={img + 1}
            min={1}
            max={nTest}
            step={1}
            format={(v) => fill(strings.testImageValue, lang, { k: v })}
            onChange={(v) => setImg(v - 1)}
          />
        </div>

        <p className="cl-note" data-testid="lab-status" role="status">
          {status}
        </p>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`\mathcal{L}`, value: started ? formatNumber(last.loss) : '—', testId: 'readout-loss' },
            { label: String.raw`\mathcal{L}_{i\to t}`, value: started ? formatNumber(last.rows) : '—', testId: 'readout-rows' },
            { label: String.raw`\mathcal{L}_{t\to i}`, value: started ? formatNumber(last.cols) : '—', testId: 'readout-cols' },
            { label: String.raw`\text{zero-shot}`, value: `${(last.zeroShot * 100).toFixed(0)} %`, testId: 'readout-zeroshot' },
            { label: String.raw`\hat c`, value: `${names[predicted]} (${percent(probs[predicted])} %)`, testId: 'readout-pred' },
            { label: 'k', value: `${trainer.steps} / ${CLIP.steps}`, testId: 'readout-step' },
          ]}
        />

        <Prompts
          lang={lang}
          prompts={hard.prompts}
          scenarioId="hard"
          applied={applied}
          onApply={(index) => {
            setApplied(index);
            // the explanations talk about the test image shown at the start, so it is shown again
            setImg(DEFAULT_TEST_IMAGE);
            setParams({ ...hard.params, ...hard.prompts[index].apply });
            restart(true);
          }}
        />

        <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToReadHard, lang)} />
      </div>
    </div>
  );
}
