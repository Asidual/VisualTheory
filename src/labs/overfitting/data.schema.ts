import { z } from 'astro/zod';

/** Schema of public/data/overfitting/{easy,medium,hard}.json (written by scripts/precompute/overfitting.py). */

const finite = z.number().refine(Number.isFinite, 'must be finite');

const pointsSchema = z
  .object({ x: z.array(finite).min(2), y: z.array(finite).min(2) })
  .refine((p) => p.x.length === p.y.length, 'x and y must have the same length');

export const frameSchema = z
  .object({
    /** The polynomial degree. */
    epoch: z.number().int().min(1).max(15),
    trainLoss: finite.refine((v) => v >= 0, 'losses are non-negative'),
    valLoss: finite.refine((v) => v >= 0, 'losses are non-negative'),
    coeffs: z.array(finite).min(2),
    weightNorm: finite.refine((v) => v >= 0),
    bias2: finite.refine((v) => v >= 0),
    variance: finite.refine((v) => v >= 0),
  })
  .refine((f) => f.coeffs.length === f.epoch + 1, 'a polynomial of degree d has d + 1 coefficients');

export const metaSchema = z.object({
  target: z.string().min(1),
  targetProbe: pointsSchema,
  sigma: finite.refine((v) => v > 0),
  noiseFloor: finite.refine((v) => v > 0),
  nTrain: z.number().int().min(16),
  nVal: z.number().int().min(10),
  bestDegree: z.number().int().min(1).max(15),
  train: pointsSchema,
  val: pointsSchema,
});

export const overfittingFileSchema = z
  .object({
    lab: z.literal('overfitting'),
    scenario: z.enum(['easy', 'medium', 'hard']),
    seed: z.number().int(),
    version: z.number().int().min(1),
    meta: metaSchema,
    frames: z.array(frameSchema).length(15),
  })
  .superRefine((file, ctx) => {
    file.frames.forEach((frame, i) => {
      if (frame.epoch !== i + 1) ctx.addIssue({ code: 'custom', message: `frame ${i} must be degree ${i + 1}` });
    });
    if (file.meta.train.x.length !== file.meta.nTrain) ctx.addIssue({ code: 'custom', message: 'nTrain does not match the training points' });
    if (file.meta.val.x.length !== file.meta.nVal) ctx.addIssue({ code: 'custom', message: 'nVal does not match the validation points' });
    if (Math.abs(file.meta.sigma ** 2 - file.meta.noiseFloor) > 1e-12) ctx.addIssue({ code: 'custom', message: 'noiseFloor must equal sigma²' });
  });

export type OverfittingFile = z.infer<typeof overfittingFileSchema>;
