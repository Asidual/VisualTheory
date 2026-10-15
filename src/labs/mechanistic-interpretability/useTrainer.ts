import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';

export type Speed = 1 | 2 | 4;

/** Steps (blocks of Adam updates) per second at speed 1, and the most one animation frame may compute. */
const STEPS_PER_SECOND = 20;
const MAX_STEPS_PER_FRAME = 6;
/** Time given to a run that is not drawn step by step, in each animation frame, so that the page stays responsive. */
export const FRAME_BUDGET_MS = 8;

type Mode = 'idle' | 'play' | 'silent';

export interface Trainer<S> {
  /** The model being trained (null until the first `start`, and in the server render). */
  state: S | null;
  /** Steps done so far, in [0, total]. */
  steps: number;
  total: number;
  playing: boolean;
  speed: Speed;
  atEnd: boolean;
  setSpeed(speed: Speed): void;
  /** Creates a new model and either animates its training (`animate`) or runs it to the end without drawing it. */
  start(create: () => S, animate: boolean): void;
  toggle(): void;
  stepOnce(): void;
  reset(): void;
}

/**
 * Live training in steps. The model lives in a ref (it is mutated in place by `advance`) and every change bumps a
 * counter so that the component renders again. The animation loop is capped per frame and stops at the end or on
 * unmount. A run that is not animated (the first one, or any with `prefers-reduced-motion`, also from the Play button)
 * goes to its end in frames of FRAME_BUDGET_MS and draws only the final state, so that a key press on a slider never
 * blocks the page for the whole training.
 */
export function useTrainer<S>(total: number, advance: (state: S, steps: number) => void): Trainer<S> {
  const ref = useRef<{ state: S | null; steps: number; create: (() => S) | null }>({ state: null, steps: 0, create: null });
  const [, setVersion] = useState(0);
  const [mode, setMode] = useState<Mode>('idle');
  const playing = mode === 'play';
  const [speed, setSpeed] = useState<Speed>(1);
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  const run = useCallback(
    (count: number) => {
      const r = ref.current;
      if (!r.state) return;
      const todo = Math.min(count, total - r.steps);
      if (todo <= 0) return;
      advanceRef.current(r.state, todo);
      r.steps += todo;
      setVersion((v) => v + 1);
    },
    [total],
  );

  const start = useCallback(
    (create: () => S, animate: boolean) => {
      ref.current = { state: create(), steps: 0, create };
      setMode(animate && !prefersReducedMotion() ? 'play' : 'silent');
      setVersion((v) => v + 1);
    },
    [],
  );

  // Silent run: to the end in time-budgeted frames; only the final state is drawn. It reads the model from the ref at
  // every frame, so a new `start` while it goes on simply takes over.
  useEffect(() => {
    if (mode !== 'silent') return;
    let frame = 0;
    const tick = () => {
      const r = ref.current;
      const started = performance.now();
      if (r.state) {
        while (r.steps < total && performance.now() - started < FRAME_BUDGET_MS) {
          advanceRef.current(r.state, 1);
          r.steps += 1;
        }
      }
      if (!r.state || r.steps >= total) {
        setVersion((v) => v + 1);
        setMode('idle');
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode, total]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let previous = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      // A background tab must not fast-forward the whole run when it comes back.
      carry += (Math.min(now - previous, 100) / 1000) * STEPS_PER_SECOND * speed;
      previous = now;
      const whole = Math.floor(carry);
      carry -= whole;
      run(Math.min(whole, MAX_STEPS_PER_FRAME));
      if (ref.current.steps >= total) {
        setMode('idle');
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, run, total]);

  const toggle = useCallback(() => {
    if (playing) {
      setMode('idle');
      return;
    }
    const r = ref.current;
    if (!r.create) return;
    if (r.steps >= total) ref.current = { state: r.create(), steps: 0, create: r.create };
    setMode(prefersReducedMotion() ? 'silent' : 'play');
    setVersion((v) => v + 1);
  }, [playing, total]);

  const stepOnce = useCallback(() => {
    setMode('idle');
    run(1);
  }, [run]);

  const reset = useCallback(() => {
    const r = ref.current;
    setMode('idle');
    if (!r.create) return;
    ref.current = { state: r.create(), steps: 0, create: r.create };
    setVersion((v) => v + 1);
  }, []);

  return {
    state: ref.current.state,
    steps: ref.current.steps,
    total,
    playing,
    speed,
    atEnd: ref.current.steps >= total,
    setSpeed,
    start,
    toggle,
    stepOnce,
    reset,
  };
}
