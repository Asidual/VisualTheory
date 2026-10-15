import GuidedPrompt from '../../components/lab-kit/GuidedPrompt';
import type { Lang } from '../../i18n';
import type { GuidedPromptData } from '../types';
import { fill, strings } from './strings';

interface Props<P> {
  lang: Lang;
  prompts: readonly GuidedPromptData<P>[];
  scenarioId: string;
  applied: number | null;
  onApply(index: number): void;
}

/** The "Try this…" cards of a scenario. */
export default function Prompts<P>({ lang, prompts, scenarioId, applied, onApply }: Props<P>) {
  return (
    <>
      <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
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
    </>
  );
}
