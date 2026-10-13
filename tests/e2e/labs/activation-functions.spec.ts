import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'activation-functions' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('sigmoid at x = 0: value 0.5 and maximum slope 0.25', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-f-sigmoid')).toHaveText('0.5');
  await expect(lab.getByTestId('readout-df-sigmoid')).toHaveText('0.25');
  await expect(lab).toHaveAttribute('data-saturated', 'false');
});

test('x = 5 puts the sigmoid in its saturation zone', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-saturated', 'true');
  await expect(lab.getByTestId('readout-df-sigmoid')).toHaveText('0.00665');
});

test('ten sigmoid layers shrink the gradient below 1e-6', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-chain')).toHaveText('9.54e-7');
});

test('softmax of (2, 1, 0) and its shift invariance', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /softmax/i }).click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-p1')).toHaveText('0.665');
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-p1')).toHaveText('0.665');
  await expect(lab.getByTestId('lab-softmax-chart')).toBeVisible();
});

test('the preview cursor moves the dot on the curve', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const dot = preview.locator('circle.ap-dot').first();
  const before = await dot.getAttribute('cx');
  await preview.locator('input[type=range]').fill('900');
  await expect.poll(() => dot.getAttribute('cx')).not.toBe(before);
});
