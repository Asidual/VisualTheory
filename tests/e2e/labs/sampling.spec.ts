import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the sampling lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'sampling' };
const paris = { it: 'Parigi', en: 'Paris' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`sampling lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('T = 0 is greedy: one survivor, and every draw is the same token', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-survivors')).toHaveText('1 / 10');
      await expect(lab.getByTestId('readout-temperature')).toHaveText('0 (greedy)');
      await expect(lab).toHaveAttribute('data-regime', 'deterministic');
      for (let i = 0; i < 3; i++) await lab.getByTestId('sm-sample').click();
      const draws = lab.getByTestId('sm-draws').locator('li');
      await expect(draws).toHaveCount(3);
      await expect(draws).toHaveText([paris[lang], paris[lang], paris[lang]]);
      expect(errors).toEqual([]);
    });

    test('Sample x100 fills the history and the counter; changing a slider clears the draws', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByTestId('sm-sample-100').click();
      await expect(lab.getByTestId('sm-draws').locator('li')).toHaveCount(16);
      await expect(lab.locator('.sm-summary')).toContainText('100');
      const temperature = lab.locator('input[type=range]').first();
      await temperature.focus();
      await temperature.press('ArrowLeft');
      await expect(lab.getByTestId('sm-draws').locator('li')).toHaveCount(0);
    });

    test('medium scenario: top-k = 3 keeps 3 tokens and about half of the probability', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-survivors')).toHaveText('3 / 10');
      await expect(lab.getByTestId('readout-mass')).toHaveText(/^50\.\d%$/);
    });

    test('hard scenario starts risky; top-p 0.8 removes the noise tail', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-regime', 'risky');
      await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-survivors')).toHaveText('3 / 13');
      await expect(lab.getByTestId('readout-risk')).toHaveText('0.0%');
      await expect(lab).toHaveAttribute('data-regime', 'balanced');
      expect(errors).toEqual([]);
    });

    test('the top-k and top-p sliders can be moved with the keyboard and show "off" at the limit', async ({ page }) => {
      const lab = await openLab(page, lang);
      const off = lang === 'it' ? 'spento' : 'off';
      await expect(lab.getByTestId('top-k-value')).toHaveText(off);
      await expect(lab.getByTestId('top-p-value')).toHaveText(off);
      const topK = lab.locator('input[type=range]').nth(1);
      await topK.focus();
      await topK.press('ArrowLeft');
      await expect(lab.getByTestId('top-k-value')).toHaveText('9');
      await expect(lab.getByTestId('readout-survivors')).toHaveText('9 / 10');
    });
  });
}
