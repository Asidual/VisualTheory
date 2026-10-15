import { useCallback, useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import { parseModel, type Model } from './model';

/**
 * Loading of the four files in public/data/vision-transformer/ (see data.schema.ts for their contents) and, read-only,
 * of the two files of lab 4.4 that hold the CNN we compare with (public/data/mnist-live/accuracy.json and curve.json).
 */

export interface Sample {
  id: string;
  kind: 'clean' | 'ambiguous';
  testIndex: number;
  label: number;
  prediction: number;
  pixels: number[];
  logits: number[];
  probabilities: number[];
  /** clsAttention[layer][head][patch]: weight of the [CLS] token on each of the 16 patches (Python values). */
  clsAttention: number[][][];
  shuffledPrediction: number;
  shuffledLogits: number[];
  shuffledProbabilities: number[];
}

export interface Distance4 {
  distance1: number;
  distance2: number;
  distance3: number;
  distance4plus: number;
}

export interface Stats {
  nTrain: number;
  nTest: number;
  testAccuracy: number;
  testErrors: number;
  parameters: { total: number; patchEmbedding: number; blockTotal: number; blocks: number; positions: number };
  training: { epochs: number; shiftAugmentPixels: number };
  noShiftAugmentation: { testAccuracy: number; positionByDistance: Distance4 };
  noPositionEmbeddings: { testAccuracy: number };
  shuffle: { meanAccuracy: number; runs: { permutation: number[]; accuracy: number }[] };
  positionSimilarity: { matrix: number[][]; trainedByDistance: Distance4; initialByDistance: Distance4 };
}

export interface CurveRow {
  epoch: number;
  trainAccuracy: number | null;
  testAccuracy: number;
}

export interface Cnn {
  testAccuracy: number;
  curve: CurveRow[];
}

export interface VitData {
  model: Model;
  samples: Sample[];
  stats: Stats;
  curve: CurveRow[];
  /** null if the files of lab 4.4 could not be read: the comparison then shows only the numbers of this model. */
  cnn: Cnn | null;
}

export const FILES = ['weights', 'samples', 'accuracy', 'curve'] as const;
type FileName = (typeof FILES)[number];
export const dataUrl = (name: FileName): string => withBase(`data/vision-transformer/${name}.json`);
const cnnUrl = (name: 'accuracy' | 'curve'): string => withBase(`data/mnist-live/${name}.json`);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(isNumber);
const distance4 = (v: unknown): v is Distance4 =>
  isObject(v) && isNumber(v.distance1) && isNumber(v.distance2) && isNumber(v.distance3) && isNumber(v.distance4plus);

function parseSample(raw: unknown): Sample | null {
  if (!isObject(raw)) return null;
  const { id, kind, testIndex, label, prediction, pixels, logits, probabilities, clsAttention, shuffledPrediction, shuffledLogits, shuffledProbabilities } = raw;
  if (typeof id !== 'string' || (kind !== 'clean' && kind !== 'ambiguous')) return null;
  if (!isNumber(testIndex) || !isNumber(label) || !isNumber(prediction) || !isNumber(shuffledPrediction)) return null;
  if (!numbers(pixels, 784) || !numbers(logits, 10) || !numbers(probabilities, 10)) return null;
  if (!numbers(shuffledLogits, 10) || !numbers(shuffledProbabilities, 10)) return null;
  if (!Array.isArray(clsAttention) || clsAttention.length !== 2) return null;
  for (const layer of clsAttention) {
    if (!Array.isArray(layer) || layer.length !== 2 || !layer.every((row) => numbers(row, 16))) return null;
  }
  return {
    id,
    kind,
    testIndex,
    label,
    prediction,
    pixels,
    logits,
    probabilities,
    clsAttention: clsAttention as number[][][],
    shuffledPrediction,
    shuffledLogits,
    shuffledProbabilities,
  };
}

function parseCurve(raw: unknown): CurveRow[] | null {
  const rows = isObject(raw) ? raw.epochs : null;
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const out: CurveRow[] = [];
  for (const row of rows) {
    if (!isObject(row) || !isNumber(row.epoch) || !isNumber(row.testAccuracy)) return null;
    if (row.trainAccuracy !== null && !isNumber(row.trainAccuracy)) return null;
    out.push({ epoch: row.epoch, trainAccuracy: row.trainAccuracy as number | null, testAccuracy: row.testAccuracy });
  }
  return out;
}

function parseStats(acc: unknown): Stats | null {
  if (!isObject(acc)) return null;
  const { nTrain, nTest, testAccuracy, testErrors, parameters, training, ablations, shuffle, positionSimilarity } = acc;
  if (!isNumber(nTrain) || !isNumber(nTest) || !isNumber(testAccuracy) || !isNumber(testErrors)) return null;
  if (!isObject(parameters) || !isNumber(parameters.total) || !isNumber(parameters.patchEmbedding) || !isNumber(parameters.blockTotal)) return null;
  if (!isNumber(parameters.blocks) || !isNumber(parameters.positions)) return null;
  if (!isObject(training) || !isNumber(training.epochs) || !isNumber(training.shiftAugmentPixels)) return null;
  if (!isObject(ablations) || !isObject(ablations.noShiftAugmentation) || !isObject(ablations.noPositionEmbeddings)) return null;
  if (!isNumber(ablations.noShiftAugmentation.testAccuracy) || !distance4(ablations.noShiftAugmentation.positionByDistance)) return null;
  if (!isNumber(ablations.noPositionEmbeddings.testAccuracy)) return null;
  if (!isObject(shuffle) || !isNumber(shuffle.meanAccuracy) || !Array.isArray(shuffle.runs) || shuffle.runs.length === 0) return null;
  for (const run of shuffle.runs) {
    if (!isObject(run) || !numbers(run.permutation, 16) || !isNumber(run.accuracy)) return null;
  }
  if (!isObject(positionSimilarity) || !distance4(positionSimilarity.trainedByDistance) || !distance4(positionSimilarity.initialByDistance)) return null;
  const matrix = positionSimilarity.matrix;
  if (!Array.isArray(matrix) || matrix.length !== 16 || !matrix.every((row) => numbers(row, 16))) return null;
  return {
    nTrain,
    nTest,
    testAccuracy,
    testErrors,
    parameters: {
      total: parameters.total,
      patchEmbedding: parameters.patchEmbedding,
      blockTotal: parameters.blockTotal,
      blocks: parameters.blocks,
      positions: parameters.positions,
    },
    training: { epochs: training.epochs, shiftAugmentPixels: training.shiftAugmentPixels },
    noShiftAugmentation: {
      testAccuracy: ablations.noShiftAugmentation.testAccuracy,
      positionByDistance: ablations.noShiftAugmentation.positionByDistance,
    },
    noPositionEmbeddings: { testAccuracy: ablations.noPositionEmbeddings.testAccuracy },
    shuffle: { meanAccuracy: shuffle.meanAccuracy, runs: shuffle.runs as { permutation: number[]; accuracy: number }[] },
    positionSimilarity: {
      matrix: matrix as number[][],
      trainedByDistance: positionSimilarity.trainedByDistance,
      initialByDistance: positionSimilarity.initialByDistance,
    },
  };
}

export function parseCnn(accuracy: unknown, curve: unknown): Cnn | null {
  if (!isObject(accuracy) || !isNumber(accuracy.testAccuracy)) return null;
  const rows = parseCurve(curve);
  return rows ? { testAccuracy: accuracy.testAccuracy, curve: rows } : null;
}

/** Builds the lab's data from the parsed JSON of the four files, or returns null if any of them has an unexpected shape. */
export function parseData(files: Record<FileName, unknown>, cnn: Cnn | null = null): VitData | null {
  const model = parseModel(files.weights);
  const samplesRaw = isObject(files.samples) ? files.samples.samples : null;
  const samples = Array.isArray(samplesRaw) ? samplesRaw.map(parseSample) : null;
  const stats = parseStats(files.accuracy);
  const curve = parseCurve(files.curve);
  if (!model || !samples || samples.length === 0 || samples.some((s) => s === null) || !stats || !curve) return null;
  return { model, samples: samples as Sample[], stats, curve, cnn };
}

// One request per page; a failure is not cached so that "Try again" works.
let pending: Promise<VitData> | null = null;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

export function loadData(): Promise<VitData> {
  if (!pending) {
    pending = (async () => {
      const [parts, cnn] = await Promise.all([
        Promise.all(FILES.map((name) => fetchJson(dataUrl(name)))),
        Promise.all([fetchJson(cnnUrl('accuracy')), fetchJson(cnnUrl('curve'))]).then(
          ([accuracy, curve]) => parseCnn(accuracy, curve),
          () => null,
        ),
      ]);
      const data = parseData(Object.fromEntries(FILES.map((name, i) => [name, parts[i]])) as Record<FileName, unknown>, cnn);
      if (!data) throw new Error('vision-transformer: unexpected data format');
      return data;
    })();
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}

export type DataState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: VitData };

/** `retry` fetches again after an error. */
export function useVitData(): { state: DataState; retry(): void } {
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
