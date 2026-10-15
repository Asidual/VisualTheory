import { expect, test, type Locator, type Page } from '@playwright/test';
import { hasHorizontalScroll, hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of lesson 7.8 (the generic lab contract is covered by lesson.spec.ts).
// Written for the CI run; the author of the lesson did not run it.
const url = lessonUrl('en', { area: 'deep-learning', slug: 'vision-transformer' });
const en = ui.en;

async function openLab(page: Page): Promise<Locator> {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  // the trained model is fetched after hydration: wait until the loading notice is gone
  await expect(lab.locator('.vt-state')).toHaveCount(0);
  return lab;
}

const tryPrompt = (lab: Locator, index: number) => lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios open on the model patch size, a focused head and the original order', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'model');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'sharp');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'intact');
});

test('easy: the patch-size slider changes tokens, attention entries and patch length', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-tokens')).toHaveText('17');
  await expect(lab.getByTestId('readout-entries')).toHaveText('289');
  const slider = lab.locator('input[type=range]').first();
  await slider.fill('0'); // leftmost position: P = 4
  await expect(lab.getByTestId('readout-tokens')).toHaveText('50');
  await expect(lab.getByTestId('readout-entries')).toHaveText('2,500');
  await expect(lab.getByTestId('readout-patchlen')).toHaveText('16');
  await slider.fill('1000'); // rightmost position: P = 14
  await expect(lab.getByTestId('readout-tokens')).toHaveText('5');
  await expect(lab.getByTestId('readout-entries')).toHaveText('25');
  await expect(lab.getByTestId('readout-patchlen')).toHaveText('196');
});

test('easy: the first guided prompt gives 50 tokens and 2,500 entries; the third selects [CLS]', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-tokens')).toHaveText('50');
  await expect(lab.getByTestId('readout-entries')).toHaveText('2,500');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-tokens')).toHaveText('17');
  await expect(lab.getByTestId('vt-cls-note')).toBeVisible();
});

test('easy: clicking a patch of the digit selects its row of the token matrix', async ({ page }) => {
  const lab = await openLab(page);
  const digit = lab.getByTestId('lab-chart');
  await digit.scrollIntoViewIfNeeded();
  await digit.click({ position: { x: 5, y: 5 } }); // top-left patch
  await expect(lab.getByTestId('vt-patch')).toBeVisible();
  await expect(lab.locator('.vt-cols').first()).toContainText('patch 1');
});

test('medium: head buttons choose the matrix and the readout follows', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-lh')).toHaveText('2·1');
  await expect(lab.getByTestId('readout-pred')).toContainText('9');
  await lab.locator('.vt-head[data-layer="1"][data-head="2"]').click();
  await expect(lab.getByTestId('readout-lh')).toHaveText('1·2');
  await expect(lab).toHaveAttribute('data-regime', 'spread');
});

test('medium: the guided prompt on the ambiguous 4 shows two bars almost level', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('guided-explanation')).toContainText('50.8%');
  await expect(lab.getByTestId('readout-pred')).toContainText('4');
  await expect(lab.getByTestId('vt-probs')).toHaveAttribute('aria-label', /most probable is 4/);
});

test('medium: the layer slider changes the readout from the keyboard', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const slider = lab.locator('input[type=range]').first();
  await slider.focus();
  await slider.press('ArrowLeft');
  await expect(lab.getByTestId('readout-lh')).toHaveText('1·1');
});

test('hard: shuffling the patches of the clean 7 changes the answer to 5', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-pred')).toContainText('7');
  await tryPrompt(lab, 0);
  await expect(lab).toHaveAttribute('data-regime', 'changed');
  await expect(lab.getByTestId('readout-pred')).toContainText('5');
  await expect(lab.getByTestId('readout-accuracy')).not.toHaveText('97.7%');
});

test('hard: the shuffle checkbox toggles the order buttons', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.locator('[data-run]')).toHaveCount(0);
  await lab.getByTestId('vt-shuffle').check();
  await expect(lab.locator('[data-run]')).toHaveCount(4);
  await lab.locator('[data-run="3"]').click();
  await expect(lab.locator('[data-run="3"]')).toHaveAttribute('aria-pressed', 'true');
});

test('hard: the position maps and the CNN comparison are drawn', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.locator('.vt-sim')).toHaveCount(16);
  await lab.locator('.vt-sim[data-patch="2"]').click();
  await expect(lab.locator('.vt-sim[data-patch="2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('vt-compare')).toContainText('19,658');
  await expect(lab.getByTestId('vt-compare')).toContainText('5,994');
});

test('the preview slider changes the answer and the favorite patch', async ({ page }) => {
  await stubExternalMedia(page);
  const errors = trackErrors(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /answers/);
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('0');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(preview.getByTestId('lab-caption')).toContainText('Digit 0');
  expect(errors).toEqual([]);
});

test('no horizontal scroll at 360 px in any scenario', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const id of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    expect(await hasHorizontalScroll(page)).toBe(false);
    const box = await lab.getByTestId('lab-chart').first().boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
});
