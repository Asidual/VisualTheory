import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the convolution lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'convolution' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`convolution lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('the first prompt of the easy scenario puts the window on the left edge: dot product 3.2', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-pos')).toHaveText('(6, 3)');
      await expect(lab.getByTestId('readout-dot')).toHaveText('3.2');
      await expect(lab.getByTestId('guided-explanation')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('moving the sliders moves the window and updates the dot product', async ({ page }) => {
      const lab = await openLab(page, lang);
      // Easy scenario: Sobel x, window at (6, 6) inside the bright square -> 0.
      await expect(lab.getByTestId('readout-pos')).toHaveText('(6, 6)');
      await expect(lab.getByTestId('readout-dot')).toHaveText('0');
      const col = lab.locator('input[type=range]').nth(1);
      await col.focus();
      for (let i = 0; i < 3; i++) await col.press('ArrowLeft');
      await expect(lab.getByTestId('readout-pos')).toHaveText('(6, 3)');
      await expect(lab.getByTestId('readout-dot')).toHaveText('3.2');
    });

    test('editing a kernel weight changes the output and the kernel sum', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-preset="identity"]').click();
      await expect(lab.getByTestId('readout-dot')).toHaveText('0.9');
      await expect(lab.getByTestId('readout-ksum')).toHaveText('1');
      await lab.getByTestId('kernel-1-1').fill('2');
      await expect(lab.getByTestId('readout-dot')).toHaveText('1.8');
      await expect(lab.getByTestId('readout-ksum')).toHaveText('2');
      // negative numbers can be typed (the cell keeps the raw text while it is being edited)
      await lab.getByTestId('kernel-1-1').fill('-1');
      await expect(lab.getByTestId('readout-dot')).toHaveText('-0.9');
    });

    test('play fills the whole output map', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: '4×' }).click();
      await lab.getByRole('button', { name: ui['lab.reset'] }).click();
      await lab.getByRole('button', { name: ui['lab.play'] }).click();
      await expect(lab.getByTestId('lab-step-count')).toHaveText(/195\D+195/, { timeout: 15_000 });
      await expect(lab.getByTestId('readout-pos')).toHaveText('(13, 13)');
    });

    test('the hard scenario reports when the hidden kernel is found', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab.getByTestId('lab-target-map')).toBeVisible();
      await expect(lab).toHaveAttribute('data-matched', 'false');
      await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-matched', 'true');
      await expect(lab.getByTestId('readout-error')).toHaveText('0');
      // true convolution turns the antisymmetric kernel into its opposite: the match is lost
      await lab.getByRole('checkbox').check();
      await expect(lab).toHaveAttribute('data-matched', 'false');
    });
  });
}
