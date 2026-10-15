import { useId } from 'react';

interface Props<V extends string> {
  group: string;
  label: string;
  value: V;
  options: { value: V; label: string }[];
  onChange(value: V): void;
}

/** A labeled segmented control (adjacent small buttons share their borders in lab.css). */
export default function Segmented<V extends string>({ group, label, value, options, onChange }: Props<V>) {
  const labelId = `${useId()}-${group}`;
  return (
    <div className="fl-group" role="group" aria-labelledby={labelId}>
      <span id={labelId} className="fl-group-label">
        {label}
      </span>
      <div className="fl-seg">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="lk-btn lk-btn-small"
            aria-pressed={value === option.value}
            data-testid={`fl-${group}-${option.value}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
