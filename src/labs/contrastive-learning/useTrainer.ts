import { useCallback, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../components/lab-kit/useAnimation';

/** Time given to the training in each animation frame, so that the page stays responsive. */
export const FRAME_BUDGET_MS = 10;

export type Speed = 1 | 2 | 4;

/** Training steps per frame at the three speeds (a frame also stops when its time budget runs out). */
export const STEPS_PER_FRAME: Record<Speed, number> = { 1: 1, 2: 2, 4: 4 };

interface Options {
  total: number;
  speed: Speed;
}

/**
 * Owns a trainer (any object with a `steps` counter) and drives it with requestAnimationFrame. Each frame runs at most
 * STEPS_PER_FRAME[speed] steps and stops after FRAME_BUDGET_MS. With `prefers-reduced-motion` the run goes straight to
 * its end (still in frames of FRAME_BUDGET_MS, without drawing the intermediate states). `advance` is read through a ref,
 * so the sliders can change the parameters of the run while it is going on.
 */
export function useTrainer<T extends { steps: number }>(create: () => T, advance: (trainer: T) => void, { total, speed }: Options) {
  const reduced = usePrefersReducedMotion();
  const [trainer, setTrainer] = useState<T>(create);
  const [playing, setPlaying] = useState(false);
  const [, setTick] = useState(0);
  const advanceRef = useRef(advance);
  advanceRef.current = advance;

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let cancelled = false;
    const loop = () => {
      if (cancelled) return;
      const started = performance.now();
      let budget = reduced ? Infinity : STEPS_PER_FRAME[speed];
      while (budget-- > 0 && trainer.steps < total && performance.now() - started < FRAME_BUDGET_MS) advanceRef.current(trainer);
      const done = trainer.steps >= total;
      if (!reduced || done) setTick((k) => k + 1);
      if (done) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [playing, trainer, speed, reduced, total]);

  /** One manual step. */
  const stepOnce = useCallback(() => {
    if (trainer.steps >= total) return;
    advanceRef.current(trainer);
    setTick((k) => k + 1);
  }, [trainer, total]);

  /** Starts again from the untrained encoder; `autoplay` begins to run at once. */
  const restart = useCallback(
    (autoplay: boolean) => {
      setTrainer(create());
      setPlaying(autoplay);
    },
    [create],
  );

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (trainer.steps >= total) {
      setTrainer(create());
    }
    setPlaying(true);
  }, [playing, trainer, total, create]);

  return { trainer, playing, setPlaying, stepOnce, restart, togglePlay, atEnd: trainer.steps >= total };
}
