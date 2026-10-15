import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../components/lab-kit/useAnimation';
import { DATA_SEED, MOON_NOISE, TEST_POINTS, TRAIN_LR, TRAIN_POINTS, TRAIN_STEPS, Trainer, makeMoons, type Dataset, type TrainAttack } from './toy';

export type Speed = 1 | 2 | 4;
export type StartMode = 'paused' | 'play';

/** Seed of the initial weights, the same for the two networks (so that they differ only in how they are trained). */
export const INIT_SEED = 1;
/** Updates per animation frame at speed 1×; a frame also stops after FRAME_BUDGET_MS. */
export const UPDATES_PER_FRAME = 4;
/** A silent run (reduced motion) shows nothing in between, so it may do more work per frame. */
const SILENT_UPDATES_PER_FRAME = 20;
const FRAME_BUDGET_MS = 12;

export interface TrainSettings {
  eps: number;
  attack: TrainAttack;
}

export interface Datasets {
  train: Dataset;
  test: Dataset;
}

export const makeDatasets = (): Datasets => ({
  train: makeMoons(TRAIN_POINTS, MOON_NOISE, DATA_SEED),
  test: makeMoons(TEST_POINTS, MOON_NOISE, DATA_SEED + 1),
});

/** The two networks: standard training (ε = 0) and adversarial training with the same data and initial weights. */
export function makePair(data: Datasets, settings: TrainSettings): { standard: Trainer; robust: Trainer } {
  return {
    standard: new Trainer(data.train, { eps: 0, attack: settings.attack, seed: INIT_SEED, lr: TRAIN_LR }),
    robust: new Trainer(data.train, { eps: settings.eps, attack: settings.attack, seed: INIT_SEED, lr: TRAIN_LR }),
  };
}

/**
 * Owns the two trainers and advances them in chunks on animation frames, so the page stays responsive. The trainers are
 * mutable; `tick` changes after every chunk and is what the plots depend on. With reduced motion a run is computed in
 * the same chunks but only the final state is shown.
 */
export function useTrainRun(settings: TrainSettings) {
  const data = useMemo(makeDatasets, []);
  const [pair, setPair] = useState(() => makePair(data, settings));
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  /** True while a run is computed without showing intermediate states (reduced motion). */
  const [silent, setSilent] = useState(false);
  const silentRef = useRef(false);
  silentRef.current = silent;

  /** Starts again from step 0 with `next` settings. */
  const restart = useCallback(
    (next: TrainSettings, mode: StartMode) => {
      setPair(makePair(data, next));
      const quiet = mode === 'play' && prefersReducedMotion();
      setSilent(quiet);
      setPlaying(mode === 'play');
      setTick((t) => t + 1);
    },
    [data],
  );

  /** Advances by `count` updates at once (the “one step” button), never past the end. */
  const advance = useCallback(
    (count: number) => {
      setPlaying(false);
      setSilent(false);
      const room = TRAIN_STEPS - pair.robust.step;
      pair.standard.run(Math.max(0, Math.min(count, room)));
      pair.robust.run(Math.max(0, Math.min(count, room)));
      setTick((t) => t + 1);
    },
    [pair],
  );

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const perFrame = (silentRef.current ? SILENT_UPDATES_PER_FRAME : UPDATES_PER_FRAME) * speed;
    const loop = () => {
      const start = performance.now();
      let done = 0;
      while (done < perFrame && pair.robust.step < TRAIN_STEPS) {
        pair.standard.train();
        pair.robust.train();
        done += 1;
        if (performance.now() - start > FRAME_BUDGET_MS) break;
      }
      const finished = pair.robust.step >= TRAIN_STEPS;
      if (!silentRef.current || finished) setTick((t) => t + 1);
      if (finished) {
        setPlaying(false);
        setSilent(false);
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, pair]);

  const step = pair.robust.step;
  return { data, pair, tick, playing, setPlaying, speed, setSpeed, silent, restart, advance, step, atEnd: step >= TRAIN_STEPS };
}
