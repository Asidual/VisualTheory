import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the self-attention lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'self-attention' };
const cat = { it: 'gatto', en: 'cat' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`self-attention lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('clicking a word shows its scores, weights and output (worked example of the lesson)', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: cat[lang], exact: true }).click();
      await expect(lab.getByTestId('readout-q')).toHaveText('(0.5, 1.5)');
      await expect(lab.getByTestId('readout-max')).toHaveText('0.647');
      await expect(lab.getByTestId('readout-output')).toHaveText('(0.267, 0.663)');
      await expect(lab.getByTestId('sa-score-table').locator('tbody tr')).toHaveCount(5);
      expect(errors).toEqual([]);
    });

    test('the scaling toggle sharpens the weights (0.647 -> 0.776 for the first scenario)', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: cat[lang], exact: true }).click();
      const toggle = lab.getByTestId('sa-scaling-toggle');
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');
      await expect(lab.getByTestId('readout-max')).toHaveText('0.776');
    });

    test('the query slider walks through the words with the keyboard', async ({ page }) => {
      const lab = await openLab(page, lang);
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      const before = await lab.getByTestId('readout-q').textContent();
      await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-q')).not.toHaveText(before ?? '');
    });

    test('hard scenario: removing the scaling saturates the softmax, the dimension slider fixes it', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-regime', 'selective');
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-regime', 'saturated');
      await expect(lab.getByTestId('lab-status')).toBeVisible();
      await expect(lab.getByTestId('guided-explanation')).toBeVisible();

      // Lower the dimension with the keyboard until the softmax is no longer saturated (d = 4 is enough).
      const dim = lab.locator('input[type=range]').nth(1);
      await dim.focus();
      for (let i = 0; i < 4; i++) await dim.press('ArrowLeft');
      await expect(lab).toHaveAttribute('data-regime', 'selective');
      expect(errors).toEqual([]);
    });

    test('easy scenario shows the plane with the Q and K arrows; the hard one does not', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab.getByTestId('lab-plane')).toBeVisible();
      await lab.getByRole('tab').nth(2).click();
      await expect(lab.getByTestId('lab-plane')).toHaveCount(0);
    });
  });
}
