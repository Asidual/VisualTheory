import { z } from 'astro/zod';

/**
 * Schema of `public/data/word-embeddings/embeddings.json`, the downloadable copy of the toy embedding space
 * that scripts/precompute/word-embeddings.py writes next to `embeddings.ts` (the file the lab actually imports).
 */
export const groupSchema = z.enum(['people', 'countries', 'capitals', 'animals', 'food', 'tech', 'verbs', 'adjectives']);

export const wordSchema = z.object({
  id: z.string().min(1),
  it: z.string().min(1),
  en: z.string().min(1),
  group: groupSchema,
  vec: z.tuple([z.number(), z.number(), z.number()]),
});

export const embeddingsFileSchema = z.object({
  lab: z.literal('word-embeddings'),
  seed: z.number().int(),
  version: z.number().int().positive(),
  dimensions: z.literal(3),
  words: z.array(wordSchema).length(60),
});

export type EmbeddingsFile = z.infer<typeof embeddingsFileSchema>;
