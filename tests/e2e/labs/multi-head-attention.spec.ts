import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'multi-head-attention' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

function tryIt(lab: Locator, index: number) {
  return lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] });
}

test('the three scenarios start with one head, four heads and shapes only', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'single');
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(1);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'parallel');
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(4);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'shapes');
  await expect(lab.getByTestId('mha-maps-unavailable')).toBeVisible();
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(0);
});

test('easy: one head blends the relations (max weight 0.59); splitting into 4 heads separates them', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-max')).toHaveText('0.59');
  await expect(lab.getByTestId('mha-brings-0')).toContainText('.59');
  await tryIt(lab, 1).click(); // "Split into 4 heads"
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();
  await expect(lab).toHaveAttribute('data-regime', 'parallel');
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(4);
  await expect(lab.getByTestId('readout-max')).toHaveText('0.83 · 0.48 · 0.90 · 0.12');
  await expect(lab.getByTestId('readout-dk')).toHaveText('2');
  await expect(lab.getByTestId('mha-brings-0')).toContainText('cat');
  await expect(lab.getByTestId('mha-brings-3')).toContainText('no favorite');
});

test('easy: the second prompt really performs one click and the h slider shows the same state', async ({ page }) => {
  const lab = await openLab(page);
  await tryIt(lab, 2).click(); // "Try h = 2"
  await expect(lab.getByTestId('heads-value')).toHaveText('2');
  await expect(lab.getByTestId('readout-dk')).toHaveText('4');
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(2);
});

test('medium: head selector, token chips and the guided prompts', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await lab.getByTestId('mha-head-1').click(); // H2, same word
  await expect(lab.locator('[data-testid^="mha-map-"]')).toHaveCount(1);
  await expect(lab.getByTestId('readout-max')).toHaveText('0.48');
  await tryIt(lab, 1).click(); // H3 and the word "dog"
  await expect(lab.getByTestId('readout-max')).toHaveText('0.33');
  await expect(lab.getByTestId('mha-head-2')).toHaveAttribute('aria-pressed', 'true');
  await tryIt(lab, 3).click(); // one head, "dog"
  await expect(lab).toHaveAttribute('data-regime', 'single');
  await expect(lab.getByTestId('readout-max')).toHaveText('0.61');
});

test('medium: clicking a word chip moves the highlighted row and the "what each head brings" list', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const chip = lab.locator('.mha-token', { hasText: 'dog' });
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('mha-brings-0')).toContainText('the');
  await expect(lab.getByTestId('mha-brings-2')).toContainText('.33');
});

test('switching the sentence changes the number of words', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.locator('.mha-token')).toHaveCount(9);
  await lab.getByTestId('mha-sentence-1').click();
  await expect(lab.locator('.mha-token')).toHaveCount(8);
  await expect(lab.getByTestId('mha-sentence-1')).toHaveAttribute('aria-pressed', 'true');
});

test('hard: the parameter count does not change with h while d_k shrinks', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const params = lab.getByTestId('readout-params');
  await expect(params).toHaveText(/^1\s050\s624$/);
  await expect(lab.getByTestId('readout-dk')).toHaveText('64');
  await tryIt(lab, 0).click(); // h = 1
  await expect(lab.getByTestId('readout-dk')).toHaveText('512');
  await expect(params).toHaveText(/^1\s050\s624$/);
  await expect(lab.getByTestId('readout-macs')).toHaveText(/^41\s472$/);
  await tryIt(lab, 2).click(); // h = 16
  await expect(lab.getByTestId('readout-dk')).toHaveText('32');
  await expect(params).toHaveText(/^1\s050\s624$/);
  await expect(lab.getByTestId('readout-stored')).toHaveText(/^1\s296$/);
  await tryIt(lab, 1).click(); // d_model = 64
  await expect(params).toHaveText(/^16\s640$/);
  await expect(lab.getByTestId('mha-shape-concat')).toContainText('9 × 64');
});

test('hard: the shapes panel follows the sliders', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('mha-shape-qkv')).toContainText('9 × 64');
  const heads = lab.locator('input[type=range]').first(); // the first slider is h when there are no maps
  await heads.focus();
  await heads.press('ArrowLeft');
  await expect(lab.getByTestId('mha-shape-qkv')).toContainText('9 × 128');
});

test('the first slider of the full lab changes the readout', async ({ page }) => {
  const lab = await openLab(page);
  const before = await lab.getByTestId('readout-max').textContent();
  await lab.locator('input[type=range]').first().fill('1000');
  await expect.poll(() => lab.getByTestId('readout-max').textContent()).not.toBe(before);
});

test('the preview slider moves the highlighted row in all four maps', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  await expect(preview.locator('svg')).toHaveCount(4);
  const first = preview.getByTestId('mha-map-0');
  const before = await first.getAttribute('aria-label');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => first.getAttribute('aria-label')).not.toBe(before);
});

test('no horizontal page scroll at 360 px and the maps fit their container', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard'] as const) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, scenario).toBeLessThanOrEqual(0);
    if (scenario === 'hard') continue;
    const chart = lab.getByTestId('lab-chart');
    const box = await chart.boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(360);
    // every map is fully inside the chart column (nothing is hidden in a horizontal scroll)
    const maps = lab.locator('[data-testid^="mha-map-"]');
    const count = await maps.count();
    for (let index = 0; index < count; index++) {
      const mapBox = await maps.nth(index).boundingBox();
      expect((mapBox?.x ?? 0) + (mapBox?.width ?? 0), `${scenario} map ${index}`).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0) + 1);
    }
  }
  // the single map prints its numbers at a readable size: one per cell
  await lab.locator('[data-scenario="easy"]').click();
  await expect(lab.getByTestId('mha-map-0').locator('text.mha-cell-text')).toHaveCount(81);
});
