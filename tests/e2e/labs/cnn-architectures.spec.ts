import { expect, test, type Locator, type Page } from '@playwright/test';
import { hydrated, lessonUrl, stubExternalMedia, ui } from '../helpers';

const url = lessonUrl('en', { area: 'deep-learning', slug: 'cnn-architectures' });
const en = ui.en;

async function openLab(page: Page) {
  await stubExternalMedia(page);
  await page.goto(url);
  const lab = page.locator('#lab [data-testid="lab"][data-mode="full"]');
  await hydrated(lab);
  return lab;
}

/** Clicks "Try it" on the n-th guided prompt (0-based) of the current scenario. */
async function tryPrompt(lab: Locator, index: number) {
  await lab.getByTestId('guided-prompt').nth(index).getByRole('button', { name: en['lab.tryIt'] }).click();
}

test('easy: the timeline starts at AlexNet and the slider walks through the models in chronological order', async ({ page }) => {
  const lab = await openLab(page);
  await expect(lab).toHaveAttribute('data-scenario-id', 'easy');
  await expect(lab.getByTestId('readout-model')).toHaveText('AlexNet');
  await expect(lab.getByTestId('readout-acc1')).toHaveText('56.522%');
  await expect(lab.getByTestId('readout-year')).toHaveText('2012');
  await expect(lab.getByTestId('point-alexnet')).toHaveAttribute('data-selected', 'true');
  const slider = lab.locator('input[type=range]').first();
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(lab.getByTestId('readout-model')).toHaveText('VGG-16');
  await expect(lab.getByTestId('readout-params')).toHaveText('138.4M');
  await slider.press('ArrowLeft');
  await slider.press('ArrowLeft');
  await expect(lab.getByTestId('readout-model')).toHaveText('LeNet-5');
  // no ImageNet number: the readouts show a dash, not a 0
  await expect(lab.getByTestId('readout-acc1')).toHaveText('—');
  await expect(lab.getByTestId('readout-gflops')).toHaveText('—');
});

test('easy, guided prompt 1: ResNet-152 reaches 78.312% top-1 with 152 layers, and its block is the bottleneck', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('readout-model')).toHaveText('ResNet-152');
  await expect(lab.getByTestId('readout-acc1')).toHaveText('78.312%');
  await expect(lab.getByTestId('readout-layers')).toHaveText('152');
  await expect(lab.getByTestId('guided-explanation').first()).toContainText('21.8 points');
  await expect(lab.getByTestId('lab-block')).toHaveAttribute('aria-label', /Bottleneck block/);
});

test('easy, guided prompt 3: the parameters axis puts VGG-16 at 138.4M parameters', async ({ page }) => {
  const lab = await openLab(page);
  await tryPrompt(lab, 2);
  await expect(lab.locator('[data-axis="params"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(lab.getByTestId('readout-params')).toHaveText('138.4M');
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Horizontal axis: parameters/);
});

test('medium: the calculator counts 200 768 and 110 784 weights with biases, 200 704 and 110 592 without', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await expect(lab).toHaveAttribute('data-scenario-id', 'medium');
  await expect(lab.getByTestId('readout-single')).toHaveText(/200\s768/);
  await expect(lab.getByTestId('readout-stack')).toHaveText(/110\s784/);
  await expect(lab.getByTestId('lab-status')).toContainText('Same receptive field');
  await lab.locator('[data-bias="off"]').click();
  await expect(lab.getByTestId('readout-single')).toHaveText(/200\s704/);
  await expect(lab.getByTestId('readout-stack')).toHaveText(/110\s592/);
  await expect(lab.getByTestId('readout-stack-ratio')).toHaveText('0.551');
});

test('medium: a stack of 2 layers no longer matches a 7×7 receptive field', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  const stack = lab.locator('input[type=range]').nth(2);
  await stack.focus();
  await stack.press('ArrowLeft');
  await expect(lab.getByTestId('readout-rf')).toHaveText('7 / 5');
  await expect(lab.getByTestId('lab-status')).toContainText('Different receptive field');
});

test('medium, guided prompt 3: the bottleneck costs 69 632 weights against 1 179 648, 16.9 times fewer', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 2);
  await expect(lab.getByTestId('readout-bottleneck')).toHaveText(/69\s632/);
  await expect(lab.getByTestId('readout-basic')).toHaveText(/1\s179\s648/);
  await expect(lab.getByTestId('readout-bottleneck-ratio')).toHaveText('16.9×');
  await expect(lab.locator('[data-reduction="4"]')).toHaveAttribute('aria-pressed', 'true');
});

test('medium, guided prompt 4: depthwise separable with k = 3 and 256 channels costs 0.115 of the standard convolution', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="medium"]').click();
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-standard')).toHaveText(/589\s824/);
  await expect(lab.getByTestId('readout-separable')).toHaveText(/67\s840/);
  await expect(lab.getByTestId('readout-separable-ratio')).toHaveText('8.69×');
  await expect(lab.getByTestId('readout-formula')).toHaveText('0.1150');
});

test('hard: the frontier is drawn and ResNet-50 is beaten; guided prompt 1 explains who beats it', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await expect(lab).toHaveAttribute('data-scenario-id', 'hard');
  await expect(lab.locator('path.ca-frontier')).toHaveCount(1);
  await expect(lab.getByTestId('lab-status')).toContainText('Beaten by another model');
  await tryPrompt(lab, 0);
  await expect(lab.getByTestId('guided-explanation').first()).toContainText('EfficientNet-B0 has 77.7%');
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Frontier: MobileNetV3-Large, EfficientNet-B0, EfficientNet-B4, ConvNeXt-Base, EfficientNet-B7/);
});

test('hard: switching the axis to parameters changes the frontier', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await lab.locator('[data-axis="params"]').click();
  await expect(lab.getByTestId('lab-chart')).toHaveAttribute('aria-label', /Frontier: MobileNetV2, EfficientNet-B0, EfficientNet-B4, EfficientNet-B7/);
  await lab.locator('[data-frontier="off"]').click();
  await expect(lab.locator('path.ca-frontier')).toHaveCount(0);
});

test('hard, guided prompt 4: φ = 7 gives 596 px and ×96.3 FLOPs, and B7 sits at φ = 7.00', async ({ page }) => {
  const lab = await openLab(page);
  await lab.locator('[data-scenario="hard"]').click();
  await tryPrompt(lab, 3);
  await expect(lab.getByTestId('readout-phi')).toHaveText('7');
  await expect(lab.getByTestId('readout-pixels')).toHaveText('596 px');
  await expect(lab.getByTestId('readout-flops')).toHaveText('×96.3');
  await expect(lab.getByTestId('readout-nominal')).toHaveText('×128');
  await expect(lab.getByTestId('readout-phi-eq')).toHaveText('7.01');
  await expect(lab.getByTestId('lab-status')).toContainText('On the frontier');
});

test('the first slider moves with the keyboard in every scenario and changes the readout', async ({ page }) => {
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard'] as const) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    const slider = lab.locator('input[type=range]').first();
    const before = await lab.getByTestId('lab-readout').textContent();
    await slider.focus();
    await slider.press('ArrowRight');
    await slider.press('ArrowRight');
    await expect.poll(async () => lab.getByTestId('lab-readout').textContent()).not.toBe(before);
  }
});

test('the preview slider changes the selected model and the caption', async ({ page }) => {
  await stubExternalMedia(page);
  await page.goto(url);
  const preview = page.locator('#preview [data-testid="lab"][data-mode="preview"]');
  await hydrated(preview);
  const caption = preview.getByTestId('preview-caption');
  await expect(caption).toContainText('AlexNet');
  await preview.locator('input[type=range]').fill('1000');
  await expect(caption).toContainText('ConvNeXt-Base');
  await expect(preview.getByTestId('point-convnext_base')).toHaveAttribute('data-selected', 'true');
  await preview.locator('input[type=range]').fill('0');
  await expect(caption).toContainText('LeNet-5');
});

test('nothing makes the page scroll sideways at 360 px, in any scenario', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const lab = await openLab(page);
  for (const scenario of ['easy', 'medium', 'hard'] as const) {
    await lab.locator(`[data-scenario="${scenario}"]`).click();
    await expect(lab).toHaveAttribute('data-scenario-id', scenario);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, scenario).toBeLessThanOrEqual(0);
  }
  await lab.locator('[data-scenario="easy"]').click();
  for (const testId of ['lab-chart', 'lab-block']) {
    const box = await lab.getByTestId(testId).boundingBox();
    expect(box?.width ?? 0, testId).toBeLessThanOrEqual(360);
  }
});
