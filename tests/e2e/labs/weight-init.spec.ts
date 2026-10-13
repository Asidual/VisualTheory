import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of the weight-init lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'weight-init' };
const constantLabel = { it: 'Costante 0.1', en: 'Constant 0.1' };

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`weight-init lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('easy starts stable with 8 panels; N(0, 1) saturates the units', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-regime', 'stable');
      await expect(lab.locator('.wi-panel')).toHaveCount(8);
      await lab.getByRole('button', { name: 'N(0, 1)', exact: true }).click();
      await expect(lab).toHaveAttribute('data-regime', 'saturated');
      await expect(lab.getByRole('button', { name: 'N(0, 1)', exact: true })).toHaveAttribute('aria-pressed', 'true');
      expect(errors).toEqual([]);
    });

    test('the depth slider changes the number of panels and the readout', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab.getByTestId('readout-depth')).toHaveText('8');
      const depth = lab.locator('input[type=range]').first();
      await depth.focus();
      await depth.press('ArrowRight');
      await expect(lab.getByTestId('readout-depth')).toHaveText('9');
      await expect(lab.locator('.wi-panel')).toHaveCount(9);
    });

    test('medium: tiny weights vanish, constant weights give identical units', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await expect(lab).toHaveAttribute('data-regime', 'vanishing');
      await lab.getByRole('button', { name: constantLabel[lang], exact: true }).click();
      await expect(lab).toHaveAttribute('data-regime', 'symmetric');
      await expect(lab.getByTestId('readout-distinct')).toHaveText('1 / 100');
    });

    test('hard: ReLU with Xavier vanishes, the He prompt makes it stable and shows the ReLU legend', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-regime', 'vanishing');
      await expect(lab.locator('.wi-panel')).toHaveCount(10);
      await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab).toHaveAttribute('data-regime', 'stable');
      await expect(lab.getByTestId('guided-explanation')).toBeVisible();
    });
  });
}
