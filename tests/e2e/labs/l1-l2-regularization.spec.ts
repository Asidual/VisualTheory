import { expect, test } from '@playwright/test';
import { hydrated, langs, stubExternalMedia, trackErrors } from '../helpers';

// Lab-specific interactions of lesson 3.2 (the generic lab contract is covered by lesson.spec.ts).
const url = (lang: string) => `/${lang}/deep-learning/l1-l2-regularization/`;

for (const lang of langs) {
  test.describe(`l1-l2-regularization lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('shows both charts and a readout without errors', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await expect(lab.getByTestId('lab-chart')).toBeVisible();
      await expect(lab.getByTestId('lab-path-chart')).toBeVisible();
      await expect(lab.getByTestId('readout-zeros')).toHaveText('0');
      expect(errors).toEqual([]);
    });

    test('the medium scenario with L1 puts the minimizer on a corner of the diamond', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.getByTestId('readout-zeros')).toHaveText('0');
      await lab.getByTestId('guided-prompt').first().getByRole('button').click();
      await expect(lab.getByTestId('readout-theta2')).toHaveText('0');
      await expect(lab.getByTestId('readout-zeros')).toHaveText('1');
      await expect(lab).toHaveAttribute('data-status', 'sparse');
    });

    test('switching to L2 never gives an exact zero, and the elastic net shows the mix slider', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(1).click();
      await lab.locator('[data-penalty="l2"]').click();
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('End');
      await expect(lab.getByTestId('readout-zeros')).toHaveText('0');
      expect(await lab.locator('input[type=range]').count()).toBe(1);
      await lab.locator('[data-penalty="elastic"]').click();
      expect(await lab.locator('input[type=range]').count()).toBe(2);
    });

    test('the penalty selector does not scroll horizontally on a phone', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
