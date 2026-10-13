import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'vectors-matrices' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('easy: a = 2, d = 3 sends (1, 2) to (2, 6) with determinant 6', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-image')).toHaveText('(2, 6)');
  await expect(lab.getByTestId('readout-det')).toHaveText('6');
  await expect(lab).toHaveAttribute('data-regime', 'stretched');
});

test('medium: the horizontal shear sends (1, 2) to (3, 2)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /medium/i }).click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-image')).toHaveText('(3, 2)');
  await expect(lab.getByTestId('readout-det')).toHaveText('1');
});

test('hard: swapping the order of the composition changes the image of (1, 2)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /hard/i }).click();
  await expect(lab.getByTestId('readout-image')).toHaveText('(-1, 1)');
  await lab.getByTestId('vm-order-beforeF').click();
  await expect(lab.getByTestId('readout-image')).toHaveText('(-2, 3)');
});

test('hard: a singular matrix collapses the plane', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /hard/i }).click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-det')).toHaveText('0');
  await expect(lab).toHaveAttribute('data-regime', 'collapsed');
});

test('the preview slider deforms the grid', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.locator('path.vm-axis-img').first().getAttribute('d');
  await preview.locator('input[type=range]').fill('900');
  await expect.poll(() => chart.locator('path.vm-axis-img').first().getAttribute('d')).not.toBe(before);
});
