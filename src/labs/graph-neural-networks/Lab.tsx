import { useState } from 'react';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { darkTextOn, heatColor } from '../../components/lab-kit/Heatmap';
import type { LabProps, ScenarioId } from '../types';
import { N } from './data';
import GcnPanel from './GcnPanel';
import GraphView, { type NodeVisual } from './GraphView';
import HardPanel from './HardPanel';
import PassPanel from './PassPanel';
import { MAX_ROUNDS, passState } from './passing';
import { getScenarioMeta, scenarios } from './scenarios';
import { fill, strings } from './strings';
import { css } from './styles';

const LAB_ID = 'graph-neural-networks';

/** Preview: the value 1 starts at node 0 and every round each node averages itself and its neighbors. */
function Preview({ lang }: Pick<LabProps, 'lang'>) {
  const [round, setRound] = useState(2);
  const params = { source: 0, observed: 33, agg: 'mean' as const, selfLoop: true, round };
  const state = passState(params);
  const nodes: NodeVisual[] = Array.from({ length: N }, (_, i) => {
    const color = heatColor(state.maxValue > 0 ? state.values[i] / state.maxValue : 0, [0, 1], 'sequential');
    return { fill: color, textDark: darkTextOn(color), square: i === params.source };
  });
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <style>{css}</style>
      <GraphView nodes={nodes} ariaLabel={fill(strings.previewAria, lang, { k: round, n: state.reached })} testId="lab-chart" />
      <Slider
        id="round"
        label={fill(strings.previewSlider, lang)}
        value={round}
        min={0}
        max={MAX_ROUNDS}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(v) => setRound(Math.round(v))}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(initialScenario ?? 'easy');
  if (mode === 'preview') return <Preview lang={lang} />;

  const scenario = getScenarioMeta(scenarioId);
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-scenario-id={scenarioId} className="lab lab-full">
      <style>{css}</style>
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={setScenarioId} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {scenarioId === 'easy' && <PassPanel key="easy" lang={lang} />}
        {scenarioId === 'medium' && <GcnPanel key="medium" lang={lang} />}
        {scenarioId === 'hard' && <HardPanel key="hard" lang={lang} />}
      </div>
    </div>
  );
}
