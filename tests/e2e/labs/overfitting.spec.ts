import { expect, test } from '@playwright/test';
import { hydrated, langs, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of lesson 3.1 (the generic lab contract is covered by lesson.spec.ts).
const url = (lang: string) => `/${lang}/deep-learning/overfitting/`;

for (const lang of langs) {
  test.describe(`overfitting lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('loads the precomputed data and shows the fit, the readout and a diagnosis', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      // The losses show "…" until data/overfitting/easy.json has been fetched.
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await expect(lab.locator('.ov-fit-line')).toHaveCount(1);
      await expect(lab.getByTestId('lab-status')).toBeVisible();
      await expect(lab).toHaveAttribute('data-outcome', 'good');
      expect(errors).toEqual([]);
    });

    test('the degree slider changes the readout, the badge and the fitted curve', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');

      const slider = lab.locator('input[type=range]').first();
      const curve = () => lab.locator('.ov-fit-line').getAttribute('d');
      const before = await curve();
      await slider.focus();
      await slider.press('Home');
      await expect(lab.getByTestId('readout-degree')).toHaveText('1');
      await expect(lab).toHaveAttribute('data-outcome', 'underfit');
      expect(await curve()).not.toBe(before);

      await slider.press('End');
      await expect(lab.getByTestId('readout-degree')).toHaveText('15');
      await expect(lab.getByTestId('readout-params')).toHaveText('16');
    });

    test('a guided prompt of the hard scenario produces the announced overfitting', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab.getByRole('tab').nth(2)).toHaveAttribute('aria-selected', 'true');
      await expect(lab.getByTestId('readout-train')).not.toHaveText('…');
      await expect(lab).toHaveAttribute('data-outcome', 'good');

      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
      await expect(lab.getByTestId('readout-degree')).toHaveText('15');
      await expect(lab).toHaveAttribute('data-outcome', 'overfit');
    });

    test('the bias and variance view adds two rows to the readout and back', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await expect(lab.getByTestId('readout-bias2')).toHaveCount(0);
      await lab.locator('.lab-toolbar button').nth(1).click();
      await expect(lab.getByTestId('readout-bias2')).toBeVisible();
      await expect(lab.getByTestId('readout-variance')).toBeVisible();
      await lab.locator('.lab-toolbar button').nth(0).click();
      await expect(lab.getByTestId('readout-bias2')).toHaveCount(0);
    });

    test('the preview sweeps the degree by itself and stops when the learner takes over', async ({ page }) => {
      await page.goto(url(lang));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      const value = preview.getByTestId('degree-value');
      await expect.poll(async () => Number(await value.textContent()), { timeout: 10_000 }).toBeGreaterThan(5);
      await preview.locator('input[type=range]').focus();
      await preview.locator('input[type=range]').press('Home');
      await expect(value).toHaveText('1');
      await page.waitForTimeout(1200);
      await expect(value).toHaveText('1');
    });

    test('the preview reports a data loading error instead of waiting forever', async ({ page }) => {
      await page.route('**/data/**', (route) => route.abort());
      await page.goto(url(lang));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      await expect(preview.getByRole('alert')).toHaveText(ui[lang]['lab.loadError']);
    });

    test('with reduced motion the preview does not sweep', async ({ browser }) => {
      const context = await browser.newContext({ reducedMotion: 'reduce' });
      const page = await context.newPage();
      await stubExternalMedia(page);
      await page.goto(url(lang));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      await expect(preview.getByTestId('degree-value')).toHaveText('15');
      await context.close();
    });
  });
}
