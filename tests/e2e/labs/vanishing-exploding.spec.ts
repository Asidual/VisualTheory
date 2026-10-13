import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'vanishing-exploding' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('the three scenarios start balanced, vanishing and exploding', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'balanced');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'vanishing');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'exploding');
});

test('medium: five sigmoid layers are already enough to lose more than two decades', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-depth')).toHaveText('5');
  await expect(lab.getByTestId('readout-ratio')).toHaveText('0.00271');
});

test('hard: clipping caps the total norm at the threshold without changing the ratio', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-total-after')).toHaveText('10');
  const before = await lab.getByTestId('readout-ratio').textContent();
  await lab.getByRole('button', { name: 'Off' }).click();
  await expect(lab.getByTestId('readout-total-after')).toHaveText(/e\+?4$/);
  await expect(lab.getByTestId('readout-ratio')).toHaveText(before ?? '');
});

test('the segmented controls switch the activation and the plotted quantity', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-activation="sigmoid"]').click();
  await expect(lab.locator('[data-activation="sigmoid"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('lab-chart')).toBeVisible();
  const before = await lab.getByTestId('lab-chart').getAttribute('aria-label');
  await lab.getByRole('button', { name: 'Signal δ' }).click();
  await expect.poll(() => lab.getByTestId('lab-chart').getAttribute('aria-label')).not.toBe(before);
});

test('the preview depth slider changes the bars', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});

test('the chart does not make the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
