export type SliderScale = 'linear' | 'log';

/** Resolution of the underlying `<input type="range">` (positions 0..SLIDER_STEPS). */
export const SLIDER_STEPS = 1000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Rounds to `digits` significant digits; 0 and non-finite values are returned as they are. */
export function roundSig(v: number, digits = 3): number {
  if (!Number.isFinite(v) || v === 0) return v;
  return Number(v.toPrecision(digits));
}

/** Value → slider position in [0, SLIDER_STEPS]. Out-of-range values are clamped. */
export function toPosition(value: number, min: number, max: number, scale: SliderScale = 'linear'): number {
  if (!(max > min)) return 0;
  let fraction: number;
  if (scale === 'log') {
    if (!(value > 0) || !(min > 0)) return 0;
    fraction = (Math.log(value) - Math.log(min)) / (Math.log(max) - Math.log(min));
  } else {
    fraction = (value - min) / (max - min);
  }
  if (Number.isNaN(fraction)) return 0;
  return clamp(fraction, 0, 1) * SLIDER_STEPS;
}

/** Number of decimals needed to print a step such as 0.01 or 5e-4 exactly. */
function decimalsOf(step: number): number {
  const [mantissa, exponent = '0'] = step.toExponential().split('e');
  const fractionDigits = (mantissa.split('.')[1] ?? '').length;
  return Math.max(0, fractionDigits - Number(exponent));
}

/**
 * Slider position → value. Rounds to the nearest multiple of `step` when given,
 * otherwise to 3 significant digits. The result always lies in [min, max].
 */
export function fromPosition(pos: number, min: number, max: number, scale: SliderScale = 'linear', step?: number): number {
  const fraction = clamp(pos / SLIDER_STEPS, 0, 1);
  const raw =
    scale === 'log'
      ? Math.exp(Math.log(min) + fraction * (Math.log(max) - Math.log(min)))
      : min + fraction * (max - min);
  const rounded =
    step && step > 0
      ? Number((Math.round((raw - min) / step) * step + min).toFixed(Math.min(12, decimalsOf(step))))
      : roundSig(raw, 3);
  return clamp(rounded, min, max);
}

/**
 * Next distinct value one arrow press away from `value` (`direction` ±1). The range input works on
 * integer positions, and neighbouring positions can round to the same value (coarse `step`, or three
 * significant digits on a log scale), so a plain ±1 position move can leave the value unchanged.
 * Returns `value` itself only at the end of the range.
 */
export function nextSliderValue(
  value: number,
  direction: 1 | -1,
  min: number,
  max: number,
  scale: SliderScale = 'linear',
  step?: number,
): number {
  const start = Math.round(toPosition(value, min, max, scale));
  for (let pos = start + direction; pos >= 0 && pos <= SLIDER_STEPS; pos += direction) {
    const candidate = fromPosition(pos, min, max, scale, step);
    if (direction > 0 ? candidate > value : candidate < value) return candidate;
  }
  return value;
}
