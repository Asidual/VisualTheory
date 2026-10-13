import { z } from 'astro/zod';

/** Schema of public/data/residual-connections/{easy,medium,hard}.json (written by scripts/precompute/residual-connections.py). */

const finite = z.number().refine(Number.isFinite, 'must be finite');
const nonNegative = finite.refine((v) => v >= 0, 'must be non-negative');

export const surfaceSchema = z.object({
  kind: z.enum(['plain', 'residual']),
  beta: finite.refine((v) => v > 0),
  finalLoss: nonNegative,
  accuracy: finite.refine((v) => v >= 0 && v <= 1),
  center: nonNegative,
  median: nonNegative,
  loss: z.array(nonNegative).min(9),
});

export const frameSchema = z.object({
  epoch: z.number().int().min(0),
  trainLoss: nonNegative,
  residual: z.array(nonNegative).min(1),
});

export const metaSchema = z.object({
  activation: z.enum(['sigmoid', 'tanh', 'relu']),
  depth: z.number().int().min(3).max(50),
  width: z.number().int().min(2),
  nData: z.number().int().min(10),
  steps: z.number().int().min(1),
  learningRate: finite.refine((v) => v > 0),
  optimizer: z.literal('adam'),
  betas: z.array(finite.refine((v) => v > 0)).min(1),
  gridSize: z.number().int().min(3).refine((n) => n % 2 === 1, 'the grid needs a middle point'),
  halfRange: finite.refine((v) => v > 0),
  dataSeed: z.number().int(),
  directionSeed: z.number().int(),
  surfaces: z.object({ plain: surfaceSchema, residual: z.array(surfaceSchema).min(1) }),
});

export const landscapeFileSchema = z
  .object({
    lab: z.literal('residual-connections'),
    scenario: z.enum(['easy', 'medium', 'hard']),
    seed: z.number().int(),
    version: z.number().int().min(1),
    meta: metaSchema,
    frames: z.array(frameSchema).min(2),
  })
  .superRefine((file, ctx) => {
    const { meta } = file;
    const cells = meta.gridSize * meta.gridSize;
    const all = [meta.surfaces.plain, ...meta.surfaces.residual];
    for (const surface of all) {
      if (surface.loss.length !== cells) ctx.addIssue({ code: 'custom', message: `a slice needs ${cells} values, found ${surface.loss.length}` });
    }
    if (meta.surfaces.plain.kind !== 'plain') ctx.addIssue({ code: 'custom', message: 'surfaces.plain must be of kind plain' });
    if (meta.surfaces.residual.length !== meta.betas.length) ctx.addIssue({ code: 'custom', message: 'one residual surface per beta' });
    meta.surfaces.residual.forEach((surface, i) => {
      if (surface.kind !== 'residual') ctx.addIssue({ code: 'custom', message: 'surfaces.residual must be of kind residual' });
      if (surface.beta !== meta.betas[i]) ctx.addIssue({ code: 'custom', message: `residual surface ${i} must have beta ${meta.betas[i]}` });
    });
    file.frames.forEach((frame, i) => {
      if (frame.residual.length !== meta.betas.length) ctx.addIssue({ code: 'custom', message: `frame ${i} needs one residual loss per beta` });
      if (i > 0 && frame.epoch <= file.frames[i - 1].epoch) ctx.addIssue({ code: 'custom', message: 'frames must be in increasing step order' });
    });
    if (file.frames[file.frames.length - 1].epoch !== meta.steps) ctx.addIssue({ code: 'custom', message: 'the last frame must be the last training step' });
  });

export type LandscapeFile = z.infer<typeof landscapeFileSchema>;
