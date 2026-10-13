import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { parse } from 'yaml';

export const root = resolve(import.meta.dirname, '../..');
const contentRoot = join(root, 'src/content');

export type Lang = 'it' | 'en';
export const langs: Lang[] = ['it', 'en'];

export interface LessonInfo {
  area: string;
  slug: string;
  prerequisites: string[];
}

/** Every published lesson: a folder `src/content/<area>/lessons/<slug>/meta.yaml`. */
export function publishedLessons(): LessonInfo[] {
  if (!existsSync(contentRoot)) return [];
  const lessons: LessonInfo[] = [];
  for (const area of readdirSync(contentRoot, { withFileTypes: true })) {
    const lessonsDir = join(contentRoot, area.name, 'lessons');
    if (!area.isDirectory() || !existsSync(lessonsDir)) continue;
    for (const slug of readdirSync(lessonsDir, { withFileTypes: true })) {
      const metaFile = join(lessonsDir, slug.name, 'meta.yaml');
      if (!slug.isDirectory() || !existsSync(metaFile)) continue;
      const meta = parse(readFileSync(metaFile, 'utf8')) as { prerequisites?: string[] };
      lessons.push({
        area: area.name,
        slug: slug.name,
        prerequisites: meta.prerequisites ?? [],
      });
    }
  }
  return lessons;
}

export function lessonUrl(lang: Lang, lesson: Pick<LessonInfo, 'area' | 'slug'>): string {
  return `/${lang}/${lesson.area}/${lesson.slug}/`;
}

/** 1x1 transparent PNG. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Keeps the tests offline and deterministic: thumbnails and the YouTube embed are stubbed. */
export async function stubExternalMedia(page: Page): Promise<void> {
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stub</title>' }),
  );
}

/** Collects console errors and uncaught exceptions for the lifetime of the page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

/** True when the page scrolls horizontally. */
export async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

/** UI dictionaries, read from disk (Playwright's ESM loader has no JSON imports). */
export const ui: Record<Lang, Record<string, string>> = {
  it: JSON.parse(readFileSync(join(root, 'src/i18n/it.json'), 'utf8')),
  en: JSON.parse(readFileSync(join(root, 'src/i18n/en.json'), 'utf8')),
};

/** Scrolls an island's content into view and waits until Astro has hydrated it (`client:visible`). */
export async function hydrated(locator: Locator): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await expect(locator.locator('xpath=ancestor::astro-island[1]')).not.toHaveAttribute('ssr', /.*/);
}
