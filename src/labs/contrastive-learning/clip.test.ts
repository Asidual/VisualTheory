import { describe, expect, it } from 'vitest';
import { CLIP, ClipTrainer, captionWords, clipSimGrad, defaultClip, testImages } from './clip';
import { clipLoss } from './math';

describe('symmetric loss gradient', () => {
  it('matches finite differences of the CLIP loss', () => {
    const sims = [
      [0.9, 0.3, -0.2],
      [0.5, 0.6, 0.1],
      [-0.4, 0.2, 0.7],
    ];
    const tau = 0.4;
    const g = clipSimGrad(sims, tau);
    sims.forEach((row, i) =>
      row.forEach((_, j) => {
        const h = 1e-6;
        const up = sims.map((r) => [...r]);
        const down = sims.map((r) => [...r]);
        up[i][j] += h;
        down[i][j] -= h;
        expect(g[i][j]).toBeCloseTo((clipLoss(up, tau).loss - clipLoss(down, tau).loss) / (2 * h), 6);
      }),
    );
  });
  it('the whole gradient matrix sums to 0', () => {
    const g = clipSimGrad(
      [
        [0.9, 0.3],
        [0.5, 0.6],
      ],
      0.5,
    );
    expect(g[0][0] + g[0][1] + g[1][0] + g[1][1]).toBeCloseTo(0, 12);
  });
});

describe('toy CLIP', () => {
  it('has six classes, a fixed balanced test set and one word per caption', () => {
    const { labels, images } = testImages();
    expect(images).toHaveLength(CLIP.classes * CLIP.testPerClass);
    for (let c = 0; c < CLIP.classes; c++) expect(labels.filter((l) => l === c)).toHaveLength(CLIP.testPerClass);
    expect(captionWords(3)).toEqual([3]);
  });
  it('every batch holds each class exactly once, and the matrix is 6x6 with cosines', () => {
    const t = new ClipTrainer();
    for (let i = 0; i < 4; i++) {
      t.step(defaultClip);
      expect([...t.batch.classes].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      expect(t.batch.sims).toHaveLength(6);
      expect(t.batch.sims.every((r) => r.length === 6 && r.every((v) => v >= -1 - 1e-12 && v <= 1 + 1e-12))).toBe(true);
    }
  });
  it('is deterministic, starts with a NaN loss and keeps every number finite', () => {
    const a = new ClipTrainer();
    const b = new ClipTrainer();
    expect(Number.isNaN(a.last.loss)).toBe(true);
    for (let i = 0; i < 5; i++) {
      a.step({ tau: 0.02 });
      b.step({ tau: 0.02 });
    }
    expect(a.last).toEqual(b.last);
    expect(Object.values(a.last).every(Number.isFinite)).toBe(true);
    expect(a.history).toHaveLength(6);
  });
  it('zero-shot probabilities sum to 1 and prompts are unit vectors', () => {
    const t = new ClipTrainer();
    const probs = t.zeroShotProbs(t.embedTest()[0], 0.07);
    expect(probs.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 12);
    for (const [x, y] of t.prompts()) expect(Math.hypot(x, y)).toBeCloseTo(1, 12);
  });
  it('the displayed loss is the symmetric loss of the displayed matrix', () => {
    const t = new ClipTrainer();
    t.step({ tau: 0.1 });
    expect(t.last.loss).toBeCloseTo(clipLoss(t.batch.sims, 0.1).loss, 12);
    expect(t.last.loss).toBeCloseTo((t.last.rows + t.last.cols) / 2, 12);
  });
});
