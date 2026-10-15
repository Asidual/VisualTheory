import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'flows' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

/** Clicks "Try it" on the n-th guided example (0-based). */
async function tryPrompt(lab: Locator, index: number) {
  await lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();
}

test('the three scenarios start with the change of variables, the coupling flow and flow matching', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-view', 'change');
  await expect(lab).toHaveAttribute('data-regime', 'squeeze');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-view', 'coupling');
  await expect(lab).toHaveAttribute('data-regime', 'expanding');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-view', 'matching');
  await expect(lab).toHaveAttribute('data-regime', 'blurry');
});

test('easy: the first guided example gives the density 0.199 and the two terms of the formula', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-x')).toHaveText('1');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-x')).toHaveText('0');
  await expect(lab.getByTestId('readout-px')).toHaveText('0.199');
  await expect(lab.getByTestId('readout-logpz')).toHaveText('-0.919');
  await expect(lab.getByTestId('readout-logjac')).toHaveText('-0.693');
  await expect(lab.getByTestId('readout-logpx')).toHaveText('-1.61');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-px')).toHaveText('0.88');
  await expect(lab.getByTestId('readout-slope')).toHaveText('0.4');
  await expect(lab).toHaveAttribute('data-regime', 'squeeze');
});

test('easy: the point slider moves the readout and the histogram description', async ({ page }) => {
  const lab = await openLab(page);
  const chart = lab.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await lab.locator('input[type=range]').first().fill('1000');
  await expect(lab.getByTestId('readout-x')).toHaveText('4');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await lab.getByTestId('fl-map-spline').click();
  await expect(lab.locator('input[type=range]')).toHaveCount(5);
});

test('medium: moving the layer slider to 1 shows the first log-determinant and dashes for the others', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-layer')).toHaveText('3 / 3');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-layer')).toHaveText('1 / 3');
  await expect(lab.getByTestId('readout-ld1')).toHaveText('0.443');
  await expect(lab.getByTestId('readout-ld2')).toHaveText('—');
  await expect(lab.getByTestId('readout-ld3')).toHaveText('—');
  await expect(lab.getByTestId('readout-ldtot')).toHaveText('0.443');
});

test('medium: with the scales at zero the volume is preserved and the density of point 1 does not change', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 1);
  await expect(lab).toHaveAttribute('data-regime', 'preserving');
  await expect(lab.getByTestId('readout-ldtot')).toHaveText('0');
  await expect(lab.getByTestId('readout-lnpx')).toHaveText(await lab.getByTestId('readout-lnpz').innerText());
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-ld1')).toHaveText('0.886');
});

test('medium: the heat map can be switched off', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const chart = lab.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /Cell color/);
  await lab.getByTestId('fl-heat').uncheck();
  await expect(chart).not.toHaveAttribute('aria-label', /Cell color/);
});

test('hard: with one Euler step every point lands on the mean of the data', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('2 / 4');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 1');
  await expect(lab.getByTestId('readout-radius')).toHaveText('0');
  await expect(lab.getByTestId('readout-final')).toHaveText('0%');
  await expect(lab).toHaveAttribute('data-regime', 'poor');
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-step')).toHaveText('32 / 32');
  await expect(lab.getByTestId('readout-final')).toHaveText('99%');
  await expect(lab).toHaveAttribute('data-regime', 'good');
});

test('hard: the field is minus x at t = 0 and the conditional paths appear with the checkbox', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-t')).toHaveText('0.00');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 4');
  await expect(lab.locator('path.fl-arrows')).toHaveCount(1);
  await expect(lab.locator('path.fl-cond')).toHaveCount(0);
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-t')).toHaveText('1.00');
  await expect(lab.locator('path.fl-cond')).toHaveCount(1);
  await expect(lab.getByTestId('fl-conditional')).toBeChecked();
});

test('hard: the time slider works from the keyboard and moves the readout', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const slider = lab.locator('input[type=range]').first();
  await slider.focus();
  await expect(lab.getByTestId('readout-t')).toHaveText('0.50');
  await page.keyboard.press('ArrowRight');
  await expect(lab.getByTestId('readout-t')).toHaveText('0.51');
});

test('the preview slider moves the points and the chart description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /time t = 0\.50/);
  await preview.locator('input[type=range]').fill('0');
  await expect(chart).toHaveAttribute('aria-label', /time t = 0\.00/);
  await preview.locator('input[type=range]').fill('1000');
  await expect(chart).toHaveAttribute('aria-label', /time t = 1\.00/);
});

test('the charts do not make the page scroll sideways at 360 px, in any scenario', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
});
