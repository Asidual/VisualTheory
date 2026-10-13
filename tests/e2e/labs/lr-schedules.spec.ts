import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the lr-schedules lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'lr-schedules' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`lr-schedules lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('easy scenario: step decay converges, switching to constant leaves a noise floor', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-outcome', 'converged');
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-outcome', 'noisy');
      await expect(lab.locator('button[data-kind="constant"]')).toHaveAttribute('aria-pressed', 'true');
      expect(errors).toEqual([]);
    });

    test('hard scenario diverges without warmup and trains with it', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-outcome', 'diverged');
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-outcome', 'converged');
      expect(errors).toEqual([]);
    });

    test('the peak learning rate slider works with the keyboard and changes the readout', async ({ page }) => {
      const lab = await openLab(page, lang);
      const before = await lab.getByTestId('readout-eta').textContent();
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('ArrowLeft');
      await expect(lab.getByTestId('readout-eta')).not.toHaveText(before ?? '');
    });

    test('the new-noise button changes the final loss but keeps the scenario outcome', async ({ page }) => {
      const lab = await openLab(page, lang);
      const before = await lab.getByTestId('readout-final').textContent();
      await lab.getByTestId('new-noise').click();
      await expect(lab.getByTestId('readout-final')).not.toHaveText(before ?? '');
      await expect(lab).toHaveAttribute('data-outcome', 'converged');
    });

    test('warmup and decay sliders appear only for the step and exponential schedules', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab.locator('input[type=range]')).toHaveCount(5); // eta_max, W, gamma, S, inspected step
      await lab.locator('button[data-kind="cosine"]').click();
      await expect(lab.locator('input[type=range]')).toHaveCount(3); // eta_max, W, inspected step
    });
  });
}
