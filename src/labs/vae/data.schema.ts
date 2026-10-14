import { z } from 'astro/zod';
import { MODEL_NAMES } from './model';

/**
 * Schemas of public/data/vae/*.json (written by scripts/precompute/vae.py).
 *
 * EXCEPTION to the easy/medium/hard.json pattern of the other precomputed labs: the lab does not show a training run
 * per scenario but three trained VAEs (one per value of beta) that the browser runs, so the files are
 * `digits.json` (what the three models share) and `model-low.json`, `model-standard.json`, `model-high.json`.
 * Every scenario reads the same four files. The common header is { lab, version, seed }.
 */

const finite = z.number().refine(Number.isFinite, 'must be finite');
const header = { lab: z.literal('vae'), version: z.number().int().min(1), seed: z.number().int() };
const base64 = z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/, 'must be base64');
const label = z.number().int().min(0).max(9);

/** Number of bytes encoded by a base64 string. */
export function base64Length(text: string): number {
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  return (text.length / 4) * 3 - padding;
}

export const digitsSchema = z
  .object({
    ...header,
    count: z.number().int().min(100),
    perClass: z.number().int().min(2),
    labels: z.array(label),
    selected: z.array(z.number().int().min(0)),
    pixels: base64,
    classMeans: base64,
    nTrain: z.number().int().min(1),
    nTest: z.number().int().min(1),
  })
  .superRefine((d, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (d.labels.length !== d.count) issue('labels must have `count` entries');
    if (d.selected.length !== d.perClass * 10) issue('selected must have perClass x 10 entries');
    if (d.selected.some((i) => i >= d.count)) issue('selected indices must be below `count`');
    if (base64Length(d.pixels) !== d.selected.length * 784) issue('pixels must hold 784 bytes per selected digit');
    if (base64Length(d.classMeans) !== 10 * 784) issue('classMeans must hold 10 x 784 bytes');
    d.selected.forEach((index, i) => {
      if (d.labels[index] !== Math.floor(i / d.perClass)) issue(`selected[${i}] must be a digit of class ${Math.floor(i / d.perClass)}`);
    });
  });

const vector = (length: number) => z.array(finite).length(length);
const pair = z.tuple([finite, finite]);
const positive = finite.refine((v) => v > 0, 'must be positive');

export const modelSchema = z
  .object({
    ...header,
    name: z.enum(MODEL_NAMES),
    beta: positive,
    hidden: z.literal(256),
    epochs: z.number().int().min(1),
    viewRadius: positive,
    quantization: z.object({ scheme: z.string().min(1), w2Rows: z.literal(256), w2Cols: z.literal(784) }),
    decoder: z.object({
      w1: vector(2 * 256),
      b1: vector(256),
      w2: z.object({ scale: positive, int8: base64 }),
      b2: vector(784),
    }),
    posterior: z.object({
      count: z.number().int().min(100),
      mu: z.array(pair),
      sigma: z.array(z.tuple([positive, positive])),
      kl: z.array(finite.refine((v) => v >= 0, 'KL cannot be negative')),
      reconAtMean: z.array(finite.refine((v) => v >= 0)),
    }),
    curves: z
      .array(
        z.object({
          epoch: z.number().int().min(1),
          trainRecon: finite,
          trainKl: finite,
          testRecon: finite,
          testKl: finite,
        }),
      )
      .min(3),
    test: z.object({ recon: finite, reconAtMean: finite, kl: finite, negElbo: finite, objective: finite }),
    references: z.array(z.object({ z: pair, pixels: z.array(finite.refine((v) => v >= 0 && v <= 1)).length(784) })).min(3),
  })
  .superRefine((m, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    if (base64Length(m.decoder.w2.int8) !== 256 * 784) issue('decoder.w2.int8 must hold 256 x 784 bytes');
    const n = m.posterior.count;
    if (m.posterior.mu.length !== n || m.posterior.sigma.length !== n || m.posterior.kl.length !== n) {
      issue('posterior arrays must have `count` entries');
    }
  });

export type DigitsFile = z.infer<typeof digitsSchema>;
export type ModelFile = z.infer<typeof modelSchema>;
