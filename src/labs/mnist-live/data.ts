import { useCallback, useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import { parseNetwork, type Network } from './model';
import type { Sample } from './scene';

/**
 * Loading of the four files in public/data/mnist-live/. Unlike the other precomputed labs there is no file per
 * scenario (see data.schema.ts): one trained network serves every scenario, so everything is fetched once.
 */

export interface TrainingStats {
  nTrain: number;
  nTest: number;
  testAccuracy: number;
  testErrors: number;
  shifted: { shift: number; accuracy: number }[];
}

export interface CurveRow {
  epoch: number;
  trainAccuracy: number | null;
  testAccuracy: number;
}

export interface MnistData {
  network: Network;
  samples: Sample[];
  stats: TrainingStats;
  curve: CurveRow[];
}

export const FILES = ['weights', 'samples', 'accuracy', 'curve'] as const;
type FileName = (typeof FILES)[number];
export const dataUrl = (name: FileName): string => withBase(`data/mnist-live/${name}.json`);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(isNumber);

function parseSample(raw: unknown): Sample | null {
  if (!isObject(raw)) return null;
  const { id, kind, testIndex, label, prediction, pixels, logits, probabilities, layerSums } = raw;
  if (typeof id !== 'string' || (kind !== 'clean' && kind !== 'ambiguous')) return null;
  if (!isNumber(testIndex) || !isNumber(label) || !isNumber(prediction)) return null;
  if (!numbers(pixels, 784) || !numbers(logits, 10) || !numbers(probabilities, 10) || !numbers(layerSums, 4)) return null;
  return { id, kind, testIndex, label, prediction, pixels, logits, probabilities, layerSums };
}

/** Builds the lab's data from the parsed JSON of the four files, or returns null if any of them has an unexpected shape. */
export function parseData(files: Record<FileName, unknown>): MnistData | null {
  const network = parseNetwork(files.weights);
  const samplesRaw = isObject(files.samples) ? files.samples.samples : null;
  const samples = Array.isArray(samplesRaw) ? samplesRaw.map(parseSample) : null;
  const acc = files.accuracy;
  const curveRaw = isObject(files.curve) ? files.curve.epochs : null;
  if (!network || !samples || samples.length === 0 || samples.some((s) => s === null)) return null;
  if (!isObject(acc) || !isNumber(acc.nTrain) || !isNumber(acc.nTest) || !isNumber(acc.testAccuracy) || !isNumber(acc.testErrors)) return null;
  if (!Array.isArray(acc.shifted) || !acc.shifted.every((s) => isObject(s) && isNumber(s.shift) && isNumber(s.accuracy))) return null;
  if (!Array.isArray(curveRaw) || curveRaw.length < 2) return null;
  const curve: CurveRow[] = [];
  for (const row of curveRaw) {
    if (!isObject(row) || !isNumber(row.epoch) || !isNumber(row.testAccuracy)) return null;
    if (row.trainAccuracy !== null && !isNumber(row.trainAccuracy)) return null;
    curve.push({ epoch: row.epoch, trainAccuracy: row.trainAccuracy as number | null, testAccuracy: row.testAccuracy });
  }
  return {
    network,
    samples: samples as Sample[],
    stats: {
      nTrain: acc.nTrain,
      nTest: acc.nTest,
      testAccuracy: acc.testAccuracy,
      testErrors: acc.testErrors,
      shifted: acc.shifted as { shift: number; accuracy: number }[],
    },
    curve,
  };
}

// One request per page for all the labs that need the network; a failure is not cached so that "Try again" works.
let pending: Promise<MnistData> | null = null;

async function fetchJson(name: FileName): Promise<unknown> {
  const response = await fetch(dataUrl(name));
  if (!response.ok) throw new Error(`${response.status} ${dataUrl(name)}`);
  return response.json();
}

export function loadData(): Promise<MnistData> {
  if (!pending) {
    pending = Promise.all(FILES.map(fetchJson)).then((parts) => {
      const data = parseData(Object.fromEntries(FILES.map((name, i) => [name, parts[i]])) as Record<FileName, unknown>);
      if (!data) throw new Error('mnist-live: unexpected data format');
      return data;
    });
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}

export type DataState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: MnistData };

/** `retry` fetches again after an error. */
export function useMnistData(): { state: DataState; retry(): void } {
  const [state, setState] = useState<DataState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    loadData().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      () => !cancelled && setState({ status: 'error' }),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
