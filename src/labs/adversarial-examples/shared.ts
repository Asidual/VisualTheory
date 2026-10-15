import type { ReactNode } from 'react';
import type { Lang } from '../../i18n';
import type { MnistData } from '../mnist-live/data';
import type { AdvParams } from './params';
import type { Outcome } from './useAttacks';

/** Shown in a readout before there is anything to read. */
export const dash = '—';

/** Badge class of each outcome of an attack: green for recognized, red for fooled, amber for already wrong. */
export const BADGE: Record<Outcome, string> = { robust: 'lk-badge-converged', fooled: 'lk-badge-diverged', wrong: 'lk-badge-slow' };

export interface ViewProps {
  lang: Lang;
  data: MnistData | null;
  params: AdvParams;
  edit(changes: Partial<AdvParams>): void;
  /** The guided prompts of the scenario, already rendered. */
  prompts: ReactNode;
  /** Loading or error message, when the data is not ready. */
  loadState: ReactNode;
  /** True when loading the data failed: the status badge then says so instead of «waiting». */
  failed: boolean;
}

export interface ToyViewProps {
  lang: Lang;
  params: AdvParams;
  edit(changes: Partial<AdvParams>): void;
  prompts: ReactNode;
  /** Increases every time a guided prompt or a scenario is applied, to restart the live training even if nothing else changed. */
  runKey: number;
  /** True when the view opens because of a guided prompt: the training then starts by itself. */
  autoStart: boolean;
}
