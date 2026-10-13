import { expect, test } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, trackErrors, ui } from '../helpers';

const lesson = { area: 'deep-learning', slug: 'loss-functions' } as const;

test.describe('loss-functions lab', () => {
  test.beforeEach(async ({ page }) => {
    await stubExternalMedia(page);
  });

  test('moving the prediction changes the losses and the verdict', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    const slider = lab.locator('input[type=range]').first();
    // Right answer y = 1: a prediction of 0.9 is good, of 0.1 is confidently wrong.
    await slider.fill('890'); // position 890 of 1000 on [0.01, 0.99] is about 0.88
    await expect(lab).toHaveAttribute('data-situation', 'good');
    const good = await lab.getByTestId('readout-bce').textContent();
    await slider.fill('50');
    await expect(lab).toHaveAttribute('data-situation', 'confidentlyWrong');
    const bad = await lab.getByTestId('readout-bce').textContent();
    expect(Number(bad)).toBeGreaterThan(Number(good) * 10);
    expect(errors).toEqual([]);
  });

  test('the medium scenario shows the vanishing MSE gradient at z = -6', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    await lab.getByRole('tab').nth(1).click();
    await expect(lab).toHaveAttribute('data-situation', /.+/);
    await lab.getByTestId('guided-prompt').nth(2).getByRole('button', { name: ui.en['lab.tryIt'] }).click();

    await expect(lab.getByTestId('guided-explanation')).toBeVisible();
    await expect(lab.getByTestId('readout-z')).toHaveText('-6');
    await expect(lab.getByTestId('readout-dbce')).toHaveText('-0.998');
    await expect(lab.getByTestId('readout-dmse')).toHaveText('-0.00492');
    await expect(lab).toHaveAttribute('data-situation', 'confidentlyWrong');
  });

  test('the chart can show the gradient instead of the loss', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    const chart = lab.getByTestId('lab-chart');
    const before = await chart.getAttribute('aria-label');
    await lab.getByRole('button', { name: 'Gradient', exact: true }).click();
    await expect(chart).not.toHaveAttribute('aria-label', before ?? '');
  });

  test('the three-class scenario keeps the gradient summing to zero', async ({ page }) => {
    await page.goto(lessonUrl('en', lesson));
    const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
    await hydrated(lab);

    await lab.getByRole('tab').nth(2).click();
    await lab.getByTestId('guided-prompt').nth(1).getByRole('button', { name: ui.en['lab.tryIt'] }).click();
    await expect(lab.getByTestId('readout-ce')).toHaveText('3.09');
    await expect(lab.getByTestId('readout-grad')).toHaveText('(-0.955, 0.909, 0.0453)');
  });

  test('the preview moves a marker along the curves with the keyboard', async ({ page }) => {
    await page.goto(lessonUrl('it', lesson));
    const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
    await hydrated(preview);
    const values = preview.getByTestId('preview-values');
    const before = await values.textContent();
    const slider = preview.locator('input[type=range]');
    await slider.focus();
    await slider.press('ArrowRight');
    await slider.press('ArrowRight');
    await expect(values).not.toHaveText(before ?? '');
  });
});
