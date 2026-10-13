import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'optimizers' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('the readout lists five losses and unticking a racer removes its row', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.locator('[data-testid^="readout-loss-"]')).toHaveCount(5);
  await lab.getByRole('checkbox', { name: 'RMSProp' }).uncheck();
  await expect(lab.locator('[data-testid^="readout-loss-"]')).toHaveCount(4);
  await expect(lab.getByTestId('readout-loss-rmsprop')).toHaveCount(0);
});

test('the last remaining racer cannot be unticked', async ({ page }) => {
  const lab = await openLab(page);
  for (const name of ['SGD', 'Momentum', 'Nesterov', 'RMSProp']) await lab.getByRole('checkbox', { name }).uncheck();
  await expect(lab.getByRole('checkbox', { name: 'Adam' })).toBeDisabled();
});

test('"One step" advances every racer and the step counter', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: en['lab.reset'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0');
  await lab.getByRole('button', { name: en['lab.step'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1');
});

test('the optimal pair prompt makes Momentum win the easy valley', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('lab-status')).toContainText('First: Momentum (step 22)', { timeout: 20_000 });
});

test('starting exactly on the saddle ridge leaves everybody stuck', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /Hard/ }).click();
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('lab-status')).toContainText('Nobody arrived', { timeout: 30_000 });
});

test('the preview slider (β) changes the preview chart', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect.poll(async () => (await chart.getAttribute('aria-label')) ?? '').toContain('Step');
  const before = await chart.innerHTML();
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.innerHTML()).not.toBe(before);
});
