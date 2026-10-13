import { z } from 'astro/zod';
import { labIds } from '../labs/registry';

export const langText = z.object({ it: z.string().min(1), en: z.string().min(1) });

export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const areaSchema = z.object({
  id: slug,
  /** Display order ("01", "02", …): the file loader does not keep the YAML order. */
  order: z.number().int().positive(),
  status: z.enum(['active', 'planned']),
  title: langText,
  summary: langText,
});

export const curriculumLessonSchema = z.object({
  slug,
  code: z.string().regex(/^\d+\.\d+$/),
  wave: z.enum(['mvp', 'second', 'advanced']),
  title: langText,
});

export const moduleSchema = z.object({
  id: z.string().regex(/^m\d+$/),
  order: z.number().int().min(0),
  title: langText,
  lessons: z.array(curriculumLessonSchema).min(1),
});

export const modulesFileSchema = z.object({
  area: slug,
  modules: z.array(moduleSchema).min(1),
});

export const videoSchema = z.object({
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string().min(1),
  channel: z.string().min(1),
  lang: z.enum(['it', 'en']),
  start: z.number().int().min(0).default(0),
  why: langText,
});

export const readingSchema = z.object({
  title: z.string().min(1),
  url: z.url(),
  kind: z.enum(['book', 'article', 'course', 'interactive', 'video']),
});

export const lessonMetaSchema = z.object({
  slug,
  level: z.enum(['base', 'intermediate', 'advanced']),
  readingMinutes: z.number().int().positive(),
  oneLiner: langText,
  prerequisites: z.array(slug).default([]),
  knowledge: z
    .object({ it: z.array(z.string().min(1)), en: z.array(z.string().min(1)) })
    .refine((k) => k.it.length === k.en.length, {
      message: 'knowledge must have the same number of items in it and en',
    }),
  lab: z.enum(labIds),
  videos: z.array(videoSchema).min(2).max(4),
  readings: z.array(readingSchema).min(1).max(3),
});

export type Area = z.infer<typeof areaSchema>;
export type ModulesFile = z.infer<typeof modulesFileSchema>;
export type ModuleData = z.infer<typeof moduleSchema>;
export type CurriculumLessonData = z.infer<typeof curriculumLessonSchema>;
export type LessonMeta = z.infer<typeof lessonMetaSchema>;
export type Video = z.infer<typeof videoSchema>;
export type Reading = z.infer<typeof readingSchema>;
