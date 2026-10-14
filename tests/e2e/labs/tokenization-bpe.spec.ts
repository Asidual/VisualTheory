import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'tokenization-bpe' });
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

test('the three scenarios start at the announced number of merges', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 15');
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('20 / 20');
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab.getByTestId('readout-step')).toHaveText('30 / 77');
});

test('easy: One step performs merge 1, e+s (a three-way tie at 9), and the corpus goes from 95 to 86 tokens', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.getByTestId('readout-corpus')).toHaveText('95');
  await expect(lab.getByTestId('readout-vocab')).toHaveText('11');
  await expect(lab.getByTestId('lab-status')).toContainText('Merge 1: e + s → es, 9 occurrences');
  await expect(lab.getByTestId('lab-status')).toContainText('3 pairs have this count');
  await expect(lab.locator('[data-testid="bpe-pairs"] tr[data-chosen="true"]')).toContainText('e + s');

  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 15');
  await expect(lab.getByTestId('readout-corpus')).toHaveText('86');
  await expect(lab.getByTestId('readout-vocab')).toHaveText('12');
  await expect(lab.getByTestId('lab-status')).toContainText('Merge 2: es + t → est');

  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('3 / 15');
  await expect(lab.getByTestId('readout-corpus')).toHaveText('68');
  await expect(lab.locator('[data-testid="bpe-corpus"] [data-token="est</w>"]')).toHaveCount(2);

  await lab.getByRole('button', { name: en['lab.reset'] }).click();
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 15');
});

test('easy: the slider and the first guided prompt move k', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('input[type=range]').first().fill('1000');
  await expect(lab.getByTestId('readout-step')).toHaveText('15 / 15');
  await expect(lab.getByTestId('readout-corpus')).toHaveText('16');
  await expect(lab.getByTestId('lab-status')).toContainText('no pair occurs more than once');

  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('1 / 15');
  await expect(lab.getByTestId('guided-explanation')).toContainText('in order of first appearance');
});

test('easy: the phrase "lowest", never seen, becomes low + est</w> after 5 merges', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-step')).toHaveText('5 / 15');
  await expect(lab.locator('#bpe-phrase')).toHaveValue('lowest');
  const chips = lab.locator('[data-testid="bpe-phrase-tokens"] .bpe-chip');
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toHaveAttribute('data-token', 'low');
  await expect(chips.nth(1)).toHaveAttribute('data-token', 'est</w>');
  await expect(lab.getByTestId('phrase-stats')).toHaveText('tokens: 2 · characters (no spaces): 6 · words: 1');
});

test('medium: an unseen word is split into known pieces, an unseen letter into bytes', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const chips = lab.locator('[data-testid="bpe-phrase-tokens"] .bpe-chip');
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toHaveAttribute('data-token', 'jump');
  await expect(chips.nth(1)).toHaveAttribute('data-token', 'ed</w>');
  await expect(lab.locator('.bpe-byte')).toHaveCount(0);

  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-step')).toHaveText('9 / 20');
  await expect(chips).toHaveCount(5);

  await tryPrompt(lab, 2);
  await expect(lab.locator('#bpe-phrase')).toHaveValue('jumpé');
  await expect(lab.locator('[data-testid="bpe-phrase-tokens"] .bpe-byte')).toHaveCount(2);
  await expect(lab.getByTestId('phrase-stats')).toContainText('tokens: 4');
});

test('hard: the Italian phrase costs three times the tokens per word of the English one', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-step')).toHaveText('77 / 77');
  await expect(lab.getByTestId('readout-phrase')).toHaveText('9');
  await expect(lab.getByTestId('readout-phrase-per-word')).toHaveText('1.29');

  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-phrase')).toHaveText('27');
  await expect(lab.getByTestId('readout-phrase-per-word')).toHaveText('3.86');
  await expect(lab.getByTestId('readout-vocab')).toHaveText('113');
  await expect(lab.getByTestId('readout-corpus-per-word')).toHaveText('1.60');

  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-phrase')).toHaveText('14');
});

test('the corpus can be edited: "aaa*3 aaaa*2" shows that overlapping occurrences are counted but not merged twice', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('#bpe-corpus').fill('aaa*3 aaaa*2');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 5');
  await expect(lab.getByTestId('readout-corpus')).toHaveText('22');
  await expect(lab.getByTestId('lab-status')).toContainText('Merge 1: a + a → aa, 12 occurrences');
  await lab.getByRole('button', { name: new RegExp(en['lab.step']) }).click();
  // 12 occurrences counted, but only 3·1 + 2·2 = 7 symbols disappear
  await expect(lab.getByTestId('readout-corpus')).toHaveText('15');
});

test('the preset buttons replace the text and restart the merges', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-preset="verbs"]').click();
  await expect(lab.locator('#bpe-corpus')).toHaveValue(/^walk\*6 walked\*5/);
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 20');
  await lab.locator('[data-preset="classic"]').click();
  await expect(lab.locator('#bpe-corpus')).toHaveValue('low*5 lower*2 newest*6 widest*3');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 15');
});

test('a corpus longer than the cap is cut and the page says so', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab.locator('#bpe-corpus-help')).toContainText('limited to 1500 characters');
  await lab.locator('#bpe-corpus').fill('ab '.repeat(800));
  await expect(lab.locator('#bpe-corpus-help')).toContainText('Text truncated');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 2');
});

test('an empty phrase and an empty corpus do not break the lab', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('#bpe-phrase').fill('');
  await expect(lab.getByTestId('readout-phrase-per-word')).toHaveText('—');
  await lab.locator('#bpe-corpus').fill('');
  await expect(lab.getByTestId('lab-status')).toContainText('nothing to train on');
  await expect(lab.getByTestId('readout-step')).toHaveText('0 / 0');
});

test('the preview slider glues the symbols of the classic corpus', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const chart = preview.getByTestId('lab-chart');
  await expect(chart).toHaveAttribute('aria-label', /after 3 merges/);
  await preview.locator('input[type=range]').fill('1000');
  await expect(chart).toHaveAttribute('aria-label', /after 15 merges/);
  await expect(chart).toHaveAttribute('aria-label', /Total length 16 tokens/);
});

test('nothing makes the page scroll sideways at 360 px, and the chips and the chart stay inside', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 1);
  await expect(lab.getByTestId('readout-phrase')).toHaveText('27');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const chart = await lab.getByTestId('lab-chart').boundingBox();
  expect(chart?.width ?? 0).toBeLessThanOrEqual(360);
  const rights = await lab.locator('.bpe-chip').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
  expect(Math.max(...rights)).toBeLessThanOrEqual(360);
});
