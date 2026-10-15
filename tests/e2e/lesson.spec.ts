import { expect, test, type Page } from '@playwright/test';
import {
  hasHorizontalScroll,
  hydrated,
  langs,
  lessonUrl,
  publishedLessons,
  stubExternalMedia,
  trackErrors,
  ui as dictionaries,
} from './helpers';

const lessons = publishedLessons();
const publishedSlugs = new Set(lessons.map((lesson) => lesson.slug));

const sectionIds = ['nutshell', 'preview', 'theory', 'exercises', 'references', 'lab'] as const;

async function topOf(page: Page, selector: string): Promise<number> {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return box.y + (await page.evaluate(() => window.scrollY));
}

for (const lesson of lessons) {
  for (const lang of langs) {
    const ui = dictionaries[lang];
    const url = lessonUrl(lang, lesson);

    test.describe(`${lesson.slug} (${lang})`, () => {
      test.beforeEach(async ({ page }) => {
        await stubExternalMedia(page);
      });

      test('renders the header, sections in order and no console errors', async ({ page }) => {
        const errors = trackErrors(page);
        await page.goto(url);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByTestId('lesson-header')).toContainText(ui['lesson.prerequisites']);

        const tops: number[] = [];
        for (const id of sectionIds) {
          await expect(page.locator(`section#${id}`)).toHaveCount(1);
          tops.push(await topOf(page, `section#${id}`));
        }
        expect(tops, 'sections must follow nutshell, preview, theory, exercises, references, lab').toEqual([...tops].sort((a, b) => a - b));
        expect(await topOf(page, '[data-testid="lesson-nav"]')).toBeGreaterThan(tops[tops.length - 1]);

        // Walk down the page so every client:visible island hydrates before checking for errors.
        for (const id of sectionIds) await page.locator(`section#${id}`).scrollIntoViewIfNeeded();
        await page.getByTestId('lesson-nav').scrollIntoViewIfNeeded();
        expect(errors).toEqual([]);
      });

      test('has no horizontal scroll on a phone', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.goto(url);
        for (const id of sectionIds) await page.locator(`section#${id}`).scrollIntoViewIfNeeded();
        expect(await hasHorizontalScroll(page)).toBe(false);
      });

      test('preview lab shows a chart', async ({ page }) => {
        await page.goto(url);
        const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
        await hydrated(preview);
        await expect(preview.locator('svg, canvas').first()).toBeVisible();
      });

      test('full lab reacts to its first slider', async ({ page }) => {
        await page.goto(url);
        const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
        await hydrated(lab);
        const slider = lab.locator('input[type=range]').first();
        await expect(slider).toBeVisible();

        const snapshot = async () =>
          [
            await lab.getByTestId('lab-readout').textContent(),
            // The contract asks for a readout OR a status: a view without lab-status must not wait for one.
            (await lab.getByTestId('lab-status').count()) > 0 ? await lab.getByTestId('lab-status').first().textContent() : '',
          ].join('|');
        const before = await snapshot();
        const current = Number(await slider.inputValue());
        await slider.fill(String(current < 500 ? 800 : 200));
        await expect.poll(snapshot).not.toBe(before);
      });

      // Lab contract (plan §3.8, spec §9.1): checked for every published lesson, so a new lab cannot skip it.
      test('lab has 3 scenarios, at least 3 guided prompts, a legend and a minimal preview', async ({ page }) => {
        await page.goto(url);
        const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
        await hydrated(preview);
        expect(await preview.locator('input, button, select, textarea').count(), 'preview has at most 1 control').toBeLessThanOrEqual(1);
        await expect(preview.getByTestId('lab-legend')).toHaveCount(0);
        await expect(preview.getByTestId('guided-prompt')).toHaveCount(0);

        const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
        await hydrated(lab);
        const tabs = lab.getByRole('tab');
        await expect(tabs).toHaveCount(3);
        let prompts = 0;
        for (let index = 0; index < 3; index++) {
          await tabs.nth(index).click();
          await expect(tabs.nth(index)).toHaveAttribute('aria-selected', 'true');
          const count = await lab.getByTestId('guided-prompt').count();
          expect(count, `scenario ${index + 1} needs at least one guided prompt`).toBeGreaterThanOrEqual(1);
          prompts += count;
        }
        expect(prompts).toBeGreaterThanOrEqual(3);
        await expect(lab.getByTestId('lab-legend')).toBeVisible();
        await expect(lab.getByTestId('lab-readout')).toBeVisible();
      });

      test('every slider of the full lab can be moved with the arrow keys and has its own label', async ({ page }) => {
        await page.goto(url);
        const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
        await hydrated(lab);
        const sliders = lab.locator('input[type=range]');
        const total = await sliders.count();
        expect(total).toBeGreaterThanOrEqual(1);
        // Pin each slider by its id: moving one slider may hide another (multi-head-attention hides the
        // word slider when d_model is not the toy 8), which would shift positional indices.
        const ids = await sliders.evaluateAll((els) => els.map((el) => el.id));
        for (let index = 0; index < total; index++) {
          const slider = ids[index] ? lab.locator(`input[type=range][id="${ids[index]}"]`) : sliders.nth(index);
          if ((await slider.count()) === 0) continue; // hidden by a slider moved earlier
          await expect(slider, `slider ${index + 1} needs an accessible name`).toHaveAccessibleName(/\S/);
          const text = async () => `${await slider.inputValue()}|${await slider.getAttribute('aria-valuetext')}`;
          for (const key of ['ArrowRight', 'ArrowLeft']) {
            await slider.focus();
            const before = await text();
            await slider.press(key);
            await slider.press(key);
            const after = await text();
            if (after !== before) break;
            expect(key, `slider ${index + 1} did not move with ArrowRight nor ArrowLeft`).not.toBe('ArrowLeft');
          }
        }
      });

      test('has no duplicate element ids once the labs are hydrated', async ({ page }) => {
        await page.goto(url);
        await hydrated(page.locator('#preview [data-testid="lab"]'));
        await hydrated(page.locator('#lab [data-testid="lab"]'));
        const duplicates = await page.evaluate(() => {
          const seen = new Map<string, number>();
          document.querySelectorAll('[id]').forEach((el) => seen.set(el.id, (seen.get(el.id) ?? 0) + 1));
          return [...seen].filter(([, count]) => count > 1).map(([id]) => id);
        });
        expect(duplicates).toEqual([]);
      });

      test('guided prompt explains what happened', async ({ page }) => {
        await page.goto(url);
        const prompt = page.locator('#lab').getByTestId('guided-prompt').first();
        await hydrated(prompt);
        await prompt.getByRole('button', { name: ui['lab.tryIt'] }).click();
        await expect(page.locator('#lab').getByTestId('guided-explanation').first()).toBeVisible();
      });

      test('a quiz gives feedback', async ({ page }) => {
        await page.goto(url);
        const quiz = page.locator('#exercises').getByTestId('quiz').first();
        await hydrated(quiz);
        const feedback = quiz.getByTestId('quiz-feedback');
        await expect(feedback).toBeEmpty();
        await quiz.locator('input').first().check();
        await quiz.getByRole('button', { name: ui['quiz.check'] }).click();
        await expect(feedback).not.toBeEmpty();
      });

      test('a pen-and-paper solution opens', async ({ page }) => {
        await page.goto(url);
        const solution = page.locator('#exercises').getByTestId('solution').first();
        await solution.scrollIntoViewIfNeeded();
        await expect(solution).not.toHaveAttribute('open', '');
        await solution.locator('summary').first().click();
        await expect(solution).toHaveAttribute('open', '');
      });

      test('video facade loads a youtube-nocookie iframe on click only', async ({ page }) => {
        await page.goto(url);
        await expect(page.getByTestId('video-iframe')).toHaveCount(0);
        const facade = page.getByTestId('video-embed').first();
        await facade.scrollIntoViewIfNeeded();
        await facade.click();
        const iframe = page.getByTestId('video-iframe').first();
        await expect(iframe).toBeVisible();
        const src = (await iframe.getAttribute('src')) ?? '';
        expect(src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?/);
        expect(src).toContain('autoplay=1');
        expect(src).toContain('start=');
      });

      test('prerequisites link only to published lessons', async ({ page }) => {
        await page.goto(url);
        const items = page.getByTestId('prerequisite');
        await expect(items).toHaveCount(lesson.prerequisites.length);
        for (const [index, slug] of lesson.prerequisites.entries()) {
          const item = items.nth(index);
          if (publishedSlugs.has(slug)) {
            await expect(item.locator('a')).toHaveAttribute('href', new RegExp(`/${lang}/${lesson.area}/${slug}/$`));
          } else {
            await expect(item.locator('a')).toHaveCount(0);
            await expect(item).toContainText(ui['lesson.comingSoon']);
          }
        }
      });

      test('language switch keeps the lesson and the fragment', async ({ page }) => {
        const other = lang === 'it' ? 'en' : 'it';
        await page.goto(`${url}#references`);
        await page.locator('[data-lang-switch]').click();
        await expect(page).toHaveURL(new RegExp(`${lessonUrl(other, lesson)}#references$`));
        await expect(page.locator('html')).toHaveAttribute('lang', other);
        await expect(page.getByTestId('lesson')).toHaveAttribute('data-lesson', lesson.slug);
      });

      // Theory sub-headings have language-specific slugs: the switch must land on the same section.
      test('language switch from a theory sub-section lands on the same section', async ({ page }) => {
        const other = lang === 'it' ? 'en' : 'it';
        await page.goto(url);
        const links = page.locator('[data-testid="toc"] .toc-sub a[data-toc-link]:not([data-toc-link^="ex-"])');
        const count = await links.count();
        expect(count).toBeGreaterThanOrEqual(4);
        const index = Math.min(2, count - 1);
        const mine = (await links.nth(index).getAttribute('data-toc-link')) as string;
        await links.nth(index).click();
        await expect(page).toHaveURL(new RegExp(`#${mine}$`));

        await page.locator('[data-lang-switch]').click();
        await expect(page.locator('html')).toHaveAttribute('lang', other);
        const theirs = await page.evaluate(() => decodeURIComponent(location.hash.slice(1)));
        expect(theirs).not.toBe('');
        // `lang` is set as soon as <html> is parsed: wait (with retries) for the body to contain the target.
        await expect(page.locator(`[id="${theirs}"]`), `#${theirs} must exist in the ${other} page`).toHaveCount(1);
        // The same position in the table of contents of the other language.
        const otherLinks = page.locator('[data-testid="toc"] .toc-sub a[data-toc-link]:not([data-toc-link^="ex-"])');
        await expect(otherLinks.nth(index)).toHaveAttribute('data-toc-link', theirs);
      });
    });
  }
}
