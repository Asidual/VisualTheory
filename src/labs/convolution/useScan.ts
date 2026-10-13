import { useCallback, useEffect, useRef, useState } from 'react';
import { STEPS_PER_SECOND } from '../../components/lab-kit/useAnimation';

type StepUpdate = number | ((previous: number) => number);

/**
 * Like the kit's `useStepper`, but the scan can start at any index (`initial`), so the server-rendered
 * markup already shows the window where the scenario wants it and hydration finds no difference.
 * The index advances by ~20 steps/s x speed while `playing` and is always clamped to [0, total - 1].
 */
export function useScan(
  total: number,
  initial: number,
  opts: { playing: boolean; speed: number; onEnd(): void },
): [step: number, setStep: (update: StepUpdate) => void] {
  const last = Math.max(0, total - 1);
  const [raw, setRaw] = useState(initial);
  const step = Math.min(raw, last);

  const stepRef = useRef(step);
  const lastRef = useRef(last);
  const onEndRef = useRef(opts.onEnd);
  stepRef.current = step;
  lastRef.current = last;
  onEndRef.current = opts.onEnd;

  const setStep = useCallback((update: StepUpdate) => {
    const next = typeof update === 'function' ? update(stepRef.current) : update;
    stepRef.current = Math.min(lastRef.current, Math.max(0, Math.floor(next)));
    setRaw(stepRef.current);
  }, []);

  const { playing, speed } = opts;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      // Cap dt so that a background tab does not fast-forward the whole scan on return.
      carry += (Math.min(now - previous, 100) / 1000) * STEPS_PER_SECOND * speed;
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
