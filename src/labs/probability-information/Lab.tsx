import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import Bars from './Bars';
import Curves from './Curves';
import {
  MAX_OUTCOMES,
  MIN_OUTCOMES,
  binaryEntropy,
  contributions,
  hasImpossibleOutcome,
  metrics,
  regimeOf,
  resize,
  setProbability,
  type Regime,
  type Unit,
  type Which,
} from './model';
import { getScenario, outcomeLabels, resolveParams, scenarios, type PiParams } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'probability-information';

/** The badge colours of the lab kit, by how well the model fits. */
const badgeClass: Record<Regime, string> = {
  matched: 'converged',
  close: 'slow',
  far: 'oscillating',
  impossible: 'diverged',
};

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <Preview lang={lang} />;
}

/** The preview: the entropy of a coin as a function of its bias p, with one slider for p. */
function Preview({ lang }: { lang: Lang }) {
  const [p, setP] = useState(0.9);
  const h = binaryEntropy(p, 'bit');
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <Curves
        p={p}
        unit="bit"
        yMax={1}
        yTicks={[0, 0.5, 1]}
        xLabel={fill(strings.previewX, lang)}
        unitLabel="bit"
        annotation={`H = ${formatNumber(h, 2)}`}
        ariaLabel={fill(strings.previewAria, lang, { p: p.toFixed(2), h: formatNumber(h, 3) })}
        testId="lab-chart"
      />
      <Slider id="p" label={fill(strings.previewSlider, lang)} value={p} min={0} max={1} step={0.01} format={(v) => v.toFixed(2)} onChange={setP} />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<PiParams>(() => resolveParams(first.params));
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);

  const scenario = getScenario(scenarioId);
  const { p, q, unit, editing } = params;
  const n = p.length;
  const labels = outcomeLabels(scenarioId, n, lang);
  const m = useMemo(() => metrics(p, q, unit), [p, q, unit]);
  const parts = useMemo(() => contributions(p, q, unit), [p, q, unit]);
  const regime = regimeOf(p, q);
  const impossible = p.map((_, i) => hasImpossibleOutcome([p[i]], [q[i]]));

  /** Any manual change leaves the guided example it started from. */
  const edit = (next: Partial<PiParams>) => {
    setAppliedPrompt(null);
    setParams({ ...params, ...next });
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(resolveParams(getScenario(id).params));
  };
  const tryPrompt = (index: number) => {
    setAppliedPrompt(index);
    setParams(resolveParams(scenario.params, scenario.prompts[index].apply));
  };
  const setProb = (index: number, value: number) => edit(editing === 'p' ? { p: setProbability(p, index, value) } : { q: setProbability(q, index, value) });
  const setOutcomes = (count: number) => edit({ p: resize(p, count), q: resize(q, count) });

  const withUnit = (v: number) => (Number.isFinite(v) ? `${formatNumber(v)} ${unit}` : '∞');
  const cell = (v: number) => (Number.isFinite(v) ? formatNumber(v) : '∞');
  const list = (dist: readonly number[]) => labels.map((label, i) => `${label} ${dist[i].toFixed(3)}`).join(', ');
  const unitName = fill(unit === 'bit' ? strings.unitBit : strings.unitNat, lang);

  const regimeText = strings.regime[regime];
  const regimeHint = fill(regimeText.hint, lang, {
    kl: formatNumber(m.kl),
    unit,
    outcome: labels.filter((_, i) => impossible[i]).join(', '),
  });

  const yMax = unit === 'bit' ? 3 : 2;
  const yTicks = unit === 'bit' ? [0, 1, 2, 3] : [0, 0.5, 1, 1.5, 2];

  const legendItems = [
    { swatchClass: 'pi-swatch-p', label: fill(strings.legendP, lang) },
    { swatchClass: 'pi-swatch-q', label: fill(strings.legendQ, lang) },
    { swatchClass: 'pi-swatch-warn', label: fill(strings.legendWarn, lang) },
    ...(n === 2
      ? [
          { swatchClass: 'pi-swatch-h', label: fill(strings.legendEntropy, lang) },
          { swatchClass: 'pi-swatch-ce', label: fill(strings.legendCross, lang) },
        ]
      : []),
  ];

  const choice = (label: string, options: { value: string; text: string; pressed: boolean; onPick(): void }[]) => (
    <div className="pi-choice" role="group" aria-label={label}>
      <p className="pi-choice-label" aria-hidden="true">
        {label}
      </p>
      <div className="pi-choice-buttons">
        {options.map((option) => (
          <button key={option.value} type="button" className="lk-btn lk-btn-small" aria-pressed={option.pressed} onClick={option.onPick}>
            {option.text}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-regime={regime} data-unit={unit} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>

        <div className="lab-grid">
          <div className="lab-chart-col">
            <h4 className="lab-subtitle">{fill(strings.chartTitle, lang)}</h4>
            <Bars
              labels={labels}
              p={p}
              q={q}
              impossible={impossible}
              ariaLabel={fill(strings.barsAria, lang, { n, p: list(p), q: list(q) })}
              testId="lab-chart"
            />

            {n === 2 && (
              <>
                <h4 className="lab-subtitle">{fill(strings.curveTitle, lang)}</h4>
                <Curves
                  p={p[0]}
                  q={q[0]}
                  unit={unit}
                  yMax={yMax}
                  yTicks={yTicks}
                  xLabel={fill(strings.curveX, lang)}
                  unitLabel={unit}
                  ariaLabel={fill(strings.curveAria, lang, {
                    unit,
                    p1: p[0].toFixed(3),
                    p2: p[1].toFixed(3),
                    q1: q[0].toFixed(3),
                    q2: q[1].toFixed(3),
                    h: cell(m.entropy),
                    ce: cell(m.cross),
                  })}
                  testId="lab-curve-chart"
                />
              </>
            )}

            <h4 className="lab-subtitle">{fill(strings.tableTitle, lang)}</h4>
            <div className="lk-hscroll pi-table-wrap" tabIndex={0} role="region" aria-label={fill(strings.tableRegion, lang)}>
              <table className="pi-table" data-testid="pi-table">
                <caption>{fill(strings.tableCaption, lang, { unit })}</caption>
                <thead>
                  <tr>
                    <th scope="col">{fill(strings.colOutcome, lang)}</th>
                    <th scope="col">p</th>
                    <th scope="col">q</th>
                    <th scope="col">−p·log p</th>
                    <th scope="col">−p·log q</th>
                    <th scope="col">p·log(p/q)</th>
                  </tr>
                </thead>
                <tbody>
                  {labels.map((label, i) => (
                    <tr key={i}>
                      <th scope="row">{label}</th>
                      <td>{formatNumber(p[i])}</td>
                      <td className={impossible[i] ? 'pi-bad' : undefined}>{formatNumber(q[i])}</td>
                      <td>{cell(parts[i].entropy)}</td>
                      <td className={impossible[i] ? 'pi-bad' : undefined}>{cell(parts[i].cross)}</td>
                      <td className={impossible[i] ? 'pi-bad' : undefined}>{cell(parts[i].kl)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{fill(strings.rowTotal, lang)}</th>
                    <td>1</td>
                    <td>1</td>
                    <td>{cell(m.entropy)}</td>
                    <td className={m.cross === Infinity ? 'pi-bad' : undefined}>{cell(m.cross)}</td>
                    <td className={m.kl === Infinity ? 'pi-bad' : undefined}>{cell(m.kl)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="lab-side-col">
            <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
            <div className="lab-controls">
              {choice(fill(strings.editingLabel, lang), [
                { value: 'p', text: fill(strings.editP, lang), pressed: editing === 'p', onPick: () => edit({ editing: 'p' as Which }) },
                { value: 'q', text: fill(strings.editQ, lang), pressed: editing === 'q', onPick: () => edit({ editing: 'q' as Which }) },
              ])}
              {labels.map((label, i) => (
                <Slider
                  key={i}
                  id={`prob-${i}`}
                  label={`${editing.toUpperCase()}(${label})`}
                  value={(editing === 'p' ? p : q)[i]}
                  min={0}
                  max={1}
                  step={0.01}
                  format={(v) => v.toFixed(2)}
                  onChange={(v) => setProb(i, v)}
                />
              ))}
              <Slider
                id="outcomes"
                label={fill(strings.outcomes, lang)}
                value={n}
                min={MIN_OUTCOMES}
                max={MAX_OUTCOMES}
                step={1}
                format={(v) => String(Math.round(v))}
                onChange={(v) => setOutcomes(Math.round(v))}
              />
              {choice(fill(strings.unitLabel, lang), [
                { value: 'bit', text: fill(strings.unitBit, lang), pressed: unit === 'bit', onPick: () => edit({ unit: 'bit' as Unit }) },
                { value: 'nat', text: fill(strings.unitNat, lang), pressed: unit === 'nat', onPick: () => edit({ unit: 'nat' as Unit }) },
              ])}
            </div>

            <div data-testid="lab-status" className={`lk-badge lk-badge-${badgeClass[regime]}`} role="status">
              <strong>{fill(regimeText.label, lang)}</strong>
              <span>{regimeHint}</span>
            </div>

            <h4 className="lab-subtitle">{`${fill(strings.readoutTitle, lang)} · ${unitName}`}</h4>
            <Readout
              items={[
                { label: String.raw`H(P)`, value: withUnit(m.entropy), testId: 'readout-entropy' },
                { label: String.raw`H(P,Q)`, value: withUnit(m.cross), testId: 'readout-cross' },
                { label: String.raw`D_{\mathrm{KL}}(P\,\|\,Q)`, value: withUnit(m.kl), testId: 'readout-kl' },
                { label: String.raw`H(P)+D_{\mathrm{KL}}(P\,\|\,Q)`, value: withUnit(m.sum), testId: 'readout-sum' },
                { label: String.raw`D_{\mathrm{KL}}(Q\,\|\,P)`, value: withUnit(m.klReverse), testId: 'readout-kl-reverse' },
                { label: unit === 'bit' ? String.raw`\log_2 n` : String.raw`\ln n`, value: withUnit(m.maxEntropy), testId: 'readout-max' },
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
