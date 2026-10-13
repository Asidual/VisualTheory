import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'space-warping' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab).toHaveAttribute('data-loaded', 'true'); // the precomputed JSON has been fetched
  return lab;
}

test('the precomputed data load and the last epoch is shown first', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-epoch')).toHaveText('400');
  await expect(lab.getByTestId('readout-accuracy')).toHaveText('100%');
  await expect(lab.getByTestId('epoch-player')).toBeVisible();
});

test('every scenario loads its own file', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /XOR/ }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('1500');
  await lab.getByRole('tab', { name: /spirals/i }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('6000');
});

test('XOR: the best line is 75.5% on the input and 100% after the tanh', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /XOR/ }).click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click(); // stage 0
  await expect(lab.getByTestId('readout-best-line')).toHaveText('75.5%');
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click(); // stage 2
  await expect(lab.getByTestId('readout-best-line')).toHaveText('100%');
  await expect(lab.getByTestId('lab-status')).toContainText('Separable');
});

test('rewinding to epoch 0 and switching the tanh off changes the accuracy', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /XOR/ }).click();
  await lab.getByTestId('guided-prompt').nth(3).getByRole('button', { name: en['lab.tryIt'] }).click(); // linear = true
  await expect(lab.getByRole('checkbox')).toBeChecked();
  await expect(lab.getByTestId('readout-best-line')).not.toHaveText('100%');
});

test('the epoch slider rewinds the training', async ({ page }) => {
  const lab = await openLab(page);
  const before = await lab.getByTestId('readout-epoch').textContent();
  await lab.getByTestId('epoch-player').locator('input[type=range]').fill('0');
  await expect(lab.getByTestId('readout-epoch')).toHaveText('0');
  expect(before).not.toBe('0');
});

test('the preview unfolds the XOR plane when the stage slider moves', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview.locator('.sw-point').first()).toBeVisible(); // data loaded
  const point = preview.locator('.sw-point').first();
  const before = await point.getAttribute('cx').catch(() => null);
  const beforeX = before ?? (await point.getAttribute('x'));
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(async () => (await point.getAttribute('cx').catch(() => null)) ?? (await point.getAttribute('x'))).not.toBe(beforeX);
});
