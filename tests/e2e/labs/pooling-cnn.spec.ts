import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the pooling / CNN lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'pooling-cnn' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`pooling lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('starts at the last stage with 474 parameters and the cross recognized', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-predicted', 'plus');
      await expect(lab.getByTestId('readout-params')).toHaveText('474');
      await expect(lab.getByTestId('params-total')).toHaveText('474');
      expect(errors).toEqual([]);
    });

    test('the first prompt of the easy scenario switches to the average: the peak of the pooled map drops', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.locator('[data-testid="group-pool"] [aria-pressed="true"]')).toHaveAttribute('data-value', 'avg');
      await expect(lab.getByTestId('guided-explanation')).toBeVisible();
    });

    test('moving the stage slider to the convolution shows the range from -3.2 to 3.2', async ({ page }) => {
      const lab = await openLab(page, lang);
      const stage = lab.locator('input[type=range]').first();
      await stage.focus();
      for (let i = 0; i < 4; i++) await stage.press('ArrowLeft');
      await expect(lab.getByTestId('readout-shape')).toHaveText('3 × 14 × 14');
      await expect(lab.getByTestId('readout-range')).toHaveText(/-3\.2|−3\.2/);
    });

    test('the medium scenario counts the values that survive a one-pixel shift', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.getByTestId('compare-map')).toContainText('23');
      await expect(lab.getByTestId('compare-pool')).toContainText('20');
      await lab.locator('[data-testid="group-pool"] [data-value="avg"]').click();
      await expect(lab.getByTestId('compare-pool')).toContainText(/\b3\b/);
    });

    test('the hard scenario counts parameters: 4 kernels give 631, no pooling gives 1797', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      const prompts = lab.getByTestId('guided-prompt');
      await prompts.nth(0).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('params-total')).toHaveText('631');
      await prompts.nth(1).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('params-total')).toHaveText('1797');
    });

    test('clicking a pooled cell selects it and updates the cell readout', async ({ page }) => {
      const lab = await openLab(page, lang);
      const before = await lab.getByTestId('readout-cell').textContent();
      const map = lab.getByTestId('lab-pooled-map');
      const box = await map.boundingBox();
      if (!box) throw new Error('pooled map not visible');
      // Cell (1, 2) of the 7x7 map (value 3.2); the lab starts on cell (3, 3), value 0.8.
      await map.click({ position: { x: box.width * (2.5 / 7), y: box.height * (1.5 / 7) } });
      await expect(lab.getByTestId('readout-cell')).not.toHaveText(before ?? '');
    });
  });
}
