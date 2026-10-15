import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'efficiency' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await lab.scrollIntoViewIfNeeded();
  await hydrated(lab);
  return lab;
}

const prompt = (lab: Locator, text: string) => lab.getByTestId('guided-prompt').filter({ hasText: text });
const tryIt = (lab: Locator, text: string) => prompt(lab, text).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios are KV cache, LoRA and quantization, and Mixture of Experts', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-scenario', 'easy');
  await expect(lab.getByTestId('readout-cache')).toHaveText('2 GiB');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-scenario', 'medium');
  await expect(lab.getByTestId('part-lora')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-rank')).toHaveText('2');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-scenario', 'hard');
  await expect(lab.getByTestId('readout-dropped')).toHaveText('16 / 96 (17%)');
  await expect(lab.getByTestId('readout-total')).toHaveText('46.7 B');
  await expect(lab.getByTestId('readout-active')).toHaveText('12.9 B');
});

test('easy: the rows start at "—" and One step adds 1, 2, 3… without a cache and 1 with the cache', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-rows-nocache')).toHaveText('—');
  await expect(lab.getByTestId('readout-rows-cache')).toHaveText('—');
  const step = lab.getByRole('button', { name: new RegExp(en['lab.step']) });
  for (let i = 0; i < 3; i++) await step.click();
  await expect(lab.getByTestId('readout-rows-nocache')).toHaveText('6');
  await expect(lab.getByTestId('readout-rows-cache')).toHaveText('3');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-rows-nocache')).toHaveText('—');
});

test('easy: the first guided example jumps to the end of the sentence: 36 rows against 8', async ({ page }) => {
  const lab = await openLab(page);
  await tryIt(lab, 'jump to the end of the sentence');
  await expect(lab.getByTestId('readout-rows-nocache')).toHaveText('36');
  await expect(lab.getByTestId('readout-rows-cache')).toHaveText('8');
  await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
});

test('easy: batch 32 gives a 64 GiB cache and the cache dominates; 70B without GQA is 10 GiB', async ({ page }) => {
  const lab = await openLab(page);
  await tryIt(lab, 'batch of 32 sequences');
  await expect(lab.getByTestId('readout-cache')).toHaveText('64 GiB');
  await expect(lab.getByTestId('lab-status')).toContainText('dominates');
  await tryIt(lab, 'Llama 2 70B without sharing K and V');
  await expect(lab.getByTestId('readout-cache')).toHaveText('10 GiB');
  await lab.getByRole('button', { name: 'GQA', exact: true }).click();
  await expect(lab.getByTestId('readout-cache')).toHaveText('1.25 GiB');
  await expect(lab.getByTestId('readout-saving')).toHaveText('÷ 8');
});

test('medium: LoRA rank 1 leaves about 59% of the error, rank 4 about 10%, with 128 and 512 parameters', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryIt(lab, 'set the rank r = 1');
  await expect(lab.getByTestId('readout-error')).toHaveText(/^59\.\d%$/);
  await expect(lab.getByTestId('readout-lora')).toContainText('128');
  await tryIt(lab, 'set the rank r = 4');
  await expect(lab.getByTestId('readout-error')).toHaveText(/^9\.\d%$/);
  await expect(lab.getByTestId('readout-lora')).toContainText('512');
});

test('medium: int4 with one scale and outliers breaks the weights; groups of 8 bring them back', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('part-quant').click();
  await tryIt(lab, 'int4 with a single scale, outliers present');
  await expect(lab.getByTestId('readout-zero')).toHaveText('99%');
  await expect(lab.getByTestId('readout-scales')).toHaveText('1');
  await expect(lab.getByTestId('lab-status')).toContainText('Broken');
  await tryIt(lab, 'int4 with groups of 8 weights');
  await expect(lab.getByTestId('readout-scales')).toHaveText('32');
  const zero = Number((await lab.getByTestId('readout-zero').textContent())?.replace('%', ''));
  expect(zero).toBeLessThan(25);
});

test('medium: the group-size slider appears with per-group scales and changes the number of scales', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('part-quant').click();
  await expect(lab.locator('input[type=range][id$="-group"]')).toHaveCount(0);
  await lab.getByRole('button', { name: 'per group', exact: true }).click();
  const slider = lab.locator('input[type=range][id$="-group"]');
  await slider.scrollIntoViewIfNeeded();
  await expect(lab.getByTestId('readout-scales')).toHaveText('8');
  await slider.focus();
  await slider.press('ArrowLeft');
  await expect(lab.getByTestId('readout-scales')).toHaveText('16');
});

test('hard: top-1 drops 10 of 48 tokens; balancing evens the load out', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryIt(lab, 'A single expert per token');
  await expect(lab.getByTestId('readout-dropped')).toHaveText('10 / 48 (21%)');
  await expect(lab.getByTestId('lab-status')).toContainText('dropped');
  await tryIt(lab, 'switch on “Balance”');
  await expect(lab.getByTestId('readout-dropped')).toHaveText(/^[0-2] \/ 96/);
  await expect(lab.getByTestId('readout-peak')).toHaveText(/^1\.(0\d|10)$/);
});

test('hard: capacity 1.5 drops nothing but leaves a third of the slots empty', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryIt(lab, 'raise the capacity to 1.5');
  await expect(lab.getByTestId('readout-dropped')).toHaveText('0 / 96 (0%)');
  await expect(lab.getByTestId('readout-slots')).toHaveText('67%');
});

test('the preview slider changes the chart description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await preview.scrollIntoViewIfNeeded();
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  expect(before).toContain('136 without a cache');
  const slider = preview.locator('input[type=range]');
  await slider.focus();
  await slider.press('ArrowRight');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
});

for (const scenario of ['easy', 'medium', 'hard'] as const) {
  test(`${scenario}: no horizontal scroll at 360 px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const lab = await openLab(page);
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    if (scenario === 'medium') {
      const overflowLora = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflowLora).toBeLessThanOrEqual(0);
      await lab.getByTestId('part-quant').click();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  });
}
