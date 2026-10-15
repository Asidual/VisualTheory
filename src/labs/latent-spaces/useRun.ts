import { useEffect, useRef, useState } from 'react';
import type { LatentJob } from './model';

/** Time given to the computation in each animation frame, so that the page stays responsive. */
export const FRAME_BUDGET_MS = 10;
/** t-SNE iterations per frame at the three speeds (a frame also stops when its time budget runs out). */
export const ITERATIONS_PER_FRAME = { 1: 2, 2: 5, 4: 12 } as const;
export type Speed = 1 | 2 | 4;

interface FrameOptions {
  /** Whether t-SNE has to run at all (the PCA part always does). */
  wantTsne: boolean;
  playing: boolean;
  speed: Speed;
  reducedMotion: boolean;
}

interface Options extends FrameOptions {
  /** Changes whenever the job was restarted from outside (perplexity, Reset), to restart the loop. */
  runId: number;
  /** Called once when t-SNE reaches its last iteration. */
  onEnd(): void;
}

export interface FrameResult {
  /** Another frame is needed. */
  next: boolean;
  /** The component should re-render now (with reduced motion, only when the run is over). */
  publish: boolean;
  /** t-SNE reached its last iteration in this frame. */
  ended: boolean;
}

/** One animation frame of work on a job, and what the driver should do next. A pure function of the job and the options (tested). */
export function runFrame(job: LatentJob, { wantTsne, playing, speed, reducedMotion }: FrameOptions, budgetMs: number = FRAME_BUDGET_MS): FrameResult {
  if (job.basePending) {
    job.advanceBase(budgetMs);
    return { next: true, publish: true, ended: false };
  }
  if (!wantTsne || job.phase === 'done') return { next: false, publish: true, ended: false };
  if (reducedMotion) {
    const done = job.advance(budgetMs);
    return { next: !done, publish: done, ended: done };
  }
  if (!playing) return { next: false, publish: true, ended: false };
  const done = job.advance(budgetMs, ITERATIONS_PER_FRAME[speed]);
  return { next: !done, publish: true, ended: done };
}

/**
 * Drives a `LatentJob` with requestAnimationFrame. Each frame runs for about FRAME_BUDGET_MS and then publishes the
 * state (the returned counter changes, so the component re-renders and reads the job). With `reducedMotion` t-SNE runs
 * to the end without publishing intermediate states: the learner sees the final map, never an animation.
 * Returns [counter, publish], where `publish()` forces a re-render after a change made from outside (a manual step).
 */
export function useRun(job: LatentJob | null, { wantTsne, playing, speed, reducedMotion, runId, onEnd }: Options): [number, () => void] {
  const [counter, setCounter] = useState(0);
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    if (!job) return;
    let frame = 0;
    let cancelled = false;
    const loop = () => {
      if (cancelled) return;
      const result = runFrame(job, { wantTsne, playing, speed, reducedMotion });
      if (result.publish) setCounter((c) => c + 1);
      if (result.ended) onEndRef.current();
      if (result.next) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [job, wantTsne, playing, speed, reducedMotion, runId]);

  return [counter, () => setCounter((c) => c + 1)];
}
