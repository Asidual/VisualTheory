import type { ReactNode } from 'react';
import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import ScenarioPicker from '../../components/lab-kit/ScenarioPicker';
import type { Lang, LangText } from '../../i18n';
import type { GuidedPromptData, ScenarioId } from '../types';
import { scenarios } from './scenarios';

export const LAB_ID = 'mechanistic-interpretability';

export interface ViewProps {
  lang: Lang;
  /** Reports the state of the scenario (written to data-outcome of the lab root). */
  onOutcome(outcome: string): void;
}

interface FrameProps {
  lang: Lang;
  scenarioId: ScenarioId;
  onScenario(id: ScenarioId): void;
  description: LangText;
  outcome: string;
  children: ReactNode;
}

/** Root element, scenario tabs and description shared by the three scenarios. */
export function LabFrame({ lang, scenarioId, onScenario, description, outcome, children }: FrameProps) {
  return (
    <div
      data-testid="lab"
      data-lab-id={LAB_ID}
      data-mode="full"
      data-scenario={scenarioId}
      data-outcome={outcome}
      className="lab lab-full"
    >
      <ScenarioPicker lang={lang} scenarios={scenarios.map(({ id, title }) => ({ id, title }))} value={scenarioId} onChange={onScenario} />
      <div role="tabpanel" aria-labelledby={`scenario-tab-${scenarioId}`} className="lab-panel">
        <p className="lab-description">{description[lang]}</p>
        {children}
      </div>
    </div>
  );
}

interface PromptsProps<P> {
  lang: Lang;
  prompts: readonly GuidedPromptData<P>[];
  applied: number | null;
  onApply(index: number): void;
  scenarioId: ScenarioId;
}

export function Prompts<P>({ lang, prompts, applied, onApply, scenarioId }: PromptsProps<P>) {
  return (
    <div className="lab-prompts">
      {prompts.map((prompt, index) => (
        <GuidedPrompt
          key={`${scenarioId}-${index}`}
          lang={lang}
          text={prompt.text[lang]}
          explanation={prompt.explanation[lang]}
          applied={applied === index}
          onApply={() => onApply(index)}
        />
      ))}
    </div>
  );
}
