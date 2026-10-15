import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'llm-training' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

const tryPrompt = (lab: Locator, index: number) =>
  lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios start near the optimum, too large for the budget, and at the reference policy', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'near');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'large');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'start');
});

test('easy: the first prompt sets C = 1e20 and a model near the optimum, with loss 2.600', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-c')).toHaveText('1.00e20');
  await expect(lab.getByTestId('readout-loss')).toHaveText('2.600');
  await expect(lab).toHaveAttribute('data-regime', 'near');
});

test('easy: the second prompt makes the model too large for the budget', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 1);
  await expect(lab).toHaveAttribute('data-regime', 'large');
  await expect(lab.getByTestId('readout-loss')).toHaveText('2.441');
  await expect(lab.getByTestId('readout-lstar')).toHaveText('2.329');
});

test('medium: at Chinchilla compute the fit puts the optimum at about 32B parameters and 2.94T tokens', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-nstar')).toHaveText('31.8B');
  await expect(lab.getByTestId('readout-dstar')).toHaveText('2.94T');
  await expect(lab).toHaveAttribute('data-regime', 'near');
  await tryPrompt(lab, 1);
  await expect(lab).toHaveAttribute('data-regime', 'large');
});

test('hard: DPO starts at "—", one step fills the readouts, and the prompt for beta = 0.1 ends at the optimum', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-dpo-loss')).toHaveText('—');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 240');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 240');
  await expect(lab.getByTestId('readout-dpo-loss')).not.toHaveText('—');

  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('240 / 240');
  await expect(lab).toHaveAttribute('data-regime', 'converged');
  await expect(lab.getByTestId('readout-kl-star')).toHaveText('1.790');
});

test('hard: the second prompt (code safety) has the optimum at KL 0.827 from the reference', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.locator('[data-prompt="1"]').click();
  await expect(lab.getByTestId('readout-kl-star')).toHaveText('0.827');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 240');
});

test('the pipeline stepper shows the SFT mask: 13 tokens count in pretraining, 6 in SFT', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('lt-counted')).toHaveText('13');
  await lab.getByTestId('lt-stage-2').click();
  await expect(lab.getByTestId('lt-counted')).toHaveText('6');
  await expect(lab.locator('[data-masked="true"]')).toHaveCount(7);
  await lab.getByRole('button', { name: /Next stage/ }).click();
  await expect(lab.getByTestId('lt-pipeline')).toHaveAttribute('data-stage', '3');
});

test('the preview slider changes the chart description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});

test('the charts, the table and the pipeline do not make the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    await lab.getByTestId('lt-pipeline').scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, id).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0, id).toBeLessThanOrEqual(360);
  }
});
