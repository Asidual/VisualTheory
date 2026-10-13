import type { Lang, LangText } from '../i18n';

export type ScenarioId = 'easy' | 'medium' | 'hard';
export const scenarioIds: readonly ScenarioId[] = ['easy', 'medium', 'hard'];

export type LabMode = 'preview' | 'full';

export interface LabProps {
  mode: LabMode;
  lang: Lang;
  initialScenario?: ScenarioId;
}

/** A "Try this…" card: `apply` is merged over the scenario params when the learner clicks "Try it". */
export interface GuidedPromptData<P> {
  text: LangText;
  apply: Partial<P>;
  explanation: LangText;
}

export interface ScenarioData<P, Q extends GuidedPromptData<P> = GuidedPromptData<P>> {
  id: ScenarioId;
  title: LangText;
  description: LangText;
  params: P;
  prompts: Q[];
}
