import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'perceptron' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('"Train one step" applies exactly one perceptron update', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-updates')).toHaveText('0');
  await lab.getByRole('button', { name: 'Train one step' }).click();
  await expect(lab.getByTestId('readout-updates')).toHaveText('1');
});

test('AND from zero weights: "Train until it stops" converges in 11 updates', async ({ page }) => {
  const lab = await openLab(page);
  // third guided prompt of the easy scenario: zero weights
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await lab.getByRole('button', { name: 'Train until it stops' }).click();
  await expect(lab).toHaveAttribute('data-status', 'all', { timeout: 15_000 });
  await expect(lab.getByTestId('readout-updates')).toHaveText('11');
  await expect(lab.getByTestId('readout-accuracy')).toContainText('4/4');
});

test('XOR never converges: the status ends up as "not converging" after 100 updates', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /XOR/ }).click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await lab.getByRole('button', { name: 'Train until it stops' }).click();
  await expect(lab).toHaveAttribute('data-status', 'stuck', { timeout: 25_000 });
  await expect(lab.getByTestId('readout-updates')).toHaveText('100');
});

test('the bias slider moves the decision line and changes the accuracy', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click(); // w = (1, 1), b = -1.5
  await expect(lab.getByTestId('readout-accuracy')).toContainText('4/4');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click(); // b = -0.5
  await expect(lab.getByTestId('readout-accuracy')).toContainText('2/4');
});

test('the preview slider moves the line', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const line = preview.locator('path.pc-line');
  const before = await line.getAttribute('d');
  await preview.locator('input[type=range]').fill('900');
  await expect.poll(() => line.getAttribute('d')).not.toBe(before);
});
