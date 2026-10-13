import { useRef, type KeyboardEvent } from 'react';
import { t, type Lang, type LangText } from '../../i18n';
import type { ScenarioId } from '../../labs/types';

interface Props {
  lang: Lang;
  scenarios: { id: ScenarioId; title: LangText }[];
  value: ScenarioId;
  onChange(id: ScenarioId): void;
}

/** Tab list (roving tabindex; arrow keys, Home and End move between tabs). */
export default function ScenarioPicker({ lang, scenarios, value, onChange }: Props) {
  const refs = useRef<Partial<Record<ScenarioId, HTMLButtonElement | null>>>({});

  const move = (event: KeyboardEvent, index: number) => {
    const last = scenarios.length - 1;
    const target =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? (index + 1) % scenarios.length
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? (index - 1 + scenarios.length) % scenarios.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    const next = scenarios[target].id;
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="lk-scenarios" role="tablist" aria-label={t(lang, 'lab.scenario')}>
      {scenarios.map((scenario, index) => {
        const selected = scenario.id === value;
        return (
          <button
            key={scenario.id}
            ref={(el) => {
              refs.current[scenario.id] = el;
            }}
            type="button"
            role="tab"
            id={`scenario-tab-${scenario.id}`}
            className="lk-tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            data-scenario={scenario.id}
            onClick={() => onChange(scenario.id)}
            onKeyDown={(event) => move(event, index)}
          >
            {`${t(lang, `lab.scenario.${scenario.id}`)} · ${scenario.title[lang]}`}
          </button>
        );
      })}
    </div>
  );
}
