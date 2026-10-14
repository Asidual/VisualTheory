import { useMemo, useState, type ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import { modelParams, share } from './count';
import Diagram from './Diagram';
import MaskMatrix from './MaskMatrix';
import {
  DEFAULT_TOKENS,
  N_BLOCKS,
  SAME,
  STREAM_KINDS,
  VOCAB,
  analyzeEdit,
  type StageKind,
  forward,
  ghostStage,
  largestComponent,
  norm,
  readoutAt,
} from './model';
import ParamPanel, { groupDigits, percentText } from './ParamPanel';
import { applyPrompt, getScenario, scenarios, type TbParams } from './scenarios';
import { editCounts, fill, stageHint, stageLongName, stageSliderName, strings } from './strings';
import { css } from './styles';
import VectorBars, { signed1 } from './VectorBars';

const LAB_ID = 'transformer-block';
const SUBSCRIPTS = ['₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];

/** Word of each position in the current language; repeated words get a subscript (il₁, il₂). */
function tokenLabels(tokens: readonly number[], lang: Lang): string[] {
  const words = tokens.map((id) => VOCAB[id][lang]);
  return words.map((word, i) => {
    const same = words.filter((w) => w === word).length;
    if (same === 1) return word;
    return word + SUBSCRIPTS[words.slice(0, i + 1).filter((w) => w === word).length - 1];
  });
}

function stageTitle(lang: Lang, kind: StageKind, block: number, masked = true): string {
  const name = stageLongName(kind, lang, masked);
  return block > 0 ? `${strings.blockWord[lang]} ${block} · ${name}` : name;
}

function stageShort(lang: Lang, kind: StageKind, block: number): string {
  const name = stageSliderName(kind, lang);
  return block > 0 ? `${strings.blockWord[lang]} ${block} · ${name}` : name;
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

// ---- Preview -----------------------------------------------------------------------------------

function PreviewLab({ lang }: { lang: Lang }) {
  // One block of the toy model and the token “gatto”: the simplest picture of the residual stream.
  const token = 1;
  const [stage, setStage] = useState(3);
  const trace = useMemo(() => forward(DEFAULT_TOKENS, { blocks: 1 }), []);
  const labels = tokenLabels(DEFAULT_TOKENS, lang);
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <Diagram
        lang={lang}
        stages={trace.stages}
        stage={stage}
        streamNorms={streamNorms(trace, token)}
        ariaLabel={fill(strings.diagramAria, lang, {
          k: stage + 1,
          n: trace.stages.length,
          name: stageTitle(lang, trace.stages[stage].kind, trace.stages[stage].block),
        })}
        groupLabel={fill(strings.diagramGroupAria, lang)}
        testId="lab-chart"
      />
      <StageBars lang={lang} trace={trace} stage={stage} token={token} label={labels[token]} />
      <Slider
        id="stage"
        label={fill(strings.stageSlider, lang)}
        value={stage}
        min={0}
        max={trace.stages.length - 1}
        step={1}
        format={(v) => stageShort(lang, trace.stages[Math.round(v)].kind, trace.stages[Math.round(v)].block)}
        onChange={(v) => setStage(Math.round(v))}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function streamNorms(trace: ReturnType<typeof forward>, token: number): (number | undefined)[] {
  return trace.stages.map((s, i) => (STREAM_KINDS.includes(s.kind) ? norm(trace.vectors[i][token]) : undefined));
}

function StageBars({
  lang,
  trace,
  stage,
  token,
  label,
}: {
  lang: Lang;
  trace: ReturnType<typeof forward>;
  stage: number;
  token: number;
  label: string;
}) {
  const s = trace.stages[stage];
  const values = trace.vectors[stage][token];
  const ghostIndex = ghostStage(trace.stages, stage);
  const isOut = s.kind === 'out';
  const name = stageTitle(lang, s.kind, s.block, trace.masked);
  const yMax = Math.ceil(largestComponent(trace) + 0.5);
  const list = isOut
    ? values.map((p, i) => `${VOCAB[i][lang]} ${Math.round(p * 100)}%`).join(', ')
    : values.map((v) => signed1(v)).join(', ');
  return (
    <VectorBars
      values={values}
      ghost={ghostIndex === null ? null : trace.vectors[ghostIndex][token]}
      mode={isOut ? 'prob' : 'signed'}
      labels={isOut ? VOCAB.map((w) => w[lang]) : undefined}
      yMax={yMax}
      caption={isOut ? fill(strings.barsAxisWord, lang) : fill(strings.barsAxisComponent, lang)}
      ariaLabel={fill(isOut ? strings.probsAria : strings.barsAria, lang, { token: label, name, values: list })}
      testId="lab-vector"
    />
  );
}

// ---- Full lab ----------------------------------------------------------------------------------

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const firstScenario = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(firstScenario.id);
  const [params, setParams] = useState<TbParams>(firstScenario.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const counting = scenarioId === 'hard';
  const trace = useMemo(() => forward(params.tokens, { masked: params.masked }), [params.tokens, params.masked]);
  const analysis = useMemo(() => analyzeEdit(params.tokens, params.masked), [params.tokens, params.masked]);
  const labels = tokenLabels(params.tokens, lang);
  const nStages = trace.stages.length;
  const stage = trace.stages[params.stage];
  const selectedLabel = labels[params.selected];

  const edit = (changes: Partial<TbParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...changes });
  };
  const goTo = (index: number) => {
    setAppliedPrompt(null);
    setParams(applyPrompt(params, { stage: Math.max(0, Math.min(nStages - 1, index)) }));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams(applyPrompt(scenario.params, scenario.prompts[index].apply));
  };
  const replaceToken = (id: number) => edit({ tokens: params.tokens.map((t, i) => (i === params.selected ? id : t)) });

  const prompts = (
    <>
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
    </>
  );

  const root = (children: ReactNode, extra: Record<string, string>) => (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" className="lab lab-full" {...extra}>
      <style>{css}</style>
      <ScenarioPicker
        lang={lang}
        scenarios={scenarios.map(({ id, title }) => ({ id, title }))}
        value={scenarioId}
        onChange={chooseScenario}
      />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {children}
      </div>
    </div>
  );

  // ---- Counting scenario ----
  if (counting) {
    const model = modelParams(params.count);
    const { block } = model;
    const row = (key: keyof typeof strings.countRows) => `\\text{${strings.countRows[key][lang]}}`;
    const statusParts = {
      mlp: percentText(share(block.mlp, block.total)),
      attn: percentText(share(block.attention, block.total)),
      ln: percentText(share(block.layerNorm, block.total)),
    };
    return root(
      <div className="lab-grid">
        <div className="lab-chart-col">
          <div data-testid="lab-status" className="lk-badge" role="status">
            <strong>{fill(strings.countTitle, lang)}</strong>
            <span>{fill(strings.countStatus, lang, statusParts)}</span>
          </div>
          <ParamPanel lang={lang} count={params.count} onChange={(count) => edit({ count })} />
        </div>
        <div className="lab-side-col">
          <h4 className="lab-subtitle">{fill(strings.countTitle, lang)}</h4>
          <Readout
            items={[
              { label: row('block'), value: groupDigits(block.total, lang), testId: 'readout-block' },
              { label: row('attention'), value: groupDigits(block.attention, lang), testId: 'readout-attn' },
              { label: row('mlp'), value: groupDigits(block.mlp, lang), testId: 'readout-mlp' },
              { label: row('norm'), value: groupDigits(block.layerNorm, lang), testId: 'readout-ln' },
              { label: row('mlpShare'), value: `${percentText(share(block.mlp, block.total))}%`, testId: 'readout-mlp-share' },
              { label: row('embedding'), value: groupDigits(model.embedding + model.positions, lang), testId: 'readout-embed' },
              {
                label: row('embedShare'),
                value: `${percentText(share(model.embedding + model.positions, model.total))}%`,
                testId: 'readout-embed-share',
              },
              { label: row('total'), value: groupDigits(model.total, lang), testId: 'readout-total' },
            ]}
          />
          {prompts}
          <Legend
            lang={lang}
            items={[
              { swatchClass: 'tb-swatch-attn-part', label: fill(strings.legendAttentionPart, lang) },
              { swatchClass: 'tb-swatch-mlp-part', label: fill(strings.legendMlpPart, lang) },
              { swatchClass: 'tb-swatch-norm-part', label: fill(strings.legendNormPart, lang) },
              { swatchClass: 'tb-swatch-blocks-part', label: fill(strings.legendBlocksPart, lang) },
              { swatchClass: 'tb-swatch-outside-part', label: fill(strings.legendOutsidePart, lang) },
            ]}
            howToRead={fill(strings.howToReadCount, lang)}
          />
        </div>
      </div>,
      { 'data-counting': 'true' },
    );
  }

  // ---- Walking through the stages (easy, medium) ----
  const token = params.selected;
  const read = readoutAt(trace, params.stage, token);
  const medium = scenarioId === 'medium';
  const attention = trace.attention[params.block - 1][params.head];
  const topKey = attention[token].indexOf(Math.max(...attention[token]));
  const status = medium
    ? {
        className:
          analysis.status === 'causal' ? 'lk-badge-converged' : analysis.status === 'leak' ? 'lk-badge-slow' : '',
        label: fill(strings.editStatus[analysis.status].label, lang),
        hint: fill(strings.editStatus[analysis.status].hint, lang, { ...editCounts(lang, analysis.identical, analysis.changed), count: analysis.changed }),
      }
    : { className: '', label: stageTitle(lang, stage.kind, stage.block, params.masked), hint: fill(stageHint(stage.kind, params.masked), lang) };

  const dash = '–';
  const items = [
    { label: String.raw`\lVert\mathbf{v}\rVert`, value: read.norm === null ? dash : formatNumber(read.norm), testId: 'readout-norm' },
    { label: String.raw`\mu(\mathbf{v})`, value: read.mean === null ? dash : formatNumber(read.mean), testId: 'readout-mean' },
    { label: String.raw`\sigma(\mathbf{v})`, value: read.std === null ? dash : formatNumber(read.std), testId: 'readout-std' },
    { label: String.raw`\lVert\mathbf{x}\rVert`, value: formatNumber(read.stream), testId: 'readout-stream' },
    { label: String.raw`\lVert F\rVert/\lVert\mathbf{x}\rVert`, value: read.added === null ? dash : formatNumber(read.added), testId: 'readout-added' },
  ];

  const legendItems = [
    { swatchClass: 'tb-swatch-stream', label: fill(strings.legendStream, lang) },
    { swatchClass: 'tb-swatch-norm', label: fill(strings.legendNorm, lang) },
    { swatchClass: 'tb-swatch-attn', label: fill(params.masked ? strings.legendAttention : strings.legendAttentionOpen, lang) },
    { swatchClass: 'tb-swatch-mlp', label: fill(strings.legendMlp, lang) },
    { swatchClass: 'tb-swatch-sum', label: fill(strings.legendSum, lang) },
    { swatchClass: 'tb-swatch-selected', label: fill(strings.legendSelected, lang) },
    { swatchClass: 'tb-swatch-bar', label: fill(strings.legendBar, lang) },
    { swatchClass: 'tb-swatch-ghost', label: fill(strings.legendGhost, lang) },
    { swatchClass: 'tb-swatch-low', label: fill(strings.legendLow, lang) },
    { swatchClass: 'tb-swatch-high', label: fill(strings.legendHigh, lang) },
    ...(params.masked ? [{ swatchClass: 'tb-swatch-masked', label: fill(strings.legendMasked, lang) }] : []),
  ];

  const matrixAria = fill(strings.matrixAria, lang, {
    n: labels.length,
    l: params.block,
    h: params.head + 1,
    token: selectedLabel,
    top: labels[topKey],
    max: attention[token][topKey].toFixed(2),
    masked: fill(params.masked ? strings.matrixMasked : strings.matrixOpen, lang),
  });

  return root(
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.tokensTitle, lang)}</h4>
        <ul className="tb-tokens" aria-label={fill(strings.tokensAria, lang)}>
          {labels.map((label, i) => {
            const diff = analysis.diffs[i];
            return (
              <li key={i} className="tb-token">
                <button
                  type="button"
                  className="tb-chip"
                  aria-pressed={i === token}
                  data-token={i}
                  onClick={() => edit({ selected: i })}
                >
                  {label}
                </button>
                {medium && (
                  <span
                    className={`tb-delta ${analysis.status === 'original' ? '' : diff < SAME ? 'tb-delta-zero' : 'tb-delta-moved'}`}
                    data-testid={`tb-delta-${i}`}
                    title={fill(strings.deltaTitle, lang)}
                  >
                    {fill(strings.deltaLabel, lang, { value: diff < SAME ? '0' : formatNumber(diff, 3) })}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        <div data-testid="lab-status" className={`lk-badge ${status.className}`} role="status">
          <strong>{status.label}</strong>
          <span>{status.hint}</span>
        </div>

        <Slider
          id="stage"
          label={fill(strings.stageSlider, lang)}
          value={params.stage}
          min={0}
          max={nStages - 1}
          step={1}
          format={(v) => stageShort(lang, trace.stages[Math.round(v)].kind, trace.stages[Math.round(v)].block)}
          onChange={(v) => goTo(Math.round(v))}
        />
        <div className="tb-controls-row">
          <button
            type="button"
            className="lk-btn"
            onClick={() => goTo(params.stage - 1)}
            disabled={params.stage === 0}
            aria-label={fill(strings.stagePrevAria, lang)}
            data-testid="tb-prev"
          >
            <span aria-hidden="true">◀</span> {fill(strings.stagePrev, lang)}
          </button>
          <button
            type="button"
            className="lk-btn"
            onClick={() => goTo(params.stage + 1)}
            disabled={params.stage === nStages - 1}
            aria-label={fill(strings.stageNextAria, lang)}
            data-testid="tb-next"
          >
            {fill(strings.stageNext, lang)} <span aria-hidden="true">▶</span>
          </button>
          <p className="tb-stage-count" data-testid="tb-stage-count">
            {fill(strings.stageCount, lang, { k: params.stage + 1, n: nStages })}
          </p>
        </div>

        <h4 className="lab-subtitle">{fill(strings.vectorTitle, lang)}</h4>
        <p className="tb-legend-text" data-testid="tb-stage-name">
          <strong>{selectedLabel}</strong> · {stageTitle(lang, stage.kind, stage.block, params.masked)}
        </p>
        <StageBars lang={lang} trace={trace} stage={params.stage} token={token} label={selectedLabel} />

        <h4 className="lab-subtitle">{fill(strings.diagramTitle, lang)}</h4>
        <Diagram
          lang={lang}
          stages={trace.stages}
          masked={params.masked}
          stage={params.stage}
          streamNorms={streamNorms(trace, token)}
          onSelect={goTo}
          ariaLabel={fill(strings.diagramAria, lang, { k: params.stage + 1, n: nStages, name: stageTitle(lang, stage.kind, stage.block, params.masked) })}
          groupLabel={fill(strings.diagramGroupAria, lang)}
          testId="lab-chart"
        />
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout items={items} />

        {medium && (
          <>
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="tb-fieldset" role="group" aria-label={fill(strings.editLabel, lang, { token: selectedLabel })}>
              <p className="tb-legend-text">{fill(strings.editLabel, lang, { token: selectedLabel })}</p>
              <ul className="tb-edit">
                {VOCAB.map((word, id) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="tb-chip"
                      aria-pressed={params.tokens[token] === id}
                      data-word={id}
                      onClick={() => replaceToken(id)}
                    >
                      {word[lang]}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="tb-controls-row">
                <button
                  type="button"
                  className="lk-btn"
                  aria-pressed={params.masked}
                  data-testid="tb-mask-toggle"
                  onClick={() => edit({ masked: !params.masked })}
                >
                  {fill(params.masked ? strings.maskOn : strings.maskOff, lang)}
                </button>
                <button
                  type="button"
                  className="lk-btn"
                  data-testid="tb-restore"
                  onClick={() => edit({ tokens: [...DEFAULT_TOKENS] })}
                  disabled={analysis.status === 'original'}
                >
                  {fill(strings.originalSentence, lang)}
                </button>
              </div>
            </div>
          </>
        )}

        <h4 className="lab-subtitle">{fill(strings.maskTitle, lang)}</h4>
        <div className="tb-controls-row">
          <div className="lab-toolbar" role="group" aria-label={strings.blockWord[lang]}>
            {Array.from({ length: N_BLOCKS }, (_, b) => (
              <button
                key={b}
                type="button"
                className="lk-btn lk-btn-small"
                aria-pressed={params.block === b + 1}
                data-block={b + 1}
                onClick={() => edit({ block: b + 1 })}
              >
                {`${strings.blockWord[lang]} ${b + 1}`}
              </button>
            ))}
          </div>
          <div className="lab-toolbar" role="group" aria-label={strings.headWord[lang]}>
            {[0, 1].map((h) => (
              <button
                key={h}
                type="button"
                className="lk-btn lk-btn-small"
                aria-pressed={params.head === h}
                data-head={h + 1}
                onClick={() => edit({ head: h })}
              >
                {`${strings.headWord[lang]} ${h + 1}`}
              </button>
            ))}
          </div>
        </div>
        <p className="tb-note-text">{fill(strings.maskCaption, lang, { l: params.block, h: params.head + 1 })}</p>
        <MaskMatrix
          weights={attention}
          labels={labels}
          selected={token}
          masked={params.masked}
          onSelect={(row) => edit({ selected: row })}
          ariaLabel={matrixAria}
          testId="lab-matrix"
        />

        {prompts}
        <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
      </div>
    </div>,
    { 'data-causal': analysis.status, 'data-stage': String(params.stage) },
  );
}
