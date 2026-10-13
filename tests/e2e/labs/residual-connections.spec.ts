import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of the residual-connections lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'residual-connections' };
const en = ui.en;

async function openLab(page: Page): Promise<Locator> {
  await stubExternalMedia(page);
  await page.goto(lessonUrl('en', lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('the three scenarios start with the announced regimes', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime-plain', 'balanced');
  await expect(lab).toHaveAttribute('data-regime-residual', 'balanced');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime-plain', 'vanishing');
  await expect(lab).toHaveAttribute('data-regime-residual', 'balanced');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime-plain', 'balanced');
  expect(errors).toEqual([]);
});

test('medium: ReLU with β = 1 makes the residual gradient explode, β = 0.3 tames it', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const prompts = lab.getByTestId('guided-prompt');
  await prompts.nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-regime-residual', 'exploding');
  await prompts.nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-regime-residual', 'balanced');
});

test('hard: the landscape view loads the precomputed slices and shows a narrower plain valley', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-view', 'landscape');
  await expect(lab.getByTestId('readout-good-plain')).toHaveText('21%');
  await expect(lab.getByTestId('readout-good-residual')).toHaveText('70%');
  await expect(lab.getByTestId('lab-chart')).toBeVisible();
  await expect(lab.getByTestId('lab-chart-residual')).toBeVisible();
  // β = 1 picks the other stored slice.
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-good-residual')).toHaveText('51%');
  expect(errors).toEqual([]);
});

test('the segmented controls switch the networks shown and the activation', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-value="sigmoid"]').click();
  await expect(lab.locator('[data-value="sigmoid"]')).toHaveAttribute('aria-pressed', 'true');
  const chart = lab.getByTestId('lab-chart');
  const both = await chart.getAttribute('aria-label');
  await lab.locator('[data-value="plain"]').click();
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(both);
});

test('the preview depth slider changes the chart', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(lessonUrl('en', lesson));
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});
