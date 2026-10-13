import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the sgd-minibatch lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'sgd-minibatch' };
const labels = {
  it: { epoch: 'Per epoca', shuffle: 'Nuovo mescolamento' },
  en: { epoch: 'Per epoch', shuffle: 'New shuffle' },
};

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`sgd-minibatch lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('starts with B = 16, so an epoch has 7 iterations', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab.getByTestId('readout-batch')).toHaveText('16');
      await expect(lab.getByTestId('readout-ipe')).toHaveText('7');
      expect(errors).toEqual([]);
    });

    test('easy scenario: B = N makes an epoch a single iteration and the run converges', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-batch')).toHaveText('100');
      await expect(lab.getByTestId('readout-ipe')).toHaveText('1');
      await expect(lab).toHaveAttribute('data-outcome', 'converged');
    });

    test('hard scenario: B = 1 with a large learning rate diverges', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-outcome', 'noisy');
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('readout-batch')).toHaveText('1');
      await expect(lab.getByTestId('readout-ipe')).toHaveText('100');
      await expect(lab).toHaveAttribute('data-outcome', 'diverged');
      expect(errors).toEqual([]);
    });

    test('the batch size slider moves with the keyboard through powers of two, ending at N', async ({ page }) => {
      const lab = await openLab(page, lang);
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-batch')).toHaveText('32');
      await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-batch')).toHaveText('64');
      await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-batch')).toHaveText('100');
    });

    test('"new shuffle" changes the shuffle number; the epoch axis shows its hint', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: labels[lang].shuffle }).click();
      await expect(lab.getByText(/(n\.|no\.) 1/)).toBeVisible();
      const epoch = lab.getByRole('button', { name: labels[lang].epoch });
      await epoch.click();
      await expect(epoch).toHaveAttribute('aria-pressed', 'true');
      await expect(lab.getByTestId('lab-loss-chart')).toBeVisible();
    });
  });
}
