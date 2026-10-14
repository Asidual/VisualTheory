import { useCallback, useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import { MODEL_NAMES, PIXELS, base64ToBytes, buildDecoder, type Decoder, type DecoderFile, type ModelName, type Vec2 } from './model';

/**
 * Loading of public/data/vae/: `digits.json` plus one `model-<name>.json` per value of beta. As in mnist-live there is
 * no file per scenario (see data.schema.ts for the reason). The shape is checked by hand here (the Zod schemas are
 * used by the tests) so that the lab does not ship a schema library to the browser.
 */

export { MODEL_NAMES, type ModelName };

export interface Digits {
  /** Labels of the first `count` test digits (the points of the scatter plots). */
  labels: number[];
  /** Indices (into the points) of the digits whose pixels are available: `perClass` per class, class by class. */
  selected: number[];
  perClass: number;
  /** Pixels in [0, 1] of the selected digits, in the order of `selected`. */
  pixels: Float64Array[];
  /** Mean image of each class over the whole test set. */
  classMeans: Float64Array[];
  nTrain: number;
  nTest: number;
}

export interface CurveRow {
  epoch: number;
  trainRecon: number;
  trainKl: number;
  testRecon: number;
  testKl: number;
}

export interface LoadedModel {
  name: ModelName;
  beta: number;
  epochs: number;
  /** Half-width of the square of the latent plane that shows the encoded digits. */
  radius: number;
  decoder: Decoder;
  mu: Vec2[];
  sigma: Vec2[];
  /** KL term of each encoded digit, computed in Python. */
  kl: number[];
  curves: CurveRow[];
  test: { recon: number; reconAtMean: number; kl: number; negElbo: number; objective: number };
}

export const dataUrl = (file: string): string => withBase(`data/vae/${file}.json`);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown, n?: number): v is number[] => Array.isArray(v) && (n === undefined || v.length === n) && v.every(isNumber);
const pairs = (v: unknown, n: number): v is [number, number][] => Array.isArray(v) && v.length === n && v.every((p) => numbers(p, 2));

function images(text: unknown, count: number): Float64Array[] | null {
  if (typeof text !== 'string') return null;
  const bytes = base64ToBytes(text);
  if (bytes.length !== count * PIXELS) return null;
  return Array.from({ length: count }, (_, i) => Float64Array.from(bytes.subarray(i * PIXELS, (i + 1) * PIXELS), (v) => v / 255));
}

export function parseDigits(raw: unknown): Digits | null {
  if (!isObject(raw)) return null;
  const { count, perClass, labels, selected, pixels, classMeans, nTrain, nTest } = raw;
  if (!isNumber(count) || !isNumber(perClass) || !isNumber(nTrain) || !isNumber(nTest)) return null;
  if (!numbers(labels, count) || !numbers(selected, perClass * 10)) return null;
  const pictures = images(pixels, selected.length);
  const means = images(classMeans, 10);
  if (!pictures || !means) return null;
  return { labels, selected, perClass, pixels: pictures, classMeans: means, nTrain, nTest };
}

export function parseModel(raw: unknown): LoadedModel | null {
  if (!isObject(raw)) return null;
  const { name, beta, epochs, viewRadius, decoder, posterior, curves, test } = raw;
  if (name !== 'low' && name !== 'standard' && name !== 'high') return null;
  if (!isNumber(beta) || !isNumber(epochs) || !isNumber(viewRadius) || viewRadius <= 0) return null;
  if (!isObject(decoder) || !isObject(posterior) || !Array.isArray(curves) || !isObject(test)) return null;
  const { w1, b1, w2, b2 } = decoder as Record<string, unknown>;
  if (!numbers(w1) || !numbers(b1) || !numbers(b2) || !isObject(w2) || !isNumber(w2.scale) || typeof w2.int8 !== 'string') return null;
  const built = buildDecoder({ w1, b1, b2, w2: { scale: w2.scale, int8: w2.int8 } } satisfies DecoderFile);
  if (!built) return null;
  const { count, mu, sigma, kl } = posterior;
  if (!isNumber(count) || !pairs(mu, count) || !pairs(sigma, count) || !numbers(kl, count)) return null;
  const rows: CurveRow[] = [];
  for (const row of curves) {
    if (!isObject(row) || !isNumber(row.epoch) || !isNumber(row.trainRecon) || !isNumber(row.trainKl) || !isNumber(row.testRecon) || !isNumber(row.testKl)) return null;
    rows.push({ epoch: row.epoch, trainRecon: row.trainRecon, trainKl: row.trainKl, testRecon: row.testRecon, testKl: row.testKl });
  }
  const { recon, reconAtMean, kl: testKl, negElbo, objective } = test;
  if (![recon, reconAtMean, testKl, negElbo, objective].every(isNumber) || rows.length < 2) return null;
  return {
    name,
    beta,
    epochs,
    radius: viewRadius,
    decoder: built,
    mu,
    sigma,
    kl,
    curves: rows,
    test: { recon: recon as number, reconAtMean: reconAtMean as number, kl: testKl as number, negElbo: negElbo as number, objective: objective as number },
  };
}

// One request per file for the whole page. A failure is not cached, so that "Try again" really asks again.
const cache = new Map<string, Promise<unknown>>();

function load<T>(file: string, parse: (raw: unknown) => T | null): Promise<T> {
  let pending = cache.get(file) as Promise<T> | undefined;
  if (!pending) {
    pending = fetch(dataUrl(file))
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status} ${dataUrl(file)}`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        const parsed = parse(raw);
        if (!parsed) throw new Error(`vae: unexpected data format in ${file}`);
        return parsed;
      });
    cache.set(file, pending);
    pending.catch(() => cache.delete(file));
  }
  return pending;
}

export const loadDigits = (): Promise<Digits> => load('digits', parseDigits);
export const loadModel = (name: ModelName): Promise<LoadedModel> => load(`model-${name}`, parseModel);

export type AssetState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

/** Loads one asset; `key` identifies it (the state of a previous key is never shown for the current one). */
function useAsset<T>(key: string, loader: () => Promise<T>): { state: AssetState<T>; retry(): void } {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; attempt: number; state: AssetState<T> }>({ key, attempt, state: { status: 'loading' } });

  useEffect(() => {
    let cancelled = false;
    loader().then(
      (data) => !cancelled && setLoaded({ key, attempt, state: { status: 'ready', data } }),
      () => !cancelled && setLoaded({ key, attempt, state: { status: 'error' } }),
    );
    return () => {
      cancelled = true;
    };
    // `loader` is a module-level function chosen by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);
  const state: AssetState<T> = loaded.key === key && loaded.attempt === attempt ? loaded.state : { status: 'loading' };
  return { state, retry };
}

export function useDigits() {
  return useAsset('digits', loadDigits);
}

export function useModel(name: ModelName) {
  return useAsset(`model-${name}`, () => loadModel(name));
}

/** Starts fetching the other models so that switching between them is instant. Errors are ignored here. */
export function prefetchModels(): void {
  for (const name of MODEL_NAMES) loadModel(name).catch(() => undefined);
}
