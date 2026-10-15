import type { ReactNode } from 'react';
import type { Lang } from '../../i18n';
import type { EffParams } from './derive';

/** What each scenario view receives from the lab shell. */
export interface ViewProps {
  lang: Lang;
  params: EffParams;
  /** Changes some settings (and forgets the guided prompt that was applied). */
  edit(changes: Partial<EffParams>): void;
  /** The guided prompts of the scenario, already rendered. */
  prompts: ReactNode;
  /** A guided prompt asks the step-by-step demo to jump to `step`; `id` changes at every request. */
  stepRequest: { step: number; id: number };
}
