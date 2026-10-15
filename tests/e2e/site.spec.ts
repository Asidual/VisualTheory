import { expect, test } from '@playwright/test';
import { hasHorizontalScroll, langs, lessonUrl, publishedLessons, trackErrors, ui as dictionaries } from './helpers';

const pilot = publishedLessons().find((lesson) => lesson.slug === 'gradient-descent');

test.describe('root redirect', () => {
  test.describe('Italian browser', () => {
    test.use({ locale: 'it-IT' });
    test('/ goes to /it/', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/it\/$/);
    });
  });

  test.describe('English browser', () => {
    test.use({ locale: 'en-US' });
    test('/ goes to /en/', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/en\/$/);
    });
  });
});

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`home (${lang})`, () => {
    test('shows the three areas, planned ones as coming soon', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(`/${lang}/`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${ui['home.heroTitle']} ${ui['home.heroTitleEm']}`);

      const cards = page.getByTestId('area-card');
      await expect(cards).toHaveCount(3);
      await expect(page.getByTestId('coming-soon')).toHaveCount(2);
      await expect(page.getByTestId('coming-soon').first()).toHaveText(ui['home.comingSoon']);

      const rl = page.locator('[data-area="reinforcement-learning"]');
      await expect(rl).toContainText(ui['home.comingSoon']);
      await expect(rl.getByRole('link')).toHaveCount(0);

      const dl = page.locator('[data-area="deep-learning"]');
      await expect(dl.locator('.area-modules > li')).toHaveCount(10);
      await expect(dl.locator('.area-module-dots .is-published')).toHaveCount(publishedLessons().length);
      await dl.getByRole('link', { name: ui['home.exploreArea'] }).click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/deep-learning/$`));
      expect(errors).toEqual([]);
    });

    test('the hero call to action opens the first lesson', async ({ page }) => {
      await page.goto(`/${lang}/`);
      await page.getByTestId('start-cta').click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/deep-learning/vectors-matrices/$`));
    });
  });

  test.describe(`area map (${lang})`, () => {
    test('lists the 10 modules; published lessons link, others are marked coming soon', async ({ page }) => {
      await page.goto(`/${lang}/deep-learning/`);
      await expect(page.getByTestId('module')).toHaveCount(10);

      const published = page.locator('.module-lesson[data-published="true"]');
      const pending = page.locator('.module-lesson[data-published="false"]');
      await expect(published.locator('a')).toHaveCount(await published.count());
      expect(await published.count()).toBeGreaterThan(0);
      // Once the whole curriculum is published there is no pending lesson left to check.
      if ((await pending.count()) > 0) {
        await expect(pending.first().locator('a')).toHaveCount(0);
        await expect(pending.first()).toContainText(ui['lesson.comingSoon']);
      }
    });

    test('links the pilot lesson', async ({ page }) => {
      test.skip(!pilot, 'pilot lesson not published yet');
      await page.goto(`/${lang}/deep-learning/`);
      const link = page.locator(`a[href$="/${lang}/deep-learning/gradient-descent/"]`);
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`/${lang}/deep-learning/gradient-descent/$`));
    });
  });

  test.describe(`notation (${lang})`, () => {
    test('renders the nine conventions with KaTeX', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(`/${lang}/notation/`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(ui['notation.title']);
      await expect(page.locator('tbody tr')).toHaveCount(9);
      expect(await page.locator('tbody .katex').count()).toBeGreaterThanOrEqual(18);
      expect(errors).toEqual([]);
    });
  });
}

test.describe('language switch', () => {
  const pages: [string, string][] = [
    ['/it/', '/en/'],
    ['/it/deep-learning/', '/en/deep-learning/'],
    ['/it/notation/', '/en/notation/'],
    ['/en/notation/', '/it/notation/'],
    ['/it/deep-learning/#m2', '/en/deep-learning/#m2'],
  ];

  for (const [from, to] of pages) {
    test(`${from} -> ${to}`, async ({ page }) => {
      await page.goto(from);
      await page.locator('[data-lang-switch]').click();
      await expect(page).toHaveURL(new RegExp(`${to.replace(/[/#]/g, (c) => `\\${c}`)}$`));
    });
  }

  test('keeps the fragment on a lesson page', async ({ page }) => {
    test.skip(!pilot, 'pilot lesson not published yet');
    await page.goto(`${lessonUrl('it', pilot!)}#exercises`);
    await page.locator('[data-lang-switch]').click();
    await expect(page).toHaveURL(new RegExp(`${lessonUrl('en', pilot!)}#exercises$`));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test.describe('theme toggle', () => {
  test.use({ colorScheme: 'light' });

  const ui = dictionaries.it;

  test('switches theme, updates its label and persists across reloads', async ({ page }) => {
    await page.goto('/it/');
    const toggle = page.locator('[data-theme-toggle]');
    const root = page.locator('html');
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveAttribute('aria-label', ui['theme.toNight']);
    const lightBg = await background();

    await toggle.click();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-label', ui['theme.toDay']);
    await expect(toggle).toHaveAttribute('title', ui['theme.toDay']);
    await expect.poll(background).not.toBe(lightBg);

    await page.reload();
    await expect(root).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveAttribute('aria-label', ui['theme.toDay']);

    await toggle.click();
    await expect(root).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveAttribute('aria-label', ui['theme.toNight']);
  });

  test('follows the OS preference when nothing is saved', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/it/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-label', ui['theme.toDay']);
  });
});

test.describe('layout', () => {
  test.use({ viewport: { width: 390, height: 800 } });

  for (const path of ['/it/', '/it/deep-learning/', '/it/notation/']) {
    test(`no horizontal scroll on mobile: ${path}`, async ({ page }) => {
      await page.goto(path);
      expect(await hasHorizontalScroll(page)).toBe(false);
    });
  }

  test('skip link targets the main content', async ({ page }) => {
    await page.goto('/it/');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toHaveAttribute('href', '#main');
  });
});
