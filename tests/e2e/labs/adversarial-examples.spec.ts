import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'adversarial-examples' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

const tab = (lab: Locator, index: number) => lab.getByRole('tab').nth(index);
const tryPrompt = (lab: Locator, index: number) => lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();
/** The number in a readout such as "92.0%". */
const percentOf = async (locator: Locator) => Number.parseFloat(((await locator.textContent()) ?? '').replace('%', ''));

test('easy: the clean 9 at ε = 0.10 becomes an 8 with FGSM and stays a 9 with random noise', async ({ page }) => {
  const lab = await openLab(page);
  // the readouts show dashes until the network is loaded
  await expect(lab.getByTestId('readout-pred')).toHaveText('8', { timeout: 30_000 });
  await expect(lab.getByTestId('readout-linf')).toHaveText('0.1');
  await expect(lab.getByTestId('lab-status')).toContainText('Fooled');
  await tryPrompt(lab, 1); // random noise
  await expect(lab.getByTestId('readout-pred')).toHaveText('9');
  await expect(lab.getByTestId('lab-status')).toContainText('Still recognized');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
});

test('easy: the ambiguous 7/1 flips at ε = 0.01 (third prompt)', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-pred')).toHaveText('8', { timeout: 30_000 });
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-pred')).toHaveText('1');
  await expect(lab.locator('[data-sample="a2"]')).toHaveAttribute('aria-pressed', 'true');
});

test('easy: moving ε changes the norms; the picker changes the digit', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-linf')).toHaveText('0.1', { timeout: 30_000 });
  await lab.locator('input[type=range][id$="-eps"]').fill('500');
  await expect(lab.getByTestId('readout-linf')).toHaveText('0.15');
  await lab.locator('[data-sample="d3"]').click();
  await expect(lab.locator('[data-sample="d3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-pred')).toHaveText('3'); // ε = 0.15 does not fool FGSM on the 3
});

test('medium: PGD opens on its last image; K = 1 and α = ε is FGSM and the 3 survives', async ({ page }) => {
  const lab = await openLab(page);
  await tab(lab, 1).click();
  await expect(lab).toHaveAttribute('data-scenario', 'medium');
  await expect(lab.getByTestId('readout-step')).toHaveText('10 / 10', { timeout: 30_000 });
  await expect(lab.getByTestId('readout-pred')).toHaveText('5');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 1');
  await expect(lab.getByTestId('readout-pred')).toHaveText('3');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 1');
  await expect(lab.getByTestId('readout-linf')).toHaveText('0');
});

test('medium: the targeted attack reaches the 8 and the accuracy curve says 16, 7 and 3 at ε = 0.10', async ({ page }) => {
  test.setTimeout(120_000);
  const lab = await openLab(page);
  await tab(lab, 1).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('10 / 10', { timeout: 30_000 });
  await tryPrompt(lab, 2); // targeted, 3 -> 8
  await expect(lab.getByTestId('readout-pred')).toHaveText('8');
  await expect(lab.getByTestId('readout-step')).toHaveText('15 / 15');
  await tryPrompt(lab, 4); // ε = 0.10: read the curve
  const caption = lab.getByTestId('lab-curve-caption');
  await expect(caption).toHaveAttribute('data-computing', 'false', { timeout: 90_000 });
  await expect(caption).toContainText('16/16');
  await expect(caption).toContainText('FGSM 7/16');
  await expect(caption).toContainText('PGD 3/16');
});

test('hard: the linear toy flips at n = 784 and not at n = 16', async ({ page }) => {
  const lab = await openLab(page);
  await tab(lab, 2).click();
  await expect(lab).toHaveAttribute('data-toy', 'linear');
  await expect(lab.getByTestId('readout-score-sign')).toHaveText('-0.561');
  await expect(lab.getByTestId('lab-status')).toContainText('flipped');
  await tryPrompt(lab, 1); // n = 16
  await expect(lab.getByTestId('readout-dim')).toHaveText('16');
  await expect(lab.getByTestId('readout-score-sign')).toHaveText('0.969');
  await expect(lab.getByTestId('lab-status')).toContainText('stays above');
});

test('hard: adversarial training with ε = 0.30 ends with a more robust network than the standard one', async ({ page }) => {
  test.setTimeout(120_000);
  const lab = await openLab(page);
  await tab(lab, 2).click();
  await lab.locator('[data-toy="train"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 400');
  await expect(lab.getByTestId('readout-rob-adv')).toHaveText('—');
  await tryPrompt(lab, 2); // ε = 0.30 with PGD: the training starts by itself
  await expect(lab.getByTestId('lab-status')).toHaveAttribute('data-step', '400', { timeout: 90_000 });
  const standard = await percentOf(lab.getByTestId('readout-rob-std'));
  const adversarial = await percentOf(lab.getByTestId('readout-rob-adv'));
  expect(adversarial).toBeGreaterThan(84);
  expect(standard).toBeLessThan(85);
  expect(adversarial).toBeGreaterThan(standard + 5);
  expect(await percentOf(lab.getByTestId('readout-acc-adv'))).toBeGreaterThan(95);
});

test('hard: Restart goes back to step 0 and Play runs the training', async ({ page }) => {
  test.setTimeout(120_000);
  const lab = await openLab(page);
  await tab(lab, 2).click();
  await lab.locator('[data-toy="train"]').click();
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('10 / 400');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 400');
  await lab.getByRole('button', { name: en['lab.play'] }).click();
  await expect(lab.getByTestId('lab-status')).toHaveAttribute('data-step', '400', { timeout: 90_000 });
});

test('the preview slider changes the caption', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const caption = preview.getByTestId('lab-caption');
  await expect(caption).toContainText('ε = 0.05', { timeout: 30_000 });
  const before = await caption.textContent();
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => caption.textContent()).not.toBe(before);
  await expect(caption).toContainText('ε = 0.30');
});

test('the lab does not make the page scroll sideways at 360 px, in any scenario or toy', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await lab.scrollIntoViewIfNeeded();
  await expect(lab.getByTestId('readout-pred')).toHaveText('8', { timeout: 30_000 });
  expect(await overflow()).toBeLessThanOrEqual(0);
  await tab(lab, 1).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('10 / 10');
  expect(await overflow()).toBeLessThanOrEqual(0);
  await tab(lab, 2).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await lab.locator('[data-toy="train"]').click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  const box = await lab.getByTestId('lab-chart').boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(360);
});
