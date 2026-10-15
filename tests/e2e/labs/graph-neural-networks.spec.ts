import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'graph-neural-networks' });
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

const percent = async (locator: Locator) => Number.parseInt((await locator.textContent()) ?? '', 10);

test('the three scenarios open on the signal heard, a GCN that generalizes, and smooth-enough nodes', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'heard');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'generalizes');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'diverse');
});

test('easy: the first guided prompt shows 17 nodes reached and node 33 still at 0; one step later it reads 4', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-round')).toHaveText('1 / 6');
  await expect(lab.getByTestId('readout-reached')).toHaveText('17');
  await expect(lab.getByTestId('readout-value')).toHaveText('0');
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'waiting');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-round')).toHaveText('2 / 6');
  await expect(lab.getByTestId('readout-value')).toHaveText('4');
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'heard');
});

test('easy: Restart goes back to round 0, where only the signal node holds a value', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-round')).toHaveText('0 / 6');
  await expect(lab.getByTestId('readout-reached')).toHaveText('1');
});

test('easy: max aggregation reaches all 34 nodes at round 3 and node 33 reads 1', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-reached')).toHaveText('34');
  await expect(lab.getByTestId('readout-value')).toHaveText('1');
  await expect(lab.locator('[data-agg="max"]')).toHaveAttribute('aria-pressed', 'true');
});

test('easy: without the self-loop node 0 reads 0 after one round', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 2);
  await expect(lab.locator('[data-loop="off"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-value')).toHaveText('0');
  await lab.locator('[data-loop="on"]').click();
  await expect(lab.getByTestId('readout-value')).toHaveText('1');
});

test('easy: tapping a node of the graph moves the signal there', async ({ page }) => {
  const lab = await openLab(page);
  const node = lab.getByTestId('lab-chart').locator('g.gnn-pick').nth(11);
  await node.scrollIntoViewIfNeeded();
  await node.click();
  await expect(lab.getByTestId('readout-source')).toHaveText('11');
});

test('medium: the GCN learns from two labels, the MLP without edges only memorizes them', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 0);
  expect(await percent(lab.getByTestId('readout-acc'))).toBeGreaterThanOrEqual(90);
  await expect(lab.getByTestId('readout-train-acc')).toHaveText('100%');
  await tryPrompt(lab, 1);
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'memorizes');
  const acc = await percent(lab.getByTestId('readout-acc'));
  expect(acc).toBeGreaterThanOrEqual(40);
  expect(acc).toBeLessThanOrEqual(60);
});

test('medium: a small learning rate leaves the loss high while the accuracy is already above 90%', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 2);
  expect(await percent(lab.getByTestId('readout-acc'))).toBeGreaterThan(90);
  expect(Number(await lab.getByTestId('readout-loss').textContent())).toBeGreaterThan(0.5);
});

test('medium: the readouts show a dash before the first step; one step and Play train, Pause stops', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('0 / 200');
  await expect(lab.getByTestId('readout-loss')).toHaveText('—');
  await expect(lab.getByTestId('readout-acc')).toHaveText('—');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('1 / 200');
  await expect(lab.getByTestId('readout-loss')).not.toHaveText('—');

  // Stoppable: Play, wait a little, Pause; the epoch no longer moves.
  await lab.getByRole('button', { name: new RegExp(en['lab.play']) }).click();
  await expect.poll(async () => Number.parseInt((await lab.getByTestId('readout-epoch').textContent()) ?? '0', 10)).toBeGreaterThan(3);
  await lab.getByRole('button', { name: new RegExp(en['lab.pause']) }).click();
  const stopped = await lab.getByTestId('readout-epoch').textContent();
  await page.waitForTimeout(400);
  await expect(lab.getByTestId('readout-epoch')).toHaveText(stopped ?? '');
  expect(Number.parseInt(stopped ?? '0', 10)).toBeLessThan(200);
});

test('medium: Play at 4x trains all the way to epoch 200', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await lab.getByRole('button', { name: '4×' }).click();
  await lab.getByRole('button', { name: new RegExp(en['lab.play']) }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('200 / 200', { timeout: 20_000 });
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'generalizes');
});

test('hard: depth 64 makes all the nodes alike and the energy tiny', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-depth')).toHaveText('64');
  await expect(lab.locator('[data-regime]').first()).toHaveAttribute('data-regime', 'over');
  const energy = Number(await lab.getByTestId('readout-energy').textContent());
  expect(energy).toBeLessThan(1e-6);
});

test('hard: the 1-WL test cannot separate two triangles from a hexagon, but separates a path from a star', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.locator('[data-wl]').first()).toHaveAttribute('data-wl', 'same');
  await expect(lab.getByTestId('readout-toy-a')).toHaveText(await lab.getByTestId('readout-toy-b').innerText());
  await tryPrompt(lab, 3);
  await expect(lab.locator('[data-wl]').first()).toHaveAttribute('data-wl', 'differ');
  await expect(lab.locator('[data-pair="trees"]')).toHaveAttribute('aria-pressed', 'true');
});

test('hard: shuffling the nodes leaves a sum readout unchanged and changes the concatenation', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const shuffle = lab.getByTestId('shuffle');
  await shuffle.scrollIntoViewIfNeeded();
  await shuffle.click();
  await expect(lab.locator('[data-perm]').first()).toHaveAttribute('data-perm', 'same');
  await expect(lab.getByTestId('perm-verdict')).toContainText('unchanged');
  await lab.locator('[data-readout="flatten"]').click();
  await expect(lab.locator('[data-perm]').first()).toHaveAttribute('data-perm', 'changed');
  await lab.getByTestId('restore').click();
  await expect(lab.locator('[data-perm]').first()).toHaveAttribute('data-perm', 'same');
});

test('the preview slider changes the graph description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(chart).toHaveAttribute('aria-label', /Round 6/);
});

test('no scenario makes the page scroll sideways at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const chart = lab.getByTestId('lab-chart');
    await chart.scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, scenario).toBeLessThanOrEqual(0);
    const box = await chart.boundingBox();
    expect(box?.width ?? 0, scenario).toBeLessThanOrEqual(360);
  }
});

test('the lab speaks Italian too', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(lessonUrl('it', { area: 'deep-learning', slug: 'graph-neural-networks' }));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab.getByTestId('lab-status')).toContainText('Il nodo osservato ha già sentito il segnale');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('lab-status')).toContainText('Generalizza grazie agli archi');
});
