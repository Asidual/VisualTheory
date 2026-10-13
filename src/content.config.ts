import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { areaSchema, lessonMetaSchema, modulesFileSchema } from './content/schemas';

const areas = defineCollection({
  loader: file('src/content/areas.yaml'),
  schema: areaSchema,
});

// One modules.yaml per area: `<area>/modules.yaml`, entry id = area folder name.
const modules = defineCollection({
  loader: glob({
    pattern: '*/modules.yaml',
    base: './src/content',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: modulesFileSchema,
});

// `<area>/lessons/<slug>/meta.yaml`, entry id = lesson slug.
const lessons = defineCollection({
  loader: glob({
    pattern: '*/lessons/*/meta.yaml',
    base: './src/content',
    generateId: ({ entry }) => entry.split('/')[2],
  }),
  schema: lessonMetaSchema,
});

// `<area>/lessons/<slug>/<lang>.<theory|exercises>.mdx`, entry id = `<slug>/<lang>.<part>`.
const lessonBodies = defineCollection({
  loader: glob({
    pattern: '*/lessons/*/*.mdx',
    base: './src/content',
    generateId: ({ entry }) => {
      const parts = entry.split('/');
      return `${parts[2]}/${parts[3].replace(/\.mdx$/, '')}`;
    },
  }),
});

export const collections = { areas, modules, lessons, lessonBodies };
