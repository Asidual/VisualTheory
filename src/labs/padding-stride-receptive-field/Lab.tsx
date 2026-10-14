import { useEffect, useMemo, useState } from 'react';
import type { Lang } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { prefersReducedMotion, useStepper } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import SingleView from './SingleView';
import StackView from './StackView';
import Tex from './Tex';
import {
  LIMITS,
  STACK_INPUT,
  STACK_LIMITS,
  clampLayer,
  convSize,
  fieldCells,
  middleCell,
  receptiveField,
  stackSizes,
  type ConvConfig,
  type ConvSize,
  type Layer,
} from './model';
import { getScenario, scenarios, type PsrParams, type View } from './scenarios';
import { css } from './styles';
import { fill, lostText, strings } from './strings';

const LAB_ID = 'padding-stride-receptive-field';

type Speed = 1 | 2 | 4;

const whole = (v: number): string => String(Math.round(v));

/** Three-line derivation of the output size with the learner's numbers substituted. */
function formulaTex(c: ConvConfig, info: ConvSize): string {
  const { n, k, p, s, d } = c;
  const floored = Math.floor(info.numerator / s);
  return String.raw`\begin{aligned}
n_{\mathrm{out}} &= \left\lfloor \frac{n+2p-d(k-1)-1}{s} \right\rfloor + 1 \\
&= \left\lfloor \frac{${n}+2\cdot ${p}-${d}\cdot ${k - 1}-1}{${s}} \right\rfloor + 1 \\
&= \left\lfloor \frac{${info.numerator}}{${s}} \right\rfloor + 1 = ${floored} + 1 = ${info.raw}
\end{aligned}`;
}

interface Status {
  label: string;
  hint: string;
  tone: 'good' | 'warn' | 'bad' | 'plain';
}

function singleStatus(lang: Lang, c: ConvConfig, info: ConvSize): Status {
  const vars = { n: c.n, size: info.size, s: c.s, leftover: info.leftover };
  if (info.status === 'empty') {
    return {
      label: fill(strings.statusEmptyLabel, lang),
      hint: fill(strings.statusEmptyHint, lang, { kEff: info.kEff, padded: info.padded, diff: info.numerator, raw: info.raw }),
      tone: 'bad',
    };
  }
  if (info.status === 'lost') {
    return {
      label: fill(strings.statusLostLabel, lang),
      hint: fill(strings.statusLostHint, lang, { ...vars, numerator: info.numerator, lost: lostText(lang, info.lostReal) }),
      tone: 'warn',
    };
  }
  const extra = info.leftover > 0 ? fill(strings.statusPadExtra, lang) : '';
  if (info.size === c.n) return { label: fill(strings.statusSameLabel, lang), hint: fill(strings.statusSameHint, lang, vars) + extra, tone: 'good' };
  if (c.p === 0 && c.s === 1 && c.d === 1) {
    return { label: fill(strings.statusValidLabel, lang), hint: fill(strings.statusValidHint, lang, { ...vars, loss: c.k - 1 }) + extra, tone: 'good' };
  }
  return { label: fill(strings.statusOkLabel, lang), hint: fill(strings.statusOkHint, lang, vars) + extra, tone: 'good' };
}

const badgeClass = (tone: Status['tone']): string =>
  `lk-badge${tone === 'good' ? ' lk-badge-converged' : tone === 'warn' ? ' lk-badge-slow' : tone === 'bad' ? ' lk-badge-diverged' : ''}`;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

// ---- Preview: the stride slides the window further and the output shrinks ---------------------------

const PREVIEW = { n: 7, k: 3, p: 1, d: 1 } as const;

function PreviewLab({ lang }: { lang: Lang }) {
  const [s, setS] = useState(2);
  const config = useMemo<ConvConfig>(() => ({ ...PREVIEW, s }), [s]);
  const info = convSize(config);
  const total = info.size * info.size;
  const [playing, setPlaying] = useState(false);
  // Starts empty and fills while the window scans; with reduced motion it starts finished.
  const [showAll, setShowAll] = useState(false);
  const [step, setStep] = useStepper(total, {
    playing,
    speed: 1,
    onEnd: () => {
      setPlaying(false);
      setShowAll(true);
    },
  });

  useEffect(() => {
    if (prefersReducedMotion()) setShowAll(true);
    else setPlaying(true);
  }, []);

  const changeStride = (value: number) => {
    setS(value);
    setStep(0);
    if (prefersReducedMotion()) {
      setShowAll(true);
      setPlaying(false);
    } else {
      setShowAll(false);
      setPlaying(true);
    }
  };

  const quotient = Math.floor(info.numerator / s);
  const tex = String.raw`n_{\mathrm{out}}=\left\lfloor\frac{${PREVIEW.n}+2\cdot ${PREVIEW.p}-${PREVIEW.k}}{${s}}\right\rfloor+1=${quotient}+1=${info.raw}`;

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-psrf">
      <style>{css}</style>
      <SingleView lang={lang} config={config} step={step} showAll={showAll} preview />
      <Slider id="stride" label={fill(strings.previewStride, lang)} value={s} min={1} max={3} step={1} format={whole} onChange={changeStride} />
      <div className="lp-formula">
        <Tex tex={tex} />
      </div>
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

// ---- Full lab -------------------------------------------------------------------------------------

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<PsrParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [editLayer, setEditLayer] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [showAll, setShowAll] = useState(true);

  const scenario = getScenario(scenarioId);
  const { view, conv, layers } = params;

  // Single convolution.
  const info = convSize(conv);
  const total = info.size * info.size;
  const last = Math.max(0, total - 1);
  const [step, setStep] = useStepper(total, {
    playing,
    speed,
    onEnd: () => {
      setPlaying(false);
      setShowAll(true);
    },
  });
  const atEnd = step >= last;

  // Stack of layers.
  const L = layers.length;
  const sizes = useMemo(() => stackSizes(STACK_INPUT, layers), [layers]);
  const field = useMemo(() => receptiveField(layers), [layers]);
  const outputCount = sizes[L];
  const pick = picked === null || picked >= outputCount ? middleCell(STACK_INPUT, layers) : picked;
  const cells = useMemo(() => fieldCells(STACK_INPUT, layers, pick), [layers, pick]);
  const editing = Math.min(editLayer, L);
  const layer = layers[editing - 1];

  const restartScan = () => {
    setPlaying(false);
    setShowAll(true);
    setStep(0);
  };

  const editConv = (changes: Partial<ConvConfig>) => {
    setAppliedPrompt(null);
    setParams((previous) => ({ ...previous, conv: { ...previous.conv, ...changes } }));
    restartScan();
  };

  const editLayerField = (changes: Partial<Layer>) => {
    setAppliedPrompt(null);
    setPicked(null);
    setParams((previous) => ({
      ...previous,
      layers: previous.layers.map((l, index) => (index === editing - 1 ? clampLayer({ ...l, ...changes }) : l)),
    }));
  };

  const setLayerCount = (count: number) => {
    setAppliedPrompt(null);
    setPicked(null);
    setParams((previous) => {
      const next = previous.layers.slice(0, count);
      while (next.length < count) next.push({ k: 3, s: 1, d: 1 });
      return { ...previous, layers: next };
    });
  };

  const setView = (next: View) => {
    setAppliedPrompt(null);
    setParams((previous) => ({ ...previous, view: next }));
  };

  const load = (next: PsrParams) => {
    setParams(next);
    setPicked(null);
    setEditLayer(1);
    restartScan();
  };

  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    load(getScenario(id).params);
  };

  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    load({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (showAll || atEnd) {
      setStep(0);
      setShowAll(false);
    }
    setPlaying(true);
  };

  const status: Status =
    view === 'single'
      ? singleStatus(lang, conv, info)
      : cells.holes > 0
        ? {
            label: fill(strings.stackHolesLabel, lang),
            hint: fill(strings.stackHolesHint, lang, { seen: cells.seen, span: cells.seen + cells.holes, holes: cells.holes }),
            tone: 'warn',
          }
        : cells.clipped
          ? { label: fill(strings.stackClippedLabel, lang), hint: fill(strings.stackClippedHint, lang, { r: field.r[L] }), tone: 'plain' }
          : { label: fill(strings.stackFullLabel, lang), hint: fill(strings.stackFullHint, lang, { span: cells.seen }), tone: 'good' };

  const readoutItems =
    view === 'single'
      ? [
          { label: String.raw`n_{\mathrm{out}}`, value: info.size > 0 ? `${info.size} × ${info.size}` : '0', testId: 'readout-out' },
          { label: String.raw`n+2p`, value: String(info.padded), testId: 'readout-padded' },
          { label: String.raw`k_{\mathrm{eff}}`, value: String(info.kEff), testId: 'readout-keff' },
          { label: fill(strings.readoutUnused, lang), value: String(info.leftover), testId: 'readout-unused' },
        ]
      : [
          { label: String.raw`r_L`, value: String(field.r[L]), testId: 'readout-r' },
          { label: String.raw`J`, value: String(field.j[L]), testId: 'readout-jump' },
          { label: String.raw`n_L`, value: String(outputCount), testId: 'readout-size' },
          { label: fill(strings.readoutSeen, lang), value: String(cells.seen), testId: 'readout-seen' },
          { label: fill(strings.readoutHoles, lang), value: String(cells.holes), testId: 'readout-holes' },
        ];

  const legendItems =
    view === 'single'
      ? [
          { swatchClass: 'lp-sw-pad', label: fill(strings.legendPad, lang) },
          { swatchClass: 'lp-sw-real', label: fill(strings.legendReal, lang) },
          { swatchClass: 'lp-sw-tap', label: fill(strings.legendTap, lang) },
          { swatchClass: 'lp-sw-left', label: fill(strings.legendLeft, lang) },
          { swatchClass: 'lp-sw-done', label: fill(strings.legendDone, lang) },
          { swatchClass: 'lp-sw-now', label: fill(strings.legendNow, lang) },
          { swatchClass: 'lp-sw-empty', label: fill(strings.legendEmpty, lang) },
        ]
      : [
          { swatchClass: 'lp-sw-field', label: fill(strings.legendField, lang) },
          { swatchClass: 'lp-sw-pick', label: fill(strings.legendPick, lang) },
          { swatchClass: 'lp-sw-other', label: fill(strings.legendOther, lang) },
        ];

  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-view={view}
      className="lab lab-full lab-psrf"
    >
      <style>{css}</style>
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
            <div className="lp-seg" role="group" aria-label={fill(strings.viewGroup, lang)}>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === 'single'} data-view="single" onClick={() => setView('single')}>
                {fill(strings.viewSingle, lang)}
              </button>
              <button type="button" className="lk-btn lk-btn-small" aria-pressed={view === 'stack'} data-view="stack" onClick={() => setView('stack')}>
                {fill(strings.viewStack, lang)}
              </button>
            </div>

            {view === 'single' ? (
              <>
                <SingleView
                  lang={lang}
                  config={conv}
                  step={step}
                  showAll={showAll}
                  onPick={(index) => {
                    setPlaying(false);
                    setShowAll(false);
                    setStep(index);
                  }}
                />
                <p className="lab-hint">{fill(strings.pickHint, lang)}</p>
                <StepControls
                  lang={lang}
                  playing={playing}
                  atEnd={atEnd}
                  step={step}
                  total={last}
                  speed={speed}
                  onPlayPause={togglePlay}
                  onStep={() => {
                    setPlaying(false);
                    setShowAll(false);
                    setStep(Math.min(step + 1, last));
                  }}
                  onReset={() => {
                    setPlaying(false);
                    setShowAll(false);
                    setStep(0);
                  }}
                  onSpeed={setSpeed}
                />
                <h4 className="lab-subtitle">{fill(strings.formulaTitle, lang)}</h4>
                <div className="lp-formula" data-testid="lab-formula">
                  <Tex display tex={formulaTex(conv, info)} />
                </div>
              </>
            ) : (
              <>
                <StackView
                  lang={lang}
                  layers={layers}
                  sizes={sizes}
                  field={field}
                  cells={cells}
                  pick={pick}
                  editing={editing}
                  onPick={setPicked}
                />
                <p className="lab-hint">{fill(strings.stackHint, lang)}</p>
                <p className="lp-note">{fill(strings.stackNote, lang)}</p>
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            {view === 'single' ? (
              <div className="lab-controls">
                <Slider id="n" label={fill(strings.sliderN, lang)} value={conv.n} min={LIMITS.n.min} max={LIMITS.n.max} step={1} format={whole} onChange={(n) => editConv({ n })} />
                <Slider id="k" label={fill(strings.sliderK, lang)} value={conv.k} min={LIMITS.k.min} max={LIMITS.k.max} step={1} format={whole} onChange={(k) => editConv({ k })} />
                <Slider id="p" label={fill(strings.sliderP, lang)} value={conv.p} min={LIMITS.p.min} max={LIMITS.p.max} step={1} format={whole} onChange={(p) => editConv({ p })} />
                <Slider id="s" label={fill(strings.sliderS, lang)} value={conv.s} min={LIMITS.s.min} max={LIMITS.s.max} step={1} format={whole} onChange={(s) => editConv({ s })} />
                <Slider id="d" label={fill(strings.sliderD, lang)} value={conv.d} min={LIMITS.d.min} max={LIMITS.d.max} step={1} format={whole} onChange={(d) => editConv({ d })} />
              </div>
            ) : (
              <div className="lab-controls">
                <Slider id="layers" label={fill(strings.stackLayers, lang)} value={L} min={STACK_LIMITS.layers.min} max={STACK_LIMITS.layers.max} step={1} format={whole} onChange={setLayerCount} />
                <div className="lp-seg" role="group" aria-label={fill(strings.stackEditGroup, lang)}>
                  {layers.map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      className="lk-btn lk-btn-small"
                      aria-pressed={editing === index + 1}
                      aria-label={fill(strings.stackEditLayer, lang, { l: index + 1 })}
                      data-layer={index + 1}
                      onClick={() => setEditLayer(index + 1)}
                    >
                      {index + 1}
                    </button>
                  ))}
                </div>
                <Slider id="k" label={fill(strings.stackK, lang, { l: editing })} value={layer.k} min={STACK_LIMITS.k.min} max={STACK_LIMITS.k.max} step={STACK_LIMITS.k.step} format={whole} onChange={(k) => editLayerField({ k })} />
                <Slider id="s" label={fill(strings.stackS, lang, { l: editing })} value={layer.s} min={STACK_LIMITS.s.min} max={STACK_LIMITS.s.max} step={1} format={whole} onChange={(s) => editLayerField({ s })} />
                <Slider id="d" label={fill(strings.stackD, lang, { l: editing })} value={layer.d} min={STACK_LIMITS.d.min} max={STACK_LIMITS.d.max} step={1} format={whole} onChange={(d) => editLayerField({ d })} />
                <Slider id="pick" label={fill(strings.stackPick, lang)} value={pick} min={0} max={Math.max(0, outputCount - 1)} step={1} format={whole} onChange={setPicked} />
              </div>
            )}

            <div data-testid="lab-status" role="status" className={badgeClass(status.tone)}>
              <strong>{status.label}</strong>
              <span>{status.hint}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readoutItems} />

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

            <Legend
              lang={lang}
              items={legendItems}
              howToRead={fill(view === 'single' ? strings.howToReadSingle : strings.howToReadStack, lang)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
