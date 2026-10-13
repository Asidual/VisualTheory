import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Lang } from '../../i18n';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber, formatVec } from '../../components/lab-kit/format';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import type { LabProps, ScenarioId } from '../types';
import { DEFAULT_YAW, groupIds, words, type GroupId, type WordEntry } from './embeddings';
import { analyze, norm } from './model';
import { K_RANGE, LAMBDA_RANGE, PREVIEW_PARAMS, getScenario, scenarios, type EmbParams } from './scenarios';
import { fill, groupNames, strings } from './strings';
import WordMap, { groupColor, groupShape } from './WordMap';
import './word-embeddings.css';

const LAB_ID = 'word-embeddings';
const byId = new Map(words.map((w) => [w.id, w] as const));
const round2 = (v: number) => Math.round(v * 100) / 100;

/** "king − man + woman", with the coefficient λ written out when it is not 1. */
function expression(params: EmbParams, lang: Lang): string {
  const label = (id: string) => (byId.get(id) as WordEntry)[lang];
  const coefficient = params.lambda === 1 ? '' : `${formatNumber(params.lambda, 2)}·`;
  let text = label(params.a);
  if (params.b !== null) text += ` − ${coefficient}${label(params.b)}`;
  if (params.c !== null) text += ` + ${coefficient}${label(params.c)}`;
  return text;
}

/** Locale-independent alphabetical order (accents ignored), so server and browser render the same option order. */
const sortKey = (label: string) => label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const compareLabels = (x: string, y: string) => (sortKey(x) < sortKey(y) ? -1 : sortKey(x) > sortKey(y) ? 1 : 0);

interface WordSelectProps {
  lang: Lang;
  label: string;
  value: string | null;
  /** Allow "(none)". */
  optional?: boolean;
  onChange(id: string | null): void;
}

/** A native select with the words grouped by kind: fully keyboard accessible. */
function WordSelect({ lang, label, value, optional = false, onChange }: WordSelectProps) {
  const id = useId();
  const groups = useMemo(
    () =>
      groupIds.map((group) => ({
        group,
        entries: words.filter((w) => w.group === group).sort((x, y) => compareLabels(x[lang], y[lang])),
      })),
    [lang],
  );
  return (
    <div className="we-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="we-select" value={value ?? ''} onChange={(event) => onChange(event.currentTarget.value === '' ? null : event.currentTarget.value)}>
        {optional && <option value="">{fill(strings.none, lang)}</option>}
        {groups.map(({ group, entries }) => (
          <optgroup key={group} label={fill(groupNames[group], lang)}>
            {entries.map((w) => (
              <option key={w.id} value={w.id}>
                {w[lang]}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function GroupKey({ lang }: { lang: Lang }) {
  return (
    <div>
      <h4 className="lab-subtitle">{fill(strings.groupsTitle, lang)}</h4>
      <ul className="we-groups">
        {groupIds.map((group: GroupId) => (
          <li key={group}>
            <span className="we-swatch" data-shape={groupShape(group)} aria-hidden="true" style={{ background: groupColor(group) }} />
            {fill(groupNames[group], lang)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

function PreviewLab({ lang }: { lang: Lang }) {
  // Server render and first client render show the final state (lambda = 1); on mount the arrow grows from 0 to 1.
  const [lambda, setLambda] = useState<number>(PREVIEW_PARAMS.lambda);
  const touched = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const startedAt = performance.now();
    const DURATION = 1800;
    setLambda(0);
    const tick = (now: number) => {
      if (touched.current) return;
      const progress = Math.min(1, (now - startedAt) / DURATION);
      setLambda(round2(progress * progress * (3 - 2 * progress) * PREVIEW_PARAMS.lambda));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const params: EmbParams = { ...PREVIEW_PARAMS, lambda };
  const result = useMemo(() => analyze(params, words), [lambda]);
  const top = result.neighbors[0];
  const answer = top ? (byId.get(top.id) as WordEntry)[lang] : fill(strings.noCandidates, lang);

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <WordMap
        lang={lang}
        yaw={DEFAULT_YAW}
        q={result.q}
        a={params.a}
        b={params.b}
        c={params.c}
        neighborIds={result.neighbors.map((n) => n.id)}
        analogy
        showAllLabels={false}
        ariaLabel={fill(strings.mapAria, lang, { q: formatVec(result.q, 2), answer })}
        testId="lab-chart"
      />
      <Slider
        id="lambda"
        label={fill(strings.lambda, lang)}
        value={lambda}
        min={LAMBDA_RANGE.min}
        max={LAMBDA_RANGE.max}
        step={0.05}
        format={(v) => v.toFixed(2)}
        onChange={(v) => {
          touched.current = true;
          setLambda(v);
        }}
      />
      <p className="we-status" role="status" data-testid="lab-status">
        {fill(strings.previewStatus, lang, {
          lambda: lambda.toFixed(2),
          expr: expression(params, lang),
          answer,
          cos: top ? formatNumber(top.similarity, 3) : '–',
        })}
      </p>
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<EmbParams>(first.params);
  const [yaw, setYaw] = useState<number>(DEFAULT_YAW);
  const [showAll, setShowAll] = useState(false);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const checkId = useId();

  const scenario = getScenario(scenarioId);
  const result = useMemo(() => analyze(params, words), [params]);
  const label = (id: string) => (byId.get(id) as WordEntry)[lang];
  const top = result.neighbors[0];
  const last = result.neighbors[result.neighbors.length - 1];
  const answer = top ? label(top.id) : fill(strings.noCandidates, lang);

  const edit = (changes: Partial<EmbParams>) => {
    setAppliedPrompt(null);
    setParams((current) => ({ ...current, ...changes }));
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

  const status = result.isAnalogy
    ? fill(strings.statusAnalogy, lang, { expr: expression(params, lang), answer, cos: top ? formatNumber(top.similarity, 3) : '–' })
    : fill(strings.statusNeighbors, lang, { a: label(params.a), list: result.neighbors.map((n) => label(n.id)).join(', ') });

  const legendItems = [
    { swatchClass: 'we-sw-ring-start', label: fill(strings.legendStart, lang) },
    { swatchClass: 'we-sw-ring-relation', label: fill(strings.legendBC, lang) },
    { swatchClass: 'we-sw-line-relation', label: fill(strings.legendRelation, lang) },
    { swatchClass: 'lk-swatch-path', label: fill(strings.legendApplied, lang) },
    { swatchClass: 'lk-swatch-end', label: fill(strings.legendQuery, lang) },
    { swatchClass: 'we-sw-ring-near', label: fill(strings.legendNeighbor, lang) },
  ];

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-analogy={result.isAnalogy ? 'true' : 'false'} className="lab lab-full">
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        <p className="we-note">{fill(strings.toyNote, lang)}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <WordMap
              lang={lang}
              yaw={yaw}
              q={result.q}
              a={params.a}
              b={params.b}
              c={params.c}
              neighborIds={result.neighbors.map((n) => n.id)}
              analogy={result.isAnalogy}
              showAllLabels={showAll}
              ariaLabel={fill(strings.mapAria, lang, { q: formatVec(result.q, 2), answer })}
              onPick={(id) => edit({ a: id })}
              testId="lab-chart"
            />
            <GroupKey lang={lang} />

            <h4 className="lab-subtitle">{fill(strings.neighborsTitle, lang)}</h4>
            <ol className="we-ranking" data-testid="lab-neighbors">
              {result.neighbors.map((n, index) => {
                const word = byId.get(n.id) as WordEntry;
                return (
                  <li key={n.id}>
                    <span className="we-rank-n">{index + 1}</span>
                    <span className="we-swatch" data-shape={groupShape(word.group)} aria-hidden="true" style={{ background: groupColor(word.group) }} />
                    <span className="we-rank-word">
                      {word[lang]}
                      <span className="we-rank-bar" aria-hidden="true" style={{ width: `${Math.max(2, ((n.similarity + 1) / 2) * 100)}%` }} />
                    </span>
                    <span className="we-rank-cos">{formatNumber(n.similarity, 3)}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="lab-side-col">
            <p className="we-status" role="status" data-testid="lab-status">
              {status}
            </p>

            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              <Slider
                id="k"
                label={fill(strings.k, lang)}
                value={params.k}
                min={K_RANGE.min}
                max={K_RANGE.max}
                step={1}
                format={(v) => String(v)}
                onChange={(k) => edit({ k })}
              />
              {result.isAnalogy && (
                <Slider
                  id="lambda"
                  label={fill(strings.lambda, lang)}
                  value={params.lambda}
                  min={LAMBDA_RANGE.min}
                  max={LAMBDA_RANGE.max}
                  step={0.05}
                  format={(v) => v.toFixed(2)}
                  onChange={(lambda) => edit({ lambda })}
                />
              )}
              <Slider
                id="yaw"
                label={fill(strings.yaw, lang)}
                value={yaw}
                min={0}
                max={355}
                step={5}
                format={(v) => `${Math.round(v)}°`}
                onChange={setYaw}
              />
              <div className="we-selects">
                <WordSelect lang={lang} label={fill(strings.wordA, lang)} value={params.a} onChange={(a) => a !== null && edit({ a })} />
                <WordSelect lang={lang} label={fill(strings.wordB, lang)} value={params.b} optional onChange={(b) => edit({ b })} />
                <WordSelect lang={lang} label={fill(strings.wordC, lang)} value={params.c} optional onChange={(c) => edit({ c })} />
              </div>
              <label className="we-check" htmlFor={`${checkId}-exclude`}>
                <input id={`${checkId}-exclude`} type="checkbox" checked={params.excludeInputs} onChange={(event) => edit({ excludeInputs: event.currentTarget.checked })} />
                {fill(strings.excludeInputs, lang)}
              </label>
              <label className="we-check" htmlFor={`${checkId}-labels`}>
                <input id={`${checkId}-labels`} type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.currentTarget.checked)} />
                {fill(strings.showLabels, lang)}
              </label>
            </div>

            <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
            <Readout
              items={[
                { label: 'k', value: String(params.k), testId: 'readout-k' },
                { label: String.raw`\mathbf{q}`, value: formatVec(result.q, 2), testId: 'readout-q' },
                { label: String.raw`\lVert\mathbf{q}\rVert`, value: formatNumber(norm(result.q), 3), testId: 'readout-norm' },
                { label: String.raw`\hat{w}`, value: answer, testId: 'readout-top' },
                { label: String.raw`\cos\varphi`, value: top ? formatNumber(top.similarity, 3) : '–', testId: 'readout-cos' },
                { label: String.raw`\varphi`, value: top ? `${formatNumber(top.angle, 3)}°` : '–', testId: 'readout-angle' },
                { label: String.raw`w_{(k)}`, value: last ? `${label(last.id)} · ${formatNumber(last.similarity, 3)}` : '–', testId: 'readout-kth' },
              ]}
            />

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

            <Legend lang={lang} items={legendItems} howToRead={fill(strings.howToRead, lang)} />
          </div>
        </div>
      </div>
    </div>
  );
}
