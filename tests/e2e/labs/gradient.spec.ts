import { expect, test } from '@playwright/test';
import { hydrated, langs, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of lesson 0.4 (the generic lab contract is covered by lesson.spec.ts).
const url = (lang: string) => `/${lang}/deep-learning/gradient/`;

for (const lang of langs) {
  test.describe(`gradient lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('the full lab shows the arrows of the easy scenario and its readout', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await expect(lab.getByTestId('readout-f')).toHaveText('3');
      await expect(lab.getByTestId('readout-fx')).toHaveText('3');
      await expect(lab.getByTestId('readout-fy')).toHaveText('3');
      await expect(lab.getByTestId('readout-norm')).toHaveText('4.24');
      await expect(lab.locator('.lab-gradient-grad')).toHaveCount(1);
      await expect(lab.locator('.lab-gradient-dir')).toHaveCount(1);
      expect(errors).toEqual([]);
    });

    test('the direction slider changes D_u f and the status badge', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      const direction = lab.locator('input[type=range]').nth(2);
      await direction.focus();
      await direction.press('Home');
      await expect(lab.getByTestId('direction-value')).toHaveText('0°');
      await expect(lab.getByTestId('readout-directional')).toHaveText('3');
      // The easy scenario's gradient points at 45°: pick it with the guided prompt.
      await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('direction-value')).toHaveText('45°');
      await expect(lab.getByTestId('readout-directional')).toHaveText('4.24');
      await expect(lab).toHaveAttribute('data-relation', 'ascent');
      await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-directional')).toHaveText('0');
      await expect(lab).toHaveAttribute('data-relation', 'level');
    });

    test('clicking on the chart moves the point', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      const chart = lab.getByTestId('lab-chart');
      const box = await chart.boundingBox();
      expect(box).not.toBeNull();
      const before = await lab.getByTestId('readout-f').textContent();
      // Left quarter, upper quarter of the chart: x ≈ -1, y ≈ 1 on the domain [-2, 2]².
      await chart.click({ position: { x: box!.width * 0.25, y: box!.height * 0.25 } });
      await expect(lab.getByTestId('readout-f')).not.toHaveText(before ?? '');
      await expect(lab.getByTestId('point-x-value')).toHaveText('-1.00');
      await expect(lab.getByTestId('point-y-value')).toHaveText('1.00');
    });

    test('the saddle prompt moves to the origin: zero gradient, no arrow, flat status', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(1).click();
      await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-norm')).toHaveText('0');
      await expect(lab.getByTestId('readout-angle')).toHaveText('—');
      await expect(lab).toHaveAttribute('data-relation', 'flat');
      await expect(lab.locator('.lab-gradient-grad')).toHaveCount(0);
    });

    test('the valley prompt shows an angle of about 84 degrees between -grad f and the minimum', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(2).click();
      await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-norm')).toHaveText('20.1');
      await expect(lab.getByTestId('readout-angle')).toHaveText('84°');
      await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: ui[lang]['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-angle')).toHaveText('122°');
    });

    test('the preview arrow follows the slider and stays attached to the point', async ({ page }) => {
      await page.goto(url(lang));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      const arrow = preview.locator('path.lab-gradient-grad');
      const before = await arrow.getAttribute('d');
      const slider = preview.locator('input[type=range]');
      await slider.focus();
      await slider.press('End');
      await expect(preview.getByTestId('position-value')).toHaveText('360°');
      expect(await arrow.getAttribute('d')).not.toBe(before);
    });
  });
}
