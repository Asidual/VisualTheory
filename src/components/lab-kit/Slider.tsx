import { useId, type KeyboardEvent } from 'react';
import { SLIDER_STEPS, fromPosition, nextSliderValue, toPosition, type SliderScale } from './scale';
import { formatNumber } from './format';

interface Props {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  scale?: SliderScale;
  step?: number;
  format?: (v: number) => string;
  onChange(v: number): void;
}

/**
 * Numeric slider. The native range input always works in integer positions 0..SLIDER_STEPS;
 * `scale` and `step` only change how positions map to values. Arrow keys are handled in value space
 * so that every press reaches a new value even where neighbouring positions round to the same one.
 */
export default function Slider({ id, label, value, min, max, scale = 'linear', step, format = formatNumber, onChange }: Props) {
  const text = format(value);
  // `id` names the control inside its lab; the React id keeps the DOM id unique when preview and full lab share a page.
  const inputId = `${useId()}-${id}`;
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (direction === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const next = nextSliderValue(value, direction, min, max, scale, step);
    if (next !== value) onChange(next);
  };
  return (
    <div className="lk-slider">
      <label htmlFor={inputId} className="lk-slider-label">
        {label}
      </label>
      <output htmlFor={inputId} className="lk-slider-value" data-testid={`${id}-value`}>
        {text}
      </output>
      <input
        id={inputId}
        className="lk-slider-input"
        type="range"
        min={0}
        max={SLIDER_STEPS}
        step={1}
        value={Math.round(toPosition(value, min, max, scale))}
        aria-valuetext={text}
        onKeyDown={onKeyDown}
        onChange={(event) => onChange(fromPosition(Number(event.currentTarget.value), min, max, scale, step))}
      />
    </div>
  );
}
