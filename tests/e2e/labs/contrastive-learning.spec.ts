import { expect, test, type Locator, type Page } from '@playwright/test';
import { hasHorizontalScroll, hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'contrastive-learning' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

/** The numbers of the readouts are printed with a plain hyphen-minus or the Unicode minus. */
const number = (text: string | null) => parseFloat((text ?? '').replace('−', '-'));

const tryPrompt = (lab: Locator, index: number) =>
  lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios are InfoNCE by hand, SimCLR live and CLIP', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-scenario', 'easy');
  await expect(lab.getByTestId('lab-matrix')).toBeVisible();
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-scenario', 'medium');
  await expect(lab.getByTestId('lab-curves')).toBeVisible();
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-scenario', 'hard');
  await expect(lab.getByTestId('lab-bars')).toBeVisible();
});

test('easy: τ = 1 and τ = 0.1 give the numbers of the lesson (row 1)', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-hard')).toHaveText('2');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-ppos')).toHaveText('0.327');
  await expect(lab.getByTestId('readout-loss')).toHaveText('1.12');
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-ppos')).toHaveText('0.698');
  await expect(lab.getByTestId('readout-share')).toHaveText('99.7 %');
  await expect(lab.getByTestId('readout-gpos')).toHaveText('-3.02');
  await expect(lab.getByTestId('readout-ghard')).toHaveText('3.01');
});

test('easy: moving the positive of item 1 to 150° at τ = 0.1 gives a loss of about 15.5 and a gradient of −1/τ', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-loss')).toHaveText('15.5');
  await expect(lab.getByTestId('readout-gpos')).toHaveText('-10');
  await expect(lab.locator('[data-testid="guided-explanation"]')).toBeVisible();
});

test('easy: the item slider and the arrow keys pick another row', async ({ page }) => {
  const lab = await openLab(page);
  const slider = lab.locator('input[type=range][id$="-row"]');
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('lab-status')).toContainText('Anchor 2');
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('lab-status')).toContainText('Anchor 3');
});

test('medium: the loss shows a dash until the first step, then the steps count up', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-loss')).toHaveText('—');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 300');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 300');
  await expect(lab.getByTestId('readout-loss')).not.toHaveText('—');
});

test('medium: without negatives the run collapses to one point (uniformity close to 0)', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByRole('button', { name: '4×' }).click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('300 / 300', { timeout: 60_000 });
  expect(number(await lab.getByTestId('readout-unif').textContent())).toBeGreaterThan(-0.1);
  expect(number(await lab.getByTestId('readout-acc').textContent())).toBeLessThan(50);
});

test('medium: the default run spreads the points over the circle and the accuracy goes up', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByRole('button', { name: '4×' }).click();
  await lab.getByRole('button', { name: new RegExp(en['lab.play']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('300 / 300', { timeout: 60_000 });
  expect(number(await lab.getByTestId('readout-unif').textContent())).toBeLessThan(-1.3);
  expect(number(await lab.getByTestId('readout-acc').textContent())).toBeGreaterThan(75);
});

test('hard: with τ = 0.07 the zero-shot accuracy climbs from near chance to above 90 %', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-loss')).toHaveText('—');
  expect(number(await lab.getByTestId('readout-zeroshot').textContent())).toBeLessThan(30);
  await lab.getByRole('button', { name: '4×' }).click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('200 / 200', { timeout: 60_000 });
  expect(number(await lab.getByTestId('readout-zeroshot').textContent())).toBeGreaterThan(90);
  expect(number(await lab.getByTestId('readout-loss').textContent())).toBeLessThan(0.3);
});

test('hard: with τ = 1 the loss stays above 1 and the prediction stays flat', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.getByRole('button', { name: '4×' }).click();
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-step')).toHaveText('200 / 200', { timeout: 60_000 });
  expect(number(await lab.getByTestId('readout-loss').textContent())).toBeGreaterThan(1);
  // "cat (33.5 %)": the confidence of the predicted class
  const confidence = number((await lab.getByTestId('readout-pred').textContent())?.match(/\(([\d.]+) %\)/)?.[1] ?? null);
  expect(confidence).toBeLessThan(50);
});

test('with reduced motion Play goes straight to the end of the run', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByRole('button', { name: new RegExp(en['lab.play']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('300 / 300', { timeout: 15_000 });
});

test('the preview slider (temperature) changes the description of the chart', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await preview.locator('input[type=range]').fill('0');
  await expect(chart).toHaveAttribute('aria-label', /τ = 0\.05/);
});

test('no scenario makes the page scroll sideways at 360 px and the circle fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const errors = trackErrors(page);
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    await expect(lab).toHaveAttribute('data-scenario', id);
    expect(await hasHorizontalScroll(page), `${id} scrolls sideways`).toBe(false);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
  expect(errors).toEqual([]);
});
