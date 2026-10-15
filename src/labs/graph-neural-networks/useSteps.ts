import { useCallback, useEffect, useRef, useState } from 'react';

type StepUpdate = number | ((previous: number) => number);

/**
 * Step in [0, last] that advances by `rate` × `speed` steps per second while `playing`, starting from `initial`.
 * Calls `onEnd` once the last step is reached so that the owner can flip `playing` off. The returned step is clamped
 * to the current `last`. The work per animation frame is only a state update: the heavy computations are memoized.
 */
export function useSteps(
  last: number,
  initial: number,
  rate: number,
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
      // Cap dt so a background tab does not fast-forward the whole run on return.
      carry += (Math.min(now - previous, 100) / 1000) * rate * speed;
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
  }, [playing, speed, rate, setStep]);

  return [step, setStep];
}
