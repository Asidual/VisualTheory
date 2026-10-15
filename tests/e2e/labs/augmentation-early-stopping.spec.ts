import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'augmentation-early-stopping' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

/** The panel of the current scenario (it carries the outcome as data attributes). */
const panel = (lab: Locator) => lab.locator('.aes-panel');
const tryPrompt = (lab: Locator, index: number) => lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios: the gallery of copies, then the stop at epoch 136 and the stop on the bump at epoch 7', async ({ page }) => {
  const lab = await openLab(page);
  // easy: a 6 with gentle settings, every one of the 12 copies keeps the label (after the digits have loaded)
  await expect(panel(lab)).toHaveAttribute('data-view', 'aug');
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
  await expect(lab.getByTestId('lab-readout')).toContainText('12 / 12');
  await expect(lab.getByTestId('lab-gallery').locator('figure')).toHaveCount(12);
  // medium: best epoch 116, stop 136
  await lab.locator('[data-scenario="medium"]').click();
  await expect(panel(lab)).toHaveAttribute('data-view', 'early');
  await expect(panel(lab)).toHaveAttribute('data-best', '116');
  await expect(panel(lab)).toHaveAttribute('data-stop', '136');
  await expect(lab.getByTestId('lab-status')).toContainText('Stops at epoch 136');
  // hard: patience 3 stops at epoch 7 and restores epoch 4
  await lab.locator('[data-scenario="hard"]').click();
  await expect(panel(lab)).toHaveAttribute('data-best', '4');
  await expect(panel(lab)).toHaveAttribute('data-stop', '7');
});

test('easy, guided prompts: upside down turns 8 copies of the 6 into 9s; the mirror spares the 8', async ({ page }) => {
  const lab = await openLab(page);
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
  await tryPrompt(lab, 0);
  await expect(panel(lab)).toHaveAttribute('data-kept', '4');
  await expect(panel(lab)).toHaveAttribute('data-swapped', '8');
  await expect(lab.getByTestId('readout-kept')).toHaveText('4 / 12');
  await expect(lab.getByTestId('readout-swapped')).toHaveText('8');
  await expect(lab.getByTestId('lab-gallery').locator('figure[data-verdict="swap"]')).toHaveCount(8);
  await expect(lab.getByTestId('lab-status')).toContainText('Most copies are wrong');
  await tryPrompt(lab, 1); // a 2 with the mirror: 7 intact, 5 lost
  await expect(panel(lab)).toHaveAttribute('data-kept', '7');
  await expect(panel(lab)).toHaveAttribute('data-lost', '5');
  await expect(lab.getByTestId('lab-status')).toContainText('Some copies change label');
  await tryPrompt(lab, 2); // an 8 with the mirror: every copy keeps the label
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
  await expect(lab.getByTestId('lab-status')).toContainText('Every copy is valid');
  await tryPrompt(lab, 3); // a 7 with a 14 px cutout: 6 intact, 6 lost
  await expect(panel(lab)).toHaveAttribute('data-kept', '6');
  await expect(panel(lab)).toHaveAttribute('data-lost', '6');
  await expect(lab.getByTestId('lab-status')).toContainText('6 of 12 copies changed digit or are no longer digits');
});

test('easy: the digit picker, "draw again" and the rotation slider change what is shown', async ({ page }) => {
  const lab = await openLab(page);
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
  await expect(lab.getByTestId('lab-original')).toHaveAttribute('aria-label', 'Original digit, a 6');
  await lab.locator('[data-class="2"]').click();
  await expect(lab.getByTestId('lab-original')).toHaveAttribute('aria-label', 'Original digit, a 2');
  await expect(lab.getByTestId('draw-again')).toHaveText('Draw again (no. 2)');
  await lab.getByTestId('draw-again').click();
  await expect(lab.getByTestId('draw-again')).toHaveText('Draw again (no. 3)');
  await expect(lab.getByTestId('next-example')).toContainText('Another example (1/10)');
  await lab.getByTestId('next-example').click();
  await expect(lab.getByTestId('next-example')).toContainText('Another example (2/10)');
  // a big rotation makes copies invalid
  await lab.locator('input[type=range]').first().fill('1000');
  await expect(lab.getByTestId('readout-rotation')).toHaveText('180°');
  await expect(panel(lab)).not.toHaveAttribute('data-kept', '12');
});

test('easy: a failed download of the digits shows an error and "Try again" recovers', async ({ page }) => {
  await stubExternalMedia(page);
  await page.route('**/data/vae/digits.json', (route) => route.abort());
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab.locator('.aes-error')).toBeVisible();
  await expect(lab.getByTestId('readout-kept')).toHaveText('—');
  await page.unroute('**/data/vae/digits.json');
  await lab.getByRole('button', { name: 'Try again' }).click();
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
});

test('medium, guided prompts: patience 5 stops at 121 (same best epoch), a doubled learning rate halves the best epoch, min_delta 0.002 stops at 116', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(panel(lab)).toHaveAttribute('data-stop', '136');
  await tryPrompt(lab, 0);
  await expect(panel(lab)).toHaveAttribute('data-best', '116');
  await expect(panel(lab)).toHaveAttribute('data-stop', '121');
  await expect(lab.getByTestId('readout-best')).toHaveText('116');
  await tryPrompt(lab, 1);
  await expect(panel(lab)).toHaveAttribute('data-best', '58');
  await expect(panel(lab)).toHaveAttribute('data-stop', '78');
  await tryPrompt(lab, 2);
  await expect(panel(lab)).toHaveAttribute('data-best', '96');
  await expect(panel(lab)).toHaveAttribute('data-stop', '116');
  await expect(lab.getByTestId('lab-status')).toContainText('The weights of epoch 96 are restored');
});

test('hard, guided prompts: patience 25 passes the bump; strong jitter never exhausts the patience', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('lab-status')).toContainText('Stops at epoch 7');
  await tryPrompt(lab, 0);
  await expect(panel(lab)).toHaveAttribute('data-best', '68');
  await expect(panel(lab)).toHaveAttribute('data-stop', '93');
  await tryPrompt(lab, 1);
  await expect(panel(lab)).toHaveAttribute('data-stopped', 'no');
  await expect(panel(lab)).toHaveAttribute('data-best', '500');
  await expect(lab.getByTestId('lab-status')).toContainText('Did not stop in 500 epochs');
  await tryPrompt(lab, 2);
  await expect(panel(lab)).toHaveAttribute('data-best', '63');
  await expect(panel(lab)).toHaveAttribute('data-stop', '88');
});

test('the player: Restart shows epoch 0 with empty readouts, One step goes to epoch 1, the slider jumps to an epoch', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('136 / 136');
  await lab.getByRole('button', { name: new RegExp(en['lab.reset']) }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('0 / 136');
  await expect(lab.getByTestId('readout-val')).toHaveText('—');
  await expect(lab.getByTestId('readout-best')).toHaveText('—');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-epoch')).toHaveText('1 / 136');
  await expect(lab.getByTestId('readout-val')).not.toHaveText('—');
  await lab.locator('input[type=range][id$="-epoch"]').fill('500');
  await expect(lab.getByTestId('readout-epoch')).toHaveText(/^\d+ \/ 136$/);
  await expect(lab.getByTestId('readout-best')).not.toHaveText('—');
});

test('the patience slider moves the stop and leaves the best epoch', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.locator('input[type=range][id$="-patience"]').fill('1000');
  await expect(panel(lab)).toHaveAttribute('data-stop', '176');
  await expect(panel(lab)).toHaveAttribute('data-best', '116');
});

test('the preview shows the finished run and its patience slider moves the stop', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview.getByTestId('lab-chart')).toBeVisible();
  const summary = preview.getByTestId('preview-summary');
  await expect(summary).toHaveText('Best epoch: 116 · stops at epoch 136 · restores the weights of epoch 116');
  await preview.locator('input[type=range]').fill('1000');
  await expect(summary).toHaveText('Best epoch: 116 · stops at epoch 176 · restores the weights of epoch 116');
});

test('no horizontal scroll at 360 px in any scenario, and the charts fit the phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  await expect(panel(lab)).toHaveAttribute('data-kept', '12');
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  const gallery = await lab.getByTestId('lab-gallery').boundingBox();
  expect(gallery?.width ?? 0).toBeLessThanOrEqual(360);
  for (const id of ['medium', 'hard']) {
    await lab.locator(`[data-scenario="${id}"]`).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    for (const chart of ['lab-chart', 'lab-fit-chart']) {
      const box = await lab.getByTestId(chart).boundingBox();
      expect(box?.width ?? 0, `${id} ${chart}`).toBeLessThanOrEqual(360);
      expect(box?.width ?? 0, `${id} ${chart}`).toBeGreaterThan(240);
    }
  }
  await lab.locator('[data-scenario="easy"]').click();
  await tryPrompt(lab, 0);
  expect(await overflow()).toBeLessThanOrEqual(0);
});
