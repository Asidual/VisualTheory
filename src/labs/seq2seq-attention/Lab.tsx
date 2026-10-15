import { useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import StepControls from '../../components/lab-kit/StepControls';
import { Tex } from '../../components/lab-kit/tex';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LangText } from '../../i18n';
import { useTimeStepper } from '../rnn/useTimeStepper';
import type { LabProps, ScenarioId } from '../types';
import PlaneChart from './PlaneChart';
import Strip from './Strip';
import {
  BETA_RANGE,
  COORD_RANGE,
  DIM_EXPONENT_RANGE,
  LENGTH_RANGE,
  N_MAX,
  alignment,
  bottleneck,
  bottleneckRegime,
  orderKind,
  plane,
  round6,
  stepsOf,
  weightRegime,
  type Params,
} from './model';
import { getScenario, previewParams, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'seq2seq-attention';
const dash = '—';
const SUB = ['₁', '₂', '₃', '₄'];

type Speed = 1 | 2 | 4;

const percent = (v: number): number => Math.round(v * 100);

/**
 * The kit's BarList sizes its label column for regular text (6.6 px per character) and clips a bold label at the left edge.
 * Labels are end-aligned, so leading no-break spaces (not collapsed in SVG) widen the column without moving the text.
 */
const barLabel = (label: string): string => `  ${label}`;

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<Params>(full ? firstScenario.params : previewParams);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const last = stepsOf(params.pair);
  const [step, setStep] = useTimeStepper(last, full ? firstScenario.params.step : previewParams.step, {
    playing,
    speed,
    onEnd: () => setPlaying(false),
  });
  const i = Math.min(step, last);
  const atEnd = i >= last;

  const align = useMemo(() => alignment(params.pair, params.beta), [params.pair, params.beta]);
  const toy = useMemo(() => plane(params.score, params.sx, params.sy, params.beta), [params.score, params.sx, params.sy, params.beta]);
  const memory = useMemo(
    () => (scenarioId === 'hard' ? bottleneck(params.dimExp, params.n) : null),
    [scenarioId, params.dimExp, params.n],
  );

  const commit = (next: Params) => {
    setParams(next);
    setStep(next.step);
    setPlaying(false);
    setAppliedPrompt(null);
  };
  const edit = (changes: Partial<Params>) => {
    setParams({ ...params, ...changes });
    setAppliedPrompt(null);
  };
  const choosePair = (pair: 0 | 1) => {
    setParams({ ...params, pair });
    setStep(stepsOf(pair));
    setPlaying(false);
    setAppliedPrompt(null);
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    commit(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    commit({ ...scenario.params, ...scenario.prompts[index].apply });
    setAppliedPrompt(index);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (prefersReducedMotion()) {
      setStep(last); // no animation: show the finished matrix
      return;
    }
    if (atEnd) setStep(0);
    setPlaying(true);
  };

  // ---- easy: the alignment matrix -------------------------------------------------------------------------------
  const { pair } = align;
  const current = i >= 1 ? align.steps[i - 1] : null;
  const bestWord = i >= 1 ? pair.source[align.best[i - 1]] : dash;
  const targetWord = i >= 1 ? pair.target[i - 1] : dash;
  const bestWeight = current ? current.alpha[align.best[i - 1]] : null;
  const order = orderKind(align.best, i);
  const pairText = pair.id === 'cat' ? strings.pairCat : strings.pairCar;
  const shown = align.matrix.map((row, r) => (r < i ? row.map(round6) : row.map(() => Number.NaN)));
  const matrixAria = fill(strings.matrixAria, lang, {
    pair: fill(pairText, lang),
    rows: pair.target.length,
    cols: pair.source.length,
    detail:
      current && bestWeight !== null
        ? fill(strings.matrixDetail, lang, { y: targetWord, x: bestWord, a: formatNumber(bestWeight, 2) })
        : fill(strings.matrixDetailNone, lang),
  });
  const matrix = (
    <Heatmap
      values={shown}
      rowLabels={pair.target}
      colLabels={pair.source}
      rowCaption={fill(strings.matrixRows, lang)}
      colCaption={fill(strings.matrixCols, lang)}
      domain={[0, 1]}
      selected={i >= 1 ? { row: i - 1 } : undefined}
      scaleLabel={fill(strings.matrixScale, lang)}
      ariaLabel={matrixAria}
      testId="lab-chart"
    />
  );

  // ---- preview ----------------------------------------------------------------------------------------------------
  if (!full) {
    const row = align.matrix[i - 1];
    const j = align.best[i - 1];
    const previewAria = fill(strings.matrixAria, lang, {
      pair: fill(pairText, lang),
      rows: pair.target.length,
      cols: pair.source.length,
      detail: fill(strings.matrixDetail, lang, { y: pair.target[i - 1], x: pair.source[j], a: formatNumber(row[j], 2) }),
    });
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <Heatmap
          values={align.matrix.map((r) => r.map(round6))}
          rowLabels={pair.target}
          colLabels={pair.source}
          rowCaption={fill(strings.matrixRows, lang)}
          colCaption={fill(strings.matrixCols, lang)}
          domain={[0, 1]}
          selected={{ row: i - 1 }}
          ariaLabel={previewAria}
          testId="lab-chart"
        />
        <Slider
          id="word"
          label={fill(strings.previewSlider, lang)}
          value={i}
          min={1}
          max={last}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => setStep(Math.round(v))}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang, { y: pair.target[i - 1], x: pair.source[j], a: formatNumber(row[j], 2) })}</p>
      </div>
    );
  }

  const scoreBars = (values: readonly number[], labels: readonly string[], ariaLabel: string, testId: string) => (
    <BarList
      items={labels.map((label, j) => ({ label: barLabel(label), value: round6(values[j]), className: 's2s-bar-score' }))}
      ariaLabel={ariaLabel}
      testId={testId}
    />
  );

  // ---- medium: scores on the plane --------------------------------------------------------------------------------
  const planeLabels = toy.e.map((_, j) => `h${SUB[j]}`);
  const weightKind = weightRegime(toy.maxAlpha);
  const weightsText = toy.alpha.map((a, j) => `h${SUB[j]} ${formatNumber(a, 2)}`).join(', ');
  const planeAria = fill(strings.planeAria, lang, {
    sx: params.sx.toFixed(1),
    sy: params.sy.toFixed(1),
    cx: formatNumber(toy.c[0], 2),
    cy: formatNumber(toy.c[1], 2),
    weights: weightsText,
    kind: fill(params.score === 'dot' ? strings.kindDot : strings.kindAdditive, lang),
  });
  const mediumStatus = {
    sharp: strings.statusSharp,
    mixed: strings.statusMixed,
    flat: strings.statusFlat,
  }[weightKind];

  // ---- hard: bottleneck ----------------------------------------------------------------------------------------------
  const hard = memory;
  const hardRegime = hard ? bottleneckRegime(hard.accSingle) : 'holds';

  const regime =
    scenarioId === 'easy' ? order : scenarioId === 'medium' ? weightKind : hardRegime;

  const legendItems =
    scenarioId === 'easy'
      ? [
          { swatchClass: 's2s-sw-viridis', label: fill(strings.legendCell, lang) },
          { swatchClass: 's2s-sw-row', label: fill(strings.legendRow, lang) },
          { swatchClass: 's2s-bar-score', label: fill(strings.legendScoreBars, lang) },
          { swatchClass: 'lk-bar-default', label: fill(strings.legendWeightBars, lang) },
        ]
      : scenarioId === 'medium'
        ? [
            { swatchClass: 's2s-sw-point', label: fill(strings.legendPoint, lang) },
            { swatchClass: 's2s-sw-arrow', label: fill(strings.legendArrow, lang) },
            { swatchClass: 's2s-sw-diamond', label: fill(strings.legendContext, lang) },
            { swatchClass: 's2s-bar-score', label: fill(strings.legendScoreBars, lang) },
            { swatchClass: 'lk-bar-default', label: fill(strings.legendWeightBars, lang) },
          ]
        : [
            { swatchClass: 'lk-swatch-line s2s-single', label: fill(strings.legendSingle, lang) },
            { swatchClass: 'lk-swatch-line s2s-attn', label: fill(strings.legendAttention, lang) },
            { swatchClass: 'lk-swatch-dashed s2s-chance', label: fill(strings.legendChance, lang) },
            { swatchClass: 's2s-sw-ok', label: fill(strings.legendOk, lang) },
            { swatchClass: 's2s-sw-no', label: fill(strings.legendNo, lang) },
          ];
  const formulaParts: readonly LangText[] =
    scenarioId === 'easy'
      ? strings.formulaEasy
      : scenarioId === 'medium'
        ? params.score === 'dot'
          ? strings.formulaDot
          : strings.formulaAdditive
        : strings.formulaHard;
  const howToRead = scenarioId === 'easy' ? strings.howToReadEasy : scenarioId === 'medium' ? strings.howToReadMedium : strings.howToReadHard;

  const orderHintVars = { y: targetWord, x: bestWord, a: bestWeight === null ? '' : formatNumber(bestWeight, 2) };
  const orderClass = order === 'first' || order === 'next' ? 'converged' : 'slow';

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <div className="s2s-formula">
          {formulaParts.map((part, index) => (
            <Tex key={index} className="s2s-formula-part" tex={String.raw`\displaystyle ` + fill(part, lang)} />
          ))}
        </div>

        <div className="lab-grid">
          <div className="lab-chart-col">
            {scenarioId === 'easy' && (
              <>
                <h4 className="lab-subtitle">{fill(strings.matrixTitle, lang)}</h4>
                {matrix}
                <StepControls
                  lang={lang}
                  playing={playing}
                  atEnd={atEnd}
                  step={i}
                  total={last}
                  speed={speed}
                  onPlayPause={togglePlay}
                  onStep={() => {
                    setPlaying(false);
                    setStep(Math.min(i + 1, last));
                  }}
                  onReset={() => {
                    setPlaying(false);
                    setStep(0);
                  }}
                  onSpeed={setSpeed}
                />
                {i === 0 && <p className="s2s-note">{fill(strings.stepZero, lang)}</p>}
                <h4 className="lab-subtitle">{fill(strings.scoresTitle, lang)}</h4>
                {scoreBars(
                  current ? current.e : pair.source.map(() => Number.NaN),
                  pair.source,
                  fill(strings.scoresAria, lang),
                  'lab-scores',
                )}
                <h4 className="lab-subtitle">{fill(strings.weightsTitle, lang)}</h4>
                <BarList
                  items={pair.source.map((word, j) => ({ label: barLabel(word), value: current ? round6(current.alpha[j]) : Number.NaN }))}
                  domain={[0, 1]}
                  highlight={i >= 1 ? align.best[i - 1] : undefined}
                  ariaLabel={fill(strings.weightsAria, lang)}
                  testId="lab-weights"
                />
                <p className="s2s-note">{fill(strings.toyNote, lang)}</p>
              </>
            )}

            {scenarioId === 'medium' && (
              <>
                <h4 className="lab-subtitle">{fill(strings.planeTitle, lang)}</h4>
                <PlaneChart
                  s={[params.sx, params.sy]}
                  c={[round6(toy.c[0]), round6(toy.c[1])]}
                  alpha={toy.alpha.map(round6)}
                  best={toy.best}
                  ariaLabel={planeAria}
                  testId="lab-chart"
                />
                <h4 className="lab-subtitle">{fill(strings.scoresMediumTitle, lang)}</h4>
                {scoreBars(toy.e, planeLabels, fill(strings.scoresAria, lang), 'lab-scores')}
                <h4 className="lab-subtitle">{fill(strings.weightsMediumTitle, lang)}</h4>
                <BarList
                  items={toy.alpha.map((a, j) => ({ label: barLabel(planeLabels[j]), value: round6(a) }))}
                  domain={[0, 1]}
                  highlight={toy.best}
                  ariaLabel={fill(strings.weightsAria, lang)}
                  testId="lab-weights"
                />
                <p className="s2s-note">{fill(strings.toyNoteMedium, lang)}</p>
              </>
            )}

            {scenarioId === 'hard' && hard && (
              <>
                <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
                <Plot2D
                  series={[
                    {
                      points: hard.curves.single.map((v, k) => [k + 1, round6(v)] as const),
                      className: 's2s-single',
                      label: fill(strings.seriesSingle, lang),
                    },
                    {
                      points: hard.curves.attention.map((v, k) => [k + 1, round6(v)] as const),
                      className: 's2s-attn',
                      label: fill(strings.seriesAttention, lang),
                    },
                    {
                      points: Array.from({ length: N_MAX }, (_, k) => [k + 1, 1 / 16] as const),
                      className: 's2s-chance',
                      label: fill(strings.seriesChance, lang),
                    },
                  ]}
                  xLabel={fill(strings.curveX, lang)}
                  yLabel={fill(strings.curveY, lang)}
                  cursorX={hard.n}
                  cursorAll
                  ariaLabel={fill(strings.curveAria, lang, {
                    d: hard.d,
                    n: hard.n,
                    N: N_MAX,
                    a: percent(hard.accSingle),
                    b: percent(hard.accAttention),
                    a1: percent(hard.curves.single[0]),
                    aN: percent(hard.curves.single[N_MAX - 1]),
                    bN: percent(hard.curves.attention[N_MAX - 1]),
                  })}
                  testId="lab-chart"
                />
                <h4 className="lab-subtitle">{fill(strings.stripTitle, lang)}</h4>
                <Strip
                  rows={[
                    { label: fill(strings.stripSingle, lang), ok: hard.strip.single },
                    { label: fill(strings.stripAttention, lang), ok: hard.strip.attention },
                  ]}
                  ariaLabel={fill(strings.stripAria, lang, {
                    n: hard.n,
                    a: hard.strip.single.filter(Boolean).length,
                    b: hard.strip.attention.filter(Boolean).length,
                  })}
                  testId="lab-strip"
                />
                <p className="s2s-note">{fill(strings.toyNoteHard, lang)}</p>
              </>
            )}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {scenarioId === 'easy' && (
                <>
                  <Slider
                    id="beta"
                    label={fill(strings.beta, lang)}
                    value={params.beta}
                    min={BETA_RANGE.min}
                    max={BETA_RANGE.max}
                    scale="log"
                    format={(v) => formatNumber(v, 2)}
                    onChange={(beta) => edit({ beta })}
                  />
                  <div className="s2s-field">
                    <p className="s2s-segment-label" id="s2s-pair-label">
                      {fill(strings.pairLabel, lang)}
                    </p>
                    <div className="lab-toolbar s2s-pair-buttons" role="group" aria-labelledby="s2s-pair-label">
                      <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.pair === 0} data-pair="cat" onClick={() => choosePair(0)}>
                        {fill(strings.pairCat, lang)}
                      </button>
                      <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.pair === 1} data-pair="car" onClick={() => choosePair(1)}>
                        {fill(strings.pairCar, lang)}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {scenarioId === 'medium' && (
                <>
                  <Slider
                    id="sx"
                    label={fill(strings.sx, lang)}
                    value={params.sx}
                    min={COORD_RANGE.min}
                    max={COORD_RANGE.max}
                    step={0.1}
                    format={(v) => v.toFixed(1)}
                    onChange={(sx) => edit({ sx })}
                  />
                  <Slider
                    id="sy"
                    label={fill(strings.sy, lang)}
                    value={params.sy}
                    min={COORD_RANGE.min}
                    max={COORD_RANGE.max}
                    step={0.1}
                    format={(v) => v.toFixed(1)}
                    onChange={(sy) => edit({ sy })}
                  />
                  <Slider
                    id="beta"
                    label={fill(strings.beta, lang)}
                    value={params.beta}
                    min={BETA_RANGE.min}
                    max={BETA_RANGE.max}
                    scale="log"
                    format={(v) => formatNumber(v, 2)}
                    onChange={(beta) => edit({ beta })}
                  />
                  <div className="s2s-field">
                    <p className="s2s-segment-label" id="s2s-score-label">
                      {fill(strings.scoreFunction, lang)}
                    </p>
                    <div className="lab-toolbar" role="group" aria-labelledby="s2s-score-label">
                      <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.score === 'dot'} data-score="dot" onClick={() => edit({ score: 'dot' })}>
                        {fill(strings.scoreDot, lang)}
                      </button>
                      <button
                        type="button"
                        className="lk-btn lk-btn-small"
                        aria-pressed={params.score === 'additive'}
                        data-score="additive"
                        onClick={() => edit({ score: 'additive' })}
                      >
                        {fill(strings.scoreAdditive, lang)}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {scenarioId === 'hard' && (
                <>
                  <Slider
                    id="dim"
                    label={fill(strings.dim, lang)}
                    value={params.dimExp}
                    min={DIM_EXPONENT_RANGE.min}
                    max={DIM_EXPONENT_RANGE.max}
                    step={1}
                    format={(v) => String(2 ** Math.round(v))}
                    onChange={(dimExp) => edit({ dimExp })}
                  />
                  <Slider
                    id="n"
                    label={fill(strings.length, lang)}
                    value={params.n}
                    min={LENGTH_RANGE.min}
                    max={LENGTH_RANGE.max}
                    step={1}
                    format={(v) => String(Math.round(v))}
                    onChange={(n) => edit({ n: Math.round(n) })}
                  />
                </>
              )}
            </div>

            {scenarioId === 'easy' && (
              <div data-testid="lab-status" className={`lk-badge lk-badge-${orderClass}`} role="status">
                <strong>{fill(strings.order[order], lang)}</strong>
                <span>{fill(strings.orderHint[order], lang, orderHintVars)}</span>
              </div>
            )}
            {scenarioId === 'medium' && (
              <div data-testid="lab-status" className={`lk-badge lk-badge-${weightKind === 'sharp' ? 'converged' : 'slow'}`} role="status">
                <strong>{fill(mediumStatus.label, lang)}</strong>
                <span>{fill(mediumStatus.hint, lang, { j: SUB[toy.best], a: percent(toy.maxAlpha) })}</span>
              </div>
            )}
            {scenarioId === 'hard' && hard && (
              <div
                data-testid="lab-status"
                className={`lk-badge lk-badge-${hardRegime === 'holds' ? 'converged' : hardRegime === 'degrading' ? 'slow' : 'diverged'}`}
                role="status"
              >
                <strong>{fill(strings.regime[hardRegime].label, lang)}</strong>
                <span>
                  {fill(strings.regime[hardRegime].hint, lang, {
                    n: hard.n,
                    d: hard.d,
                    a: percent(hard.accSingle),
                    b: percent(hard.accAttention),
                  })}
                </span>
              </div>
            )}

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            {scenarioId === 'easy' && (
              <Readout
                items={[
                  { label: 'i', value: `${i} / ${last}`, testId: 'readout-step' },
                  { label: 'y_i', value: targetWord, testId: 'readout-word' },
                  { label: String.raw`\arg\max_j\,\alpha_{ij}`, value: bestWord, testId: 'readout-best' },
                  { label: String.raw`\max_j\,\alpha_{ij}`, value: bestWeight === null ? dash : formatNumber(bestWeight), testId: 'readout-max' },
                  {
                    label: String.raw`\sum_j\alpha_{ij}`,
                    value: current ? formatNumber(current.alpha.reduce((a, b) => a + b, 0)) : dash,
                    testId: 'readout-sum',
                  },
                  { label: String.raw`\mathbf{c}_i`, value: current ? formatVec(current.c, 2) : dash, testId: 'readout-context' },
                ]}
              />
            )}
            {scenarioId === 'medium' && (
              <Readout
                items={[
                  { label: String.raw`\arg\max_j\,\alpha_j`, value: `h${SUB[toy.best]}`, testId: 'readout-best' },
                  { label: String.raw`\max_j\,\alpha_j`, value: formatNumber(toy.maxAlpha), testId: 'readout-max' },
                  { label: String.raw`\|\mathbf{s}\|`, value: formatNumber(Math.hypot(params.sx, params.sy)), testId: 'readout-norm' },
                  { label: String.raw`\mathbf{c}`, value: formatVec(toy.c, 2), testId: 'readout-context' },
                ]}
              />
            )}
            {scenarioId === 'hard' && hard && (
              <Readout
                items={[
                  { label: 'd', value: String(hard.d), testId: 'readout-dim' },
                  { label: 'n', value: String(hard.n), testId: 'readout-n' },
                  { label: String.raw`\text{${fill(strings.rdSingle, lang)}}`, value: `${percent(hard.accSingle)}%`, testId: 'readout-acc-single' },
                  { label: String.raw`\text{${fill(strings.rdAttention, lang)}}`, value: `${percent(hard.accAttention)}%`, testId: 'readout-acc-attention' },
                ]}
              />
            )}

            {scenarioId === 'hard' && hard && (
              <p className="s2s-note" data-testid="lab-memory-cost">
                {fill(strings.memoryCost, lang, { s: hard.storedSingle, n: hard.n, d: hard.d, a: hard.storedAttention })}
              </p>
            )}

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

            <Legend lang={lang} items={legendItems} howToRead={fill(howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
