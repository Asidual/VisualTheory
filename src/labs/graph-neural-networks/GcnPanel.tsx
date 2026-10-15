import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { FACTION, LEADERS, N } from './data';
import Embedding from './Embedding';
import { EPOCHS, LR_RANGE, SEED, regimeOf, train, type GcnParams, type ModelKind } from './gcn';
import GraphView, { type NodeVisual } from './GraphView';
import { gcnScenario } from './scenarios';
import { fill, strings } from './strings';
import { useSteps } from './useSteps';

type Speed = 1 | 2 | 4;

const dash = '—';
const EPOCHS_PER_SECOND = 20;
const percent = (v: number) => `${Math.round(v * 100)}%`;

const regimeText = {
  untrained: { label: strings.regimeUntrained, hint: strings.regimeUntrainedHint, badge: 'slow' },
  learning: { label: strings.regimeLearning, hint: strings.regimeLearningHint, badge: 'slow' },
  generalizes: { label: strings.regimeGeneralizes, hint: strings.regimeGeneralizesHint, badge: 'converged' },
  memorizes: { label: strings.regimeMemorizes, hint: strings.regimeMemorizesHint, badge: 'diverged' },
} as const;

export default function GcnPanel({ lang }: { lang: Lang }) {
  const { prompts } = gcnScenario;
  const [params, setParams] = useState<GcnParams>(gcnScenario.params);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  // The whole run is computed once per parameter change (a few milliseconds); the stepper only moves along it.
  const frames = useMemo(() => train(params), [params]);
  const [epoch, setEpoch] = useSteps(EPOCHS, EPOCHS, EPOCHS_PER_SECOND, { playing, speed, onEnd: () => setPlaying(false) });
  const atEnd = epoch >= EPOCHS;
  const frame = frames[epoch];
  const trained = epoch > 0;
  const regime = regimeOf(frame, epoch);

  const edit = (changes: Partial<GcnParams>) => {
    setParams({ ...params, ...changes });
    setAppliedPrompt(null);
  };

  const tryPrompt = (index: number) => {
    setParams({ ...gcnScenario.params, ...prompts[index].apply });
    setPlaying(false);
    setEpoch(EPOCHS);
    setAppliedPrompt(index);
  };

  const nodes: NodeVisual[] = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => ({
        tone: trained ? (frame.predicted[i] === 0 ? 'a' : 'b') : 'n',
        thick: trained && frame.predicted[i] !== FACTION[i],
        square: LEADERS.includes(i),
      })),
    [frame, trained],
  );

  const curves = useMemo(
    () => ({
      loss: frames.slice(1, epoch + 1).map((f, k) => [k + 1, f.loss] as const),
      acc: frames.slice(1, epoch + 1).map((f, k) => [k + 1, f.accuracy] as const),
    }),
    [frames, epoch],
  );

  const correct = Math.round(frame.accuracy * 32);
  const text = regimeText[regime];
  const modelName = fill(params.model === 'gcn' ? strings.modelNameGcn : strings.modelNameMlp, lang);
  const accText = trained ? percent(frame.accuracy) : dash;
  const lossText = trained ? formatNumber(frame.loss, 3) : dash;
  const aria = trained
    ? fill(strings.gcnAria, lang, { model: modelName, t: epoch, n: EPOCHS, a: accText, l: lossText })
    : fill(strings.gcnAria0, lang);
  const labels = lang === 'it' ? { acc32: String.raw`\text{prec. }32`, acc2: String.raw`\text{prec. }2` } : { acc32: String.raw`\text{acc. }32`, acc2: String.raw`\text{acc. }2` };

  return (
    <div className="lab-grid" data-regime={regime} data-model={params.model}>
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.gcnGraphTitle, lang)}</h4>
        <GraphView nodes={nodes} ariaLabel={aria} testId="lab-chart" />
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd}
          step={epoch}
          total={EPOCHS}
          speed={speed}
          onPlayPause={() => {
            if (playing) return setPlaying(false);
            // With reduced motion there is no animation: Play shows the trained network at once.
            if (prefersReducedMotion()) return setEpoch(EPOCHS);
            if (atEnd) setEpoch(0);
            setPlaying(true);
          }}
          onStep={() => {
            setPlaying(false);
            setEpoch(Math.min(epoch + 1, EPOCHS));
          }}
          onReset={() => {
            setPlaying(false);
            setEpoch(0);
          }}
          onSpeed={setSpeed}
        />
        {!trained && <p className="gnn-note">{fill(strings.gcnNote0, lang)}</p>}

        <h4 className="lab-subtitle">{fill(strings.embedTitle, lang)}</h4>
        <Embedding
          hidden={trained ? frame.hidden : null}
          nodes={nodes}
          xLabel={fill(strings.embedX, lang)}
          yLabel={fill(strings.embedY, lang)}
          ariaLabel={trained ? fill(strings.embedAria, lang, { t: epoch }) : fill(strings.embedAria0, lang)}
          testId="lab-embedding"
        />

        <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
        <Plot2D
          series={[
            { points: curves.loss, className: 'gnn-series-loss', label: fill(strings.legendLoss, lang) },
            { points: curves.acc, className: 'gnn-series-acc', label: fill(strings.legendAcc, lang) },
          ]}
          xLabel={fill(strings.curveX, lang)}
          yLabel={fill(strings.curveY, lang)}
          cursorX={trained ? epoch : undefined}
          cursorAll
          ariaLabel={trained ? fill(strings.curveAria, lang, { t: epoch, l: lossText, a: accText }) : fill(strings.curveAria0, lang)}
          testId="lab-curve"
        />
        <p className="gnn-note">{fill(strings.gcnFixed, lang, { seed: SEED, n: EPOCHS })}</p>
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
          <div className="gnn-field">
            <p className="gnn-segment-label" id="gnn-model-label">
              {fill(strings.model, lang)}
            </p>
            <div className="lab-toolbar gnn-group" role="group" aria-labelledby="gnn-model-label">
              {(['gcn', 'mlp'] as ModelKind[]).map((model) => (
                <button key={model} type="button" className="lk-btn lk-btn-small" aria-pressed={params.model === model} data-model-choice={model} onClick={() => edit({ model })}>
                  {fill(model === 'gcn' ? strings.modelGcn : strings.modelMlp, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div data-testid="lab-status" className={`lk-badge lk-badge-${text.badge}`} role="status">
          <strong>{fill(text.label, lang)}</strong>
          <span>{fill(text.hint, lang, { a: accText, l: lossText, h: correct })}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`t`, value: `${epoch} / ${EPOCHS}`, testId: 'readout-epoch' },
            { label: String.raw`\mathcal{L}`, value: lossText, testId: 'readout-loss' },
            { label: labels.acc32, value: accText, testId: 'readout-acc' },
            { label: labels.acc2, value: trained ? percent(frame.trainAccuracy) : dash, testId: 'readout-train-acc' },
          ]}
        />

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

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'gnn-sw-a', label: fill(strings.legendA, lang) },
            { swatchClass: 'gnn-sw-b', label: fill(strings.legendB, lang) },
            { swatchClass: 'gnn-sw-n', label: fill(strings.legendNone, lang) },
            { swatchClass: 'gnn-sw-ring', label: fill(strings.legendWrong, lang) },
            { swatchClass: 'gnn-sw-square', label: fill(strings.legendLabelled, lang) },
            { swatchClass: 'lk-swatch-line gnn-series-loss', label: fill(strings.legendLoss, lang) },
            { swatchClass: 'lk-swatch-dashed gnn-series-acc', label: fill(strings.legendAcc, lang) },
          ]}
          howToRead={fill(strings.gcnHowToRead, lang)}
        />
      </div>
    </div>
  );
}
