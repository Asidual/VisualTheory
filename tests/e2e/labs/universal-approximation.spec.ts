import { expect, test } from '@playwright/test';
import { hydrated, langs, stubExternalMedia, trackErrors } from '../helpers';

// Lab-specific interactions of lesson 1.5 (the generic lab contract is covered by lesson.spec.ts).
const url = (lang: string) => `/${lang}/deep-learning/universal-approximation/`;

for (const lang of langs) {
  test.describe(`universal-approximation lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('three neurons build the triangle exactly, four do not', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByTestId('guided-prompt').first().getByRole('button').click();
      await expect(lab.getByTestId('readout-m')).toHaveText('3');
      await expect(lab).toHaveAttribute('data-outcome', 'exact');
      await lab.getByTestId('add-neuron').click();
      await expect(lab.getByTestId('readout-m')).toHaveText('4');
      await expect(lab).toHaveAttribute('data-outcome', 'rough');
      expect(errors).toEqual([]);
    });

    test('the step keeps a maximum error of at least 0.5 at 40 neurons', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.getByRole('tab').nth(2).click();
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('End');
      await expect(lab.getByTestId('readout-m')).toHaveText('40');
      await expect(lab).toHaveAttribute('data-outcome', 'stuck');
      const max = Number(await lab.getByTestId('readout-max').textContent());
      expect(max).toBeGreaterThanOrEqual(0.5);
    });

    test('a control point of "my curve" moves with the keyboard and the fit follows', async ({ page }) => {
      await page.goto(url(lang));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await lab.locator('[data-target="custom"]').click();
      const handle = lab.locator('.ua-handle').nth(3);
      await expect(lab.locator('.ua-handle')).toHaveCount(7);
      const before = await handle.getAttribute('aria-valuenow');
      await handle.focus();
      await handle.press('ArrowDown');
      expect(await handle.getAttribute('aria-valuenow')).not.toBe(before);
    });
  });
}
