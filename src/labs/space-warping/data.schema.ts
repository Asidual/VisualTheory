import { z } from 'astro/zod';

/** One affine layer: W has shape (out, in), b has `out` entries. */
export const layerSchema = z.object({
  W: z.array(z.array(z.number())).min(1),
  b: z.array(z.number()).min(1),
});

export const frameSchema = z.object({
  epoch: z.number().int().min(0),
  trainLoss: z.number().min(0),
  valLoss: z.number().min(0),
  accuracy: z.number().min(0).max(1),
  valAccuracy: z.number().min(0).max(1),
  layers: z.array(layerSchema).min(2),
});

export const pointSchema = z.object({
  x: z.number(),
  y: z.number(),
  label: z.union([z.literal(0), z.literal(1)]),
  split: z.enum(['train', 'val']),
});

/** Format of public/data/space-warping/<scenario>.json: the PrecomputedFile of the lab kit with a typed meta and payload. */
export const warpFileSchema = z
  .object({
    lab: z.literal('space-warping'),
    scenario: z.enum(['easy', 'medium', 'hard']),
    seed: z.number().int(),
    version: z.number().int().min(1),
    meta: z.object({
      sizes: z.array(z.number().int().min(1)).min(3),
      activation: z.literal('tanh'),
      optimizer: z.string(),
      learningRate: z.number().positive(),
      epochs: z.number().int().positive(),
      initSeed: z.number().int(),
      /** Half-width of the square drawn by the lab: the grid covers [−domain, domain]². */
      domain: z.number().positive(),
      /** Best accuracy of ANY straight line on the raw inputs: the ceiling a single neuron could reach. */
      linearBaseline: z.object({ accuracy: z.number().min(0).max(1), valAccuracy: z.number().min(0).max(1) }),
      points: z.array(pointSchema).min(20),
    }),
    frames: z.array(frameSchema).min(2),
  })
  .superRefine((file, ctx) => {
    const { sizes } = file.meta;
    file.frames.forEach((frame, f) => {
      if (frame.layers.length !== sizes.length - 1) {
        ctx.addIssue({ code: 'custom', message: `frame ${f}: expected ${sizes.length - 1} layers, got ${frame.layers.length}` });
        return;
      }
      frame.layers.forEach((layer, l) => {
        const rows = sizes[l + 1];
        const cols = sizes[l];
        if (layer.W.length !== rows || layer.W.some((row) => row.length !== cols) || layer.b.length !== rows) {
          ctx.addIssue({ code: 'custom', message: `frame ${f}, layer ${l + 1}: W must be ${rows}×${cols} and b must have ${rows} entries` });
        }
      });
      if (f > 0 && frame.epoch <= file.frames[f - 1].epoch) {
        ctx.addIssue({ code: 'custom', message: `frame ${f}: epochs must be strictly increasing` });
      }
    });
    if (sizes[0] !== 2 || sizes[sizes.length - 1] !== 1) {
      ctx.addIssue({ code: 'custom', message: 'the lab needs 2 inputs and 1 output' });
    }
    if (sizes.slice(1, -1).some((n) => n !== 2)) {
      ctx.addIssue({ code: 'custom', message: 'every hidden layer must have 2 units, so that each stage can be drawn on the plane' });
    }
  });

export type WarpFile = z.infer<typeof warpFileSchema>;
export type WarpFrame = WarpFile['frames'][number];
export type WarpPoint = z.infer<typeof pointSchema>;
export type WarpLayer = z.infer<typeof layerSchema>;
