import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'mlp' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('the XOR network gives XOR(1, 1) = 0 with hidden activations (2, 1)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-y')).toHaveText('(0)');
  await expect(lab.getByTestId('neuron-1-0').locator('.mlp-value')).toHaveText('2');
  await expect(lab.getByTestId('neuron-1-1').locator('.mlp-value')).toHaveText('1');
});

test('focusing a neuron shows its computation', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('neuron-1-1').focus();
  await expect(lab.getByTestId('mlp-neuron-panel')).toContainText('Neuron 2 of layer 1');
});

test('"One step" reveals the layers one at a time', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: en['lab.reset'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0/2');
  await expect(lab.getByTestId('neuron-1-0').locator('.mlp-value')).toHaveText('·');
  await lab.getByRole('button', { name: en['lab.step'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1/2');
  await expect(lab.getByTestId('neuron-1-0').locator('.mlp-value')).not.toHaveText('·');
});

test('batch 8 turns the second layer of the 4-5-4-3 network into 4×5 · 5×8 = 4×8', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /4-5-4-3|Two hidden layers/ }).click();
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await lab.getByTestId('neuron-2-0').focus();
  await expect(lab.getByTestId('readout-shapes')).toHaveText('4×5 · 5×8 = 4×8');
  await expect(lab.getByTestId('readout-params')).toContainText('64');
});

test('the preview slider changes the output of the XOR network', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const output = preview.locator('svg g.mlp-node').last().locator('.mlp-value');
  const before = await output.textContent();
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => output.textContent()).not.toBe(before);
});
