import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the probability and information lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'probability-information' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`probability-information lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('starts with the biased coin: H(P) = 0.469 bit, H(P, Q) = 1 bit, KL = 0.531 bit', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab.getByTestId('readout-entropy')).toHaveText('0.469 bit');
      await expect(lab.getByTestId('readout-cross')).toHaveText('1 bit');
      await expect(lab.getByTestId('readout-kl')).toHaveText('0.531 bit');
      await expect(lab.getByTestId('readout-sum')).toHaveText('1 bit');
      await expect(lab.getByTestId('lab-curve-chart')).toBeVisible();
      expect(errors).toEqual([]);
    });

    test('the first slider is P(first outcome): a fair coin has entropy 1 bit', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('input[type=range]').first().fill('500');
      await expect(lab.getByTestId('readout-entropy')).toHaveText('1 bit');
      await expect(lab).toHaveAttribute('data-regime', 'matched');
    });

    test('hard scenario: excluding outcome D shows ∞, never NaN, and the reverse KL stays finite', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-regime', 'impossible');
      await expect(lab.getByTestId('readout-cross')).toHaveText('∞');
      await expect(lab.getByTestId('readout-kl')).toHaveText('∞');
      await expect(lab.getByTestId('readout-kl-reverse')).toHaveText('0.415 bit');
      await expect(lab.getByTestId('lab-status')).not.toContainText('NaN');
      expect(await lab.textContent()).not.toMatch(/NaN|Infinity/);
      expect(errors).toEqual([]);
    });

    test('switching to nats rescales every quantity by ln 2', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: /nat/ }).click();
      await expect(lab).toHaveAttribute('data-unit', 'nat');
      await expect(lab.getByTestId('readout-entropy')).toHaveText('0.325 nat');
      await lab.getByRole('button', { name: /bit/ }).click();
      await expect(lab.getByTestId('readout-entropy')).toHaveText('0.469 bit');
    });

    test('the curve chart appears only with two outcomes', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab.getByTestId('lab-curve-chart')).toHaveCount(0);
      await lab.getByRole('tab').nth(0).click();
      await expect(lab.getByTestId('lab-curve-chart')).toBeVisible();
    });
  });
}
