import { getCollection, getEntry } from 'astro:content';
import { flattenCurriculum, type CurriculumLesson } from './curriculum';
import type { Area, ModulesFile } from '../content/schemas';

export async function getAreas(): Promise<Area[]> {
  const entries = await getCollection('areas');
  return entries.map((entry) => entry.data).sort((a, b) => a.order - b.order);
}

/** Slugs of the lessons that exist on disk (one `meta.yaml` per lesson). */
export async function getPublishedSlugs(): Promise<Set<string>> {
  const entries = await getCollection('lessons');
  return new Set(entries.map((entry) => entry.id));
}

export async function getModulesFile(area: string): Promise<ModulesFile> {
  const entry = await getEntry('modules', area);
  if (!entry) throw new Error(`Missing modules.yaml for area: ${area}`);
  return entry.data;
}

/** Every area's lessons in reading order, flagged as published or not. */
export async function getCurriculum(): Promise<CurriculumLesson[]> {
  const [areas, published] = await Promise.all([getAreas(), getPublishedSlugs()]);
  const files = await Promise.all(areas.filter((a) => a.status === 'active').map((a) => getModulesFile(a.id)));
  return files.flatMap((file) => flattenCurriculum(file, published));
}
