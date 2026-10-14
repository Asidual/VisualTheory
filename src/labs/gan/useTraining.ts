import { useCallback, useEffect, useRef, useState } from 'react';
import { GanTrainer, type GanSettings } from './model';

/** Generator steps per animation frame at speed 1×; the frame also stops after `FRAME_BUDGET_MS`. */
export const STEPS_PER_FRAME = 4;
const FRAME_BUDGET_MS = 12;

export type Speed = 1 | 2 | 4;
export type StartMode = 'paused' | 'play' | 'final';

/**
 * Owns a GanTrainer and runs it in chunks on animation frames, so the page stays responsive. The trainer is mutable;
 * `tick` changes after every chunk and is what the charts depend on.
 */
export function useTraining(initial: GanSettings, maxSteps: number, startMode: StartMode, stepsPerFrame = STEPS_PER_FRAME) {
  const [trainer, setTrainer] = useState(() => {
    const created = new GanTrainer(initial);
    if (startMode === 'final') created.run(maxSteps);
    return created;
  });
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(startMode === 'play');
  const [speed, setSpeed] = useState<Speed>(1);
  const maxRef = useRef(maxSteps);
  maxRef.current = maxSteps;

  const redraw = useCallback(() => setTick((t) => t + 1), []);

  /** Starts a new run from step 0 with `settings` and `length` steps. */
  const restart = useCallback((settings: GanSettings, mode: StartMode, length = maxRef.current) => {
    const created = new GanTrainer(settings);
    if (mode === 'final') created.run(length);
    maxRef.current = length;
    setTrainer(created);
    setPlaying(mode === 'play');
    setTick((t) => t + 1);
  }, []);

  /** Advances by `count` generator steps at once (for the “one step” button), never past the end. */
  const advance = useCallback(
    (count: number) => {
      setPlaying(false);
      const room = maxRef.current - trainer.step;
      trainer.run(Math.max(0, Math.min(count, room)));
      setTick((t) => t + 1);
    },
    [trainer],
  );

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const perFrame = stepsPerFrame * speed;
    const loop = () => {
      const start = performance.now();
      let done = 0;
      while (done < perFrame && trainer.step < maxRef.current && !trainer.diverged) {
        trainer.train();
        done += 1;
        if (performance.now() - start > FRAME_BUDGET_MS) break;
      }
      setTick((t) => t + 1);
      if (trainer.step >= maxRef.current || trainer.diverged) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, trainer, stepsPerFrame]);

  const atEnd = trainer.step >= maxSteps || trainer.diverged;
  return { trainer, tick, playing, setPlaying, speed, setSpeed, restart, advance, redraw, atEnd };
}
