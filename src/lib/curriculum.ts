import type { LangText } from '../i18n';
import type { ModulesFile } from '../content/schemas';

export interface CurriculumLesson {
  area: string;
  moduleId: string;
  moduleOrder: number;
  moduleTitle: LangText;
  slug: string;
  code: string;
  wave: 'mvp' | 'second' | 'advanced';
  title: LangText;
  published: boolean;
}

/** Compares lesson codes numerically per part, so that '2.10' > '2.2'. */
export function compareCodes(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Flattens an area's modules into reading order: modules by `order`, lessons by `code`. */
export function flattenCurriculum(file: ModulesFile, published: ReadonlySet<string>): CurriculumLesson[] {
  return [...file.modules]
    .sort((a, b) => a.order - b.order)
    .flatMap((module) =>
      [...module.lessons]
        .sort((a, b) => compareCodes(a.code, b.code))
        .map((lesson) => ({
          area: file.area,
          moduleId: module.id,
          moduleOrder: module.order,
          moduleTitle: module.title,
          slug: lesson.slug,
          code: lesson.code,
          wave: lesson.wave,
          title: lesson.title,
          published: published.has(lesson.slug),
        })),
    );
}

export function findLesson(all: CurriculumLesson[], slug: string): CurriculumLesson {
  const lesson = all.find((l) => l.slug === slug);
  if (!lesson) throw new Error(`Unknown lesson slug: ${slug}`);
  return lesson;
}

/** Nearest published lessons before and after `slug`, within the same area. */
export function lessonNeighbors(
  all: CurriculumLesson[],
  slug: string,
): { prev: CurriculumLesson | null; next: CurriculumLesson | null } {
  const current = findLesson(all, slug);
  const sameArea = all.filter((l) => l.area === current.area);
  const index = sameArea.indexOf(current);
  const prev = sameArea.slice(0, index).reverse().find((l) => l.published) ?? null;
  const next = sameArea.slice(index + 1).find((l) => l.published) ?? null;
  return { prev, next };
}

export function resolvePrerequisites(all: CurriculumLesson[], slugs: readonly string[]): CurriculumLesson[] {
  return slugs.map((slug) => findLesson(all, slug));
}
