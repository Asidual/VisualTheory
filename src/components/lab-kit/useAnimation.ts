import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Non-reactive check, for one-off decisions such as "autoplay on mount". */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(QUERY).matches;
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}

/** Steps per second at speed 1. */
export const STEPS_PER_SECOND = 20;

type StepUpdate = number | ((previous: number) => number);

/**
 * Index in [0, total − 1] that advances by ~20 steps/s × speed while `playing`.
 * Calls `onEnd` once the last index is reached so the owner can flip `playing` off.
 * The returned index is always clamped to the current `total`, even if the total shrinks.
 * `initial` is the first index (default 0), e.g. the last step for a lab that opens on the finished run.
 */
export function useStepper(
  total: number,
  opts: { playing: boolean; speed: number; onEnd(): void; initial?: number },
): [step: number, setStep: (update: StepUpdate) => void] {
  const [raw, setRaw] = useState(() => Math.max(0, Math.floor(opts.initial ?? 0)));
  const last = Math.max(0, total - 1);
  const step = Math.min(raw, last);

  // The animation loop reads the latest values through refs so it does not restart on every frame.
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
      // Cap dt so a background tab does not fast-forward the whole path on return.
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
