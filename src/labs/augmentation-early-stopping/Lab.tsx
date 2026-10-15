import { useMemo, useState } from 'react';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import type { Lang } from '../../i18n';
import type { LabProps, ScenarioId } from '../types';
import AugPanel from './AugPanel';
import CurvesChart from './CurvesChart';
import EarlyPanel from './EarlyPanel';
import { RANGES, getScenario, scenarios, type LabParams } from './scenarios';
import { fill, strings } from './strings';
import { earlyResult } from './view';
import './aug.css';

const LAB_ID = 'augmentation-early-stopping';

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

/** One slider (the patience) and the validation curve of the medium scenario, finished: best epoch, stop, patience window. */
function PreviewLab({ lang }: { lang: Lang }) {
  const [patience, setPatience] = useState(20);
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(320, 220, 448);
  const scenario = getScenario('medium');
  const { run, tracking } = useMemo(() => earlyResult(scenario.data, { ...scenario.params, patience }), [scenario, patience]);
  const aria = fill(tracking.stopped ? strings.lossAriaStopped : strings.lossAriaNotStopped, lang, { stop: tracking.stopEpoch, best: tracking.bestEpoch });

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <div ref={ref} className="aes-chart-box">
        <CurvesChart lang={lang} width={width} run={run} epoch={tracking.stopEpoch} now={tracking} final={tracking} ariaLabel={aria} testId="lab-chart" />
      </div>
      <p className="aes-summary" aria-live="polite" data-testid="preview-summary">
        {fill(tracking.stopped ? strings.previewSummary : strings.previewSummaryNone, lang, { best: tracking.bestEpoch, stop: tracking.stopEpoch })}
      </p>
      <Slider
        id="patience"
        label={fill(strings.previewPatience, lang)}
        value={patience}
        min={RANGES.patience.min}
        max={RANGES.patience.max}
        step={RANGES.patience.step}
        format={(v) => String(v)}
        onChange={setPatience}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function FullLab({ lang, initialScenario }: { lang: Lang; initialScenario?: ScenarioId }) {
  const first = getScenario(initialScenario ?? 'easy');
  const [scenarioId, setScenarioId] = useState<ScenarioId>(first.id);
  const [params, setParams] = useState<LabParams>(first.params);
  const [appliedPrompt, setAppliedPrompt] = useState<number | null>(null);
  const scenario = getScenario(scenarioId);

  const edit = (changes: Partial<LabParams>) => {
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

  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-view={scenario.view} className="lab lab-full">
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={chooseScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {scenario.view === 'aug' ? (
          <AugPanel key={scenario.id} lang={lang} params={params} prompts={scenario.prompts} appliedPrompt={appliedPrompt} onEdit={edit} onTry={tryPrompt} />
        ) : (
          <EarlyPanel
            key={scenario.id}
            lang={lang}
            data={scenario.data}
            params={params}
            prompts={scenario.prompts}
            appliedPrompt={appliedPrompt}
            onEdit={edit}
            onTry={tryPrompt}
          />
        )}
      </div>
    </div>
  );
}
