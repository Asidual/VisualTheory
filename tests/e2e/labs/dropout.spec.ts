import { expect, test } from '@playwright/test';
import { hydrated, langs, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of lesson 3.3 (the generic lab contract is covered by lesson.spec.ts).
const url = (lang: string) => `/${lang}/deep-learning/dropout/`;

for (const lang of langs) {
  test.describe(`dropout lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('trains in the browser and reports overfitting at p = 0', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      // The losses show "…" until the live training has finished.
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await expect(lab).toHaveAttribute('data-outcome', 'overfit');
      await expect(lab.getByTestId('readout-p')).toHaveText('0.00');
      await expect(lab.getByTestId('lab-status')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('the p slider changes the readout and the number of switched-off units', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      const dropped = () => lab.locator('[data-testid="lab-chart"] [data-dropped="true"]').count();
      expect(await dropped()).toBe(0);

      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('End');
      await expect(lab.getByTestId('readout-p')).toHaveText('0.80');
      await expect(lab.getByTestId('readout-factor')).toHaveText('5');
      expect(await dropped()).toBeGreaterThan(8);
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await expect(lab).toHaveAttribute('data-outcome', 'underfit');
    });

    test('forgetting the scaling is reported as a disagreement between training and inference', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab).toHaveAttribute('data-outcome', 'good');
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await expect(lab).toHaveAttribute('data-outcome', 'mismatch');
      await expect(lab.getByTestId('readout-factor')).toHaveText(/1/);
    });

    test('the player replays the training from step 0 and the step button draws a new mask', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await lab.locator('.lk-steps-buttons button').nth(2).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('0');
      const caption = lab.getByTestId('diagram-caption');
      const before = await caption.textContent();
      await lab.locator('.lk-steps-buttons button').nth(1).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('1');
      expect(await caption.textContent()).not.toBe(before);
    });

    test('with reduced motion the preview does not move by itself', async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await context.newPage();
      await stubExternalMedia(page);
      await page.goto(url(lang));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      const before = await preview.locator('svg').innerHTML();
      await page.waitForTimeout(2200);
      expect(await preview.locator('svg').innerHTML()).toBe(before);
      await context.close();
    });
  });
}
