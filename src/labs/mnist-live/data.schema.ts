import { z } from 'astro/zod';

/**
 * Schemas of public/data/mnist-live/*.json (written by scripts/precompute/mnist-live.py).
 *
 * EXCEPTION to the easy/medium/hard.json pattern of the other precomputed labs: this lab does not show a training
 * run per scenario but ONE trained network that the browser runs, so there are four files with different jobs
 * (weights, accuracy, curve, samples) instead of three scenario files. The common header is the same:
 * { lab, version, seed }.
 */

const finite = z.number().refine(Number.isFinite, 'must be finite');
const probability = finite.refine((v) => v >= 0 && v <= 1, 'must be in [0, 1]');
const header = { lab: z.literal('mnist-live'), version: z.number().int().min(1), seed: z.number().int() };

const rows = (count: number, length: number) => z.array(z.array(finite).length(length)).length(count);
const vector = (length: number) => z.array(finite).length(length);

export const weightsSchema = z.object({
  ...header,
  decimals: z.number().int().min(1).max(8),
  architecture: z.object({
    conv1: z.tuple([z.literal(8), z.literal(1), z.literal(5), z.literal(5)]),
    conv2: z.tuple([z.literal(16), z.literal(8), z.literal(5), z.literal(5)]),
    dense: z.tuple([z.literal(10), z.literal(256)]),
  }),
  conv1: z.object({ w: rows(8, 25), b: vector(8) }),
  conv2: z.object({ w: rows(16, 200), b: vector(16) }),
  dense: z.object({ w: rows(10, 256), b: vector(10) }),
});

export const accuracySchema = z.object({
  ...header,
  nTrain: z.number().int().min(1),
  nTest: z.number().int().min(1),
  testAccuracy: probability,
  testLoss: finite.refine((v) => v >= 0),
  testErrors: z.number().int().min(0),
  perClass: z.array(probability).length(10),
  shifted: z.array(z.object({ shift: z.number().int().min(0), accuracy: probability })).min(2),
  preprocessing: z.object({
    centreOfMassMean: z.tuple([finite, finite]),
    centreOfMassStd: z.tuple([finite, finite]),
    longestSideMean: finite,
    longestSideShareAtMost20: probability,
    inkThreshold: finite,
    meanInkFraction: probability,
  }),
});

export const curveSchema = z.object({
  ...header,
  optimizer: z.string().min(1),
  learningRate: finite.refine((v) => v > 0),
  learningRateEnd: finite.refine((v) => v > 0),
  schedule: z.string().min(1),
  batchSize: z.number().int().min(1),
  epochs: z
    .array(
      z.object({
        epoch: z.number().int().min(0),
        trainLoss: finite.nullable(),
        trainAccuracy: probability.nullable(),
        testLoss: finite.refine((v) => v >= 0),
        testAccuracy: probability,
      }),
    )
    .min(3),
});

export const sampleSchema = z.object({
  id: z.string().regex(/^(d[0-9]|a[0-9]+)$/),
  kind: z.enum(['clean', 'ambiguous']),
  testIndex: z.number().int().min(0),
  label: z.number().int().min(0).max(9),
  prediction: z.number().int().min(0).max(9),
  pixels: z.array(z.number().int().min(0).max(255)).length(784),
  logits: vector(10),
  probabilities: z.array(probability).length(10),
  layerSums: z.array(finite.refine((v) => v >= 0)).length(4),
});

export const samplesSchema = z.object({ ...header, samples: z.array(sampleSchema).min(10).max(20) });

export type WeightsFile = z.infer<typeof weightsSchema>;
export type AccuracyFile = z.infer<typeof accuracySchema>;
export type CurveFile = z.infer<typeof curveSchema>;
export type SamplesFile = z.infer<typeof samplesSchema>;
