import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

type StepUpdate = number | ((previous: number) => number);

/**
 * Index in [0, last] that advances by `rate * speed` steps per second while `playing`. The cell needs about one second
 * per step to be readable, far slower than the kit's `useStepper`, which is made for 20 steps per second.
 * Calls `onEnd` when the last index is reached so the owner can switch `playing` off.
 */
export function useTicker(
  last: number,
  opts: { playing: boolean; speed: number; rate: number; onEnd(): void },
): [step: number, setStep: (update: StepUpdate) => void] {
  const [raw, setRaw] = useState(0);
  const step = Math.min(raw, last);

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

  const { playing, speed, rate } = opts;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (stepRef.current >= lastRef.current) {
        onEndRef.current();
        return;
      }
      setStep(stepRef.current + 1);
      if (stepRef.current >= lastRef.current) onEndRef.current();
    }, 1000 / (rate * speed));
    return () => window.clearInterval(id);
  }, [playing, speed, rate, setStep]);

  return [step, setStep];
}

/** Width of an element, kept up to date, clamped to [min, max]. Before the first measurement it is `max`. */
export function useBoxWidth(ref: RefObject<HTMLElement | null>, min: number, max: number): number {
  const [width, setWidth] = useState(max);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.round(Math.min(max, Math.max(min, entry.contentRect.width))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, min, max]);
  return width;
}
