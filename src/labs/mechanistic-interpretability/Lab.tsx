import { useState } from 'react';
import Slider from '../../components/lab-kit/Slider';
import { useTex } from '../../components/lab-kit/tex';
import type { LabProps, ScenarioId } from '../types';
import ArrowPlot, { type ArrowVec } from './ArrowPlot';
import EasyView from './EasyView';
import { LAB_ID, LabFrame } from './Frame';
import HardView from './HardView';
import MediumView from './MediumView';
import { easyRun } from './model';
import { BIAS_RANGE, getScenario } from './scenarios';
import { fill, strings } from './strings';
import './mi.css';

const two = (v: number) => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2));
const FIRST_ON = [true, false, false, false, false];

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  return mode === 'full' ? <FullLab lang={lang} initialScenario={initialScenario} /> : <PreviewLab lang={lang} />;
}

/** The pentagon with feature 1 on: the number at each arrow is its output, and one slider moves the bias. */
function PreviewLab({ lang }: Pick<LabProps, 'lang'>) {
  const [bias, setBias] = useState(0);
  const run = easyRun('pentagon', FIRST_ON, 1, bias);
  const vectors: ArrowVec[] = run.W[0].map((_, i) => ({
    id: `f${i}`,
    x: run.W[0][i],
    y: run.W[1][i],
    label: `${i + 1}: ${two(run.out[i])}`,
    kind: FIRST_ON[i] ? 'active' : 'arrow',
  }));
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview">
      <ArrowPlot
        vectors={vectors}
        ariaLabel={fill(strings.previewAria, lang, { b: bias.toFixed(2), outs: run.out.map((v, i) => `${i + 1}: ${two(v)}`).join(', ') })}
        testId="lab-chart"
      />
      <Slider
        id="bias"
        label={fill(strings.previewBias, lang)}
        value={bias}
        min={BIAS_RANGE.min}
        max={BIAS_RANGE.max}
        step={BIAS_RANGE.step}
        format={(v) => v.toFixed(2)}
        onChange={setBias}
      />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

function FullLab({ lang, initialScenario }: Pick<LabProps, 'lang' | 'initialScenario'>) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>(initialScenario ?? 'easy');
  const [outcome, setOutcome] = useState('');
  const scenario = getScenario(scenarioId);
  // Each scenario is its own component (keyed), so switching resets it to the scenario's own settings
  // while the tabs above stay mounted and keep the keyboard focus.
  return (
    <LabFrame
      lang={lang}
      scenarioId={scenarioId}
      onScenario={(id) => {
        setOutcome('');
        setScenarioId(id);
      }}
      description={scenario.description}
      outcome={outcome}
    >
      {scenarioId === 'medium' ? (
        <MediumView key="medium" lang={lang} onOutcome={setOutcome} />
      ) : scenarioId === 'hard' ? (
        <HardView key="hard" lang={lang} onOutcome={setOutcome} />
      ) : (
        <EasyView key="easy" lang={lang} onOutcome={setOutcome} />
      )}
    </LabFrame>
  );
}
