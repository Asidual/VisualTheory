import { useEffect, useMemo, useState } from 'react';
import BarList, { type BarItem } from '../../components/lab-kit/BarList';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { Tex } from '../../components/lab-kit/tex';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import Choice from './Choice';
import { BATCH_EXP, CONTEXT_EXP, evalMemory } from './derive';
import KvGrid from './KvGrid';
import { cumulativeRows, KV_PRESETS, nativeAttention, SENTENCE, STEPS, type AttentionKind, type KvBits, type PresetId } from './kv';
import { fill, formatGiB, formatMemory, strings } from './strings';
import type { ViewProps } from './views';

/** Cumulative curves of the plot go well beyond the 8 steps of the demo, so that the parabola can be seen. */
const PLOT_MAX = 32;
const SPEED_UNIT = 0.1;

export default function EasyView({ lang, params, edit, prompts, stepRequest }: ViewProps) {
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [step, setStep] = useStepper(STEPS + 1, { playing, speed: speed * SPEED_UNIT, onEnd: () => setPlaying(false) });
  const atEnd = step >= STEPS;

  // A guided prompt can ask for a given step (the demo itself starts at step 0).
  useEffect(() => {
    if (stepRequest.id === 0) return;
    setPlaying(false);
    setStep(stepRequest.step);
  }, [stepRequest, setStep]);

  const memory = evalMemory(params);
  const words = SENTENCE[lang];
  const rowsNo = cumulativeRows(step, false);
  const rowsYes = cumulativeRows(step, true);

  const series = useMemo(
    () => [
      { points: Array.from({ length: PLOT_MAX }, (_, i) => [i + 1, cumulativeRows(i + 1, false)] as const), className: 'ef-line-nocache', label: fill(strings.seriesNoCache, lang) },
      { points: Array.from({ length: PLOT_MAX }, (_, i) => [i + 1, cumulativeRows(i + 1, true)] as const), className: 'ef-line-cache', label: fill(strings.seriesCache, lang) },
    ],
    [lang],
  );

  const gridAria = (title: string, cache: boolean) =>
    step === 0
      ? fill(strings.gridAriaStart, lang, { title })
      : fill(strings.gridAria, lang, { title, step, rows: cache ? 1 : step });

  const bars: BarItem[] = [
    { label: fill(strings.barMha, lang, { h: memory.preset.heads }), value: memory.perAttentionGiB.mha },
    { label: fill(strings.barGqa, lang), value: memory.perAttentionGiB.gqa },
    { label: fill(strings.barMqa, lang), value: memory.perAttentionGiB.mqa },
    { label: fill(strings.barWeights, lang), value: memory.weightsGiB, className: 'ef-weights' },
  ];
  const highlight = params.attention === 'mha' ? 0 : params.attention === 'gqa' ? 1 : 2;

  const choosePreset = (preset: PresetId) => edit({ preset, attention: nativeAttention(KV_PRESETS[preset]) });
  const regime = strings.regime[memory.regime];
  const attentionOptions: { value: AttentionKind; label: string }[] = [
    { value: 'mha', label: 'MHA' },
    { value: 'gqa', label: 'GQA' },
    { value: 'mqa', label: 'MQA' },
  ];
  const bitsOptions: { value: KvBits; label: string }[] = [16, 8, 4].map((b) => ({ value: b as KvBits, label: fill(strings.bitsOption, lang, { b }) }));
  const dash = fill(strings.none, lang);

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.stepsTitle, lang)}</h4>
        <p className="ef-note">{fill(strings.stepsNote, lang)}</p>
        <div className="ef-grids">
          <div>
            <p className="ef-grid-title">{fill(strings.gridNoCache, lang)}</p>
            <KvGrid words={words} step={step} cache={false} ariaLabel={gridAria(fill(strings.gridNoCache, lang), false)} testId="lab-chart" />
          </div>
          <div>
            <p className="ef-grid-title">{fill(strings.gridCache, lang)}</p>
            <KvGrid words={words} step={step} cache ariaLabel={gridAria(fill(strings.gridCache, lang), true)} testId="lab-chart-cache" />
          </div>
        </div>

        <h4 className="lab-subtitle">{fill(strings.plotTitle, lang)}</h4>
        <Plot2D
          series={series}
          xLabel={fill(strings.plotX, lang)}
          yLabel={fill(strings.plotY, lang)}
          cursorX={step > 0 ? step : undefined}
          cursorAll
          ariaLabel={fill(strings.plotAria, lang)}
          testId="lab-plot"
        />

        <h4 className="lab-subtitle">{fill(strings.memoryTitle, lang)}</h4>
        <Tex as="div" className="ef-formula" display tex={String.raw`\mathrm{KV}=2\cdot L\cdot h_{kv}\cdot d_k\cdot n\cdot B\cdot c`} />
        <BarList
          items={bars}
          highlight={highlight}
          format={formatMemory}
          ariaLabel={fill(strings.memoryAria, lang, { model: memory.preset.name, n: memory.tokens, b: memory.batch, bits: params.bits, gib: formatGiB(memory.cacheGiB) })}
          testId="lab-memory"
        />
        <p className="ef-note">{fill(strings.weightsNote, lang)}</p>
        {memory.tokens > memory.preset.contextLength && <p className="ef-note">{fill(strings.beyondContext, lang)}</p>}
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="context"
            label={fill(strings.contextLen, lang)}
            value={params.contextExp}
            min={CONTEXT_EXP.min}
            max={CONTEXT_EXP.max}
            step={1}
            format={(e) => String(2 ** Math.round(e))}
            onChange={(contextExp) => edit({ contextExp: Math.round(contextExp) })}
          />
          <Slider
            id="batch"
            label={fill(strings.batch, lang)}
            value={params.batchExp}
            min={BATCH_EXP.min}
            max={BATCH_EXP.max}
            step={1}
            format={(e) => String(2 ** Math.round(e))}
            onChange={(batchExp) => edit({ batchExp: Math.round(batchExp) })}
          />
          <Choice
            label={fill(strings.model, lang)}
            value={params.preset}
            options={Object.values(KV_PRESETS).map((p) => ({ value: p.id, label: p.name }))}
            onChange={choosePreset}
          />
          <Choice label={fill(strings.heads, lang)} value={params.attention} options={attentionOptions} onChange={(attention) => edit({ attention })} />
          <Choice label={fill(strings.precision, lang)} value={params.bits} options={bitsOptions} onChange={(bits) => edit({ bits })} />
        </div>

        <h4 className="lab-subtitle">{fill(strings.stepsGroup, lang)}</h4>
        <StepControls
          lang={lang}
          playing={playing}
          atEnd={atEnd && !playing}
          step={step}
          total={STEPS}
          speed={speed}
          onPlayPause={() => {
            if (playing) setPlaying(false);
            else if (prefersReducedMotion()) {
              // No animation: Play shows the finished generation at once.
              setPlaying(false);
              setStep(STEPS);
            } else {
              if (atEnd) setStep(0);
              setPlaying(true);
            }
          }}
          onStep={() => setStep((s) => Math.min(STEPS, s + 1))}
          onReset={() => {
            setPlaying(false);
            setStep(0);
          }}
          onSpeed={setSpeed}
        />

        <div data-testid="lab-status" className={`lk-badge lk-badge-${memory.regime === 'small' ? 'converged' : memory.regime === 'large' ? 'slow' : 'diverged'}`} role="status">
          <strong>{fill(regime.label, lang)}</strong>
          <span>{fill(regime.hint, lang)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`\text{${lang === 'it' ? 'righe, senza cache' : 'rows, no cache'}}`, value: step === 0 ? dash : String(rowsNo), testId: 'readout-rows-nocache' },
            { label: String.raw`\text{${lang === 'it' ? 'righe, con cache' : 'rows, cache'}}`, value: step === 0 ? dash : String(rowsYes), testId: 'readout-rows-cache' },
            { label: String.raw`\text{KV cache}`, value: `${formatGiB(memory.cacheGiB)} GiB`, testId: 'readout-cache' },
            { label: String.raw`h_{kv}`, value: `${memory.kvHeads} / ${memory.preset.heads}`, testId: 'readout-heads' },
            { label: String.raw`\text{${lang === 'it' ? 'vs. MHA' : 'vs. MHA'}}`, value: `÷ ${formatGiB(memory.savingVsMha)}`, testId: 'readout-saving' },
            { label: String.raw`\text{${lang === 'it' ? 'pesi*' : 'weights*'}}`, value: `≈ ${formatGiB(memory.weightsGiB)} GiB`, testId: 'readout-weights' },
          ]}
        />

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            { swatchClass: 'ef-sw-nocache', label: fill(strings.legendNoCache, lang) },
            { swatchClass: 'ef-sw-cache', label: fill(strings.legendCache, lang) },
            { swatchClass: 'ef-sw-cached', label: fill(strings.legendCached, lang) },
            { swatchClass: 'lk-bar-default', label: fill(strings.legendBars, lang) },
            { swatchClass: 'ef-weights', label: fill(strings.legendWeightsBar, lang) },
          ]}
          howToRead={fill(strings.howToReadEasy, lang)}
        />
      </div>
    </div>
  );
}
