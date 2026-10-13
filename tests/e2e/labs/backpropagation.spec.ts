import { expect, test, type Locator } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

const lesson = { area: 'deep-learning', slug: 'backpropagation' } as const;

const runBackward = (lab: Locator) => lab.getByRole('button', { name: 'Run the whole backward pass' });
const runForward = (lab: Locator) => lab.getByRole('button', { name: 'Run the whole forward pass' });

test.describe('backpropagation lab', () => {
  test.beforeEach(async ({ page }) => {
    await stubExternalMedia(page);
  });

  test('stepping node by node reproduces the hand computation', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    // Nothing is computed yet.
    await expect(lab).toHaveAttribute('data-phase', 'start');
    await expect(lab.getByTestId('readout-loss')).toHaveText('–');

    // Four forward steps: m = 6, p = 7, e = -3, L = 9.
    await runForward(lab).click();
    await expect(lab).toHaveAttribute('data-phase', 'forward-done');
    await expect(lab.getByTestId('readout-loss')).toHaveText('9');

    // One backward step at a time: seed, then dL/de = -6 ...
    const step = lab.getByRole('button', { name: ui.en['lab.step'] });
    await step.click();
    await expect(lab).toHaveAttribute('data-phase', 'backward');
    await step.click();
    await expect(lab.locator('[data-node="e"]')).toContainText('-6');
    // ... and finally dL/dw = -18.
    for (let i = 0; i < 3; i++) await step.click();
    await expect(lab).toHaveAttribute('data-phase', 'done');
    await expect(lab.getByTestId('readout-grad-w')).toHaveText('-18');
    await expect(lab.getByTestId('readout-grad-x')).toHaveText('-12');
    await expect(lab.getByTestId('readout-grad-b')).toHaveText('-6');
    await expect(lab.getByTestId('readout-grad-y')).toHaveText('6');
    expect(errors).toEqual([]);
  });

  test('the numerical check agrees with the backward pass', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    await expect(lab.getByTestId('bp-check-table')).toHaveCount(0);
    await runBackward(lab).click();
    const table = lab.getByTestId('bp-check-table');
    await expect(table).toBeVisible();
    const row = table.locator('tbody tr').first();
    await expect(row.locator('td').nth(0)).toHaveText('-18');
    await expect(row.locator('td').nth(1)).toHaveText('-18');
  });

  test('the update button takes one gradient step: loss 9 to 5.76', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    const update = lab.getByTestId('bp-update');
    await expect(update).toBeDisabled();
    await runBackward(lab).click();
    await expect(update).toBeEnabled();
    await update.click();
    await expect(lab.getByTestId('readout-w')).toHaveText('2.18');
    await expect(lab.getByTestId('readout-b')).toHaveText('1.06');
    await expect(lab.getByTestId('readout-loss')).toHaveText('5.76');
  });

  test('the hard scenario accumulates two contributions into w', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    await lab.getByRole('tab').nth(2).click();
    await runBackward(lab).click();
    await expect(lab.getByTestId('readout-grad-w')).toHaveText('1.92');

    // The first prompt makes the two paths cancel exactly.
    await lab.getByTestId('guided-prompt').first().getByRole('button', { name: ui.en['lab.tryIt'] }).click();
    await runBackward(lab).click();
    await expect(lab.getByTestId('readout-grad-w')).toHaveText('0');
  });

  test('the medium scenario shows the gradient dying in a saturated tanh', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    await lab.getByRole('tab').nth(1).click();
    await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: ui.en['lab.tryIt'] }).click();
    await runBackward(lab).click();
    await expect(lab.getByTestId('readout-grad-w')).toHaveText('5.34e-4');
  });

  test('the graph scrolls inside its own box on a phone, never the page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);
    await lab.getByRole('tab').nth(2).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  });

  test('repeated updates with a large eta stop with a divergence badge, never NaN', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    // Every slider to its maximum: eta = 0.5 on w = b = x = 4, y = 12 blows up within a few updates.
    const sliders = lab.locator('input[type=range]');
    for (let i = 0; i < (await sliders.count()); i++) await sliders.nth(i).press('End');

    const update = lab.getByTestId('bp-update');
    const badge = lab.getByTestId('bp-diverged');
    for (let i = 0; i < 60 && !(await badge.isVisible()); i++) {
      await runBackward(lab).click();
      await update.click();
    }
    await expect(badge).toBeVisible();
    await expect(update).toBeDisabled();
    const body = await lab.innerText();
    expect(body).not.toMatch(/NaN|Infinity/);
    expect(await lab.locator('input[type=range]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-valuetext')))).not.toContain('NaN');

    // Lowering eta lifts the stop.
    await sliders.last().press('Home');
    await expect(badge).toHaveCount(0);
  });

  test('the preview animates and then stops at the final state', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
    await hydrated(preview);
    // 9 stages at 650 ms each.
    await expect(preview).toHaveAttribute('data-stage', '9', { timeout: 15_000 });
  });
});
