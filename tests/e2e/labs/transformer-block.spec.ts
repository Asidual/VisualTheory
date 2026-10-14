import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of the transformer-block lab (the generic lab contract is covered by lesson.spec.ts).
const url = lessonUrl('en', { area: 'deep-learning', slug: 'transformer-block' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('easy: following "cat" stage by stage (embedding, LayerNorm, attention, sum)', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await expect(lab.getByTestId('tb-stage-count')).toHaveText('Stage 1 of 15');
  await expect(lab.getByTestId('readout-norm')).toHaveText('1.63');
  await lab.getByTestId('tb-next').click();
  // LayerNorm: a copy with mean 0 and standard deviation 1, norm √8 ≈ 2.83; the stream itself keeps its norm
  await expect(lab.getByTestId('readout-norm')).toHaveText('2.83');
  await expect(lab.getByTestId('readout-mean')).toHaveText('0');
  await expect(lab.getByTestId('readout-std')).toHaveText('1');
  await expect(lab.getByTestId('readout-stream')).toHaveText('1.63');
  await lab.getByTestId('tb-next').click();
  // attention output: 1.24 times as long as the stream it will be added to
  await expect(lab.getByTestId('readout-added')).toHaveText('1.24');
  await lab.getByTestId('tb-next').click();
  await expect(lab.getByTestId('readout-stream')).toHaveText('2.22');
  await expect(lab.getByTestId('tb-stage-count')).toHaveText('Stage 4 of 15');
  expect(errors).toEqual([]);
});

test('easy: a guided prompt moves to the attention output of block 1', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('tb-stage-count')).toHaveText('Stage 3 of 15');
  await expect(lab.getByTestId('readout-norm')).toHaveText('2.01');
  await expect(lab.getByTestId('readout-added')).toHaveText('1.24');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
});

test('easy: clicking a box of the diagram selects that stage; arrow keys walk the diagram', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('g[data-stage="12"]').click();
  await expect(lab.getByTestId('tb-stage-count')).toHaveText('Stage 13 of 15');
  await expect(lab.locator('g[data-stage="12"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-stream')).toHaveText('5.31');
  await lab.locator('g[data-stage="12"]').focus();
  await page.keyboard.press('ArrowUp');
  await expect(lab.getByTestId('tb-stage-count')).toHaveText('Stage 12 of 15');
  await expect(lab.locator('g[data-stage="11"]')).toBeFocused();
});

test('easy: the last stage shows the next-word probabilities, with one bar per word', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('g[data-stage="14"]').click();
  await expect(lab.getByTestId('readout-norm')).toHaveText('–');
  await expect(lab.getByTestId('lab-vector')).toHaveAttribute('aria-label', /Probabilities of the next word/);
  await expect(lab.getByTestId('lab-vector').locator('rect.tb-bar-prob')).toHaveCount(7);
});

test('easy: the attention matrix is masked above the diagonal and the first token looks only at itself', async ({ page }) => {
  const lab = await openLab(page);
  const matrix = lab.getByTestId('lab-matrix');
  await expect(matrix.locator('[data-masked="true"]')).toHaveCount(10);
  await lab.locator('[data-block="2"]').click();
  await lab.locator('[data-head="2"]').click();
  await expect(matrix).toHaveAttribute('aria-label', /block 2, head 2/);
  await expect(matrix.locator('text', { hasText: '1.00' }).first()).toBeVisible();
});

test('medium: replacing the last word leaves the four earlier tokens identical (Δ = 0)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-causal', 'original');
  await lab.locator('.tb-chip[data-token="4"]').click();
  await lab.locator('.tb-edit .tb-chip[data-word="6"]').click(); // water
  await expect(lab).toHaveAttribute('data-causal', 'causal');
  for (const i of [0, 1, 2, 3]) await expect(lab.getByTestId(`tb-delta-${i}`)).toHaveText('Δ 0');
  await expect(lab.getByTestId('tb-delta-4')).not.toHaveText('Δ 0');
  await expect(lab.getByTestId('lab-status')).toContainText('Causal mask');
});

test('medium: replacing an earlier word changes it and every later token, not the ones before it', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.locator('.tb-chip[data-token="1"]').click();
  await lab.locator('.tb-edit .tb-chip[data-word="2"]').click(); // dog
  await expect(lab.getByTestId('tb-delta-0')).toHaveText('Δ 0');
  for (const i of [1, 2, 3, 4]) await expect(lab.getByTestId(`tb-delta-${i}`)).not.toHaveText('Δ 0');
});

test('medium: switching the mask off lets the edit reach the earlier tokens', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-causal', 'leak');
  await expect(lab.getByTestId('tb-mask-toggle')).toHaveAttribute('aria-pressed', 'false');
  for (const i of [0, 1, 2, 3, 4]) await expect(lab.getByTestId(`tb-delta-${i}`)).not.toHaveText('Δ 0');
  await expect(lab.getByTestId('lab-matrix').locator('[data-masked="true"]')).toHaveCount(0);
  // turning the mask back on restores the guarantee for the same sentence
  await lab.getByTestId('tb-mask-toggle').click();
  await expect(lab).toHaveAttribute('data-causal', 'causal');
  await expect(lab.getByTestId('tb-delta-0')).toHaveText('Δ 0');
});

test('medium: the first guided prompt is the one in the lesson (milk becomes water)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-causal', 'causal');
  await expect(lab.locator('.tb-chip[data-token="4"]')).toHaveText('water');
  await expect(lab.getByTestId('tb-delta-3')).toHaveText('Δ 0');
  await lab.getByTestId('tb-restore').click();
  await expect(lab).toHaveAttribute('data-causal', 'original');
});

test('hard: GPT-2 small has 7,087,872 parameters per block and 124,439,808 in total', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-block')).toHaveText('872');
  await expect(lab.getByTestId('readout-total')).toHaveText('1,816');
  await lab.locator('[data-preset="gpt2"]').click();
  await expect(lab.getByTestId('readout-block')).toHaveText('7,087,872');
  await expect(lab.getByTestId('readout-attn')).toHaveText('2,362,368');
  await expect(lab.getByTestId('readout-mlp')).toHaveText('4,722,432');
  await expect(lab.getByTestId('readout-mlp-share')).toHaveText('66.6%');
  await expect(lab.getByTestId('readout-total')).toHaveText('124,439,808');
  await expect(lab.getByTestId('readout-embed-share')).toHaveText('31.6%');
  await lab.getByTestId('tb-bias-toggle').click();
  await expect(lab.getByTestId('readout-block')).toHaveText('7,079,424');
});

test('hard: the guided prompt for GPT-2 small and the sliders agree with the formula', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('tb-formula')).toHaveText('12d² + 13d = 7,087,872');
  const slider = lab.locator('input[type=range]').first(); // model dimension d
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('readout-block')).toHaveText('12,596,224'); // next value on the slider: d = 1024
  await expect(lab.locator('[data-preset="gpt2"]')).toHaveAttribute('aria-pressed', 'false');
});

test('the preview slider walks through the stages of one block', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /Stage 4 of 9/);
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('0');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(chart).toHaveAttribute('aria-label', /Stage 1 of 9/);
});

for (const scenario of ['easy', 'medium', 'hard'] as const) {
  test(`${scenario}: no horizontal scroll at 360 px, and the charts fit in the page`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const lab = await openLab(page);
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const id of ['lab-chart', 'lab-vector', 'lab-matrix']) {
      const chart = lab.getByTestId(id);
      if ((await chart.count()) === 0) continue;
      const box = await chart.boundingBox();
      expect(box?.width ?? 0, id).toBeLessThanOrEqual(360);
      expect((box?.x ?? 0) + (box?.width ?? 0), id).toBeLessThanOrEqual(360);
    }
  });
}

test('the diagram text is not shrunk on a phone (drawn at the measured width)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  const scale = await lab.getByTestId('lab-chart').evaluate((svg: SVGSVGElement) => svg.getBoundingClientRect().width / svg.viewBox.baseVal.width);
  expect(scale).toBeGreaterThan(0.9);
});
