import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'latent-spaces' });
const en = ui.en;

/** A t-SNE run of a few hundred points takes a few seconds in a browser: generous timeouts, never fixed sleeps. */
const RUN = { timeout: 90_000 };

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

const percent = async (locator: Locator) => parseFloat((await locator.textContent()) ?? 'NaN');
const tryPrompt = (lab: Locator, index: number) => lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios start on the cloud (PCA), the roll (PCA) and the clusters (t-SNE)', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-dataset', 'cloud');
  await expect(lab).toHaveAttribute('data-view', 'pca');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-dataset', 'roll');
  await expect(lab).toHaveAttribute('data-view', 'pca');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-dataset', 'clusters');
  await expect(lab).toHaveAttribute('data-view', 'tsne');
});

test('easy: the variance readouts are filled at once, the t-SNE ones show a dash until t-SNE runs', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('thin-value')).toHaveText('0.80');
  await expect(lab.getByTestId('readout-pc1')).toHaveText('75.7 %');
  await expect(lab.getByTestId('readout-pc2')).toHaveText('18.9 %');
  await expect(lab.getByTestId('readout-iteration')).toHaveText('—');
  await expect(lab.getByTestId('readout-kl')).toHaveText('—');
  await expect(lab.getByTestId('readout-nn-tsne')).toHaveText('—');
});

test('easy, guided prompt: thickness 0.3 gives 79.4 % + 19.8 % = 99.2 % of the variance', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('thin-value')).toHaveText('0.30');
  await expect(lab.getByTestId('readout-pc1')).toHaveText('79.4 %');
  await expect(lab.getByTestId('readout-pc2')).toHaveText('19.8 %');
  await expect(lab.getByTestId('readout-pc12')).toHaveText('99.2 %');
  await expect(lab.getByTestId('guided-explanation')).toContainText('99.2 %');
});

test('medium, guided prompt: t-SNE runs from the PCA map and ends with far more neighbors kept than PCA', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-nn-tsne')).toHaveText('—');
  await expect(lab.getByTestId('readout-nn-pca')).toHaveText('56.2 %');
  await tryPrompt(lab, 1);
  await expect(lab).toHaveAttribute('data-view', 'tsne');
  await expect(lab).toHaveAttribute('data-tsne-done', 'true', RUN);
  await expect(lab.getByTestId('readout-iteration')).toHaveText('500');
  const pca = await percent(lab.getByTestId('readout-nn-pca'));
  const tsne = await percent(lab.getByTestId('readout-nn-tsne'));
  expect(tsne).toBeGreaterThan(pca + 20);
  await expect(lab.getByTestId('lab-step-count')).toContainText('500 of 500');
});

test('hard, guided prompts: the perplexity changes the map and the neighbors kept', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  /** The run is over and the share of true neighbors kept satisfies `ok` (a stale value of the previous run never passes both). */
  const finishedWith = (ok: (nn: number) => boolean) => async () => (await lab.getAttribute('data-tsne-done')) === 'true' && ok(await percent(lab.getByTestId('readout-nn-tsne')));
  // perplexity 30: about 69 % of the neighbors kept
  await expect.poll(finishedWith((nn) => nn > 60), RUN).toBe(true);
  // the sizes of the clusters: 4 times different in the data (in parentheses), about equal in the t-SNE map
  const radii = lab.getByTestId('readout-radius-ratio');
  await expect(radii).toContainText('(4.00)');
  const radiusRatio = parseFloat((await radii.textContent()) ?? '');
  expect(radiusRatio).toBeGreaterThan(0.8);
  expect(radiusRatio).toBeLessThan(1.3);
  await tryPrompt(lab, 2); // perplexity 100: about 53 %
  await expect(lab.getByTestId('perplexity-value')).toHaveText('100');
  await expect.poll(finishedWith((nn) => nn < 58), RUN).toBe(true);
});

test('hard, digits: PCA numbers are exact, t-SNE ends with more same-digit neighbors than PCA', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 3);
  await expect(lab).toHaveAttribute('data-dataset', 'digits', RUN);
  await expect(lab.getByTestId('readout-pc1')).toHaveText('10.3 %', RUN);
  await expect(lab.getByTestId('readout-nn-pca')).toHaveText('16.0 %');
  await expect(lab.getByTestId('readout-class-pca')).toHaveText('35.7 %');
  await expect(lab).toHaveAttribute('data-tsne-done', 'true', RUN);
  await expect(lab.getByTestId('readout-iteration')).toHaveText('500');
  expect(await percent(lab.getByTestId('readout-class-tsne'))).toBeGreaterThan(60);
});

test('hard, digits: a failed download shows an error with a retry button that works', async ({ page }) => {
  await page.route('**/latent-spaces/digits.json', (route) => route.abort());
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.getByTestId('dataset-toggle').locator('[data-value="digits"]').click();
  await expect(lab.locator('.ls-state-error')).toBeVisible();
  await page.unroute('**/latent-spaces/digits.json');
  await lab.getByRole('button', { name: 'Try again' }).click();
  await expect(lab.locator('.ls-state-error')).toHaveCount(0);
  await expect(lab.getByTestId('readout-pc1')).toHaveText('10.3 %', RUN);
});

test('the 3D cloud rotates with its slider, with the keyboard and by dragging', async ({ page }) => {
  const lab = await openLab(page);
  const cloud = lab.getByTestId('lab-cloud');
  await expect(cloud).toHaveAttribute('data-yaw', '25');
  const yaw = lab.getByLabel('View rotation');
  await yaw.focus();
  await yaw.press('ArrowRight');
  await yaw.press('ArrowRight');
  await expect(cloud).toHaveAttribute('data-yaw', '35');
  // the slider has focus and may have scrolled the cloud off screen: mouse events need it in the viewport
  await cloud.scrollIntoViewIfNeeded();
  const box = await cloud.boundingBox();
  expect(box).not.toBeNull();
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 6 });
  await page.mouse.up();
  await expect(cloud).not.toHaveAttribute('data-yaw', '35');
});

test('clicking a point of the map makes it the probe point', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('probe-value')).toHaveText('0');
  await lab.getByTestId('lab-chart').locator('circle.ls-dot').nth(200).click({ force: true });
  await expect(lab.getByTestId('probe-value')).not.toHaveText('0');
});

test('reduced motion: t-SNE is computed to the end and the learner never sees an intermediate iteration', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { __iterations: Set<string> }).__iterations = seen;
    const record = () => {
      document.querySelectorAll('[data-lab-id="latent-spaces"][data-mode="full"]').forEach((el) => seen.add(el.getAttribute('data-iteration') ?? ''));
    };
    new MutationObserver(record).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-iteration'], childList: true });
  });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-tsne-done', 'true', RUN);
  await expect(lab.getByTestId('readout-iteration')).toHaveText('500');
  const seen = await page.evaluate(() => [...(window as unknown as { __iterations: Set<string> }).__iterations]);
  expect(seen.filter((value) => value !== '0' && value !== '500' && value !== '')).toEqual([]);
});

test('the preview slider scrubs t-SNE from the PCA map (iteration 0) to the end', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview.locator('svg').first()).toBeVisible();
  // the run animates by itself, then stops at the last iteration
  await expect(preview).toHaveAttribute('data-iteration', '500', RUN);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  const slider = preview.locator('input[type=range]');
  await slider.fill('0');
  await expect(preview).toHaveAttribute('data-iteration', '0');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await slider.fill('500');
  await expect(preview).toHaveAttribute('data-iteration', '250');
});

test('nothing makes the page scroll sideways at 360 px, in any scenario, and the charts fit', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard'] as const) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, scenario).toBeLessThanOrEqual(0);
    for (const id of ['lab-cloud', 'lab-chart']) {
      const box = await lab.getByTestId(id).boundingBox();
      expect(box?.width ?? 0, `${scenario} ${id}`).toBeLessThanOrEqual(360);
      expect(box?.width ?? 0, `${scenario} ${id}`).toBeGreaterThan(200);
    }
  }
  // the digits (the heaviest view) too
  await tryPrompt(lab, 3);
  await expect(lab).toHaveAttribute('data-dataset', 'digits', RUN);
  await expect(lab.getByTestId('readout-pc1')).toHaveText('10.3 %', RUN);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
