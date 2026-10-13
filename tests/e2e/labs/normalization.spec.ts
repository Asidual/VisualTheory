import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the normalization lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'normalization' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`normalization lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('easy: BatchNorm standardizes the highlighted column; the batch size slider changes the readout', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-status', 'batchStats');
      await expect(lab.getByTestId('readout-mean-out')).toHaveText('0');
      await expect(lab.getByTestId('readout-batch')).toHaveText('8');
      const batch = lab.locator('input[type=range]').first();
      await batch.focus();
      await batch.press('ArrowLeft');
      await expect(lab.getByTestId('readout-batch')).toHaveText('7');
      expect(errors).toEqual([]);
    });

    test('clicking a column header moves the highlighted feature', async ({ page }) => {
      const lab = await openLab(page, lang);
      const header = lab.getByTestId('lab-matrix-in').locator('button.nm-head').nth(5);
      await header.click();
      await expect(header).toHaveAttribute('aria-pressed', 'true');
      await expect(lab.getByTestId('readout-group')).toContainText('6');
    });

    test('hard: B = 1 collapses every output to beta; steps then inference make the running statistics usable', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-status', 'pair');
      await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-status', 'single');
      await expect(lab.getByTestId('readout-std-out')).toHaveText('0');
      await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-status', 'stale');
      await lab.getByTestId('guided-prompt').nth(3).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-status', 'runningOk');
      await expect(lab.getByTestId('readout-t')).toHaveText('100');
    });

    test('medium: LayerNorm keeps no running statistics, the step button only draws a new batch', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.locator('[data-testid="lab-trace-mean"]')).toHaveCount(0);
      await lab.getByTestId('lab-next').click();
      await expect(lab.getByTestId('lab-stream-info')).toContainText('1');
      await expect(lab.getByTestId('readout-mean-out')).toHaveText('0');
    });

    test('no horizontal scroll at phone width', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      const lab = await openLab(page, lang);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await expect(lab).toBeVisible();
    });
  });
}
