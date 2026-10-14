import { useEffect, useRef, useState } from 'react';

/** Milliseconds a stage stays on screen at speed 1. */
export const STAGE_MS = 1200;

/**
 * The current pipeline stage, advancing by one every STAGE_MS / speed while `playing`.
 * Calls `onEnd` once the last stage is reached; the timer is cleared on unmount and whenever playing stops.
 */
export function useStageClock(
  last: number,
  opts: { initial: number; playing: boolean; speed: number; onEnd(): void },
): [stage: number, setStage: (stage: number) => void] {
  const [stage, setRaw] = useState(opts.initial);
  const stageRef = useRef(stage);
  const onEndRef = useRef(opts.onEnd);
  onEndRef.current = opts.onEnd;

  const setStage = (next: number) => {
    stageRef.current = next;
    setRaw(next);
  };

  const { playing, speed } = opts;
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = Math.min(stageRef.current + 1, last);
      stageRef.current = next;
      setRaw(next);
      if (next >= last) onEndRef.current();
    }, STAGE_MS / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, last]);

  return [Math.min(stage, last), setStage];
}
