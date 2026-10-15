import { z } from 'astro/zod';

/**
 * Schemas of public/data/vision-transformer/*.json (written by scripts/precompute/vision-transformer.py).
 *
 * Like mnist-live this lab shows ONE trained model that the browser runs, so there are four files with different jobs
 * (weights, accuracy, curve, samples) instead of one file per scenario; the three scenarios are three views of it.
 * The common header is { lab, version, seed }.
 */

const finite = z.number().refine(Number.isFinite, 'must be finite');
const probability = finite.refine((v) => v >= 0 && v <= 1, 'must be in [0, 1]');
const header = { lab: z.literal('vision-transformer'), version: z.number().int().min(1), seed: z.number().int() };

const vector = (length: number) => z.array(finite).length(length);
const rows = (count: number, length: number) => z.array(vector(length)).length(count);

const D = 32;
const HIDDEN = 64;
const LAYERS = 2;

const layerNormSchema = z.object({ g: vector(D), b: vector(D) });
const blockSchema = z.object({
  ln1: layerNormSchema,
  wq: rows(D, D),
  bq: vector(D),
  wk: rows(D, D),
  bk: vector(D),
  wv: rows(D, D),
  bv: vector(D),
  wo: rows(D, D),
  bo: vector(D),
  ln2: layerNormSchema,
  w1: rows(D, HIDDEN),
  b1: vector(HIDDEN),
  w2: rows(HIDDEN, D),
  b2: vector(D),
});

export const weightsSchema = z.object({
  ...header,
  decimals: z.number().int().min(1).max(8),
  architecture: z.object({
    image: z.literal(28),
    patch: z.literal(7),
    dModel: z.literal(D),
    heads: z.literal(2),
    layers: z.literal(LAYERS),
    mlpHidden: z.literal(HIDDEN),
    tokens: z.literal(17),
    classes: z.literal(10),
    lnEps: finite.refine((v) => v > 0),
    gelu: z.literal('tanh'),
  }),
  embed: z.object({ w: rows(49, D), b: vector(D) }),
  cls: vector(D),
  pos: rows(17, D),
  layers: z.array(blockSchema).length(LAYERS),
  lnf: layerNormSchema,
  head: z.object({ w: rows(D, 10), b: vector(10) }),
});

const count = z.number().int().min(0);
const byDistance = z.object({ distance1: finite, distance2: finite, distance3: finite, distance4plus: finite });

export const accuracySchema = z.object({
  ...header,
  nTrain: z.number().int().min(1),
  nTest: z.number().int().min(1),
  testAccuracy: probability,
  testLoss: finite.refine((v) => v >= 0),
  testErrors: count,
  perClass: z.array(probability).length(10),
  parameters: z.object({
    attentionPerBlock: count,
    mlpPerBlock: count,
    layerNormPerBlock: count,
    blockTotal: count,
    patchEmbedding: count,
    cls: count,
    positions: count,
    blocks: count,
    finalLayerNorm: count,
    head: count,
    total: count,
  }),
  gradientCheckMaxRelativeError: finite.refine((v) => v >= 0 && v < 1e-5, 'the hand-written backward pass must agree with finite differences'),
  training: z.object({ epochs: z.number().int().min(1), shiftAugmentPixels: z.number().int().min(0) }),
  ablations: z.object({
    noShiftAugmentation: z.object({ testAccuracy: probability, positionByDistance: byDistance }),
    noPositionEmbeddings: z.object({ testAccuracy: probability }),
  }),
  shuffle: z.object({
    meanAccuracy: probability,
    runs: z
      .array(
        z.object({
          permutation: z
            .array(z.number().int().min(0).max(15))
            .length(16)
            .refine((p) => new Set(p).size === 16, 'must be a permutation of 0..15'),
          accuracy: probability,
        }),
      )
      .length(4),
  }),
  positionSimilarity: z.object({
    matrix: z.array(z.array(finite.refine((v) => v >= -1.0001 && v <= 1.0001)).length(16)).length(16),
    trainedByDistance: byDistance,
    initialByDistance: byDistance,
  }),
});

export const curveSchema = z.object({
  ...header,
  optimizer: z.string().min(1),
  learningRate: finite.refine((v) => v > 0),
  learningRateEnd: finite.refine((v) => v > 0),
  warmupSteps: z.number().int().min(0),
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

const attentionRow = z.array(probability).length(16);

export const sampleSchema = z.object({
  id: z.string().regex(/^(d[0-9]|a[0-9]+)$/),
  kind: z.enum(['clean', 'ambiguous']),
  testIndex: z.number().int().min(0),
  label: z.number().int().min(0).max(9),
  prediction: z.number().int().min(0).max(9),
  pixels: z.array(z.number().int().min(0).max(255)).length(784),
  logits: vector(10),
  probabilities: z.array(probability).length(10),
  clsAttention: z.array(z.array(attentionRow).length(2)).length(2),
  shuffledPrediction: z.number().int().min(0).max(9),
  shuffledLogits: vector(10),
  shuffledProbabilities: z.array(probability).length(10),
});

export const samplesSchema = z.object({ ...header, samples: z.array(sampleSchema).min(10).max(20) });

export type WeightsFile = z.infer<typeof weightsSchema>;
export type AccuracyFile = z.infer<typeof accuracySchema>;
export type CurveFile = z.infer<typeof curveSchema>;
export type SamplesFile = z.infer<typeof samplesSchema>;
