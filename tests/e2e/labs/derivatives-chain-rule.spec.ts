import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'derivatives-chain-rule' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('shrinking the secant makes its slope reach the derivative', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-secant')).toHaveText('3');
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-secant')).toHaveText('2.01');
  await expect(lab.getByTestId('readout-derivative')).toHaveText('2');
});

test('an inner gear a = 3 multiplies the derivative: 3 x 6 = 18', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-g')).toHaveText('3');
  await expect(lab.getByTestId('readout-f')).toHaveText('6');
  await expect(lab.getByTestId('readout-product')).toHaveText('18');
  await expect(lab.getByTestId('readout-derivative')).toHaveText('18');
});

test('the sigmoid saturates at x = 6 and the status flags a flat curve', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /medium/i }).click();
  await expect(lab).toHaveAttribute('data-flat', 'false');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-flat', 'true');
  await expect(lab.getByTestId('readout-derivative')).toHaveText('0.00247');
});

test('hard scenario: dy/dw of sigma(w x + b) at w = 1 is x * sigma-prime(1) = 0.393', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /hard/i }).click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-derivative')).toHaveText('0.393');
  await expect(lab.getByTestId('readout-u')).toHaveText('1');
});

test('the preview slider moves the tangent point', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const dot = preview.locator('circle.dcr-dot-p');
  const before = await dot.getAttribute('cx');
  await preview.locator('input[type=range]').fill('900');
  await expect.poll(() => dot.getAttribute('cx')).not.toBe(before);
});
