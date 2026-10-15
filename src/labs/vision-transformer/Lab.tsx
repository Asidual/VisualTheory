import { useMemo, useState } from 'react';
import BarList from '../../components/lab-kit/BarList';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Heatmap from '../../components/lab-kit/Heatmap';
import Legend from '../../components/lab-kit/Legend';
import Plot2D from '../../components/lab-kit/Plot2D';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { renderTex, useTex } from '../../components/lab-kit/tex';
import type { LabProps, ScenarioId } from '../types';
import { DigitView, TokenMatrix } from './Canvases';
import { useVitData, type Sample, type VitData } from './data';
import { GRID, N_PATCH, N_TOKENS, PATCH, PATCH_SIZES, cnnParameters, formatInt, percent, ranking, type PatchSize } from './model';
import PositionMaps from './PositionMaps';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';
import {
  allTokenStats,
  centreShare,
  cutPatches,
  findSample,
  hardView,
  insideView,
  patchNearFar,
  peak,
  samplePixels,
  tokenStats,
  type VitParams,
} from './view';

const LAB_ID = 'vision-transformer';
const NO_SAMPLE_PIXELS = new Float64Array(784);

const ENTRIES_WORD: Record<LabProps['lang'], string> = { it: 'voci', en: 'entries' };

const FORMULAS: Record<ScenarioId, (lang: LabProps['lang']) => string> = {
  easy: (lang) => String.raw`n=\frac{H\,W}{P^{2}}+1\qquad\text{${ENTRIES_WORD[lang]}}=n^{2}`,
  medium: () => String.raw`\alpha_{0j}=\operatorname{softmax}_j\!\left(\frac{\mathbf{q}_0^{\top}\mathbf{k}_j}{\sqrt{d_k}}\right)`,
  hard: () => String.raw`\mathbf{x}_i^{(0)}=\mathbf{W}_E^{\top}\mathbf{t}_i+\mathbf{b}_E+\mathbf{p}_i`,
};

function LoadState({ lang, status, retry }: { lang: LabProps['lang']; status: 'loading' | 'error'; retry(): void }) {
  if (status === 'loading') {
    return (
      <div className="vt-state" role="status">
        <p>{fill(strings.loading, lang)}</p>
      </div>
    );
  }
  return (
    <div className="vt-state vt-state-error" role="alert">
      <p>{fill(strings.loadError, lang)}</p>
      <button type="button" className="lk-btn lk-btn-small" onClick={retry}>
        {fill(strings.retry, lang)}
      </button>
    </div>
  );
}

function SamplePicker({ lang, samples, value, onPick }: { lang: LabProps['lang']; samples: Sample[]; value: string; onPick(id: string): void }) {
  const group = (kind: Sample['kind'], title: string) => {
    const list = samples.filter((s) => s.kind === kind);
    if (list.length === 0) return null;
    return (
      <div className="vt-field" role="group" aria-label={title}>
        <p className="vt-field-label">{title}</p>
        <div className="vt-samples">
          {list.map((s) => (
            <button
              key={s.id}
              type="button"
              className="lk-btn lk-btn-small"
              aria-pressed={value === s.id}
              aria-label={fill(strings.sampleAria, lang, { id: s.kind === 'clean' ? s.label : `${s.label}?`, kind: kind === 'clean' ? fill(strings.cleanOne, lang) : fill(strings.ambiguousOne, lang) })}
              data-sample={s.id}
              onClick={() => onPick(s.id)}
            >
              {s.kind === 'clean' ? s.label : `${s.label}?`}
            </button>
          ))}
        </div>
      </div>
    );
  };
  return (
    <>
      {group('clean', fill(strings.cleanDigits, lang))}
      {group('ambiguous', fill(strings.ambiguousDigits, lang))}
    </>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  useTex();
  const full = mode === 'full';
  const first = getScenario(full ? (initialScenario ?? 'easy') : 'medium');
  const { state, retry } = useVitData();
  const data: VitData | null = state.status === 'ready' ? state.data : null;
  // On a failed load the error box says it all: "waiting" would promise something that is not coming.
  const failed = state.status === 'error';
  const waitingNote = failed ? null : <p className="vt-caption">{fill(strings.waiting, lang)}</p>;

  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<VitParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  // The preview shows one digit and has a single control: the digit.
  const [previewDigit, setPreviewDigit] = useState(3);

  const scenario = getScenario(scenarioId);
  const sample = data ? findSample(data, full ? params.sample : `d${previewDigit}`) : null;
  const pixels = useMemo(() => (sample ? samplePixels(sample) : NO_SAMPLE_PIXELS), [sample]);

  const edit = (changes: Partial<VitParams>) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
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

  // ---- computations ------------------------------------------------------------------------------------
  const inside = useMemo(() => (data && sample ? insideView(data, sample) : null), [data, sample]);
  const hard = useMemo(() => (data && sample ? hardView(data, sample, params) : null), [data, sample, params.shuffle, params.shuffleRun]);
  const patches = useMemo(() => (sample ? cutPatches(sample, params.patch) : []), [sample, params.patch]);

  // ---- preview -----------------------------------------------------------------------------------------
  if (!full) {
    const layer = 1;
    const head = 0;
    const row = inside?.cls[layer][head] ?? null;
    const heatMax = row ? Math.max(...row) : 1;
    const top = inside ? inside.top[0] : 0;
    const where = row ? peak(row) : null;
    return (
      <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview lab-vit">
        <style>{css}</style>
        <DigitView
          pixels={pixels}
          patch={PATCH}
          heat={row}
          heatMax={heatMax}
          selected={where ? where.patch : null}
          ariaLabel={
            inside && where
              ? fill(strings.previewAria, lang, { digit: previewDigit, top, p: percent(inside.result.probabilities[top]), patch: where.patch + 1, w: percent(where.weight) })
              : fill(failed ? strings.loadError : strings.waiting, lang)
          }
          testId="lab-chart"
        />
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}
        <Slider
          id="digit"
          label={fill(strings.digit, lang)}
          value={previewDigit}
          min={0}
          max={9}
          step={1}
          format={(v) => String(Math.round(v))}
          onChange={(v) => setPreviewDigit(Math.round(v))}
        />
        <p className="vt-caption" data-testid="lab-caption" role="status">
          {inside && where
            ? fill(strings.previewCaption, lang, { digit: previewDigit, top, p: percent(inside.result.probabilities[top]), patch: where.patch + 1, w: percent(where.weight) })
            : failed
              ? ''
              : fill(strings.waiting, lang)}
        </p>
        <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
      </div>
    );
  }

  // ---- full: shared bits ---------------------------------------------------------------------------------
  const samples = data?.samples ?? [];
  const samplePicker = (
    <SamplePicker lang={lang} samples={samples} value={params.sample} onPick={(id) => edit({ sample: id })} />
  );
  const texFormula = renderTex(FORMULAS[scenarioId](lang), { throwOnError: false });

  // ---- easy ------------------------------------------------------------------------------------------------
  const stats = tokenStats(params.patch);
  const patchIndex = params.token >= 1 ? params.token - 1 : null;
  const selectedPatchValues = patchIndex !== null && patches[patchIndex] ? patches[patchIndex] : null;
  const easyRegime = params.patch === PATCH ? 'model' : params.patch < PATCH ? 'fine' : 'coarse';

  const easyChart = (
    <>
      <h4 className="lab-subtitle">{fill(strings.easyDigitTitle, lang)}</h4>
      <div className="vt-cols">
        <div className="vt-col">
          <DigitView
            pixels={pixels}
            patch={params.patch}
            selected={patchIndex}
            onSelect={(k) => edit({ token: k + 1 })}
            ariaLabel={fill(strings.easyDigitAria, lang, { p: params.patch, n: stats.patches, token: patchIndex === null ? fill(strings.tokenCls, lang) : patchIndex + 1 })}
            testId="lab-chart"
          />
          <p className="vt-caption">{fill(strings.easyDigitCaption, lang, { p: params.patch, n: stats.patches })}</p>
        </div>
        <div className="vt-col">
          <p className="vt-field-label">{fill(patchIndex === null ? strings.patchClsTitle : strings.patchTitle, lang, { k: patchIndex === null ? 0 : patchIndex + 1 })}</p>
          {selectedPatchValues ? (
            <div className="vt-patch-box" data-testid="vt-patch">
              <Heatmap
                values={Array.from({ length: params.patch }, (_, r) => Array.from(selectedPatchValues.subarray(r * params.patch, (r + 1) * params.patch)))}
                domain={[0, 1]}
                digits={1}
                showValues={params.patch <= 4}
                maxCell={44}
                ariaLabel={fill(strings.patchAria, lang, { p: params.patch, k: (patchIndex ?? 0) + 1 })}
              />
            </div>
          ) : (
            <p className="vt-note" data-testid="vt-cls-note">
              {fill(strings.clsNote, lang)}
            </p>
          )}
        </div>
      </div>
      <h4 className="lab-subtitle">{fill(strings.easyMatrixTitle, lang)}</h4>
      <TokenMatrix
        patches={patches}
        withCls
        selected={params.token}
        onSelect={(row) => edit({ token: row })}
        ariaLabel={fill(strings.easyMatrixAria, lang, { n: stats.tokens, len: stats.patchLength })}
        testId="vt-token-matrix"
      />
      <p className="vt-caption">{fill(strings.easyMatrixCaption, lang, { n: stats.tokens, len: stats.patchLength })}</p>
      <h4 className="lab-subtitle">{fill(strings.easyCostTitle, lang)}</h4>
      <ul className="vt-list" data-testid="vt-cost">
        {allTokenStats().map((s) => (
          <li key={s.patch} data-patch-size={s.patch}>
            <span className="vt-list-name">{fill(strings.costRow, lang, { p: s.patch })}</span>
            <span className="vt-list-num">{fill(strings.costNums, lang, { n: s.tokens, e: formatInt(s.attentionEntries, lang) })}</span>
            <span className="vt-list-sub">{fill(strings.costSub, lang, { len: s.patchLength, emb: formatInt(s.embeddingParams, lang) })}</span>
          </li>
        ))}
      </ul>
    </>
  );

  const easyControls = (
    <>
      <Slider
        id="patch"
        label={fill(strings.patchSide, lang)}
        value={PATCH_SIZES.indexOf(params.patch)}
        min={0}
        max={PATCH_SIZES.length - 1}
        step={1}
        format={(v) => String(PATCH_SIZES[Math.round(v)] ?? params.patch)}
        onChange={(index) => {
          const patch: PatchSize = PATCH_SIZES[Math.round(index)] ?? params.patch;
          edit({ patch, token: Math.min(params.token, tokenStats(patch).tokens - 1) });
        }}
      />
      <Slider
        id="token"
        label={fill(strings.tokenChoice, lang)}
        value={params.token}
        min={0}
        max={stats.tokens - 1}
        step={1}
        format={(v) => (Math.round(v) === 0 ? fill(strings.tokenCls, lang) : String(Math.round(v)))}
        onChange={(v) => edit({ token: Math.round(v) })}
      />
      {samplePicker}
    </>
  );

  const easyReadout = [
    { label: String.raw`n`, value: String(stats.tokens), testId: 'readout-tokens' },
    { label: String.raw`n^{2}`, value: formatInt(stats.attentionEntries, lang), testId: 'readout-entries' },
    { label: String.raw`P^{2}`, value: String(stats.patchLength), testId: 'readout-patchlen' },
    { label: String.raw`N`, value: String(stats.patches), testId: 'readout-patches' },
  ];

  // ---- medium ------------------------------------------------------------------------------------------------
  const selectedRow = inside ? inside.cls[params.layer][params.head] : null;
  const selectedPeak = selectedRow ? peak(selectedRow) : null;
  const mediumRegime = selectedRow ? (centreShare(selectedRow) >= 0.5 ? 'sharp' : 'spread') : 'loading';
  const top = inside ? inside.top[0] : 0;

  const mediumChart = (
    <>
      <h4 className="lab-subtitle">{fill(strings.mediumProbsTitle, lang)}</h4>
      {inside ? (
        <BarList
          items={Array.from(inside.result.probabilities, (p, c) => ({ label: String(c), value: p }))}
          domain={[0, 1]}
          highlight={top}
          format={percent}
          ariaLabel={fill(strings.probsAria, lang, { top, p: percent(inside.result.probabilities[top]) })}
          testId="vt-probs"
        />
      ) : (
        waitingNote
      )}
      <h4 className="lab-subtitle">{fill(strings.mediumHeadsTitle, lang)}</h4>
      <div className="vt-heads" data-testid="vt-heads">
        {[0, 1].flatMap((layer) =>
          [0, 1].map((head) => {
            const row = inside ? inside.cls[layer][head] : null;
            const where = row ? peak(row) : null;
            return (
              <button
                key={`${layer}-${head}`}
                type="button"
                className="vt-head"
                aria-pressed={params.layer === layer && params.head === head}
                data-layer={layer + 1}
                data-head={head + 1}
                aria-label={fill(strings.headAria, lang, { layer: layer + 1, head: head + 1, patch: where ? where.patch + 1 : '–', w: where ? percent(where.weight) : '–' })}
                onClick={() => edit({ layer, head })}
              >
                <span className="vt-head-title">{fill(strings.headTitle, lang, { layer: layer + 1, head: head + 1 })}</span>
                <DigitView pixels={pixels} patch={PATCH} heat={row} heatMax={inside?.sharedMax ?? 1} selected={where ? where.patch : null} ariaLabel={fill(strings.headAria, lang, { layer: layer + 1, head: head + 1, patch: where ? where.patch + 1 : '–', w: where ? percent(where.weight) : '–' })} testId={layer === params.layer && head === params.head ? 'lab-chart' : undefined} />
              </button>
            );
          }),
        )}
      </div>
      <p className="vt-caption">{fill(strings.headsCaption, lang, { max: inside ? percent(inside.sharedMax) : '–' })}</p>
      <h4 className="lab-subtitle">{fill(strings.mediumMatrixTitle, lang, { layer: params.layer + 1, head: params.head + 1 })}</h4>
      {inside ? (
        <Heatmap
          values={Array.from({ length: N_TOKENS }, (_, i) => Array.from(inside.result.attention[params.layer][params.head].subarray(i * N_TOKENS, (i + 1) * N_TOKENS)))}
          rowLabels={['C', ...Array.from({ length: N_PATCH }, (_, k) => String(k + 1))]}
          colLabels={['C', ...Array.from({ length: N_PATCH }, (_, k) => String(k + 1))]}
          domain={[0, 0.5]}
          // 17 columns leave cells too narrow for readable numbers: the color bar and the readout carry the values.
          showValues={false}
          selected={{ row: 0 }}
          scaleLabel={fill(strings.matrixScale, lang)}
          ariaLabel={fill(strings.matrixAria, lang, { layer: params.layer + 1, head: params.head + 1 })}
          testId="vt-attention-matrix"
        />
      ) : (
        waitingNote
      )}
      <p className="vt-caption">{fill(strings.matrixCaption, lang)}</p>
    </>
  );

  const mediumControls = (
    <>
      <Slider
        id="layer"
        label={fill(strings.layer, lang)}
        value={params.layer + 1}
        min={1}
        max={2}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ layer: Math.round(v) - 1 })}
      />
      <Slider
        id="head"
        label={fill(strings.head, lang)}
        value={params.head + 1}
        min={1}
        max={2}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ head: Math.round(v) - 1 })}
      />
      {samplePicker}
    </>
  );

  const mediumReadout = [
    { label: String.raw`\text{L}\cdot\text{H}`, value: `${params.layer + 1}·${params.head + 1}`, testId: 'readout-lh' },
    {
      label: String.raw`\max_j\,\alpha_{0j}`,
      value: selectedPeak ? `${percent(selectedPeak.weight)} → ${selectedPeak.patch + 1}` : '—',
      testId: 'readout-peak',
    },
    { label: String.raw`\alpha_{\text{c}}`, value: selectedRow ? percent(centreShare(selectedRow)) : '—', testId: 'readout-centre' },
    { label: String.raw`\hat{y}`, value: inside ? `${top} (${percent(inside.result.probabilities[top])})` : '—', testId: 'readout-pred' },
  ];

  // ---- hard ------------------------------------------------------------------------------------------------
  const similarity = data?.stats.positionSimilarity.matrix ?? null;
  const patchSim = similarity ? patchNearFar(similarity, params.position) : null;
  const shownTop = hard ? ranking(hard.shown.probabilities)[0] : 0;
  const originalTop = hard ? ranking(hard.original.probabilities)[0] : 0;
  const hardRegime = !hard ? 'loading' : !params.shuffle ? 'intact' : shownTop === originalTop ? 'kept' : 'changed';
  const shuffleRun = data ? data.stats.shuffle.runs[Math.min(params.shuffleRun, data.stats.shuffle.runs.length - 1)] : null;
  const cnnParams = cnnParameters();

  const hardChart = (
    <>
      <h4 className="lab-subtitle">{fill(strings.hardPositionTitle, lang)}</h4>
      {similarity ? (
        <PositionMaps
          similarity={similarity}
          selected={params.position}
          onSelect={(k) => edit({ position: k })}
          ariaLabel={(k) => fill(strings.simAria, lang, { k: k + 1, row: Math.floor(k / GRID) + 1, col: (k % GRID) + 1 })}
          caption={(k) => fill(strings.simCaption, lang, { k: k + 1 })}
        />
      ) : (
        waitingNote
      )}
      <p className="vt-caption">{fill(strings.simsCaption, lang)}</p>
      <h4 className="lab-subtitle">{fill(strings.hardShuffleTitle, lang)}</h4>
      <div className="vt-cols">
        <div className="vt-col">
          <p className="vt-field-label">{fill(strings.original, lang)}</p>
          <DigitView pixels={pixels} patch={PATCH} small ariaLabel={fill(strings.originalAria, lang, { top: originalTop })} />
        </div>
        <div className="vt-col">
          <p className="vt-field-label">{fill(params.shuffle ? strings.shuffled : strings.notShuffled, lang)}</p>
          <DigitView
            pixels={hard ? hard.shownPixels : NO_SAMPLE_PIXELS}
            patch={PATCH}
            small
            ariaLabel={fill(strings.shuffledAria, lang, { top: shownTop })}
            testId="lab-chart"
          />
        </div>
      </div>
      {hard ? (
        <BarList
          items={Array.from(hard.shown.probabilities, (p, c) => ({ label: String(c), value: p }))}
          domain={[0, 1]}
          highlight={shownTop}
          format={percent}
          ariaLabel={fill(strings.probsAria, lang, { top: shownTop, p: percent(hard.shown.probabilities[shownTop]) })}
          testId="vt-probs"
        />
      ) : null}
      <h4 className="lab-subtitle">{fill(strings.hardCompareTitle, lang)}</h4>
      <ul className="vt-list" data-testid="vt-compare">
        <li>
          <span className="vt-list-name">{fill(strings.compareVit, lang)}</span>
          <span className="vt-list-num">{data ? `${formatInt(data.stats.parameters.total, lang)} · ${percent(data.stats.testAccuracy)}` : '—'}</span>
          <span className="vt-list-sub">{fill(strings.compareVitSub, lang)}</span>
        </li>
        <li>
          <span className="vt-list-name">{fill(strings.compareCnn, lang)}</span>
          <span className="vt-list-num">{data?.cnn ? `${formatInt(cnnParams, lang)} · ${percent(data.cnn.testAccuracy)}` : '—'}</span>
          <span className="vt-list-sub">{fill(strings.compareCnnSub, lang)}</span>
        </li>
      </ul>
      {data?.cnn && (
        <>
          <Plot2D
            series={[
              { points: data.curve.filter((r) => r.epoch >= 1).map((r) => [r.epoch, r.testAccuracy * 100] as const), className: 'vt-series-vit', label: fill(strings.curveVit, lang) },
              { points: data.cnn.curve.filter((r) => r.epoch >= 1).map((r) => [r.epoch, r.testAccuracy * 100] as const), className: 'vt-series-cnn', label: fill(strings.curveCnn, lang) },
            ]}
            xLabel={fill(strings.epoch, lang)}
            yLabel={fill(strings.accuracyPct, lang)}
            ariaLabel={fill(strings.curveAria, lang)}
            testId="vt-curve"
          />
          <p className="vt-caption">{fill(strings.curveCaption, lang)}</p>
        </>
      )}
    </>
  );

  const hardControls = (
    <>
      <Slider
        id="position"
        label={fill(strings.positionPatch, lang)}
        value={params.position + 1}
        min={1}
        max={N_PATCH}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => edit({ position: Math.round(v) - 1 })}
      />
      <label className="vt-check">
        <input type="checkbox" checked={params.shuffle} onChange={(e) => edit({ shuffle: e.currentTarget.checked })} data-testid="vt-shuffle" />
        <span>{fill(strings.shuffleToggle, lang)}</span>
      </label>
      {params.shuffle && data && (
        <div className="vt-field" role="group" aria-label={fill(strings.shuffleRun, lang)}>
          <p className="vt-field-label">{fill(strings.shuffleRun, lang)}</p>
          <div className="vt-seg">
            {data.stats.shuffle.runs.map((_, i) => (
              <button key={i} type="button" className="lk-btn lk-btn-small" aria-pressed={params.shuffleRun === i} onClick={() => edit({ shuffleRun: i })} data-run={i}>
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
      {samplePicker}
    </>
  );

  const hardReadout = [
    { label: String.raw`\hat{y}`, value: hard ? `${shownTop} (${percent(hard.shown.probabilities[shownTop])})` : '—', testId: 'readout-pred' },
    { label: String.raw`\bar{c}_{\text{near}}`, value: patchSim ? patchSim.near.toFixed(2) : '—', testId: 'readout-near' },
    { label: String.raw`\bar{c}_{\text{far}}`, value: patchSim ? patchSim.far.toFixed(2) : '—', testId: 'readout-far' },
    {
      label: String.raw`\text{acc}`,
      value: params.shuffle && shuffleRun ? percent(shuffleRun.accuracy) : data ? percent(data.stats.testAccuracy) : '—',
      testId: 'readout-accuracy',
    },
  ];

  // ---- assemble -------------------------------------------------------------------------------------------------
  const regime = failed ? 'error' : scenarioId === 'easy' ? easyRegime : scenarioId === 'medium' ? mediumRegime : hardRegime;
  const badgeClass: Record<string, string> = {
    model: 'converged',
    fine: 'slow',
    coarse: 'slow',
    sharp: 'converged',
    spread: 'slow',
    intact: 'converged',
    kept: 'slow',
    changed: 'diverged',
    loading: 'slow',
    error: 'diverged',
  };
  const regimeText = strings.regime[regime as keyof typeof strings.regime];
  const chart = scenarioId === 'easy' ? easyChart : scenarioId === 'medium' ? mediumChart : hardChart;
  const controls = scenarioId === 'easy' ? easyControls : scenarioId === 'medium' ? mediumControls : hardControls;
  const readout = scenarioId === 'easy' ? easyReadout : scenarioId === 'medium' ? mediumReadout : hardReadout;

  const legendItems =
    scenarioId === 'easy'
      ? [
          { swatchClass: 'vt-swatch-ink', label: fill(strings.legendInk, lang) },
          { swatchClass: 'vt-swatch-outline', label: fill(strings.legendSelected, lang) },
          { swatchClass: 'vt-swatch-scale', label: fill(strings.legendPatchScale, lang) },
          { swatchClass: 'vt-swatch-cls', label: fill(strings.legendCls, lang) },
        ]
      : scenarioId === 'medium'
        ? [
            { swatchClass: 'vt-swatch-scale', label: fill(strings.legendAttention, lang) },
            { swatchClass: 'vt-swatch-ink', label: fill(strings.legendInk, lang) },
            { swatchClass: 'vt-swatch-outline', label: fill(strings.legendPeak, lang) },
            { swatchClass: 'vt-swatch-bar', label: fill(strings.legendBars, lang) },
          ]
        : [
            { swatchClass: 'vt-swatch-diverging', label: fill(strings.legendSimilarity, lang) },
            { swatchClass: 'vt-swatch-bar', label: fill(strings.legendBars, lang) },
            { swatchClass: 'lk-swatch-line vt-series-vit', label: fill(strings.legendVitLine, lang) },
            { swatchClass: 'lk-swatch-dashed vt-series-cnn', label: fill(strings.legendCnnLine, lang) },
          ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} className="lab lab-full lab-vit">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="lab-formula" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: texFormula }} />
        {state.status !== 'ready' && <LoadState lang={lang} status={state.status} retry={retry} />}

        <div className="lab-grid">
          <div className="lab-chart-col">{chart}</div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">{controls}</div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass[regime]}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{fill(regimeText.hint, lang, { p: params.patch, n: stats.tokens, e: formatInt(stats.attentionEntries, lang) })}</span>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout items={readout} />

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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead[scenarioId], lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
