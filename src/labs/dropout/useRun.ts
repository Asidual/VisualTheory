import { useEffect, useState } from 'react';
import { INIT_SEED, Trainer, cachedRun, getDataset, storeRun, type Run } from './model';

/** Adam steps computed per timer tick: about 10 ms, so the page stays responsive while a run is trained. */
const CHUNK = 100;

/**
 * Trains the network of the lab in the browser and returns the finished run (null while it is training).
 * Runs are memoized by (p, scaling): moving a slider back to a value already seen is instant, and a run that
 * is still being computed when the learner moves on is simply abandoned. With `enabled = false` nothing is trained
 * (the caller already has the run from another hook).
 */
export function useRun(p: number, scaled: boolean, enabled = true): Run | null {
  const [, setVersion] = useState(0);
  const ready = cachedRun(p, scaled) ?? null;

  useEffect(() => {
    if (!enabled || cachedRun(p, scaled)) return;
    const trainer = new Trainer(getDataset(), { p, scaled, seed: INIT_SEED });
    let timer = 0;
    const tick = () => {
      trainer.advance(CHUNK);
      if (trainer.done) {
        storeRun(trainer.result());
        setVersion((v) => v + 1);
      } else {
        timer = window.setTimeout(tick, 0);
      }
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [p, scaled, enabled]);

  return ready;
}
