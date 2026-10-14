import { useCallback, useEffect, useRef, useState } from 'react';

/** Time steps per second at speed 1: slow enough to read the hidden state of each column (the kit's stepper does 20/s). */
export const TIME_STEPS_PER_SECOND = 2;

type StepUpdate = number | ((previous: number) => number);

/**
 * Time step in [0, last] that advances by ~2 steps/s × speed while `playing`, starting from `initial`
 * (the lab starts with the whole sequence unrolled, so that the first view is complete).
 * Calls `onEnd` once the last step is reached so that the owner can flip `playing` off.
 * The returned step is always clamped to the current `last`, even if it shrinks.
 */
export function useTimeStepper(
  last: number,
  initial: number,
  opts: { playing: boolean; speed: number; onEnd(): void },
): [step: number, setStep: (update: StepUpdate) => void] {
  const [raw, setRaw] = useState(initial);
  const step = Math.min(raw, Math.max(0, last));

  const stepRef = useRef(step);
  const lastRef = useRef(last);
  const onEndRef = useRef(opts.onEnd);
  stepRef.current = step;
  lastRef.current = last;
  onEndRef.current = opts.onEnd;

  const setStep = useCallback((update: StepUpdate) => {
    const next = typeof update === 'function' ? update(stepRef.current) : update;
    stepRef.current = Math.max(0, Math.floor(next));
    setRaw(stepRef.current);
  }, []);

  const { playing, speed } = opts;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      // Cap dt so a background tab does not fast-forward the whole sequence on return.
      carry += (Math.min(now - previous, 100) / 1000) * TIME_STEPS_PER_SECOND * speed;
      previous = now;
      const advance = Math.floor(carry);
      carry -= advance;
      if (advance > 0) setStep(Math.min(stepRef.current + advance, lastRef.current));
      if (stepRef.current >= lastRef.current) {
        onEndRef.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, setStep]);

  return [step, setStep];
}
