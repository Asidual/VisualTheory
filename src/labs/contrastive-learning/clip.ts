/**
 * CLIP in miniature: toy "images" (vectors in 8 dimensions around six class means) and toy "captions" (a bag with the class word). Two linear encoders map them to the unit circle; they are
 * trained with the symmetric InfoNCE loss on batches that contain one pair per class (so that no caption appears
 * twice in a batch). Zero-shot classification picks the class whose prompt "a photo of a {class}" is most similar.
 */
import { gaussian, hashSeed, mulberry32 } from '../augmentation-early-stopping/rng';
import { clipLoss, infoNceRow, logSumExp, type Vec2 } from './math';

export const CLIP = {
  classes: 6,
  imageDim: 8,
  /** Words of the vocabulary: the class words. */
  vocab: 6,
  steps: 200,
  seed: 4701,
  noise: 0.6,
  lr: 0.03,
  /** Length of the class means of the toy images. */
  spread: 5,
  testPerClass: 20,
} as const;

export const CLIP_TAU_RANGE = { min: 0.02, max: 1 } as const;

export interface ClipParams {
  tau: number;
}

export const defaultClip: ClipParams = { tau: 0.07 };

/** Class means of the toy images (length 5 in 8 dimensions). */
function classMeans(): number[][] {
  const random = mulberry32(CLIP.seed);
  return Array.from({ length: CLIP.classes }, () => {
    const m = Array.from({ length: CLIP.imageDim }, () => gaussian(random));
    const norm = Math.hypot(...m) || 1;
    return m.map((v) => (CLIP.spread * v) / norm);
  });
}

let means: number[][] | null = null;
export const imageMeans = () => (means ??= classMeans());

/** A toy image of class `c`: the class mean plus Gaussian noise. */
export function makeImage(c: number, random: () => number): Float64Array {
  return Float64Array.from(imageMeans()[c], (v) => v + CLIP.noise * gaussian(random));
}

/** The caption of class `c` as a bag of words: [the class word]. The template "a photo of a" is the same in every caption, so it carries no information and the toy encoder ignores it. */
export function captionWords(c: number): number[] {
  return [c];
}

/** Fixed test images for the zero-shot accuracy, interleaved by class. */
export function makeTestSet() {
  const random = mulberry32(hashSeed(CLIP.seed, 77));
  const images: Float64Array[] = [];
  const labels: number[] = [];
  for (let i = 0; i < CLIP.testPerClass; i++) {
    for (let c = 0; c < CLIP.classes; c++) {
      images.push(makeImage(c, random));
      labels.push(c);
    }
  }
  return { images, labels };
}

let testSet: ReturnType<typeof makeTestSet> | null = null;
export const testImages = () => (testSet ??= makeTestSet());

/** ∂(symmetric CLIP loss)/∂S_ij = ((p_row_ij − δ_ij) + (p_col_ji − δ_ij)) / (2 N τ), where p_row is the softmax of row i and p_col that of column j. */
export function clipSimGrad(sims: readonly (readonly number[])[], tau: number): number[][] {
  const n = sims.length;
  const rowProbs = sims.map((r, i) => infoNceRow(r, i, tau).probs);
  const colProbs = sims.map((_, j) =>
    infoNceRow(
      sims.map((r) => r[j]),
      j,
      tau,
    ).probs,
  );
  return sims.map((_, i) => sims.map((__, j) => (rowProbs[i][j] + colProbs[j][i] - 2 * (i === j ? 1 : 0)) / (2 * n * tau)));
}

const normalize = (u: [number, number]): [number, number] => {
  const n = Math.hypot(u[0], u[1]) || 1e-12;
  return [u[0] / n, u[1] / n];
};

export interface ClipMetrics {
  /** Symmetric loss of the last batch (NaN before the first step). */
  loss: number;
  /** Image→text loss (rows) and text→image loss (columns) of the last batch. */
  rows: number;
  cols: number;
  /** Fraction of the test images whose most similar prompt is their class. */
  zeroShot: number;
}

export interface ClipBatch {
  classes: number[];
  /** N×N cosine similarities, rows = images, columns = captions. */
  sims: number[][];
}

export class ClipTrainer {
  readonly history: ClipMetrics[] = [];
  /** Image encoder, 2 × 8, and text encoder, 2 × 6. */
  private wi: Float64Array;
  private wt: Float64Array;
  private mi = [new Float64Array(16), new Float64Array(16)];
  private mt = [new Float64Array(12), new Float64Array(12)];
  private t = 0;
  private random: () => number;
  steps = 0;
  /** The batch of the last step (before the first step: a preview batch with the untrained encoders). */
  batch: ClipBatch;

  constructor(seed = CLIP.seed) {
    this.random = mulberry32(hashSeed(seed, 5));
    this.wi = Float64Array.from({ length: 2 * CLIP.imageDim }, () => gaussian(this.random) / Math.sqrt(CLIP.imageDim));
    this.wt = Float64Array.from({ length: 2 * CLIP.vocab }, () => gaussian(this.random) / Math.sqrt(2));
    this.batch = this.makeBatch(false).batch;
    this.history.push({ loss: NaN, rows: NaN, cols: NaN, zeroShot: this.zeroShot() });
  }

  encodeImage(x: Float64Array): [number, number] {
    const d = CLIP.imageDim;
    let a = 0;
    let b = 0;
    for (let k = 0; k < d; k++) {
      a += this.wi[k] * x[k];
      b += this.wi[d + k] * x[k];
    }
    return normalize([a, b]);
  }

  encodeWords(words: readonly number[]): [number, number] {
    const v = CLIP.vocab;
    let a = 0;
    let b = 0;
    for (const w of words) {
      a += this.wt[w];
      b += this.wt[v + w];
    }
    return normalize([a, b]);
  }

  /** Embedding of the prompt "a photo of a {class}". */
  prompt(c: number): [number, number] {
    return this.encodeWords(captionWords(c));
  }

  prompts(): [number, number][] {
    return Array.from({ length: CLIP.classes }, (_, c) => this.prompt(c));
  }

  /** Embeddings of the fixed test images. */
  embedTest(): [number, number][] {
    return testImages().images.map((x) => this.encodeImage(x));
  }

  /** Zero-shot probabilities of an embedded image over the prompts: softmax of cos/τ. */
  zeroShotProbs(z: Vec2, tau: number): number[] {
    const logits = this.prompts().map((p) => (z[0] * p[0] + z[1] * p[1]) / tau);
    const lse = logSumExp(logits);
    return logits.map((l) => Math.exp(l - lse));
  }

  zeroShot(): number {
    const prompts = this.prompts();
    const { labels } = testImages();
    const z = this.embedTest();
    let hits = 0;
    z.forEach((e, i) => {
      let best = 0;
      let bestSim = -Infinity;
      prompts.forEach((p, c) => {
        const s = e[0] * p[0] + e[1] * p[1];
        if (s > bestSim) {
          bestSim = s;
          best = c;
        }
      });
      if (best === labels[i]) hits++;
    });
    return hits / z.length;
  }

  /** Draws a batch (one pair per class, in random order) and its similarity matrix. */
  private makeBatch(draw = true) {
    const n = CLIP.classes;
    const order = Array.from({ length: n }, (_, i) => i);
    const random = draw ? this.random : mulberry32(hashSeed(CLIP.seed, 99));
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const images = order.map((c) => makeImage(c, random));
    const zi = images.map((x) => this.encodeImage(x));
    const zt = order.map((c) => this.encodeWords(captionWords(c)));
    return { batch: this.batchOf(images, order), images, order, zi, zt };
  }

  /** Similarity matrix of a batch with the current encoders. */
  private batchOf(images: readonly Float64Array[], order: readonly number[]): ClipBatch {
    const zi = images.map((x) => this.encodeImage(x));
    const zt = order.map((c) => this.encodeWords(captionWords(c)));
    return { classes: [...order], sims: zi.map((a) => zt.map((b) => a[0] * b[0] + a[1] * b[1])) };
  }

  /** One training step with the symmetric InfoNCE loss at temperature τ. */
  step({ tau }: ClipParams): ClipMetrics {
    const { batch, images, order, zi, zt } = this.makeBatch();
    const n = order.length;
    const { sims } = batch;
    const gi = zi.map(() => [0, 0]);
    const gt = zt.map(() => [0, 0]);
    const dS = clipSimGrad(sims, tau);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const g = dS[i][j];
        gi[i][0] += g * zt[j][0];
        gi[i][1] += g * zt[j][1];
        gt[j][0] += g * zi[i][0];
        gt[j][1] += g * zi[i][1];
      }
    }
    // through the normalisations to the two weight matrices
    const d = CLIP.imageDim;
    const v = CLIP.vocab;
    const gwi = new Float64Array(2 * d);
    const gwt = new Float64Array(2 * v);
    for (let i = 0; i < n; i++) {
      const x = images[i];
      // un-normalised output u = Wi x, norm = |u|; z = u / |u|
      const u: [number, number] = [0, 0];
      for (let k = 0; k < d; k++) {
        u[0] += this.wi[k] * x[k];
        u[1] += this.wi[d + k] * x[k];
      }
      const norm = Math.hypot(u[0], u[1]) || 1e-12;
      const z = zi[i];
      const radial = gi[i][0] * z[0] + gi[i][1] * z[1];
      const du = [(gi[i][0] - radial * z[0]) / norm, (gi[i][1] - radial * z[1]) / norm];
      for (let k = 0; k < d; k++) {
        gwi[k] += du[0] * x[k];
        gwi[d + k] += du[1] * x[k];
      }
    }
    for (let j = 0; j < n; j++) {
      const words = captionWords(order[j]);
      const u: [number, number] = [0, 0];
      for (const w of words) {
        u[0] += this.wt[w];
        u[1] += this.wt[v + w];
      }
      const norm = Math.hypot(u[0], u[1]) || 1e-12;
      const z = zt[j];
      const radial = gt[j][0] * z[0] + gt[j][1] * z[1];
      const du = [(gt[j][0] - radial * z[0]) / norm, (gt[j][1] - radial * z[1]) / norm];
      for (const w of words) {
        gwt[w] += du[0];
        gwt[v + w] += du[1];
      }
    }
    this.t++;
    const adam = (p: Float64Array, g: Float64Array, m: Float64Array[]) => {
      const c1 = 1 - 0.9 ** this.t;
      const c2 = 1 - 0.999 ** this.t;
      for (let k = 0; k < p.length; k++) {
        m[0][k] = 0.9 * m[0][k] + 0.1 * g[k];
        m[1][k] = 0.999 * m[1][k] + 0.001 * g[k] * g[k];
        p[k] -= (CLIP.lr * (m[0][k] / c1)) / (Math.sqrt(m[1][k] / c2) + 1e-8);
      }
    };
    adam(this.wi, gwi, this.mi);
    adam(this.wt, gwt, this.mt);
    this.steps++;
    // the matrix and the loss shown are those of the same batch, seen by the encoders after this update
    const after = this.batchOf(images, order);
    const { rows, cols, loss } = clipLoss(after.sims, tau);
    this.batch = after;
    const metrics = { loss, rows, cols, zeroShot: this.zeroShot() };
    this.history.push(metrics);
    return metrics;
  }

  get last(): ClipMetrics {
    return this.history[this.history.length - 1];
  }
}

export function runClip(params: ClipParams, steps: number = CLIP.steps, seed = CLIP.seed): ClipTrainer {
  const trainer = new ClipTrainer(seed);
  for (let i = 0; i < steps; i++) trainer.step(params);
  return trainer;
}
