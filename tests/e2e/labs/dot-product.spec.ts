import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'dot-product' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

test('perpendicular arrows: dot product 0, cosine 0', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').first().getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-dot')).toHaveText('0');
  await expect(lab.getByTestId('readout-cos')).toHaveText('0');
  await expect(lab).toHaveAttribute('data-relation', 'orthogonal');
});

test('opposite arrows: dot product -6, cosine -1', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-dot')).toHaveText('-6');
  await expect(lab.getByTestId('readout-cos')).toHaveText('-1');
  await expect(lab).toHaveAttribute('data-relation', 'opposite');
});

test('hard scenario: a longer, less aligned b has a higher dot product but a lower cosine', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /hard/i }).click();
  await expect(lab.getByTestId('readout-dot')).toHaveText('2.12');
  await expect(lab.getByTestId('readout-cos')).toHaveText('0.707');
  await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: en['lab.tryIt'] }).click();
  await expect(lab.getByTestId('readout-dot')).toHaveText('5.14');
  await expect(lab.getByTestId('readout-cos')).toHaveText('0.643');
});

test('the length slider of b changes the dot product but not the cosine', async ({ page }) => {
  const lab = await openLab(page);
  await lab.getByRole('tab', { name: /hard/i }).click();
  const cos = await lab.getByTestId('readout-cos').textContent();
  const dot = await lab.getByTestId('readout-dot').textContent();
  const slider = lab.getByLabel('Length of b');
  await slider.focus();
  for (let i = 0; i < 5; i++) await slider.press('ArrowRight');
  await expect(lab.getByTestId('readout-cos')).toHaveText(cos ?? '');
  await expect(lab.getByTestId('readout-dot')).not.toHaveText(dot ?? '');
});

test('dragging the tip of b on the chart moves it', async ({ page }) => {
  const lab = await openLab(page);
  const chart = lab.getByTestId('lab-chart');
  // Raw mouse coordinates: the chart itself (not just the lab) must be inside the viewport.
  await chart.scrollIntoViewIfNeeded();
  const box = await chart.boundingBox();
  if (!box) throw new Error('chart not visible');
  const before = await lab.getByTestId('readout-b').textContent();
  // Press near the middle-top of the plane and drag a little: the nearest tip follows the pointer.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.25, { steps: 4 });
  await page.mouse.up();
  await expect(lab.getByTestId('readout-b')).not.toHaveText(before ?? '');
});
