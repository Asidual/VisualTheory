import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { notationRows } from '../../src/content/notation';
import { areaSchema, lessonMetaSchema, modulesFileSchema } from '../../src/content/schemas';
import { labIds } from '../../src/labs/registry';
import { contentRoot, readYaml } from '../helpers/content-fs';

const areas = z.array(areaSchema).parse(readYaml('areas.yaml'));
const dlModules = modulesFileSchema.parse(readYaml('deep-learning/modules.yaml'));
const dlLessons = dlModules.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));

describe('areas.yaml', () => {
  it('declares deep-learning (active), reinforcement-learning and frontier (planned)', () => {
    expect(areas.map((a) => [a.id, a.status])).toEqual([
      ['deep-learning', 'active'],
      ['reinforcement-learning', 'planned'],
      ['frontier', 'planned'],
    ]);
  });

  it('has unique ids', () => {
    expect(new Set(areas.map((a) => a.id)).size).toBe(areas.length);
  });

  it('numbers the areas 1, 2, 3… in file order', () => {
    expect(areas.map((a) => a.order)).toEqual(areas.map((_, i) => i + 1));
  });

  it('gives every active area a modules.yaml whose `area` matches its id', () => {
    for (const area of areas.filter((a) => a.status === 'active')) {
      const path = join(contentRoot, area.id, 'modules.yaml');
      expect(existsSync(path), path).toBe(true);
      expect(modulesFileSchema.parse(readYaml(path)).area).toBe(area.id);
    }
  });
});

describe('deep-learning/modules.yaml', () => {
  it('has modules m0..m9 in order', () => {
    expect(dlModules.modules.map((m) => m.id)).toEqual(Array.from({ length: 10 }, (_, i) => `m${i}`));
    expect(dlModules.modules.map((m) => m.order)).toEqual(Array.from({ length: 10 }, (_, i) => i));
  });

  it('has unique slugs and unique codes', () => {
    const slugs = dlLessons.map((l) => l.slug);
    const codes = dlLessons.map((l) => l.code);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('prefixes every code with its module order', () => {
    for (const l of dlLessons) {
      expect(l.code.split('.')[0], l.code).toBe(String(l.module.order));
    }
  });

  it('numbers lessons consecutively inside each module, starting at 1', () => {
    for (const m of dlModules.modules) {
      const minors = m.lessons.map((l) => Number(l.code.split('.')[1])).sort((a, b) => a - b);
      expect(minors, m.id).toEqual(minors.map((_, i) => i + 1));
    }
  });

  it('does not contain Deep RL (moved to the RL area)', () => {
    expect(dlLessons.some((l) => /reinforcement|deep-rl/.test(l.slug))).toBe(false);
  });

  it('contains the contract slugs', () => {
    const bySlug = new Map(dlLessons.map((l) => [l.slug, l.code]));
    const expected: Record<string, string> = {
      'vectors-matrices': '0.1',
      'derivatives-chain-rule': '0.3',
      gradient: '0.4',
      perceptron: '1.1',
      'space-warping': '1.4',
      'loss-functions': '2.1',
      'gradient-descent': '2.2',
      backpropagation: '2.3',
      'weight-init': '2.7',
      overfitting: '3.1',
      'augmentation-early-stopping': '3.6',
      convolution: '4.1',
      'padding-stride-receptive-field': '4.2',
      'word-embeddings': '6.1',
      'self-attention': '7.1',
      sampling: '7.5',
      'mechanistic-interpretability': '9.4',
    };
    for (const [slug, code] of Object.entries(expected)) {
      expect(bySlug.get(slug), slug).toBe(code);
    }
  });

  it('marks 12 MVP lessons, all of which have a lab id', () => {
    const mvp = dlLessons.filter((l) => l.wave === 'mvp').map((l) => l.slug);
    expect(mvp).toHaveLength(12);
    for (const slug of mvp) expect((labIds as readonly string[]).includes(slug), slug).toBe(true);
  });
});

describe('schemas', () => {
  const langText = { it: 'a', en: 'b' };
  const video = { youtubeId: 'IHZwWFHWa-w', title: 't', channel: 'c', lang: 'en', why: langText };
  const reading = { title: 'r', url: 'https://example.com/', kind: 'book' };
  const meta = {
    slug: 'gradient-descent',
    level: 'base',
    readingMinutes: 25,
    oneLiner: langText,
    knowledge: { it: ['a'], en: ['b'] },
    lab: 'gradient-descent',
    videos: [video, video],
    readings: [reading],
  };

  it('accepts a minimal valid lesson meta and applies defaults', () => {
    const parsed = lessonMetaSchema.parse(meta);
    expect(parsed.prerequisites).toEqual([]);
    expect(parsed.videos[0].start).toBe(0);
  });

  it.each([
    ['one video', { videos: [video] }],
    ['five videos', { videos: Array(5).fill(video) }],
    ['no readings', { readings: [] }],
    ['four readings', { readings: Array(4).fill(reading) }],
    ['bad youtube id', { videos: [{ ...video, youtubeId: 'short' }, video] }],
    ['unknown lab', { lab: 'nope' }],
    ['bad url', { readings: [{ ...reading, url: 'not a url' }] }],
    ['uneven knowledge', { knowledge: { it: ['a', 'b'], en: ['a'] } }],
    ['bad slug', { slug: 'Bad_Slug' }],
    ['zero minutes', { readingMinutes: 0 }],
    ['empty translation', { oneLiner: { it: '', en: 'x' } }],
  ])('rejects %s', (_name, patch) => {
    expect(lessonMetaSchema.safeParse({ ...meta, ...patch }).success).toBe(false);
  });
});

describe('notation.ts', () => {
  it('has the 9 rows of spec 9.2', () => {
    expect(notationRows).toHaveLength(9);
  });

  it('has non-empty translations and TeX that KaTeX renders strictly', () => {
    for (const row of notationRows) {
      expect(row.object.it.length).toBeGreaterThan(0);
      expect(row.object.en.length).toBeGreaterThan(0);
      expect(() => katex.renderToString(row.tex, { throwOnError: true })).not.toThrow();
      expect(() => katex.renderToString(row.example, { throwOnError: true })).not.toThrow();
    }
  });
});
