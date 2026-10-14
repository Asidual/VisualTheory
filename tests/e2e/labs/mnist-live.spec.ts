import { expect, test, type Locator, type Page } from '@playwright/test';
import { hasHorizontalScroll, hydrated, langs, lessonUrl, stubExternalMedia, trackErrors, ui as dictionaries } from '../helpers';

// Lab-specific interactions of lesson 4.4 (the generic lab contract is covered by lesson.spec.ts).
// Written for the CI run; the author of the lesson did not run it.
const lesson = { area: 'deep-learning', slug: 'mnist-live' };
const labels = {
  it: { clear: 'Cancella', retry: 'Riprova' },
  en: { clear: 'Clear', retry: 'Try again' },
} as const;

async function openLab(page: Page, lang: (typeof langs)[number]): Promise<Locator> {
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

for (const lang of langs) {
  const ui = dictionaries[lang];

  test.describe(`mnist-live lab (${lang})`, () => {
    test.beforeEach(async ({ page }) => {
      await stubExternalMedia(page);
    });

    test('loads the weights and classifies the clean 3 with full confidence', async ({ page }) => {
      const errors = trackErrors(page);
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-prediction', '3');
      await expect(lab.getByTestId('readout-prob')).toHaveText('100.0%');
      await expect(lab.getByTestId('readout-acc')).toHaveText('98.77%');
      expect(errors).toEqual([]);
    });

    test('the sample buttons work from the keyboard and the ambiguous 4 makes two bars compete', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-prediction', '3');
      const seven = lab.locator('[data-sample="d7"]');
      await seven.focus();
      await page.keyboard.press('Enter');
      await expect(lab).toHaveAttribute('data-prediction', '7');
      await lab.locator('[data-sample="a1"]').click();
      await expect(lab).toHaveAttribute('data-verdict', 'competing');
    });

    test('drawing a vertical line with the mouse gives a 1; clearing empties the answer', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('button', { name: labels[lang].clear }).click();
      await expect(lab).toHaveAttribute('data-verdict', 'empty');
      const pad = lab.getByTestId('lab-chart');
      const box = (await pad.boundingBox())!;
      await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.18);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * (0.18 + 0.064 * i));
      await page.mouse.up();
      await expect(lab).toHaveAttribute('data-prediction', '1');
    });

    test('hard scenario: off-centre without preprocessing is wrong, switching preprocessing on fixes it', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(2).click();
      await expect(lab).toHaveAttribute('data-prediction', '5');
      await expect(lab.getByTestId('readout-prob')).toHaveText('92.3%');
      await expect(lab).toHaveAttribute('data-verdict', 'outside');
      await lab.getByRole('checkbox').check();
      await expect(lab).toHaveAttribute('data-prediction', '2');
      await expect(lab.getByTestId('readout-prob')).toHaveText('98.2%');
    });

    test('the shift sliders move the drawing: the centre of mass follows it only when preprocessing is off', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-prediction', /\d/); // weights loaded and the sample digit classified
      const slider = lab.locator('input[type=range]').first();
      const mass = () => lab.getByTestId('readout-mass').textContent();
      const before = await mass();
      await slider.focus();
      for (let i = 0; i < 3; i++) await slider.press('ArrowRight');
      await expect(lab.getByTestId('readout-shift')).toHaveText('(+3, 0)');
      expect(await mass()).toBe(before); // preprocessing on: the network input does not move
      await lab.getByRole('checkbox').uncheck();
      await expect.poll(mass).not.toBe(before);
    });

    test('clicking a map of the first convolution shows its 5 x 5 kernel', async ({ page }) => {
      const lab = await openLab(page, lang);
      await expect(lab.locator('[data-testid="lab-kernel"] td')).toHaveCount(25);
      await lab.locator('[data-map="2"]').click();
      await expect(lab.locator('[data-map="2"]')).toHaveAttribute('aria-pressed', 'true');
      await expect(lab.locator('.lab-subtitle', { hasText: /\b3\b/ }).first()).toBeVisible();
    });

    test('a guided prompt of the medium scenario shows the two competing bars', async ({ page }) => {
      const lab = await openLab(page, lang);
      await lab.getByRole('tab').nth(1).click();
      await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: ui['lab.tryIt'] }).click();
      await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
      await expect(lab).toHaveAttribute('data-verdict', 'competing');
      await expect(lab.getByTestId('readout-prob')).toHaveText('58.4%');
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

    test('fits a 360 px wide phone without horizontal scrolling', async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      const lab = await openLab(page, lang);
      await expect(lab).toHaveAttribute('data-prediction', '3');
      expect(await hasHorizontalScroll(page)).toBe(false);
    });
  });
}
