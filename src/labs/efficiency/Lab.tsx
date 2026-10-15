import { useMemo, useState } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import Plot2D from '../../components/lab-kit/Plot2D';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import type { LabProps, ScenarioId } from '../types';
import type { EffParams } from './derive';
import EasyView from './EasyView';
import HardView from './HardView';
import { cumulativeRows } from './kv';
import MediumView from './MediumView';
import { getScenario, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'efficiency';
const PREVIEW_MAX = 32;

/** The preview: how many K/V rows a generation computes in total, with and without a cache. */
function Preview({ lang }: { lang: LabProps['lang'] }) {
  const [n, setN] = useState(16);
  const series = useMemo(
    () => [
      { points: Array.from({ length: PREVIEW_MAX }, (_, i) => [i + 1, cumulativeRows(i + 1, false)] as const), className: 'ef-line-nocache', label: fill(strings.seriesNoCache, lang) },
      { points: Array.from({ length: PREVIEW_MAX }, (_, i) => [i + 1, cumulativeRows(i + 1, true)] as const), className: 'ef-line-cache', label: fill(strings.seriesCache, lang) },
    ],
    [lang],
  );
  const without = cumulativeRows(n, false);
  const withCache = cumulativeRows(n, true);
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <Plot2D
        series={series}
        xLabel={fill(strings.previewPlotX, lang)}
        yLabel={fill(strings.previewPlotY, lang)}
        cursorX={n}
        cursorAll
        ariaLabel={fill(strings.previewAria, lang, { n, a: without, b: withCache })}
        testId="lab-chart"
      />
      <Slider
        id="tokens"
        label={fill(strings.previewSlider, lang)}
        value={n}
        min={1}
        max={PREVIEW_MAX}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => setN(Math.round(v))}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<EffParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const [stepRequest, setStepRequest] = useState({ step: 0, id: 0 });

  if (mode === 'preview') return <Preview lang={lang} />;

  const scenario = getScenario(scenarioId);

  const edit = (changes: Partial<EffParams>) => {
    setAppliedPrompt(null);
    setParams((p) => ({ ...p, ...changes }));
  };
  const chooseScenario = (id: ScenarioId) => {
    setScenarioId(id);
    setAppliedPrompt(null);
    setParams(getScenario(id).params);
    setStepRequest({ step: 0, id: 0 });
  };
  const tryPrompt = (index: number) => {
    const apply = scenario.prompts[index].apply;
    setAppliedPrompt(index);
    setParams({ ...scenario.params, ...apply });
    if (apply.step !== undefined) setStepRequest((r) => ({ step: apply.step as number, id: r.id + 1 }));
  };

  // In the medium scenario only the prompts about the technique on screen are shown.
  const visible = scenario.prompts
    .map((prompt, index) => ({ prompt, index }))
    .filter(({ prompt }) => scenario.id !== 'medium' || prompt.apply.part === params.part);
  const prompts = visible.map(({ prompt, index }) => (
    <GuidedPrompt
      key={`${scenario.id}-${index}`}
      lang={lang}
      text={prompt.text[lang]}
      explanation={prompt.explanation[lang]}
      applied={appliedPrompt === index}
      onApply={() => tryPrompt(index)}
    />
  ));

  const view = { lang, params, edit, prompts, stepRequest };
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-scenario={scenarioId} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {scenarioId === 'easy' && <EasyView {...view} />}
        {scenarioId === 'medium' && <MediumView {...view} />}
        {scenarioId === 'hard' && <HardView {...view} />}
      </div>
    </div>
  );
}
