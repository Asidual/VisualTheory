import { useMemo } from 'react';
import { DRAW, forward, preprocess, renderDrawing, type Activations, type Network, type Stroke } from '../mnist-live/model';
import type { MnistData } from '../mnist-live/data';
import { ascent, ranking, type AscentRun } from './model';
import {
  ASCENT_ETA,
  ASCENT_STEPS,
  classOf,
  computeMaps,
  computeSanity,
  findSample,
  sampleImage,
  type CnnParams,
  type Maps,
  type Sanity,
} from './scene';

export interface Analysis {
  /** The drawing as the pad shows it (DRAW x DRAW, values in [0, 1]). */
  raster: Float32Array;
  /** What the network is fed with, or null when there is no ink. */
  image: Float64Array | null;
  act: Activations | null;
  best: number;
  second: number;
  /** The class explained. */
  c: number;
  maps: Maps | null;
  sanity: Sanity | null;
  run: AscentRun | null;
}

/**
 * Everything the lab computes from the params and the strokes. Each stage has its own memo: moving the occlusion patch
 * does not redo the gradient ascent, and the 196 forward passes of the occlusion are only paid when someone looks at
 * them (the occlusion map, or the sanity check, which compares all four methods).
 */
export function useAnalysis(data: MnistData | null, params: CnnParams, strokes: readonly Stroke[]): Analysis {
  const network: Network | null = data?.network ?? null;
  const base = data ? findSample(data.samples, params.sample) : null;

  const raster = useMemo(() => renderDrawing(base?.pixels ?? null, strokes), [base, strokes]);
  const image = useMemo(() => {
    // A test digit with no strokes goes in exactly as stored; a drawing gets the MNIST recipe of lesson 4.4.
    if (strokes.length === 0) return base ? sampleImage(base) : null;
    const prepared = preprocess(raster, DRAW, true);
    return prepared.empty ? null : prepared.image;
  }, [base, strokes, raster]);

  const act = useMemo(() => (network && image ? forward(network, image) : null), [network, image]);
  const [best, second] = act ? ranking(act.probabilities) : [0, 1];
  const c = act ? classOf(act, params) : (params.cls ?? 0);

  const attributing = params.method !== 'ascent';
  const withOcclusion = params.method === 'occlusion' || (attributing && params.randomize > 0);
  const maps = useMemo(
    () => (network && image && attributing ? computeMaps(network, image, c, params.patch, withOcclusion) : null),
    [network, image, attributing, c, params.patch, withOcclusion],
  );

  const sanity = useMemo(
    () =>
      network && image && maps && attributing && params.randomize > 0
        ? computeSanity(network, image, c, { randomize: params.randomize, seed: params.seed, patch: params.patch, compare: params.compare }, maps)
        : null,
    [network, image, maps, attributing, c, params.randomize, params.seed, params.patch, params.compare],
  );

  const run = useMemo(
    () => (network && !attributing ? ascent(network, { c, start: params.start, lambda: params.lambda, eta: ASCENT_ETA, jitter: params.jitter, seed: params.seed, steps: ASCENT_STEPS }) : null),
    [network, attributing, c, params.start, params.lambda, params.jitter, params.seed],
  );

  return { raster, image, act, best, second, c, maps, sanity, run };
}
