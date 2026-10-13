import type { LangText } from '../../i18n';

export type ContextId = 'capital' | 'story' | 'language';

export interface Candidate {
  token: LangText;
  /** The raw score the model gives to this token (before softmax). */
  logit: number;
  /** true when the token makes no sense as a continuation of the context. */
  junk?: boolean;
}

export interface Context {
  id: ContextId;
  /** The text the model has read so far. */
  prompt: LangText;
  /** Candidates, sorted by decreasing logit. */
  candidates: Candidate[];
}

/** One strongly peaked distribution, one flat one, one with a long tail of nonsense tokens. Logits are hand-made. */
export const contexts: Record<ContextId, Context> = {
  capital: {
    id: 'capital',
    prompt: { it: 'La capitale della Francia è', en: 'The capital of France is' },
    candidates: [
      { token: { it: 'Parigi', en: 'Paris' }, logit: 8.0 },
      { token: { it: 'la', en: 'the' }, logit: 4.5 },
      { token: { it: 'Lione', en: 'Lyon' }, logit: 4.0 },
      { token: { it: 'situata', en: 'located' }, logit: 3.8 },
      { token: { it: 'una', en: 'a' }, logit: 3.5 },
      { token: { it: 'nota', en: 'known' }, logit: 3.0 },
      { token: { it: 'Berlino', en: 'Berlin' }, logit: 2.5 },
      { token: { it: 'velocemente', en: 'quickly' }, logit: -0.5, junk: true },
      { token: { it: 'banana', en: 'banana' }, logit: -1.0, junk: true },
      { token: { it: 'viola', en: 'purple' }, logit: -2.0, junk: true },
    ],
  },
  story: {
    id: 'story',
    prompt: { it: 'C’era una volta un', en: 'Once upon a time there was a' },
    candidates: [
      { token: { it: 'piccolo', en: 'little' }, logit: 3.0 },
      { token: { it: 'giovane', en: 'young' }, logit: 2.8 },
      { token: { it: 'principe', en: 'prince' }, logit: 2.7 },
      { token: { it: 're', en: 'king' }, logit: 2.5 },
      { token: { it: 'drago', en: 'dragon' }, logit: 2.4 },
      { token: { it: 'bambino', en: 'child' }, logit: 2.3 },
      { token: { it: 'ragazzo', en: 'boy' }, logit: 2.2 },
      { token: { it: 'vecchio', en: 'old' }, logit: 2.0 },
      { token: { it: 'quindi', en: 'however' }, logit: -0.5, junk: true },
      { token: { it: 'frigorifero', en: 'refrigerator' }, logit: -1.0, junk: true },
    ],
  },
  language: {
    id: 'language',
    prompt: { it: 'Il modo migliore per imparare una lingua è', en: 'The best way to learn a language is' },
    candidates: [
      { token: { it: 'praticare', en: 'by' }, logit: 5.0 },
      { token: { it: 'usarla', en: 'to' }, logit: 4.6 },
      { token: { it: 'immergersi', en: 'through' }, logit: 3.8 },
      { token: { it: 'viola', en: 'purple' }, logit: 2.2, junk: true },
      { token: { it: 'diciassette', en: 'seventeen' }, logit: 2.0, junk: true },
      { token: { it: 'pomodoro', en: 'tomato' }, logit: 1.9, junk: true },
      { token: { it: 'giovedì', en: 'Thursday' }, logit: 1.7, junk: true },
      { token: { it: 'tuttavia', en: 'however' }, logit: 1.5, junk: true },
      { token: { it: 'silenziosamente', en: 'quietly' }, logit: 1.4, junk: true },
      { token: { it: 'banana', en: 'banana' }, logit: 1.2, junk: true },
      { token: { it: 'sotto', en: 'underneath' }, logit: 1.0, junk: true },
      { token: { it: 'oppure', en: 'whether' }, logit: 0.8, junk: true },
      { token: { it: 'razzo', en: 'rocket' }, logit: 0.5, junk: true },
    ],
  },
};

export const logitsOf = (context: Context): number[] => context.candidates.map((c) => c.logit);
export const junkOf = (context: Context): boolean[] => context.candidates.map((c) => Boolean(c.junk));
