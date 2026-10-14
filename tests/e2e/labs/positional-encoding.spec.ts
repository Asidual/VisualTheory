import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

// Lab-specific interactions of the positional-encoding lab (the generic lab contract is covered by lesson.spec.ts).
const lesson = { area: 'deep-learning', slug: 'positional-encoding' };
const en = ui.en;

async function openLab(page: Page, lang: 'it' | 'en' = 'en'): Promise<Locator> {
  await stubExternalMedia(page);
  await page.goto(lessonUrl(lang, lesson));
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

const tryPrompt = (lab: Locator, index: number) =>
  lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();

test('the three scenarios start fast-pair, blind and attracting', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-regime', 'fast');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'blind');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-regime', 'attract');
  expect(errors).toEqual([]);
});

test('easy: the readouts of the default pair, and the dot product does not depend on the position', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-omega')).toHaveText('0.1');
  await expect(lab.getByTestId('readout-period')).toHaveText('62.8');
  await expect(lab.getByTestId('readout-dot1')).toHaveText('7.485');
  await expect(lab.getByTestId('readout-dot16')).toHaveText('4.214');
  const pair = await lab.getByTestId('readout-pair').textContent();

  // The first slider is the position m: the hand moves, the dot products do not change.
  await lab.locator('input[type=range]').first().fill('1000');
  await expect(lab.getByTestId('readout-pair')).not.toHaveText(pair ?? '');
  await expect(lab.getByTestId('readout-dot1')).toHaveText('7.485');
  await expect(lab.getByTestId('readout-dot16')).toHaveText('4.214');
});

test('easy: the guided prompts pick the fastest and the slowest pair', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-omega')).toHaveText('1');
  await expect(lab.getByTestId('readout-period')).toHaveText('6.28');
  await expect(lab).toHaveAttribute('data-regime', 'fast');
  await expect(lab.getByTestId('guided-explanation')).toBeVisible();

  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-period')).toHaveText('19869');
  await expect(lab).toHaveAttribute('data-regime', 'slow');

  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-period')).toHaveText('353');
});

test('easy: clicking the map picks the pair and the position', async ({ page }) => {
  const lab = await openLab(page);
  const map = lab.getByTestId('lab-chart');
  // Raw mouse coordinates: the map itself must be inside the viewport.
  await map.scrollIntoViewIfNeeded();
  const box = await map.boundingBox();
  expect(box).not.toBeNull();
  const before = await lab.getByTestId('readout-omega').textContent();
  // near the left edge of the plot: the fastest pairs
  await page.mouse.click((box?.x ?? 0) + 38, (box?.y ?? 0) + 60);
  await expect(lab.getByTestId('readout-omega')).not.toHaveText(before ?? '');
  await expect(lab.getByTestId('readout-omega')).toHaveText('1');
});

test('medium: reversing the sentence without positions leaves every output unchanged; with positions it changes them', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-max-change')).toHaveText('0');
  await expect(lab.locator('[data-testid="pe-output-table"] tr[data-changed="true"]')).toHaveCount(0);
  await expect(lab).toHaveAttribute('data-regime', 'blind');

  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-max-change')).toHaveText('1.46');
  await expect(lab.locator('[data-testid="pe-output-table"] tr[data-changed="true"]')).toHaveCount(5);
  await expect(lab).toHaveAttribute('data-regime', 'aware');
  expect(errors).toEqual([]);
});

test('medium: the two "the" have the same output without positions and different outputs with them', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-twin-gap')).toHaveText('0');
  await expect(lab).toHaveAttribute('data-regime', 'original');
  await lab.getByTestId('pe-positions-on').click();
  await expect(lab.getByTestId('pe-positions-on')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-twin-gap')).toHaveText('1.56');
});

test('medium: tapping a word swaps it with its neighbor; Shuffle and Original order change the sentence', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const chips = lab.locator('[data-testid="pe-chips"] button');
  await expect(chips).toHaveCount(5);
  // the scenario starts with the first two words swapped: cat the drinks the milk
  await expect(chips.nth(0)).toContainText('cat');
  await chips.nth(0).click();
  await expect(chips.nth(0)).toContainText('the₁');
  await expect(lab).toHaveAttribute('data-regime', 'original');

  await lab.getByTestId('pe-shuffle').click();
  await expect(chips.nth(0)).toContainText('milk');
  await expect(lab).toHaveAttribute('data-regime', 'blind');
  await lab.getByTestId('pe-reset').click();
  await expect(lab).toHaveAttribute('data-regime', 'original');
});

test('hard: moving m and n together leaves the score unchanged', async ({ page }) => {
  const errors = trackErrors(page);
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-offset')).toHaveText('2');
  await expect(lab.getByTestId('readout-score')).toHaveText('3.47');
  await expect(lab.getByTestId('readout-plain')).toHaveText('6');

  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-offset')).toHaveText('3');
  await expect(lab.getByTestId('readout-score')).toHaveText('2.77');
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-offset')).toHaveText('3');
  await expect(lab.getByTestId('readout-score')).toHaveText('2.77');

  // the shift buttons move both positions by one
  await lab.getByTestId('pe-shift-up').click();
  await expect(lab.getByTestId('query-value')).toHaveText('26');
  await expect(lab.getByTestId('key-value')).toHaveText('23');
  await expect(lab.getByTestId('readout-score')).toHaveText('2.77');
  expect(errors).toEqual([]);
});

test('hard: swapping the positions changes the score, equal positions give q·k, far positions give a negative score', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-offset')).toHaveText('−3');
  await expect(lab.getByTestId('readout-score')).toHaveText('3.83');
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-score')).toHaveText('6');
  await tryPrompt(lab, 4);
  await expect(lab.getByTestId('readout-score')).toHaveText('−0.669');
  await expect(lab).toHaveAttribute('data-regime', 'repel');
});

test('hard: the sliders walk with the keyboard and the shift buttons stop at the ends', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  const query = lab.locator('input[type=range]').first();
  await query.focus();
  await query.press('ArrowRight');
  await expect(lab.getByTestId('query-value')).toHaveText('9');
  await tryPrompt(lab, 4); // m = 31, n = 0
  await expect(lab.getByTestId('pe-shift-up')).toBeDisabled();
  await expect(lab.getByTestId('pe-shift-down')).toBeDisabled();
});

test('the Italian page shows the Italian words', async ({ page }) => {
  const lab = await openLab(page, 'it');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.locator('[data-testid="pe-chips"] button').nth(0)).toContainText('gatto');
});

test('the preview slider changes the map description', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(lessonUrl('en', lesson));
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  const before = await chart.getAttribute('aria-label');
  expect(before).toContain('Pair 3 highlighted');
  await preview.locator('input[type=range]').fill('1000');
  await expect.poll(() => chart.getAttribute('aria-label')).not.toBe(before);
  await expect(chart).toHaveAttribute('aria-label', /Pair 15 highlighted/);
});

test('no scenario makes the page scroll sideways at 360 px, and every chart fits the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard']) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, scenario).toBeLessThanOrEqual(0);
    const box = await lab.getByTestId('lab-chart').boundingBox();
    expect(box?.width ?? 0, scenario).toBeLessThanOrEqual(360);
    expect(box?.width ?? 0, scenario).toBeGreaterThan(200);
  }
  // the segmented controls stay inside the lab
  await lab.locator('[data-scenario="medium"]').click();
  const toggle = await lab.getByTestId('pe-positions-on').boundingBox();
  expect((toggle?.x ?? 0) + (toggle?.width ?? 0)).toBeLessThanOrEqual(360);
});
