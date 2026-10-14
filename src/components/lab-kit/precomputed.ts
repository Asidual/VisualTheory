import { useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import type { ScenarioId } from '../../labs/types';

/**
 * Format of `public/data/<lab>/<scenario>.json` (see spec §11). `T` is the lab-specific frame payload, `M` the type of
 * `meta`. Nothing is validated at run time: a lab that needs it checks the data itself (see overfitting `parseDataset`).
 */
export interface PrecomputedFile<T, M = Record<string, unknown>> {
  lab: string;
  scenario: ScenarioId;
  seed: number;
  version: number;
  meta: M;
  frames: ({ epoch: number; trainLoss: number; valLoss?: number } & T)[];
}

export function precomputedUrl(lab: string, scenario: ScenarioId): string {
  return withBase(`data/${lab}/${scenario}.json`);
}

// One request per URL for the whole page: labs on the same page share the result.
const cache = new Map<string, Promise<unknown>>();

function load<T, M>(url: string): Promise<PrecomputedFile<T, M>> {
  let pending = cache.get(url) as Promise<PrecomputedFile<T, M>> | undefined;
  if (!pending) {
    pending = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response.json() as Promise<PrecomputedFile<T, M>>;
    });
    cache.set(url, pending);
    // A failed request must not be cached, so that the learner can retry by switching scenario.
    pending.catch(() => cache.delete(url));
  }
  return pending;
}

interface Loaded<T, M> {
  url: string;
  data: PrecomputedFile<T, M> | null;
  error: boolean;
}

/** Fetches (and caches) the precomputed data of one scenario. `data` is null while loading or on error. */
export function useScenarioData<T, M = Record<string, unknown>>(
  lab: string,
  scenario: ScenarioId,
): { data: PrecomputedFile<T, M> | null; error: boolean } {
  const url = precomputedUrl(lab, scenario);
  const [state, setState] = useState<Loaded<T, M>>({ url, data: null, error: false });

  useEffect(() => {
    let cancelled = false;
    load<T, M>(url).then(
      (data) => !cancelled && setState({ url, data, error: false }),
      () => !cancelled && setState({ url, data: null, error: true }),
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  // State from a previous scenario must never be shown for the current one.
  if (state.url !== url) return { data: null, error: false };
  return { data: state.data, error: state.error };
}
