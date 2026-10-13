import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the word-embeddings lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'word-embeddings' };

const words = {
  it: { queen: 're − uomo + donna ≈ regina', king: 're', moscow: 'Mosca', startLabel: 'Parola di partenza a' },
  en: { queen: 'king − man + woman ≈ queen', king: 'king', moscow: 'Moscow', startLabel: 'Starting word a' },
} as const;

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];
  const text = words[lang];

  test.describe(`word-embeddings lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('the medium scenario solves king - man + woman and the prompt for lambda = 0 returns the first word', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.getByTestId('lab-status')).toContainText(text.queen);
      await expect(lab.getByTestId('lab-status')).toContainText('0.997');

      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-top')).toHaveText(text.king);
      await expect(lab.getByTestId('guided-explanation')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('the number of neighbours follows the first slider', async ({ page }) => {
      const lab = await openLab(page, lang);
      const items = lab.getByTestId('lab-neighbors').locator('li');
      await expect(items).toHaveCount(5);
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('ArrowRight');
      await slider.press('ArrowRight');
      await expect(items).toHaveCount(7);
      await expect(lab.getByTestId('readout-k')).toHaveText('7');
    });

    test('choosing another starting word re-ranks the neighbours', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByLabel(text.startLabel).selectOption('Paris');
      await expect(lab.getByTestId('lab-neighbors').locator('li').first()).toContainText(text.moscow);
    });

    test('the lambda slider appears only for analogies and the view can be rotated', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab.locator('input[type=range]')).toHaveCount(2); // k, yaw
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.locator('input[type=range]')).toHaveCount(3); // k, lambda, yaw
      const chart = lab.getByTestId('lab-chart');
      const before = await chart.innerHTML();
      const yaw = lab.locator('input[type=range]').nth(2);
      await yaw.focus();
      await yaw.press('ArrowRight');
      await yaw.press('ArrowRight');
      await expect.poll(async () => chart.innerHTML()).not.toBe(before);
    });

    test('the preview slider moves the query point and updates the sentence', async ({ page }) => {
      await page.goto(lessonUrl(lang, lesson));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      const slider = preview.locator('input[type=range]');
      await slider.fill('0');
      await expect(preview.getByTestId('lab-status')).toContainText('λ = 0.00');
      await slider.fill('500');
      await expect(preview.getByTestId('lab-status')).toContainText('λ = 1.00');
    });
  });
}
