import { expect, test, type Page } from '@playwright/test';
import { hasHorizontalScroll, hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of lesson 8.1 (the generic lab contract is covered by lesson.spec.ts).
// Written for the CI run; the author of the lesson did not run it.
const url = lessonUrl('en', { area: 'deep-learning', slug: 'vae' });
const en = ui.en;

/** Opens the lesson and waits until the island is hydrated AND the models are loaded (data-ready). */
async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab).toHaveAttribute('data-ready', 'true');
  return lab;
}

test('easy: the cursor starts on the 7s, dragging on the map moves it and the decoded image changes', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-model', 'standard');
  await expect(lab).toHaveAttribute('data-z', '-0.80,-1.97');
  const ink = await lab.getAttribute('data-ink');
  const map = lab.getByTestId('lab-chart');
  await map.scrollIntoViewIfNeeded();
  const box = (await map.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.35, { steps: 4 });
  await page.mouse.up();
  await expect(lab).not.toHaveAttribute('data-z', '-0.80,-1.97');
  await expect.poll(() => lab.getAttribute('data-ink')).not.toBe(ink);
  expect(errors.filter((e) => !e.includes('favicon'))).toEqual([]);
});

test('easy: the z sliders and the arrow keys on the map change the readout', async ({ page }) => {
  const lab = await openLab(page);
  const slider = lab.locator('input[type=range]').first();
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('readout-z1')).toHaveText('−0.75');
  const map = lab.getByTestId('lab-chart');
  await map.focus();
  await page.keyboard.press('ArrowUp');
  await expect(lab.getByTestId('readout-z2')).not.toHaveText('−1.97');
});

test('easy, prompt 1: a dot of class 1 near their center decodes to a 1, the 5 nearest dots are all 1s and the badge says on the data', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('guided-explanation').first()).toBeVisible();
  await expect(lab).toHaveAttribute('data-z', '1.80,-2.73');
  await expect(lab.getByTestId('lab-status')).toContainText('On the data');
  await expect(lab.getByTestId('readout-neighbours')).toHaveText('1 (5/5)');
});

test('easy, prompt 3: the 9 x 9 grid shows up, and clicking a cell moves the cursor', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-view', 'grid');
  const grid = lab.getByTestId('lab-chart');
  await grid.click({ position: { x: 10, y: 10 } });
  await expect(lab).toHaveAttribute('data-z', '-3.11,3.11');
});

test('the reparameterization panel redraws the noise and the digit can be changed', async ({ page }) => {
  const lab = await openLab(page);
  const panel = lab.getByTestId('vae-panel');
  await expect(panel.getByTestId('panel-eps')).toHaveText('(1.73, 1.45)');
  await expect(panel.getByTestId('panel-kl')).toHaveText('6.21');
  const z = await panel.getByTestId('panel-z').textContent();
  await panel.getByTestId('panel-draw').click();
  await expect(panel.getByTestId('panel-eps')).toHaveText('(−0.18, −0.51)');
  await expect(panel.getByTestId('panel-z')).not.toHaveText(z ?? '');
  await panel.getByTestId('panel-picker-next').click();
  await expect(panel).toHaveAttribute('data-digit', '71');
});

test('medium: the latent midpoint of 1 -> 7 keeps 54 bright pixels, the cross-fade only 20', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  await expect(lab.getByTestId('readout-lat')).toHaveText('54');
  await expect(lab.getByTestId('readout-px')).toHaveText('20');
  await expect(lab.getByTestId('strip-latent')).toBeVisible();
  await expect(lab.getByTestId('strip-pixel')).toBeVisible();
});

test('medium: the t slider and the strips move t, and a guided prompt changes the pair of digits', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(1).click();
  const slider = lab.locator('input[type=range]').first();
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('readout-t')).toHaveText('0.625');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-lat')).toHaveText('72');
  await expect(lab.getByTestId('readout-px')).toHaveText('32');
  await expect(lab.getByTestId('readout-t')).toHaveText('0.5');
});

test('hard: the three models differ in KL and in the share of dots inside the prior circle', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(2).click();
  await expect(lab).toHaveAttribute('data-model', 'low');
  await expect(lab.getByTestId('readout-kl')).toHaveText('27.00');
  await expect(lab.getByTestId('readout-inside')).toHaveText('29%');
  await lab.locator('button[data-model="standard"]').click();
  await expect(lab.getByTestId('readout-kl')).toHaveText('5.74');
  await expect(lab.getByTestId('readout-inside')).toHaveText('68%');
  await lab.locator('button[data-model="high"]').click();
  await expect(lab.getByTestId('readout-kl')).toHaveText('1.65');
  await expect(lab.getByTestId('readout-inside')).toHaveText('94%');
  await expect(lab.getByTestId('prior-samples')).toBeVisible();
});

test('hard, prompt 4: with beta = 12 the same noise makes the reconstruction jump to 168.2 nats', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab').nth(2).click();
  await lab.getByTestId('guided-prompt').nth(3).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab).toHaveAttribute('data-model', 'high');
  await expect(lab.getByTestId('panel-recon')).toHaveText('168.2');
  await expect(lab.getByTestId('panel-kl')).toHaveText('2.27');
});

test('the preview slider moves the cursor and the caption follows', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview).toHaveAttribute('data-ready', 'true');
  const caption = preview.getByTestId('lab-caption');
  await expect(caption).toContainText('z = (−0.80, −1.97)');
  await preview.locator('input[type=range]').fill('900');
  await expect(caption).not.toContainText('z = (−0.80, −1.97)');
  await expect(preview.getByTestId('lab-chart')).toBeVisible();
});

test('shows an error with a retry button when a model cannot be loaded, then recovers', async ({ page }) => {
  await stubExternalMedia(page);
  let blocked = true;
  await page.route('**/data/vae/model-standard.json', (route) => (blocked ? route.abort() : route.continue()));
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  await expect(lab.getByRole('alert')).toBeVisible();
  blocked = false;
  await lab.getByRole('button', { name: 'Try again' }).click();
  await expect(lab).toHaveAttribute('data-ready', 'true');
  await expect(lab.getByRole('alert')).toHaveCount(0);
});

test('does not make the page scroll sideways at 360 px, in any scenario', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const index of [0, 1, 2]) {
    await lab.getByRole('tab').nth(index).click();
    expect(await hasHorizontalScroll(page)).toBe(false);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
  }
  await lab.getByRole('tab').nth(1).click();
  const strip = await lab.getByTestId('strip-latent').boundingBox();
  expect(strip?.width ?? 0).toBeLessThanOrEqual(360);
});
