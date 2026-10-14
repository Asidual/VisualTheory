import { useMemo, useState } from 'react';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import AttnMatrix from './AttnMatrix';
import Clocks from './Clocks';
import LineChart from './LineChart';
import {
  BASE_CHOICES,
  D_CHOICES,
  IDENTITY_ORDER,
  POSITIONS,
  ROPE_MAX,
  SENTENCE,
  SHUFFLES,
  compare,
  dotAtOffset,
  dotOfPositions,
  frequency,
  pairAt,
  pairCount,
  period,
  plainScore,
  ropePairs,
  ropeScore,
  ropeScoreAtOffset,
} from './model';
import PeHeatmap from './PeHeatmap';
import RopePlanes from './RopePlanes';
import { DEFAULTS, getScenario, scenarios, type PeParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import { useMeasuredWidth } from './useMeasuredWidth';

const LAB_ID = 'positional-encoding';
const SUBSCRIPTS = ['₁', '₂', '₃'];
const FORMULAS: Record<ScenarioId, string> = {
  // Formulas are split over lines (gathered) so that they fit a 360 px screen without a horizontal scroll.
  easy: String.raw`\begin{gathered}p_{m,2k}=\sin(m\,\omega_k)\\ p_{m,2k+1}=\cos(m\,\omega_k)\\ \omega_k=B^{-2k/d}\end{gathered}`,
  medium: '',
  hard: String.raw`\begin{gathered}s_{mn}=\tilde{\mathbf{q}}_m^{\top}\tilde{\mathbf{k}}_n\\ =\mathbf{q}^{\top}\mathbf{R}_{n-m}\,\mathbf{k}\end{gathered}`,
};
const FORMULA_NO_POSITIONS = String.raw`\begin{gathered}\mathrm{Attention}(\mathbf{P}\mathbf{X})\\ =\mathbf{P}\,\mathrm{Attention}(\mathbf{X})\end{gathered}`;
const FORMULA_POSITIONS = String.raw`\begin{gathered}\mathrm{Attention}(\mathbf{P}\mathbf{X}+\mathrm{PE})\\ \neq\mathbf{P}\,\mathrm{Attention}(\mathbf{X}+\mathrm{PE})\end{gathered}`;
const render = (tex: string) => renderTex(tex, { throwOnError: false });

/** Readout number: rounding noise such as 3e-17 is shown as 0 and the minus is a true minus sign. */
const num = (v: number, digits = 3) => formatNumber(Math.abs(v) < 1e-9 ? 0 : v, digits).replace('-', '−');
/** Two decimals for the table of outputs. */
const fx = (v: number) => {
  const s = v.toFixed(2);
  return (s === '-0.00' ? '0.00' : s).replace('-', '−');
};

/** Word labels for the current language; repeated words get a subscript (il₁, il₂) so they can be told apart. */
function wordLabels(lang: Lang): string[] {
  const words = SENTENCE.map((w) => w[lang]);
  return words.map((word, i) => {
    const same = words.filter((w) => w === word).length;
    return same === 1 ? word : word + SUBSCRIPTS[words.slice(0, i + 1).filter((w) => w === word).length - 1];
  });
}

const sameOrder = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const PREVIEW_PARAMS: PeParams = { ...DEFAULTS, dIndex: 3, pair: 3, pos: 20 };

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const full = mode === 'full';
  const firstScenario = getScenario(full ? (initialScenario ?? 'easy') : 'easy');

  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<PeParams>(full ? firstScenario.params : PREVIEW_PARAMS);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [columnRef, width] = useMeasuredWidth(240, 640, 320);

  const scenario = getScenario(scenarioId);
  const edit = (changes: Partial<PeParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...scenario.prompts[index].apply });
  };

  // ---- sinusoidal view (also the preview)
  const d = D_CHOICES[clamp(params.dIndex, 0, D_CHOICES.length - 1)];
  const base = BASE_CHOICES[clamp(params.baseIndex, 0, BASE_CHOICES.length - 1)];
  const pairs = pairCount(d);
  const pair = clamp(params.pair, 0, pairs - 1);
  const pos = clamp(params.pos, 0, POSITIONS - 1);
  const omega = frequency(pair, d, base);
  const turn = period(pair, d, base);
  const fast = turn < POSITIONS;
  const periodText = turn >= 1000 ? String(Math.round(turn)) : num(turn, 3);

  const wave = useMemo(() => {
    const sin: [number, number][] = [];
    const cos: [number, number][] = [];
    for (let m = 0; m < POSITIONS; m++) {
      const [s, c] = pairAt(m, pair, d, base);
      sin.push([m, s]);
      cos.push([m, c]);
    }
    return { sin, cos };
  }, [pair, d, base]);
  const curve = useMemo(() => Array.from({ length: POSITIONS }, (_, delta) => [delta, dotAtOffset(delta, d, base)] as [number, number]), [d, base]);
  const dotMarkers = useMemo(() => {
    const out = [];
    for (let delta = 0; delta < POSITIONS; delta += 4) out.push({ x: delta, y: dotOfPositions(pos, pos + delta, d, base), className: 'pe-dot-check', r: 4 });
    return out;
  }, [pos, d, base]);

  // ---- permutation view
  const comparison = useMemo(() => compare(params.order, params.positions), [params.order, params.positions]);
  const labels = wordLabels(lang);
  const original = sameOrder(params.order, IDENTITY_ORDER);

  // ---- RoPE view
  const m = clamp(params.m, 0, ROPE_MAX);
  const n = clamp(params.n, 0, ROPE_MAX);
  const ropeRotated = useMemo(() => ropePairs(m, n), [m, n]);
  const score = ropeScore(m, n);
  const ropeCurve = useMemo(
    () => Array.from({ length: 2 * ROPE_MAX + 1 }, (_, i) => [i - ROPE_MAX, ropeScoreAtOffset(i - ROPE_MAX)] as [number, number]),
    [],
  );
  const plain = plainScore();

  // ---- preview: just the map and one slider
  if (!full) {
    const heatmapAria = fill(strings.previewAria, lang, { d, k: pair, omega: num(omega, 3), period: periodText });
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
        <style>{css}</style>
        <div ref={columnRef}>
          <PeHeatmap
            d={d}
            base={base}
            pair={pair}
            pos={pos}
            width={width}
            pairTicks={false}
            rowsCaption={fill(strings.mapPositions, lang)}
            columnsCaption={fill(strings.mapDimensions, lang)}
            ariaLabel={heatmapAria}
            testId="lab-chart"
          />
        </div>
        <Slider
          id="pair"
          label={fill(strings.previewPair, lang)}
          value={pair}
          min={0}
          max={pairs - 1}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(k) => edit({ pair: Math.round(k) })}
        />
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  const regime =
    scenarioId === 'easy' ? (fast ? 'fast' : 'slow') : scenarioId === 'medium' ? (original ? 'original' : params.positions ? 'aware' : 'blind') : score >= 0 ? 'attract' : 'repel';

  // ---------------------------------------------------------------------------------------------------------------
  const easyCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.mapTitle, lang)}</h4>
      <PeHeatmap
        d={d}
        base={base}
        pair={pair}
        pos={pos}
        width={width}
        onPick={(pick) => edit({ pair: pick.pair, pos: pick.pos })}
        rowsCaption={fill(strings.mapPositions, lang)}
        columnsCaption={fill(strings.mapDimensions, lang)}
        ariaLabel={fill(strings.mapAria, lang, { d, m: pos, k: pair })}
        testId="lab-chart"
      />
      <h4 className="lab-subtitle">{fill(strings.clocksTitle, lang)}</h4>
      <Clocks
        d={d}
        base={base}
        pos={pos}
        pair={pair}
        width={width}
        onSelect={(k) => edit({ pair: k })}
        ariaLabel={fill(strings.clocksAria, lang, { m: pos, k: pair })}
        testId="pe-clocks"
      />
      <h4 className="lab-subtitle">{fill(strings.waveTitle, lang)}</h4>
      <LineChart
        width={width}
        series={[
          { points: wave.sin, className: 'pe-line-sin' },
          { points: wave.cos, className: 'pe-line-cos' },
        ]}
        markers={[
          { x: pos, y: pairAt(pos, pair, d, base)[0], className: 'pe-dot-sin' },
          { x: pos, y: pairAt(pos, pair, d, base)[1], className: 'pe-dot-cos' },
        ]}
        cursorX={pos}
        xDomain={[0, POSITIONS - 1]}
        yDomain={[-1, 1]}
        xTicks={[0, 16, 32, 48, 63]}
        xLabel={fill(strings.waveX, lang)}
        ariaLabel={fill(strings.waveAria, lang, {
          k: pair,
          period: periodText,
          m: pos,
          sin: num(pairAt(pos, pair, d, base)[0], 3),
          cos: num(pairAt(pos, pair, d, base)[1], 3),
        })}
        testId="pe-wave"
      />
      <h4 className="lab-subtitle">{fill(strings.dotTitle, lang)}</h4>
      <LineChart
        width={width}
        series={[{ points: curve, className: 'pe-line-main' }]}
        markers={dotMarkers}
        xDomain={[0, POSITIONS - 1]}
        yDomain={[Math.min(0, ...curve.map((p) => p[1])), d / 2]}
        xTicks={[0, 16, 32, 48, 63]}
        xLabel={fill(strings.dotX, lang)}
        ariaLabel={fill(strings.dotAria, lang, {
          zero: num(curve[0][1], 3),
          one: num(curve[1][1], 3),
          sixteen: num(curve[16][1], 3),
          m: pos,
        })}
        testId="pe-dot-chart"
      />
    </>
  );

  const mediumCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.sentenceTitle, lang)}</h4>
      <ul className="pe-chips" data-testid="pe-chips">
        {params.order.map((word, slot) => (
          <li key={slot}>
            <button
              type="button"
              className="pe-chip"
              aria-label={fill(strings.slotAria, lang, { slot, word: labels[word] })}
              onClick={() => {
                const target = slot < params.order.length - 1 ? slot + 1 : slot - 1;
                const next = [...params.order];
                [next[slot], next[target]] = [next[target], next[slot]];
                edit({ order: next });
              }}
            >
              <small aria-hidden="true">{slot}</small>
              {labels[word]}
            </button>
          </li>
        ))}
      </ul>
      <p className="lab-hint">{fill(strings.sentenceHelp, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.matrixTitle, lang)}</h4>
      <AttnMatrix
        weights={comparison.run.weights}
        labels={params.order.map((w) => labels[w])}
        width={width}
        keysCaption={fill(strings.matrixKeys, lang)}
        queriesCaption={fill(strings.matrixQueries, lang)}
        ariaLabel={fill(strings.matrixAria, lang, {
          n: params.order.length,
          sentence: params.order.map((w) => SENTENCE[w][lang]).join(' '),
          mode: fill(params.positions ? strings.modeOn : strings.modeOff, lang),
        })}
        testId="lab-chart"
      />
      <h4 className="lab-subtitle">{fill(strings.tableTitle, lang)}</h4>
      <div className="pe-table-wrap">
        <table className="pe-table" data-testid="pe-output-table">
          <caption>{fill(strings.tableCaption, lang)}</caption>
          <thead>
            <tr>
              <th scope="col">{fill(strings.tableWord, lang)}</th>
              <th scope="col">{fill(strings.tableOriginal, lang)}</th>
              <th scope="col">{fill(strings.tableCurrent, lang)}</th>
            </tr>
          </thead>
          <tbody>
            {SENTENCE.map((_, w) => {
              const changed = comparison.deltas[w] > 1e-9;
              const a = comparison.reference.byWord[w];
              const b = comparison.run.byWord[w];
              return (
                <tr key={w} className={changed ? 'pe-changed' : undefined} data-changed={changed ? 'true' : 'false'}>
                  <th scope="row">{labels[w]}</th>
                  <td className="pe-num">{`${fx(a[0])}, ${fx(a[1])}`}</td>
                  <td className="pe-num">
                    <span className="pe-mark">
                      {changed ? '≠' : '='}
                    </span>{' '}
                    {`${fx(b[0])}, ${fx(b[1])}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );

  const hardCharts = (
    <>
      <h4 className="lab-subtitle">{fill(strings.planesTitle, lang)}</h4>
      <RopePlanes
        pairs={ropeRotated}
        width={width}
        title={(k, w) => fill(strings.planeLabel, lang, { k, omega: num(w, 3) })}
        contributionLabel={fill(strings.planeContribution, lang)}
        ariaLabel={fill(strings.planesAria, lang, { score: num(score, 3) })}
        testId="lab-chart"
      />
      <h4 className="lab-subtitle">{fill(strings.scoreTitle, lang)}</h4>
      <LineChart
        width={width}
        series={[{ points: ropeCurve, className: 'pe-line-main' }]}
        markers={[{ x: m - n, y: score, className: 'pe-dot-cursor', r: 5 }]}
        cursorX={m - n}
        xDomain={[-ROPE_MAX, ROPE_MAX]}
        yDomain={[Math.min(...ropeCurve.map((p) => p[1])), Math.max(...ropeCurve.map((p) => p[1]))]}
        xTicks={[-30, -20, -10, 0, 10, 20, 30]}
        xLabel={fill(strings.scoreX, lang)}
        ariaLabel={fill(strings.scoreAria, lang, { delta: m - n, score: num(score, 3), plain: num(plain, 3) })}
        testId="pe-score-chart"
      />
    </>
  );

  // ---------------------------------------------------------------------------------------------------------------
  const easyControls = (
    <>
      <Slider
        id="pos"
        label={fill(strings.sliderPosition, lang)}
        value={pos}
        min={0}
        max={POSITIONS - 1}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ pos: Math.round(v) })}
      />
      <Slider
        id="pair"
        label={fill(strings.sliderPair, lang)}
        value={pair}
        min={0}
        max={pairs - 1}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ pair: Math.round(v) })}
      />
      <Slider
        id="size"
        label={fill(strings.sliderSize, lang)}
        value={params.dIndex}
        min={0}
        max={D_CHOICES.length - 1}
        step={1}
        format={(v) => String(D_CHOICES[Math.round(v)])}
        onChange={(v) => edit({ dIndex: Math.round(v) })}
      />
      <Slider
        id="base"
        label={fill(strings.sliderBase, lang)}
        value={params.baseIndex}
        min={0}
        max={BASE_CHOICES.length - 1}
        step={1}
        format={(v) => String(BASE_CHOICES[Math.round(v)])}
        onChange={(v) => edit({ baseIndex: Math.round(v) })}
      />
    </>
  );

  const mediumControls = (
    <>
      <div className="pe-group">
        <p className="pe-seg-label">{fill(strings.positionsGroup, lang)}</p>
        <div className="pe-seg" role="group" aria-label={fill(strings.positionsGroup, lang)}>
          <button type="button" className="lk-btn lk-btn-small" aria-pressed={!params.positions} onClick={() => edit({ positions: false })} data-testid="pe-positions-off">
            {fill(strings.positionsOff, lang)}
          </button>
          <button type="button" className="lk-btn lk-btn-small" aria-pressed={params.positions} onClick={() => edit({ positions: true })} data-testid="pe-positions-on">
            {fill(strings.positionsOn, lang)}
          </button>
        </div>
      </div>
      <div className="pe-seg">
        <button
          type="button"
          className="lk-btn lk-btn-small"
          data-testid="pe-shuffle"
          onClick={() => {
            const index = SHUFFLES.findIndex((order) => sameOrder(order, params.order));
            edit({ order: [...SHUFFLES[(index + 1) % SHUFFLES.length]] });
          }}
        >
          {fill(strings.shuffle, lang)}
        </button>
        <button type="button" className="lk-btn lk-btn-small" data-testid="pe-reset" onClick={() => edit({ order: [...IDENTITY_ORDER] })}>
          {fill(strings.reset, lang)}
        </button>
      </div>
    </>
  );

  const shift = (step: number) => edit({ m: m + step, n: n + step });
  const hardControls = (
    <>
      <Slider
        id="query"
        label={fill(strings.sliderQuery, lang)}
        value={m}
        min={0}
        max={ROPE_MAX}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ m: Math.round(v) })}
      />
      <Slider
        id="key"
        label={fill(strings.sliderKey, lang)}
        value={n}
        min={0}
        max={ROPE_MAX}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ n: Math.round(v) })}
      />
      <div className="pe-group">
        <p className="pe-seg-label">{fill(strings.shiftGroup, lang)}</p>
        <div className="pe-seg" role="group" aria-label={fill(strings.shiftGroup, lang)}>
          <button type="button" className="lk-btn lk-btn-small" disabled={m <= 0 || n <= 0} onClick={() => shift(-1)} data-testid="pe-shift-down">
            {fill(strings.shiftDown, lang)}
          </button>
          <button type="button" className="lk-btn lk-btn-small" disabled={m >= ROPE_MAX || n >= ROPE_MAX} onClick={() => shift(1)} data-testid="pe-shift-up">
            {fill(strings.shiftUp, lang)}
          </button>
        </div>
      </div>
    </>
  );

  // ---------------------------------------------------------------------------------------------------------------
  const badge =
    scenarioId === 'easy'
      ? fast
        ? { cls: 'converged', label: strings.fastLabel, hint: strings.fastHint }
        : { cls: 'slow', label: strings.slowLabel, hint: strings.slowHint }
      : scenarioId === 'medium'
        ? original
          ? { cls: 'slow', label: strings.originalLabel, hint: strings.originalHint }
          : params.positions
            ? { cls: 'converged', label: strings.awareLabel, hint: strings.awareHint }
            : { cls: 'slow', label: strings.blindLabel, hint: strings.blindHint }
        : score >= 0
          ? { cls: 'converged', label: strings.attractLabel, hint: strings.attractHint }
          : { cls: 'diverged', label: strings.repelLabel, hint: strings.repelHint };

  const twinWord = SENTENCE[0][lang];
  const readoutItems =
    scenarioId === 'easy'
      ? [
          { label: String.raw`\omega_k`, value: num(omega, 3), testId: 'readout-omega' },
          { label: String.raw`2\pi/\omega_k`, value: periodText, testId: 'readout-period' },
          { label: String.raw`(\sin,\cos)`, value: `(${num(pairAt(pos, pair, d, base)[0], 3)}, ${num(pairAt(pos, pair, d, base)[1], 3)})`, testId: 'readout-pair' },
          { label: String.raw`\mathbf{p}_m\!\cdot\!\mathbf{p}_{m+1}`, value: num(dotOfPositions(pos, pos + 1, d, base), 4), testId: 'readout-dot1' },
          { label: String.raw`\mathbf{p}_m\!\cdot\!\mathbf{p}_{m+16}`, value: num(dotOfPositions(pos, pos + 16, d, base), 4), testId: 'readout-dot16' },
        ]
      : scenarioId === 'medium'
        ? [
            { label: String.raw`\max\lVert\Delta\mathbf{o}\rVert`, value: num(comparison.maxDelta, 3), testId: 'readout-max-change' },
            {
              label: String.raw`\lVert\mathbf{o}_{\text{${twinWord}}_1}-\mathbf{o}_{\text{${twinWord}}_2}\rVert`,
              value: num(comparison.twinGap, 3),
              testId: 'readout-twin-gap',
            },
          ]
        : [
            { label: String.raw`m-n`, value: String(m - n).replace('-', '−'), testId: 'readout-offset' },
            { label: String.raw`s_{mn}`, value: num(score, 3), testId: 'readout-score' },
            { label: String.raw`\mathbf{q}^{\top}\mathbf{k}`, value: num(plain, 3), testId: 'readout-plain' },
          ];

  const legendItems =
    scenarioId === 'easy'
      ? [
          { swatchClass: 'pe-swatch-sine', label: fill(strings.legendSine, lang) },
          { swatchClass: 'pe-swatch-cosine', label: fill(strings.legendCosine, lang) },
          { swatchClass: 'pe-swatch-curve', label: fill(strings.legendCurve, lang) },
          { swatchClass: 'pe-swatch-dots', label: fill(strings.legendDots, lang) },
          { swatchClass: 'pe-swatch-low', label: fill(strings.legendLow, lang) },
          { swatchClass: 'pe-swatch-high', label: fill(strings.legendHigh, lang) },
        ]
      : scenarioId === 'medium'
        ? [
            { swatchClass: 'pe-swatch-low', label: fill(strings.legendAttnLow, lang) },
            { swatchClass: 'pe-swatch-high', label: fill(strings.legendAttnHigh, lang) },
          ]
        : [
            { swatchClass: 'pe-swatch-sine', label: fill(strings.legendQuery, lang) },
            { swatchClass: 'pe-swatch-cosine', label: fill(strings.legendKey, lang) },
            { swatchClass: 'pe-swatch-curve', label: fill(strings.legendScore, lang) },
            { swatchClass: 'pe-swatch-cursor', label: fill(strings.legendCursor, lang) },
          ];
  const howToRead = fill(scenarioId === 'easy' ? strings.howToReadEasy : scenarioId === 'medium' ? strings.howToReadMedium : strings.howToReadHard, lang);
  const formulaTex = scenarioId === 'medium' ? (params.positions ? FORMULA_POSITIONS : FORMULA_NO_POSITIONS) : FORMULAS[scenarioId];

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
        <p className="lab-formula pe-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: render(formulaTex) }} />

        <div className="lab-grid">
          <div className="lab-chart-col" ref={columnRef}>
            {scenarioId === 'easy' ? easyCharts : scenarioId === 'medium' ? mediumCharts : hardCharts}
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">{scenarioId === 'easy' ? easyControls : scenarioId === 'medium' ? mediumControls : hardControls}</div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badge.cls}`} role="status">
              <strong>{fill(badge.label, lang)}</strong>
              <span>{fill(badge.hint, lang)}</span>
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

            <Legend lang={lang} items={legendItems} howToRead={howToRead} />
          </div>
        </div>
      </div>
    </div>
  );
}
