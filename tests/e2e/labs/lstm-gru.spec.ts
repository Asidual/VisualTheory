import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'lstm-gru' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('every scenario starts by remembering the flag', async ({ page }) => {
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    await expect(lab).toHaveAttribute('data-outcome', 'remembered');
  }
});

test('one tap on step 1 flips the flag to −1 and the output to about −0.74', async ({ page }) => {
  const lab = await openLab(page);
  const first = lab.getByTestId('lab-sequence').locator('.lg-step').first();
  await expect(first).toHaveAttribute('data-mark', '1');
  await first.click();
  await expect(first).toHaveAttribute('data-mark', '-1');
  await expect(lab).toHaveAttribute('data-outcome', 'remembered');
  await expect(lab.getByTestId('lab-status')).toContainText('-0.74');
  await first.click();
  await expect(first).toHaveAttribute('data-mark', '0');
  await expect(lab).toHaveAttribute('data-outcome', 'noflag');
});

test('the cell switch swaps the LSTM gates for the GRU gates', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-f')).toBeVisible();
  await lab.locator('[data-cell="gru"]').click();
  await expect(lab.locator('[data-cell="gru"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-z')).toBeVisible();
  await expect(lab.getByTestId('readout-f')).toHaveCount(0);
});

test('Restart and One step walk through the sequence', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 8');
  await expect(lab.getByTestId('readout-f')).toHaveText('–');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 8');
  await expect(lab.getByTestId('readout-f')).not.toHaveText('–');
});

test('each guided prompt can be applied', async ({ page }) => {
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    const prompts = lab.getByTestId('guided-prompt');
    const n = await prompts.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await prompts.nth(i).getByRole('button', { name: en['lab.tryIt'] }).click();
      await expect(lab.getByTestId('lab-status')).toBeVisible();
    }
  }
});

test('the preview slider changes the diagram', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect.poll(() => chart.getAttribute('aria-label')).toBeTruthy();
  const slider = preview.locator('input[type=range]');
  const min = await slider.getAttribute('min');
  await slider.fill(min ?? '0');
  await expect.poll(async () => (await chart.innerHTML()).length).toBeGreaterThan(0);
  const before = await chart.innerHTML();
  const max = await slider.getAttribute('max');
  await slider.fill(max ?? '1000');
  await expect.poll(() => chart.innerHTML(), { timeout: 10_000 }).not.toBe(before);
});

test('the lab does not make the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const id of ['lab-chart', 'lab-sensitivity-chart']) {
    const box = await lab.getByTestId(id).boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
});
