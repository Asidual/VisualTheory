interface Option<T> {
  value: T;
  label: string;
  testId?: string;
}

interface Props<T extends string | number | boolean> {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange(value: T): void;
}

/** A labelled group of toggle buttons (one pressed at a time): the lab's alternative to a select. */
export default function Choice<T extends string | number | boolean>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className="ef-choice" role="group" aria-label={label}>
      <span className="ef-choice-label" aria-hidden="true">
        {label}
      </span>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className="lk-btn lk-btn-small"
          aria-pressed={option.value === value}
          data-testid={option.testId}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
