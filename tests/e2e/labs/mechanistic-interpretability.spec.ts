import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of the mechanistic-interpretability lab (the generic lab contract is covered by lesson.spec.ts).
// The live scenarios are trained in the browser, so the checks wait for the end of the run and read counts, not digits.
const url = lessonUrl('en', { area: 'deep-learning', slug: 'mechanistic-interpretability' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await lab.scrollIntoViewIfNeeded();
  return lab;
}

test('easy: one active feature on the pentagon leaves a ghost of 0.31 on its neighbors, and a bias of −0.31 removes it', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-scenario', 'easy');
  await expect(lab.getByTestId('readout-ghost')).toHaveText('0.31');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-ghost')).toHaveText('0');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
  await expect(lab.getByTestId('bias-value')).toHaveText('-0.31');
});

test('easy: the buttons change the arrangement, the active features and the neuron', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-reads')).toHaveText('5 / 5');
  await lab.locator('[data-preset="orthogonal"]').click();
  await expect(lab.locator('[data-preset="orthogonal"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-reads')).toHaveText('1 / 5');
  // feature 3 has no arrow in the orthogonal arrangement: switching it on gives no output at all
  await lab.locator('[data-feature="1"]').click();
  await lab.locator('[data-feature="3"]').click();
  await expect(lab.locator('[data-feature="3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-ghost')).toHaveText('0');
  await lab.locator('[data-neuron="2"]').click();
  await expect(lab.getByTestId('neuron-caption')).toContainText('Neuron 2');
});

test('the scenario tabs keep the keyboard focus when the scenario changes', async ({ page }) => {
  const lab = await openLab(page);
  const easyTab = lab.locator('[data-scenario="easy"]');
  await easyTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(lab).toHaveAttribute('data-scenario', 'medium');
  await expect(lab.getByRole('tab', { selected: true })).toBeFocused();
});

test('medium: S = 0 trains to two represented features; Restart goes back to step 0', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  await expect(lab).toHaveAttribute('data-outcome', 'represented-5');
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-outcome', 'represented-2', { timeout: 30_000 });
  await expect(lab.getByTestId('readout-rep')).toHaveText('2 / 5');
  await expect(lab.getByTestId('lab-status')).toBeVisible();
  await expect(lab.getByTestId('lab-step-count')).toHaveText('Step 100 of 100');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('lab-step-count')).toHaveText('Step 0 of 100');
  await expect(lab.getByTestId('readout-updates')).toHaveText('—');
  await expect(lab.getByTestId('readout-rep')).toHaveText('—');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('lab-step-count')).toHaveText('Step 1 of 100');
  await expect(lab.getByTestId('readout-updates')).toHaveText('10');
});

test('medium: very sparse features (S = 0.99) end with all five features represented', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-outcome', 'represented-5', { timeout: 30_000 });
  await expect(lab.getByTestId('sparsity-value')).toHaveText('0.99');
});

test('medium: with reduced motion the training is not animated and shows the final state without intermediate steps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('lab-step-count')).toHaveText('Step 100 of 100', { timeout: 5_000 });
  await expect(lab).toHaveAttribute('data-outcome', 'represented-2');
});

test('hard: with k = 5 and λ = 0.2 the autoencoder finds all five true directions and has no dead latent', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(2).click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-outcome', 'ok', { timeout: 30_000 });
  await expect(lab.getByTestId('readout-found')).toHaveText('5 / 5');
  await expect(lab.getByTestId('readout-dead')).toHaveText('0');
  await expect(lab.getByTestId('lab-cos-map')).toHaveAttribute('aria-label', /Recovered: 5/);
  await expect(lab.getByTestId('lab-status')).toBeVisible();
});

test('hard: a penalty that is too strong turns the latents off', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(2).click();
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-outcome', 'shrunk', { timeout: 30_000 });
  const l0 = Number(await lab.getByTestId('readout-l0').textContent());
  expect(l0).toBeLessThan(0.05);
});

test('the preview slider changes the numbers at the arrows', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  expect(before).toContain('2: 0.31');
  await preview.locator('input[type=range]').fill('0');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});

test('no scenario makes the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const errors = trackErrors(page);
  const lab = await openLab(page);
  for (const index of [0, 1, 2]) {
    await lab.getByRole('tab').nth(index).click();
    await expect(lab.getByRole('tab').nth(index)).toHaveAttribute('aria-selected', 'true');
    await lab.getByTestId('lab-chart').scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});
