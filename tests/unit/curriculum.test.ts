import { describe, expect, it } from 'vitest';
import {
  compareCodes,
  findLesson,
  flattenCurriculum,
  lessonNeighbors,
  resolvePrerequisites,
} from '../../src/lib/curriculum';
import type { ModulesFile } from '../../src/content/schemas';

const title = (s: string) => ({ it: `${s}-it`, en: `${s}-en` });
const lesson = (slug: string, code: string, wave: 'mvp' | 'second' | 'advanced' = 'mvp') => ({
  slug,
  code,
  wave,
  title: title(slug),
});

// Deliberately unsorted: modules out of order, lessons out of order, "2.10" after "2.2".
const file: ModulesFile = {
  area: 'deep-learning',
  modules: [
    {
      id: 'm2',
      order: 2,
      title: title('m2'),
      lessons: [lesson('ten', '2.10'), lesson('second', '2.2'), lesson('first', '2.1')],
    },
    { id: 'm1', order: 1, title: title('m1'), lessons: [lesson('intro', '1.1')] },
  ],
};

const all = flattenCurriculum(file, new Set(['intro', 'second', 'ten']));

describe('compareCodes', () => {
  it('compares numerically per part', () => {
    expect(compareCodes('2.10', '2.2')).toBeGreaterThan(0);
    expect(compareCodes('2.2', '2.10')).toBeLessThan(0);
    expect(compareCodes('1.9', '2.1')).toBeLessThan(0);
    expect(compareCodes('3.1', '3.1')).toBe(0);
    expect(compareCodes('10.1', '9.5')).toBeGreaterThan(0);
  });

  it('sorts with Array.sort', () => {
    expect(['2.10', '2.2', '1.5', '2.1'].sort(compareCodes)).toEqual(['1.5', '2.1', '2.2', '2.10']);
  });
});

describe('flattenCurriculum', () => {
  it('orders modules by order and lessons by code', () => {
    expect(all.map((l) => l.code)).toEqual(['1.1', '2.1', '2.2', '2.10']);
  });

  it('copies area and module info on every lesson', () => {
    const first = all.find((l) => l.slug === 'first');
    expect(first).toMatchObject({
      area: 'deep-learning',
      moduleId: 'm2',
      moduleOrder: 2,
      moduleTitle: title('m2'),
      wave: 'mvp',
      title: title('first'),
    });
  });

  it('flags published lessons from the given set', () => {
    expect(all.map((l) => [l.slug, l.published])).toEqual([
      ['intro', true],
      ['first', false],
      ['second', true],
      ['ten', true],
    ]);
  });

  it('does not mutate the input file', () => {
    expect(file.modules.map((m) => m.id)).toEqual(['m2', 'm1']);
    expect(file.modules[0].lessons.map((l) => l.code)).toEqual(['2.10', '2.2', '2.1']);
  });
});

describe('findLesson', () => {
  it('finds a lesson by slug', () => {
    expect(findLesson(all, 'second').code).toBe('2.2');
  });

  it('throws on unknown slug', () => {
    expect(() => findLesson(all, 'nope')).toThrow('Unknown lesson slug: nope');
  });
});

describe('lessonNeighbors', () => {
  it('skips unpublished lessons', () => {
    // order: intro(pub) first(unpub) second(pub) ten(pub)
    expect(lessonNeighbors(all, 'second')).toEqual({
      prev: findLesson(all, 'intro'),
      next: findLesson(all, 'ten'),
    });
  });

  it('returns null at the ends', () => {
    expect(lessonNeighbors(all, 'intro').prev).toBeNull();
    expect(lessonNeighbors(all, 'ten').next).toBeNull();
  });

  it('works from an unpublished lesson, using the nearest published ones', () => {
    const n = lessonNeighbors(all, 'first');
    expect(n.prev?.slug).toBe('intro');
    expect(n.next?.slug).toBe('second');
  });

  it('stays within the same area', () => {
    const other = flattenCurriculum(
      { area: 'reinforcement-learning', modules: [{ id: 'm0', order: 0, title: title('r'), lessons: [lesson('rl-1', '0.1')] }] },
      new Set(['rl-1']),
    );
    const both = [...all, ...other];
    expect(lessonNeighbors(both, 'ten').next).toBeNull();
    expect(lessonNeighbors(both, 'rl-1').prev).toBeNull();
  });

  it('throws on unknown slug', () => {
    expect(() => lessonNeighbors(all, 'nope')).toThrow('Unknown lesson slug: nope');
  });
});

describe('resolvePrerequisites', () => {
  it('resolves slugs in order, keeping the published flag', () => {
    const resolved = resolvePrerequisites(all, ['first', 'intro']);
    expect(resolved.map((l) => [l.slug, l.published])).toEqual([
      ['first', false],
      ['intro', true],
    ]);
  });

  it('returns an empty array for no prerequisites', () => {
    expect(resolvePrerequisites(all, [])).toEqual([]);
  });

  it('throws on unknown slug', () => {
    expect(() => resolvePrerequisites(all, ['intro', 'ghost'])).toThrow('Unknown lesson slug: ghost');
  });
});
