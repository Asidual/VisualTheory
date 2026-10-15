import { expect, test, type Locator, type Page } from '@playwright/test';
import { hasHorizontalScroll, hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of lesson 4.6 (the generic lab contract is covered by lesson.spec.ts).
// Written for the CI run; the author of the lesson did not run it.
const lesson = { area: 'deep-learning', slug: 'cnn-interpretability' };
const labels = {
  it: { clear: 'Cancella', retry: 'Riprova' },
  en: { clear: 'Clear', retry: 'Try again' },
} as const;

/** Opens the full lab and waits until the weights are loaded (the root then carries data-prediction). */
async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab).toHaveAttribute('data-prediction', /\d/);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];
  const tryIt = { name: ui['lab.tryIt'] };

  test.describe(`cnn-interpretability lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('loads the trained network and explains the predicted class of the clean 3 with the saliency', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-prediction', '3');
      await expect(lab).toHaveAttribute('data-method', 'saliency');
      await expect(lab.getByTestId('readout-prob')).toHaveText('100.0%');
      await expect(lab.getByTestId('readout-class')).toHaveText('3');
      await expect(lab.getByTestId('readout-score')).toHaveText('14');
      expect(errors).toEqual([]);
    });

    test('the three scenarios start on the saliency, on Grad-CAM (50 cells of 64) and on the gradient ascent (nothing computed yet)', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-scenario="medium"]').click();
      await expect(lab).toHaveAttribute('data-method', 'gradcam');
      await expect(lab.getByTestId('readout-metric')).toHaveText('50 / 64');
      await lab.locator('[data-scenario="hard"]').click();
      await expect(lab).toHaveAttribute('data-method', 'ascent');
      await expect(lab).toHaveAttribute('data-status', 'idle');
      await expect(lab.getByTestId('readout-step')).toHaveText('0 / 60');
      for (const id of ['readout-score', 'readout-prob', 'readout-pred']) await expect(lab.getByTestId(id)).toHaveText('—');
    });

    test('easy, first prompt: occlusion with a patch of 6 finds a drop of about 8.6 on the digit', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByTestId('guided-prompt').first().getByRole('button', tryIt).click();
      await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
      await expect(lab).toHaveAttribute('data-method', 'occlusion');
      await expect(lab.getByTestId('readout-metric')).toHaveText(/^8\.6/);
      await expect(lab.getByTestId('lab-chart')).toBeVisible();
    });

    test('the class slider moves from the keyboard and explains another class of the same digit', async ({ page }) => {
      const lab = await openLab(page, lang);
      const slider = lab.locator('input[type=range]').first();
      await slider.focus();
      await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-class')).toHaveText('4');
      await expect(lab).toHaveAttribute('data-prediction', '3'); // the digit and its prediction do not change
    });

    test('the sample buttons work from the keyboard and the method buttons switch the map', async ({ page }) => {
      const lab = await openLab(page, lang);
      const seven = lab.locator('[data-sample="d7"]');
      await seven.focus();
      await page.keyboard.press('Enter');
      await expect(lab).toHaveAttribute('data-prediction', '7');
      await expect(lab.getByTestId('readout-class')).toHaveText('7');
      await lab.locator('[data-method="gradxinput"]').click();
      await expect(lab).toHaveAttribute('data-method', 'gradxinput');
      await expect(lab.locator('[data-method="gradxinput"]')).toHaveAttribute('aria-pressed', 'true');
      await lab.locator('[data-method="gradcam"]').click();
      await expect(lab.getByTestId('lab-alpha')).toBeVisible();
      await expect(lab.getByTestId('lab-raw')).toBeVisible();
    });

    test('medium, third prompt: the Grad-CAM of class 9 on the ambiguous 4/9 is empty (0 cells of 64)', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-scenario="medium"]').click();
      await lab.getByTestId('guided-prompt').nth(2).getByRole('button', tryIt).click();
      await expect(lab.getByTestId('readout-class')).toHaveText('9');
      await expect(lab.getByTestId('readout-metric')).toHaveText('0 / 64');
      await expect(lab).toHaveAttribute('data-status', 'empty');
    });

    test('hard, first prompt: the ascent has already reached step 60 with 99.9% on an image that is not a digit', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-scenario="hard"]').click();
      await lab.getByTestId('guided-prompt').first().getByRole('button', tryIt).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('60 / 60');
      await expect(lab.getByTestId('readout-prob')).toHaveText('99.9%');
      await expect(lab).toHaveAttribute('data-status', 'fooled');
    });

    test('hard: Reset and One step walk through the ascent, and the readouts stay at a dash until the first step', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-scenario="hard"]').click();
      await lab.getByRole('button', { name: new RegExp(ui['lab.reset']) }).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('0 / 60');
      await expect(lab.getByTestId('readout-prob')).toHaveText('—');
      await lab.getByRole('button', { name: new RegExp(ui['lab.step']) }).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('1 / 60');
      await expect(lab.getByTestId('readout-prob')).toHaveText(/%$/);
    });

    test('hard, second and fourth prompts: gradient × input barely changes with random weights, Grad-CAM does', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.locator('[data-scenario="hard"]').click();
      await lab.getByTestId('guided-prompt').nth(1).getByRole('button', tryIt).click();
      await expect(lab).toHaveAttribute('data-rho', '0.99');
      await expect(lab).toHaveAttribute('data-status', 'same');
      await expect(lab.getByTestId('readout-rand-pred')).toHaveText('6');
      await expect(lab.getByTestId('lab-sanity')).toBeVisible();
      await lab.getByTestId('guided-prompt').nth(3).getByRole('button', tryIt).click();
      await expect(lab).toHaveAttribute('data-rho', '-0.05');
      await expect(lab).toHaveAttribute('data-status', 'changes');
    });

    test('drawing a vertical line with the mouse gives a 1; clearing leaves nothing to explain', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: labels[lang].clear }).click();
      await expect(lab).toHaveAttribute('data-status', 'none');
      const pad = lab.getByTestId('lab-draw');
      const box = (await pad.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.18);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * (0.18 + 0.064 * i));
      await page.mouse.up();
      await expect(lab).toHaveAttribute('data-prediction', '1');
    });

    test('shows an error with a retry button when the weights cannot be loaded, then recovers', async ({ page }) => {
      let blocked = true;
      await page.route('**/data/mnist-live/weights.json', (route) => (blocked ? route.abort() : route.continue()));
      await page.goto(lessonUrl(lang, lesson));
      const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
      await hydrated(lab);
      await expect(lab.getByRole('alert')).toBeVisible();
      blocked = false;
      await lab.getByRole('button', { name: labels[lang].retry }).click();
      await expect(lab).toHaveAttribute('data-prediction', '3');
      await expect(lab.getByRole('alert')).toHaveCount(0);
    });

    test('the preview shows two maps and its slider moves from class 2 to class 3', async ({ page }) => {
      await page.goto(lessonUrl(lang, lesson));
      const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
      await hydrated(preview);
      await expect(preview.getByTestId('lab-chart')).toBeVisible();
      await expect(preview).toHaveAttribute('data-class', '2');
      await expect(preview).toHaveAttribute('data-cells', '50');
      await expect(preview.getByTestId('lab-caption')).toContainText('50.8%');
      const slider = preview.locator('input[type=range]');
      await slider.focus();
      await slider.press('ArrowRight');
      await expect(preview).toHaveAttribute('data-class', '3');
    });

    test('fits a 360 px wide phone without horizontal scrolling, in every scenario and with the sanity check on', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      const lab = await openLab(page, lang);
      expect(await hasHorizontalScroll(page)).toBe(false);
      await lab.locator('[data-scenario="medium"]').click();
      await expect(lab.getByTestId('lab-alpha')).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
      await lab.locator('[data-scenario="hard"]').click();
      await lab.getByTestId('guided-prompt').nth(1).getByRole('button', tryIt).click();
      await expect(lab.getByTestId('lab-sanity')).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
      await lab.getByTestId('guided-prompt').nth(0).getByRole('button', tryIt).click();
      await expect(lab.getByTestId('readout-step')).toHaveText('60 / 60');
      expect(await hasHorizontalScroll(page)).toBe(false);
      const box = await lab.getByTestId('lab-chart').boundingBox();
      expect(box?.width ?? 0).toBeLessThanOrEqual(360);
    });
  });
}
