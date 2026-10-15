import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'seq2seq-attention' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

const tryPrompt = (lab: ReturnType<Page['locator']>, index: number) =>
  lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios open on the alignment, the plane and the bottleneck', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'next');
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Alignment matrix/);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'sharp');
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Plane with four encoder states/);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'degrading');
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Chart of the fraction of positions recovered/);
});

test('easy: the matrix is complete at first; Restart empties the readouts and One step fills the first row', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-step')).toHaveText('4 / 4');
  await expect(lab.getByTestId('readout-word')).toHaveText('sleeps');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 4');
  await expect(lab.getByTestId('readout-word')).toHaveText('—');
  await expect(lab.getByTestId('readout-max')).toHaveText('—');
  await expect(lab.getByTestId('readout-context')).toHaveText('—');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 4');
  await expect(lab.getByTestId('readout-word')).toHaveText('the');
  await expect(lab.getByTestId('readout-best')).toHaveText('il');
  await expect(lab.getByTestId('readout-sum')).toHaveText('1');
});

test('easy: stepping to the third word makes the alignment cross', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  const step = lab.getByRole('button', { name: new RegExp(en['lab.step']) });
  await step.click();
  await step.click();
  await expect(lab.getByTestId('readout-word')).toHaveText('black');
  await expect(lab.getByTestId('readout-best')).toHaveText('nero');
  await step.click();
  await expect(lab.getByTestId('readout-word')).toHaveText('cat');
  await expect(lab.getByTestId('readout-best')).toHaveText('gatto');
  await expect(lab).toHaveAttribute('data-regime', 'back');
});

test('easy: the first guided example shows "black" looking at "nero" with weight 0.601', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('2 / 4');
  await expect(lab.getByTestId('readout-word')).toHaveText('black');
  await expect(lab.getByTestId('readout-best')).toHaveText('nero');
  await expect(lab.getByTestId('readout-max')).toHaveText('0.601');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
});

test('easy: the fourth guided example sharpens the weights and the second pair has three target words', async ({ page }) => {
  const lab = await openLab(page);
  const before = await lab.getByTestId('readout-max').textContent();
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-step')).toHaveText('2 / 4');
  await expect(lab.getByTestId('readout-max')).toHaveText('0.98');
  expect(before).not.toBe('0.98');
  await lab.locator('[data-pair="car"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('3 / 3');
  await expect(lab.getByTestId('readout-word')).toHaveText('car');
  await expect(lab.getByTestId('readout-best')).toHaveText('macchina');
});

test('medium: with the dot product h₁ wins when s sits on h₂; the additive score gives it to h₂', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-best')).toHaveText('h₁');
  await expect(lab.getByTestId('readout-max')).toHaveText('0.533');
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-best')).toHaveText('h₂');
  await expect(lab.getByTestId('readout-max')).toHaveText('0.796');
  await expect(lab.locator('[data-score="additive"]')).toHaveAttribute('aria-pressed', 'true');
});

test('medium: doubling s with the dot product sharpens the weights', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 0);
  const before = Number(await lab.getByTestId('readout-max').textContent());
  await tryPrompt(lab, 2);
  const after = Number(await lab.getByTestId('readout-max').textContent());
  expect(after).toBeGreaterThan(before);
  await expect(lab.getByTestId('readout-norm')).toHaveText('2.56');
});

test('hard: with d = 64 and n = 32 one vector recovers 37% and attention 100%', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-dim')).toHaveText('64');
  await expect(lab.getByTestId('readout-n')).toHaveText('32');
  await expect(lab.getByTestId('readout-acc-single')).toHaveText('37%');
  await expect(lab.getByTestId('readout-acc-attention')).toHaveText('100%');
  await expect(lab.getByTestId('lab-memory-cost')).toContainText('2048');
  await expect(lab).toHaveAttribute('data-regime', 'broken');
});

test('hard: doubling d and n together leaves the accuracy of one vector at 85%', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-acc-single')).toHaveText('85%');
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-dim')).toHaveText('128');
  await expect(lab.getByTestId('readout-n')).toHaveText('16');
  await expect(lab.getByTestId('readout-acc-single')).toHaveText('85%');
});

test('the preview slider moves the outlined row and changes the description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(chart).toHaveAttribute('aria-label', /Target word “sleeps”/);
});

test('no scenario makes the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${scenario} scrolls sideways`).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
});
