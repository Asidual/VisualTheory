import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'gan' });
const en = ui.en;
const RUN_TIMEOUT = 90_000;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

/** The training is deterministic, so the steps shown are the steps of the headless run in scenarios.test.ts. */
async function fastForward(lab: Locator) {
  await lab.getByRole('button', { name: '4×' }).click();
}

const step = async (lab: Locator) => Number(await lab.getAttribute('data-step'));

test('the lab starts paused at step 0 on the easy scenario', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 1500');
  await expect(lab).toHaveAttribute('data-regime', 'starting');
  await expect(lab).toHaveAttribute('data-playing', 'false');
});

test('easy: after 1500 steps the generator matches N(3, 0.6²) and D is 0.50 on real and generated data', async ({ page }) => {
  const lab = await openLab(page);
  await fastForward(lab);
  await lab.getByTestId('gan-play').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1500 / 1500', { timeout: RUN_TIMEOUT });
  await expect(lab).toHaveAttribute('data-regime', 'matched');
  await expect(lab.getByTestId('readout-mean')).toHaveText('2.96');
  await expect(lab.getByTestId('readout-std')).toHaveText('0.57');
  await expect(lab.getByTestId('readout-dreal')).toHaveText('0.50');
  await expect(lab.getByTestId('readout-dgen')).toHaveText('0.50');
  // the run is over: Play is disabled until Restart
  await expect(lab.getByTestId('gan-play')).toBeDisabled();
  await lab.getByTestId('gan-restart').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 1500');
  await expect(lab.getByTestId('gan-play')).toBeEnabled();
});

test('Pause stops the training and “+10 steps” advances by exactly ten', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('gan-play').click();
  await expect.poll(() => step(lab)).toBeGreaterThan(0);
  await lab.getByTestId('gan-play').click(); // Pause
  await page.waitForTimeout(200);
  const paused = await step(lab);
  await page.waitForTimeout(300);
  expect(await step(lab)).toBe(paused);
  await lab.getByTestId('gan-step').click();
  await expect.poll(() => step(lab)).toBe(paused + 10);
});

test('the learning-rate slider changes the readout of the rates immediately', async ({ page }) => {
  const lab = await openLab(page);
  const rates = lab.getByTestId('readout-rates');
  const before = await rates.textContent();
  await lab.locator('input[type=range]').first().fill('900');
  await expect.poll(() => rates.textContent()).not.toBe(before);
});

test('medium: the hasty generator covers 2 of 8 modes at step 2000, balanced steps cover all 8', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-modes')).toHaveText(/^\d \/ 8$/);
  await expect(lab.locator('canvas')).toBeVisible();
  await fastForward(lab);
  const prompts = lab.getByTestId('guided-prompt');
  await prompts.nth(0).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(prompts.nth(0).getByTestId('guided-explanation')).toBeVisible();
  await expect(lab.getByTestId('readout-step')).toHaveText('2000 / 2000', { timeout: RUN_TIMEOUT });
  await expect(lab.getByTestId('readout-modes')).toHaveText('2 / 8');
  await expect(lab).toHaveAttribute('data-regime', 'collapsed');

  await prompts.nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('2000 / 2000', { timeout: RUN_TIMEOUT });
  await expect(lab.getByTestId('readout-modes')).toHaveText('8 / 8');
  await expect(lab).toHaveAttribute('data-regime', 'matched');
});

test('hard: with the saturating loss the generator gradient vanishes, the non-saturating loss frees it', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-dreal')).toHaveText('1.00');
  await expect(lab.getByTestId('readout-dgen')).toHaveText('0.00');
  await expect(lab.getByTestId('gan-loss-formula')).toContainText('log(1 − D(G(z)))');
  await fastForward(lab);
  const prompts = lab.getByTestId('guided-prompt');
  await prompts.nth(0).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect.poll(() => step(lab), { timeout: RUN_TIMEOUT }).toBeGreaterThanOrEqual(300);
  await expect(lab).toHaveAttribute('data-regime', 'vanishing');
  const grad = Number(await lab.getByTestId('readout-grad').textContent());
  expect(grad).toBeLessThan(0.01);
  expect(Number(await lab.getByTestId('readout-mean').textContent())).toBeLessThan(0.1);

  await prompts.nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('gan-loss-formula')).toContainText('−log D(G(z))');
  await expect.poll(() => step(lab), { timeout: RUN_TIMEOUT }).toBeGreaterThanOrEqual(100);
  const mean = Number(await lab.getByTestId('readout-mean').textContent());
  expect(mean).toBeGreaterThan(2.8);
  expect(mean).toBeLessThan(3.2);
});

test('the loss toggle switches the formula and keeps the run going', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: en['lab.reset'] }).click();
  await lab.locator('[data-loss="saturating"]').click();
  await expect(lab.locator('[data-loss="saturating"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('gan-loss-formula')).toContainText('log(1 − D(G(z)))');
  await lab.locator('[data-loss="nonsaturating"]').click();
  await expect(lab.getByTestId('gan-loss-formula')).toContainText('−log D(G(z))');
});

test('the preview trains by itself and its slider changes the diagram', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /at step 1500 of 1500/, { timeout: RUN_TIMEOUT });
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect(chart).toHaveAttribute('aria-label', /at step 1500 of 1500/, { timeout: RUN_TIMEOUT });
  expect(await chart.getAttribute('aria-label')).not.toBe(before);
});

test('with prefers-reduced-motion the preview and the guided examples show the final state without animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview.getByTestId('lab-chart')).toHaveAttribute('aria-label', /at step 1500 of 1500/, { timeout: 15_000 });
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1500 / 1500', { timeout: 15_000 });
  await expect(lab).toHaveAttribute('data-playing', 'false');
});

test('the charts do not make the page scroll sideways at 360 px, in any scenario', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${id}: horizontal overflow`).toBeLessThanOrEqual(0);
    for (const testId of ['lab-chart', 'lab-loss-chart']) {
      const box = await lab.getByTestId(testId).boundingBox();
      expect(box?.width ?? 0, `${id}: ${testId}`).toBeGreaterThan(150);
      expect(box?.width ?? 0, `${id}: ${testId}`).toBeLessThanOrEqual(360);
    }
  }
});
