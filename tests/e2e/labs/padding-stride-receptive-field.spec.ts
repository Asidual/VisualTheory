import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'padding-stride-receptive-field' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('easy: "same" padding keeps 6 x 6, valid padding gives 4 x 4, k = 7 without padding is empty', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-out')).toHaveText('6 × 6');
  await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-out')).toHaveText('4 × 4');
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-out')).toHaveText('0');
  await expect(lab.getByTestId('lab-status')).toContainText('Empty output');
});

test('medium: stride 2 halves the output; a stride in the first layer gives r = 11, in the last r = 7', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-out')).toHaveText('4 × 4');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('lab-status')).toContainText('pixels ignored');
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-view', 'stack');
  await expect(lab.getByTestId('readout-r')).toHaveText('11');
  await expect(lab.getByTestId('readout-jump')).toHaveText('2');
  await lab.getByTestId('guided-prompt').nth(3).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-r')).toHaveText('7');
});

test('hard: dilations 2, 2, 2 leave 6 holes; 1, 2, 4 leave none', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(2).click();
  await expect(lab).toHaveAttribute('data-view', 'stack');
  await lab.getByTestId('guided-prompt').nth(0).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-r')).toHaveText('15');
  await expect(lab.getByTestId('readout-holes')).toHaveText('0');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-r')).toHaveText('13');
  await expect(lab.getByTestId('readout-seen')).toHaveText('7');
  await expect(lab.getByTestId('readout-holes')).toHaveText('6');
});

test('the view switch changes the controls and the stack grows with the layer count', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('button[data-view="stack"]').click();
  await expect(lab).toHaveAttribute('data-view', 'stack');
  const before = await lab.getByTestId('readout-r').textContent();
  await lab.locator('input[type=range]').first().fill('1000');
  await expect.poll(async () => lab.getByTestId('readout-r').textContent()).not.toBe(before);
});

test('on a 360 px phone the lab never scrolls horizontally', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const view of ['single', 'stack']) {
    await lab.locator(`button[data-view="${view}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${view} view overflows the page`).toBeLessThanOrEqual(0);
    const wide = await lab.evaluate((el) => [...el.querySelectorAll('svg')].some((s) => s.getBoundingClientRect().right > el.getBoundingClientRect().right + 1));
    expect(wide, `${view} view has an svg wider than the lab`).toBe(false);
  }
});

test('the preview stride slider changes the output size caption', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-output-map');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});
