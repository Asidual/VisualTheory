import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'rnn' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('the three scenarios start stable, vanishing and exploding', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'stable');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'vanishing');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'exploding');
});

test('the first view shows the whole sequence; Restart and One step walk through time', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-step')).toHaveText('8 / 8');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 8');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 8');
  await expect(lab.getByTestId('readout-x')).toHaveText('1');
});

test('medium: the influence of the first step after 24 steps is 6.9e-5', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-influence')).toHaveText('6.90e-5');
});

test('hard: clipping with τ = 5 brings the gradient norm to 5 and leaves the influence unchanged', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const before = await lab.getByTestId('readout-influence').textContent();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-grad-clip')).toHaveText('5');
  await expect(lab.getByTestId('readout-influence')).toHaveText(before ?? '');
});

test('typing a sequence changes its length and the readout', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('#rnn-sequence').fill('1 0 0 0 0');
  await expect(lab.getByTestId('readout-step')).toHaveText('5 / 5');
  await lab.locator('#rnn-sequence').fill('1');
  await expect(lab.locator('#rnn-sequence-help')).toContainText('At least 2');
  await expect(lab.getByTestId('readout-step')).toHaveText('5 / 5');
});

test('the preset buttons replace the sequence', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-preset="pulse"]').click();
  await expect(lab.locator('#rnn-sequence')).toHaveValue('1 0 0 0 0 0 0 0');
  await lab.locator('[data-preset="alternating"]').click();
  await expect(lab.locator('#rnn-sequence')).toHaveValue('1 0 1 0 1 0 1 0');
});

test('the preview slider changes the diagram', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  // wait for the autoplay to end, then compare the description before and after moving ρ
  await expect(chart).toHaveAttribute('aria-label', /Step 8:/, { timeout: 10_000 });
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});

test('the diagram and the chart do not make the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await lab.getByTestId('lab-chart').boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(360);
});
