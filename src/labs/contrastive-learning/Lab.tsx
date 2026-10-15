import { useMemo, useState } from 'react';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import Slider from '../../components/lab-kit/Slider';
import { formatNumber } from '../../components/lab-kit/format';
import { useTex } from '../../components/lab-kit/tex';
import type { LabProps, ScenarioId } from '../types';
import CircleChart, { type CircleDot, type CircleLink } from './CircleChart';
import ClipPanel from './ClipPanel';
import EasyPanel from './EasyPanel';
import SimclrPanel from './SimclrPanel';
import './contrastive.css';
import { HAND_TAU_RANGE, analyseHand, defaultHand } from './hand';
import { unit } from './math';
import { classColor } from './palette';
import { scenarios } from './scenarios';
import { fill, strings } from './strings';

const LAB_ID = 'contrastive-learning';

/** Preview: anchor 1 and its six candidates on the circle, with one slider for the temperature. */
function Preview({ lang }: Pick<LabProps, 'lang'>) {
  const [tau, setTau] = useState(0.5);
  const a = useMemo(() => analyseHand({ ...defaultHand, tau }), [tau]);
  const n = defaultHand.anchors.length;
  const dots: CircleDot[] = [
    ...defaultHand.positives.map((deg, i) => ({ at: unit(deg), color: classColor(i), kind: 'ring' as const, r: i === 0 ? 8 : 6 })),
    { at: unit(defaultHand.anchors[0]), color: classColor(0), r: 7, selected: true, label: '1' },
  ];
  const links: CircleLink[] = defaultHand.positives.slice(0, n).map((deg, j) => ({
    from: unit(defaultHand.anchors[0]),
    to: unit(deg),
    width: Math.round((1 + 7 * a.info.probs[j]) * 10) / 10,
    positive: j === 0,
  }));
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="preview" className="lab lab-preview cl-lab">
      <div className="cl-preview-chart">
        <CircleChart
          dots={dots}
          links={links}
          testId="lab-chart"
          maxSize={360}
          ariaLabel={fill(strings.previewAria, lang, {
            tau: formatNumber(tau),
            p: (a.info.probs[0] * 100).toFixed(1),
            loss: formatNumber(a.info.loss),
          })}
        />
      </div>
      <Slider id="tau" label={fill(strings.tau, lang)} value={tau} min={HAND_TAU_RANGE.min} max={HAND_TAU_RANGE.max} scale="log" onChange={setTau} />
      <p className="lab-hint">{fill(strings.previewHint, lang)}</p>
    </div>
  );
}

export default function Lab({ mode, lang, initialScenario }: LabProps) {
  // Re-render once KaTeX has loaded in the browser (see lab-kit/tex).
  useTex();
  const [scenarioId, setScenarioId] = useState<ScenarioId>(initialScenario ?? 'easy');

  if (mode === 'preview') return <Preview lang={lang} />;

  const scenario = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
  return (
    <div data-testid="lab" data-lab-id={LAB_ID} data-mode="full" data-scenario={scenario.id} className="lab lab-full cl-lab">
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={setScenarioId} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenario.id}`} className="lab-panel">
        <p className="lab-description">{scenario.description[lang]}</p>
        {scenario.id === 'easy' && <EasyPanel key="easy" lang={lang} />}
        {scenario.id === 'medium' && <SimclrPanel key="medium" lang={lang} />}
        {scenario.id === 'hard' && <ClipPanel key="hard" lang={lang} />}
      </div>
    </div>
  );
}
