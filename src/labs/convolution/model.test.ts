import { describe, expect, it } from 'vitest';
import {
  DIAGONAL_KERNEL,
  FLAT_INPUT,
  FLAT_OUTPUT,
  IMAGE_SIZE,
  KERNEL_SIZE,
  NOISE_SIGMA,
  OUT_SIZE,
  classifyKernel,
  clampIndex,
  correlate2d,
  dot,
  effectiveKernel,
  fromStep,
  imageIds,
  kernelNorm,
  kernelSum,
  makeImage,
  matchPreset,
  mse,
  mulberry32,
  outputAt,
  patchAt,
  presetIds,
  presets,
  products,
  regionMeanAbs,
  regionStd,
  rot180,
  sameKernel,
  toStep,
  valueRange,
  type Matrix,
} from './model';

const hand: Matrix = [
  [1, 2, 0, 1],
  [0, 1, 3, 1],
  [2, 1, 0, 2],
  [1, 0, 1, 3],
];

describe('geometry', () => {
  it('a 16x16 image and a 3x3 kernel give a 14x14 map', () => {
    expect(IMAGE_SIZE).toBe(16);
    expect(KERNEL_SIZE).toBe(3);
    expect(OUT_SIZE).toBe(14);
    for (const id of imageIds) {
      const image = makeImage(id);
      expect(image).toHaveLength(IMAGE_SIZE);
      for (const row of image) expect(row).toHaveLength(IMAGE_SIZE);
      const map = correlate2d(image, presets.box);
      expect(map).toHaveLength(OUT_SIZE);
      for (const row of map) expect(row).toHaveLength(OUT_SIZE);
    }
  });

  it('toStep and fromStep are inverse, in row-major order', () => {
    expect(toStep(0, 0)).toBe(0);
    expect(toStep(0, 13)).toBe(13);
    expect(toStep(1, 0)).toBe(14);
    expect(toStep(13, 13)).toBe(195);
    for (let s = 0; s < OUT_SIZE * OUT_SIZE; s++) expect(toStep(...fromStep(s))).toBe(s);
  });

  it('clampIndex keeps indices inside the output', () => {
    expect(clampIndex(-3)).toBe(0);
    expect(clampIndex(99)).toBe(13);
    expect(clampIndex(5.4)).toBe(5);
  });
});

describe('images', () => {
  it('are deterministic and made of tenths in [0, 1]', () => {
    for (const id of imageIds) {
      const a = makeImage(id);
      const b = makeImage(id);
      expect(a).toEqual(b);
      for (const v of a.flat()) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        expect(Math.abs(v * 10 - Math.round(v * 10))).toBeLessThan(1e-9);
      }
    }
  });

  it('returns a fresh copy each time (editing one does not corrupt the next)', () => {
    const a = makeImage('square');
    a[0][0] = 0.5;
    expect(makeImage('square')[0][0]).toBe(0.1);
  });

  it('the square image has a 6x6 bright block at rows/cols 5..10', () => {
    const image = makeImage('square');
    expect(image[4][7]).toBe(0.1);
    expect(image[5][5]).toBe(0.9);
    expect(image[10][10]).toBe(0.9);
    expect(image[11][10]).toBe(0.1);
    expect(image.flat().filter((v) => v === 0.9)).toHaveLength(36);
  });

  it('the flat regions of shapes/noisy contain no objects', () => {
    const clean = makeImage('shapes');
    for (let i = FLAT_INPUT.top; i < FLAT_INPUT.top + FLAT_INPUT.height; i++) {
      for (let j = FLAT_INPUT.left; j < FLAT_INPUT.left + FLAT_INPUT.width; j++) expect(clean[i][j]).toBe(0.3);
    }
    // the windows of the flat output region stay inside the flat input region
    expect(FLAT_OUTPUT.top + FLAT_OUTPUT.height - 1 + KERNEL_SIZE - 1).toBe(FLAT_INPUT.top + FLAT_INPUT.height - 1);
    expect(FLAT_OUTPUT.left + FLAT_OUTPUT.width - 1 + KERNEL_SIZE - 1).toBe(FLAT_INPUT.left + FLAT_INPUT.width - 1);
  });

  it('the noisy image is the shapes image plus noise of std close to the nominal sigma', () => {
    expect(regionStd(makeImage('shapes'), FLAT_INPUT)).toBeCloseTo(0, 12);
    const noisy = regionStd(makeImage('noisy'), FLAT_INPUT);
    expect(noisy).toBeGreaterThan(0.8 * NOISE_SIGMA);
    expect(noisy).toBeLessThan(1.25 * NOISE_SIGMA);
  });

  it('mulberry32 is reproducible and uniform in [0, 1)', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    const xs = Array.from({ length: 200 }, () => a());
    expect(xs).toEqual(Array.from({ length: 200 }, () => b()));
    for (const x of xs) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
    expect(mulberry32(6)()).not.toBe(mulberry32(5)());
  });
});

describe('correlate2d (cross-correlation, valid)', () => {
  it('matches the worked example of the lesson: Sobel x on a 4x4 image', () => {
    expect(correlate2d(hand, presets.sobelX)).toEqual([
      [3, 0],
      [-1, 5],
    ]);
  });

  it('computes Y[i][j] = sum K[u][v] X[i+u][j+v] by the definition', () => {
    const image = makeImage('noisy');
    const kernel = [0.5, -1, 2, 0, 3, -2, 1, 0.25, -0.5];
    const map = correlate2d(image, kernel);
    for (const [i, j] of [
      [0, 0],
      [5, 9],
      [13, 13],
    ]) {
      let expected = 0;
      for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) expected += kernel[u * 3 + v] * image[i + u][j + v];
      expect(map[i][j]).toBeCloseTo(expected, 12);
      expect(outputAt(image, kernel, i, j)).toBeCloseTo(expected, 12);
    }
  });

  it('the identity kernel returns the image without its 1-pixel border', () => {
    const image = makeImage('noisy');
    const map = correlate2d(image, presets.identity);
    for (let i = 0; i < OUT_SIZE; i++) for (let j = 0; j < OUT_SIZE; j++) expect(map[i][j]).toBeCloseTo(image[i + 1][j + 1], 12);
  });

  it('does not flip the kernel: an asymmetric kernel picks the top-left pixel', () => {
    const topLeft = [1, 0, 0, 0, 0, 0, 0, 0, 0];
    const image = makeImage('shapes');
    const map = correlate2d(image, topLeft);
    expect(map[3][4]).toBe(image[3][4]);
    // with flip it picks the bottom-right pixel of the window instead
    const flipped = correlate2d(image, topLeft, true);
    expect(flipped[3][4]).toBe(image[5][6]);
  });

  it('is linear in the kernel: (K1 + K2) gives the sum of the maps', () => {
    const image = makeImage('shapes');
    const sum = presets.sobelX.map((v, i) => v + presets.laplacian[i]);
    const a = correlate2d(image, presets.sobelX);
    const b = correlate2d(image, presets.laplacian);
    const c = correlate2d(image, sum);
    for (let i = 0; i < OUT_SIZE; i++) for (let j = 0; j < OUT_SIZE; j++) expect(c[i][j]).toBeCloseTo(a[i][j] + b[i][j], 12);
  });

  it('is translation-equivariant: shifting the image shifts the map', () => {
    const image = makeImage('noisy');
    const shifted: Matrix = image.map((row, i) => row.map((_, j) => (i + 2 < IMAGE_SIZE && j + 1 < IMAGE_SIZE ? image[i + 2][j + 1] : 0)));
    const kernel = presets.gaussian;
    const a = correlate2d(image, kernel);
    const b = correlate2d(shifted, kernel);
    // shifting the image up-left by (2, 1) shifts the map by the same amount (away from the border)
    for (let i = 0; i < OUT_SIZE - 2; i++) for (let j = 0; j < OUT_SIZE - 1; j++) expect(b[i][j]).toBeCloseTo(a[i + 2][j + 1], 12);
  });

  it('true convolution equals correlation with the kernel rotated by 180 degrees', () => {
    const image = makeImage('shapes');
    const a = correlate2d(image, DIAGONAL_KERNEL, true);
    const b = correlate2d(image, rot180(DIAGONAL_KERNEL));
    expect(a).toEqual(b);
  });

  it('flip does nothing for symmetric kernels', () => {
    const image = makeImage('noisy');
    for (const id of ['identity', 'laplacian', 'box', 'gaussian', 'sharpen'] as const) {
      const a = correlate2d(image, presets[id]);
      const b = correlate2d(image, presets[id], true);
      for (let i = 0; i < OUT_SIZE; i++) for (let j = 0; j < OUT_SIZE; j++) expect(b[i][j]).toBeCloseTo(a[i][j], 12);
    }
  });
});

describe('kernels', () => {
  it('rot180 reverses the nine weights and is an involution', () => {
    expect(rot180([1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(rot180(rot180(presets.sobelX))).toEqual([...presets.sobelX]);
    expect(effectiveKernel(presets.sobelX, false)).toBe(presets.sobelX);
    expect(effectiveKernel(presets.sobelX, true)).toEqual([1, 0, -1, 2, 0, -2, 1, 0, -1]);
  });

  it('the diagonal kernel is antisymmetric: its flip is its opposite', () => {
    expect(rot180(DIAGONAL_KERNEL)).toEqual(DIAGONAL_KERNEL.map((v) => (v === 0 ? 0 : -v)));
    expect(kernelSum(DIAGONAL_KERNEL)).toBe(0);
  });

  it('Sobel y is Sobel x transposed, and both are the outer product (smoothing x derivative)', () => {
    const sx = presets.sobelX;
    const sy = presets.sobelY;
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) expect(sy[u * 3 + v]).toBe(sx[v * 3 + u]);
    const smooth = [1, 2, 1];
    const derivative = [-1, 0, 1];
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) expect(sx[u * 3 + v]).toBe(smooth[u] * derivative[v]);
  });

  it('presets: smoothing kernels sum to 1, edge kernels sum to 0, sharpen = identity + Laplacian', () => {
    expect(kernelSum(presets.box)).toBeCloseTo(1, 12);
    expect(kernelSum(presets.gaussian)).toBeCloseTo(1, 12);
    expect(kernelSum(presets.sobelX)).toBe(0);
    expect(kernelSum(presets.sobelY)).toBe(0);
    expect(kernelSum(presets.laplacian)).toBe(0);
    expect(kernelSum(presets.sharpen)).toBe(1);
    expect(presets.sharpen).toEqual(presets.identity.map((v, i) => v + presets.laplacian[i]));
  });

  it('the Gaussian preset is the outer product of [1,2,1]/4 with itself', () => {
    const g = [1, 2, 1].map((v) => v / 4);
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) expect(presets.gaussian[u * 3 + v]).toBeCloseTo(g[u] * g[v], 12);
  });

  it('kernelNorm is the Euclidean norm', () => {
    expect(kernelNorm(presets.box)).toBeCloseTo(1 / 3, 12);
    expect(kernelNorm(presets.gaussian)).toBeCloseTo(0.375, 12);
    expect(kernelNorm(presets.sharpen)).toBeCloseTo(Math.sqrt(29), 12);
    expect(kernelNorm(presets.identity)).toBe(1);
  });

  it('matchPreset finds presets and returns null for custom kernels', () => {
    for (const id of presetIds) expect(matchPreset(presets[id])).toBe(id);
    expect(matchPreset([0, 0, 0, 0, 2, 0, 0, 0, 0])).toBeNull();
    expect(sameKernel([1, 2], [1, 2, 3])).toBe(false);
  });

  it('classifyKernel separates zero, identity, smoothing, edge and sharpening kernels', () => {
    expect(classifyKernel(Array(9).fill(0))).toBe('zero');
    expect(classifyKernel(presets.identity)).toBe('identity');
    expect(classifyKernel(presets.box)).toBe('smooth');
    expect(classifyKernel(presets.gaussian)).toBe('smooth');
    expect(classifyKernel(presets.sobelX)).toBe('edge');
    expect(classifyKernel(presets.sobelY)).toBe('edge');
    expect(classifyKernel(presets.laplacian)).toBe('edge');
    expect(classifyKernel(DIAGONAL_KERNEL)).toBe('edge');
    expect(classifyKernel(presets.sharpen)).toBe('sharpen');
    expect(classifyKernel(presets.laplacian.map((v) => -v))).toBe('edge');
    expect(classifyKernel([0, 0, 0, 0, -1, 0, 0, 0, 0])).toBe('other');
  });
});

describe('edge kernels and flat regions', () => {
  it('a kernel whose weights sum to 0 gives exactly 0 on a uniform patch (Y = c * sum K)', () => {
    const flat = Array(9).fill(0.7);
    for (const id of ['sobelX', 'sobelY', 'laplacian'] as const) expect(dot(flat, presets[id])).toBeCloseTo(0, 12);
    expect(dot(flat, presets.box)).toBeCloseTo(0.7, 12);
    const map = correlate2d(makeImage('shapes'), presets.sobelX);
    expect(regionMeanAbs(map, FLAT_OUTPUT)).toBeCloseTo(0, 12);
  });

  it('Sobel x on the square: +3.2 on the left edge, -3.2 on the right edge, 0 inside and outside', () => {
    const image = makeImage('square');
    expect(outputAt(image, presets.sobelX, 6, 3)).toBeCloseTo(3.2, 12);
    expect(outputAt(image, presets.sobelX, 6, 9)).toBeCloseTo(-3.2, 12);
    expect(outputAt(image, presets.sobelX, 6, 6)).toBeCloseTo(0, 12);
    expect(outputAt(image, presets.sobelX, 1, 6)).toBeCloseTo(0, 12);
  });

  it('Sobel y does not see vertical edges but sees the top edge', () => {
    const image = makeImage('square');
    expect(outputAt(image, presets.sobelY, 6, 3)).toBeCloseTo(0, 12);
    expect(outputAt(image, presets.sobelY, 3, 6)).toBeCloseTo(3.2, 12);
  });
});

describe('statistics', () => {
  it('products multiplies patch and kernel element by element; their sum is the dot product', () => {
    const patch = patchAt(hand, 0, 0);
    expect(patch).toEqual([1, 2, 0, 0, 1, 3, 2, 1, 0]);
    const terms = products(patch, presets.sobelX);
    expect(terms.map((v) => v + 0)).toEqual([-1, 0, 0, 0, 0, 6, -2, 0, 0]);
    expect(terms.reduce((s, v) => s + v, 0)).toBe(dot(patch, presets.sobelX));
    expect(dot(patch, presets.sobelX)).toBe(3);
  });

  it('valueRange, mse and regionStd on small matrices', () => {
    expect(
      valueRange([
        [1, -2],
        [3, 0],
      ]),
    ).toEqual({ min: -2, max: 3 });
    expect(mse([[1, 2]], [[1, 4]])).toBe(2);
    expect(mse([[1, 2]], [[1, 2]])).toBe(0);
    const m = [
      [0, 2],
      [0, 2],
    ];
    expect(regionStd(m, { top: 0, left: 0, height: 2, width: 2 })).toBe(1);
    expect(regionStd(m, { top: 0, left: 0, height: 2, width: 1 })).toBe(0);
    expect(regionMeanAbs([[-1, 3]], { top: 0, left: 0, height: 1, width: 2 })).toBe(2);
  });

  it('independent noise std is multiplied by ||K||_2 (blur reduces it, sharpen amplifies it)', () => {
    // Analytic check on a pure-noise field: std(output) / std(input) ~ ||K||.
    const random = mulberry32(99);
    const field: Matrix = Array.from({ length: 80 }, () => Array.from({ length: 80 }, () => random() - 0.5));
    const region = { top: 0, left: 0, height: 78, width: 78 };
    const base = regionStd(field, { top: 0, left: 0, height: 80, width: 80 });
    for (const id of ['box', 'gaussian', 'sharpen', 'identity'] as const) {
      const ratio = regionStd(correlate2d(field, presets[id]), region) / base;
      expect(ratio / kernelNorm(presets[id])).toBeGreaterThan(0.93);
      expect(ratio / kernelNorm(presets[id])).toBeLessThan(1.07);
    }
  });

  it('flipping an antisymmetric kernel negates the map, so the MSE to the target is 4x the target energy', () => {
    const image = makeImage('shapes');
    const target = correlate2d(image, DIAGONAL_KERNEL);
    const flipped = correlate2d(image, DIAGONAL_KERNEL, true);
    const energy = mse(
      target,
      target.map((row) => row.map(() => 0)),
    );
    expect(mse(flipped, target)).toBeCloseTo(4 * energy, 12);
    expect(
      mse(
        correlate2d(
          image,
          DIAGONAL_KERNEL.map((v) => -v),
          true,
        ),
        target,
      ),
    ).toBeCloseTo(0, 12);
  });
});
