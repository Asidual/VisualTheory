import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'diffusion' });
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

test('the three scenarios start with the forward view, a good sampler and a blurry one', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-view', 'forward');
  await expect(lab).toHaveAttribute('data-regime', 'signal');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-view', 'reverse');
  await expect(lab).toHaveAttribute('data-regime', 'good');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-view', 'reverse');
  await expect(lab).toHaveAttribute('data-regime', 'blurry');
});

test('easy: the guided examples give the announced signal fractions', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-abar')).toHaveText('0.524');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-t')).toHaveText('100');
  await expect(lab.getByTestId('readout-abar')).toHaveText('0.897');
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-abar')).toHaveText('0.0786');
  await expect(lab.getByTestId('readout-signal')).toHaveText('0.28');
  await expect(lab.getByTestId('readout-noise')).toHaveText('0.96');
  // the worked example of the theory: x_0 = (0.891, -0.109), eps = (1.07, -1.45), x_t = (1.27, -1.42)
  await expect(lab.getByTestId('readout-x0')).toHaveText('(0.891, -0.109)');
  await expect(lab.getByTestId('readout-eps')).toHaveText('(1.07, -1.45)');
  await expect(lab.getByTestId('readout-xt')).toHaveText('(1.27, -1.42)');
  await expect(lab).toHaveAttribute('data-regime', 'mixed');
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-abar')).toHaveText('4.04e-5');
  await expect(lab).toHaveAttribute('data-regime', 'noise');
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-abar')).toHaveText('0.494');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
});

test('easy: the timestep slider moves the point 1 readout and the chart description', async ({ page }) => {
  const lab = await openLab(page);
  const chart = lab.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  const xt = await lab.getByTestId('readout-xt').textContent();
  await lab.locator('input[type=range]').first().fill('900');
  await expect(lab.getByTestId('readout-t')).toHaveText('900');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(lab.getByTestId('readout-xt')).not.toHaveText(xt ?? '');
});

test('switching to the reverse view starts from pure noise: Restart, One step and the step counter', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('df-view-reverse').click();
  await expect(lab).toHaveAttribute('data-view', 'reverse');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 100');
  await expect(lab.getByTestId('readout-t')).toHaveText('1000');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 100');
  await expect(lab.getByTestId('readout-t')).toHaveText('990');
});

test('medium: DDIM gives 100 denoiser calls and a good sample; the step slider scrubs the run', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('50 / 100');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('100 / 100');
  await expect(lab).toHaveAttribute('data-regime', 'good');
  await expect(lab.getByTestId('readout-share')).toHaveText('99%');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 100');
  // pure noise is mostly outside the 3σ zones (a few points land inside them by chance)
  await expect(lab.getByTestId('readout-share')).not.toHaveText('99%');
  await lab.locator('input[type=range]').first().fill('500');
  await expect(lab.getByTestId('readout-step')).toHaveText('50 / 100');
});

test('medium: the score field draws arrows, and fewer of them on a phone', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.locator('path.df-arrows')).toHaveCount(0);
  await lab.getByTestId('df-score').check();
  const d = await lab.locator('path.df-arrows').getAttribute('d');
  const desktopArrows = (d?.match(/M/g) ?? []).length / 2;
  expect(desktopArrows).toBeGreaterThan(30);

  await page.setViewportSize({ width: 360, height: 800 });
  await expect.poll(async () => ((await lab.locator('path.df-arrows').getAttribute('d'))?.match(/M/g) ?? []).length / 2).toBeLessThanOrEqual(36);
  const phoneArrows = ((await lab.locator('path.df-arrows').getAttribute('d'))?.match(/M/g) ?? []).length / 2;
  expect(phoneArrows).toBeGreaterThan(10);
  expect(phoneArrows).toBeLessThan(desktopArrows);
});

test('hard: 5 steps give poor samples, DDIM and 50 steps bring them back, with the share shown', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-share', '0.587');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('5 / 5');
  await expect(lab).toHaveAttribute('data-regime', 'poor');
  await expect(lab).toHaveAttribute('data-share', '0.100');
  await tryPrompt(lab, 1);
  await expect(lab).toHaveAttribute('data-share', '0.673');
  await expect(lab).toHaveAttribute('data-regime', 'blurry');
  await tryPrompt(lab, 2);
  await expect(lab).toHaveAttribute('data-regime', 'good');
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-step')).toHaveText('50 / 50');
  await expect(lab).toHaveAttribute('data-share', '0.987');
});

test('hard: the sampling steps slider changes the number of denoiser calls', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('10 / 10');
  const steps = lab.getByTestId('steps-value');
  await expect(steps).toHaveText('10');
  await lab.locator('input[type=range][id$="-steps"]').press('ArrowRight');
  await expect(steps).toHaveText('20');
  await expect(lab.getByTestId('readout-step')).toHaveText('20 / 20');
});

test('the preview slider changes the cloud', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(chart).toHaveAttribute('aria-label', /t = 1000/);
});

test('the charts and the controls do not make the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow in ${scenario}`).toBeLessThanOrEqual(0);
    const cloud = await lab.getByTestId('lab-chart').boundingBox();
    expect(cloud?.width ?? 0).toBeLessThanOrEqual(360);
    const schedule = await lab.getByTestId('lab-schedule-chart').boundingBox();
    expect(schedule?.width ?? 0).toBeLessThanOrEqual(360);
  }
});
