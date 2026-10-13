import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Absolute path of `src/content` (overridable with VT_CONTENT_ROOT to test against a fixture tree). */
export const contentRoot = process.env.VT_CONTENT_ROOT
  ? resolve(process.env.VT_CONTENT_ROOT)
  : join(projectRoot, 'src', 'content');

/** Reads and parses a YAML file (absolute path, or relative to `src/content`). */
export function readYaml(path: string): unknown {
  const absolute = resolve(contentRoot, path);
  return parse(readFileSync(absolute, 'utf-8'));
}

/** Every lesson folder `src/content/<area>/lessons/<slug>/`. */
export function listLessonDirs(): { area: string; slug: string; dir: string }[] {
  const result: { area: string; slug: string; dir: string }[] = [];
  if (!existsSync(contentRoot)) return result;
  for (const area of readdirSync(contentRoot)) {
    const lessonsDir = join(contentRoot, area, 'lessons');
    if (!existsSync(lessonsDir) || !statSync(lessonsDir).isDirectory()) continue;
    for (const slug of readdirSync(lessonsDir)) {
      const dir = join(lessonsDir, slug);
      if (statSync(dir).isDirectory()) result.push({ area, slug, dir });
    }
  }
  return result;
}
