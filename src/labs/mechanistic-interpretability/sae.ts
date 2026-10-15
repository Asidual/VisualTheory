/*
 * Sparse autoencoder (Bricken et al. 2023) trained on the hidden vectors of a fixed superposed toy model:
 * five features along the corners of a regular pentagon in two dimensions, h = Wx, with W known.
 *
 *   f = ReLU(W_enc h + b_enc)         latent activations, one per dictionary direction
 *   ĥ = W_dec f + b_dec               reconstruction; the columns of W_dec have unit norm
 *   loss = (1/d) ‖h − ĥ‖² + λ ‖f‖₁    mean over the d components, sum over the latents (Bricken et al.)
 */
import { M_DIM, N_FEATURES, columnNorm, gauss, makeRng, presetW, type Matrix } from './model';

/** Sparsity of the data the autoencoder sees: each true feature is zero with this probability. */
export const SAE_DATA_SPARSITY = 0.95;
export const SAE_LR = 0.02;
export const SAE_BATCH = 256;
/** One lab step = SAE_BLOCK Adam updates; the run lasts SAE_BLOCKS steps. */
export const SAE_BLOCK = 10;
export const SAE_BLOCKS = 100;
/** A true feature counts as recovered when some live latent has a decoder direction with at least this cosine to it. */
export const RECOVERED_COS = 0.95;
const VAL_SAMPLES = 1000;

/** True feature directions (columns of W, unit length): the corners of a regular pentagon. */
export const TRUE_W: Matrix = presetW('pentagon');

/** Loss of one example: mean squared error over the components plus λ times the L1 norm of the latents. */
export function saeLoss(
  x: readonly number[],
  Wenc: Matrix,
  benc: readonly number[],
  Wdec: Matrix,
  bdec: readonly number[],
  lam: number,
): { loss: number; recon: number; l1: number; f: number[]; xhat: number[] } {
  const k = Wenc.length;
  const d = x.length;
  const f = new Array<number>(k).fill(0);
  for (let j = 0; j < k; j++) {
    let a = benc[j];
    for (let c = 0; c < d; c++) a += Wenc[j][c] * x[c];
    f[j] = a > 0 ? a : 0;
  }
  const xhat = new Array<number>(d).fill(0);
  for (let c = 0; c < d; c++) {
    let v = bdec[c];
    for (let j = 0; j < k; j++) v += Wdec[c][j] * f[j];
    xhat[c] = v;
  }
  let recon = 0;
  for (let c = 0; c < d; c++) recon += (x[c] - xhat[c]) ** 2;
  recon /= d;
  const l1 = f.reduce((s, v) => s + v, 0);
  return { loss: recon + lam * l1, recon, l1, f, xhat };
}

export interface SaeSettings {
  /** Number of latents (dictionary size). */
  k: number;
  /** λ, the weight of the L1 penalty. */
  lambda: number;
  seed: number;
}

export interface SaeState {
  settings: SaeSettings;
  Wenc: Matrix;
  benc: number[];
  Wdec: Matrix;
  bdec: number[];
  t: number;
  rng: () => number;
  m: { Wenc: Matrix; benc: number[]; Wdec: Matrix; bdec: number[] };
  v: { Wenc: Matrix; benc: number[]; Wdec: Matrix; bdec: number[] };
  val: number[][];
  /** Validation reconstruction error after each block (index 0 = before training). */
  history: number[];
}

const zeros = (r: number, c: number): Matrix => Array.from({ length: r }, () => new Array<number>(c).fill(0));

/** One hidden vector h = Σᵢ xᵢ wᵢ with sparse xᵢ (zero with probability SAE_DATA_SPARSITY, else uniform in [0, 1]). */
export function sampleHidden(rng: () => number): number[] {
  const h = [0, 0];
  for (let i = 0; i < N_FEATURES; i++) {
    if (rng() >= SAE_DATA_SPARSITY) {
      const x = rng();
      h[0] += TRUE_W[0][i] * x;
      h[1] += TRUE_W[1][i] * x;
    }
  }
  return h;
}

export function newSae(settings: SaeSettings): SaeState {
  const { k } = settings;
  const rng = makeRng(settings.seed);
  const Wdec = zeros(M_DIM, k);
  for (let j = 0; j < k; j++) {
    const a = gauss(rng);
    const b = gauss(rng);
    const n = Math.hypot(a, b) || 1;
    Wdec[0][j] = a / n;
    Wdec[1][j] = b / n;
  }
  // The encoder starts as the transpose of the decoder: every latent begins by reading "its" direction.
  const Wenc = Array.from({ length: k }, (_, j) => [Wdec[0][j], Wdec[1][j]]);
  const valRng = makeRng(settings.seed + 104729);
  const val = Array.from({ length: VAL_SAMPLES }, () => sampleHidden(valRng));
  const s: SaeState = {
    settings,
    Wenc,
    benc: new Array<number>(k).fill(0),
    Wdec,
    bdec: [0, 0],
    t: 0,
    rng,
    m: { Wenc: zeros(k, M_DIM), benc: new Array<number>(k).fill(0), Wdec: zeros(M_DIM, k), bdec: [0, 0] },
    v: { Wenc: zeros(k, M_DIM), benc: new Array<number>(k).fill(0), Wdec: zeros(M_DIM, k), bdec: [0, 0] },
    val,
    history: [],
  };
  s.history.push(saeMetrics(s).recon);
  return s;
}

/** `count` Adam updates on fresh mini-batches; the decoder columns are renormalized to unit length after each one. */
export function trainSae(s: SaeState, count: number): void {
  const { k, lambda } = s.settings;
  const d = M_DIM;
  const b1 = 0.9;
  const b2 = 0.999;
  const a = new Float64Array(k);
  const f = new Float64Array(k);
  const gWe = zeros(k, d);
  const gbe = new Float64Array(k);
  const gWd = zeros(d, k);
  const gbd = new Float64Array(d);
  for (let u = 0; u < count; u++) {
    for (let j = 0; j < k; j++) {
      gWe[j][0] = 0;
      gWe[j][1] = 0;
      gbe[j] = 0;
      gWd[0][j] = 0;
      gWd[1][j] = 0;
    }
    gbd.fill(0);
    for (let n = 0; n < SAE_BATCH; n++) {
      const h = sampleHidden(s.rng);
      let r0 = s.bdec[0] - h[0];
      let r1 = s.bdec[1] - h[1];
      for (let j = 0; j < k; j++) {
        const pre = s.benc[j] + s.Wenc[j][0] * h[0] + s.Wenc[j][1] * h[1];
        a[j] = pre;
        f[j] = pre > 0 ? pre : 0;
        r0 += s.Wdec[0][j] * f[j];
        r1 += s.Wdec[1][j] * f[j];
      }
      const q0 = (2 / d) * (r0 / SAE_BATCH);
      const q1 = (2 / d) * (r1 / SAE_BATCH);
      gbd[0] += q0;
      gbd[1] += q1;
      for (let j = 0; j < k; j++) {
        gWd[0][j] += q0 * f[j];
        gWd[1][j] += q1 * f[j];
        if (a[j] > 0) {
          const ga = s.Wdec[0][j] * q0 + s.Wdec[1][j] * q1 + lambda / SAE_BATCH;
          gWe[j][0] += ga * h[0];
          gWe[j][1] += ga * h[1];
          gbe[j] += ga;
        }
      }
    }
    s.t += 1;
    const c1 = 1 - Math.pow(b1, s.t);
    const c2 = 1 - Math.pow(b2, s.t);
    const adam = (p: number[], m: number[], v: number[], i: number, g: number) => {
      m[i] = b1 * m[i] + (1 - b1) * g;
      v[i] = b2 * v[i] + (1 - b2) * g * g;
      p[i] -= (SAE_LR * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
    };
    for (let j = 0; j < k; j++) {
      for (let c = 0; c < d; c++) {
        adam(s.Wenc[j], s.m.Wenc[j], s.v.Wenc[j], c, gWe[j][c]);
        adam(s.Wdec[c], s.m.Wdec[c], s.v.Wdec[c], j, gWd[c][j]);
      }
      adam(s.benc, s.m.benc, s.v.benc, j, gbe[j]);
    }
    for (let c = 0; c < d; c++) adam(s.bdec, s.m.bdec, s.v.bdec, c, gbd[c]);
    for (let j = 0; j < k; j++) {
      const n = Math.hypot(s.Wdec[0][j], s.Wdec[1][j]) || 1;
      s.Wdec[0][j] /= n;
      s.Wdec[1][j] /= n;
    }
  }
}

export interface SaeMetrics {
  /** Mean squared reconstruction error per component, on the validation set. */
  recon: number;
  /** Average number of latents that are active (f > 0) for one example. */
  l0: number;
  /** dead[j]: latent j never fires on the validation set. */
  dead: boolean[];
  deadCount: number;
  /** cos[j][i]: cosine between decoder column j and true feature i (NaN for a dead latent). */
  cos: number[][];
  /** Number of true features matched by a live latent with cosine ≥ RECOVERED_COS. */
  recovered: number;
}

export function saeMetrics(s: SaeState): SaeMetrics {
  const { k } = s.settings;
  const used = new Array<number>(k).fill(0);
  let recon = 0;
  let l0 = 0;
  for (const h of s.val) {
    const out = saeLoss(h, s.Wenc, s.benc, s.Wdec, s.bdec, 0);
    recon += out.recon;
    for (let j = 0; j < k; j++) {
      if (out.f[j] > 0) {
        used[j] += 1;
        l0 += 1;
      }
    }
  }
  const dead = used.map((u) => u === 0);
  const cos = Array.from({ length: k }, (_, j) =>
    Array.from({ length: N_FEATURES }, (_, i) => {
      if (dead[j]) return NaN;
      const norm = Math.hypot(s.Wdec[0][j], s.Wdec[1][j]) * columnNorm(TRUE_W, i);
      return (s.Wdec[0][j] * TRUE_W[0][i] + s.Wdec[1][j] * TRUE_W[1][i]) / (norm || 1);
    }),
  );
  let recovered = 0;
  for (let i = 0; i < N_FEATURES; i++) {
    let best = -Infinity;
    for (let j = 0; j < k; j++) if (!dead[j]) best = Math.max(best, cos[j][i]);
    if (best >= RECOVERED_COS) recovered += 1;
  }
  return {
    recon: recon / s.val.length,
    l0: l0 / s.val.length,
    dead,
    deadCount: dead.filter(Boolean).length,
    cos,
    recovered,
  };
}

/** Training in blocks, recording the validation error after each one. */
export function trainSaeBlocks(s: SaeState, blocks: number): void {
  for (let b = 0; b < blocks; b++) {
    trainSae(s, SAE_BLOCK);
    s.history.push(saeMetrics(s).recon);
  }
}

/** Which verdict describes a finished run: all five found, too few latents, a penalty too weak, or too strong. */
export function saeVerdict(k: number, recovered: number, l0: number): 'ok' | 'few' | 'redundant' | 'shrunk' {
  if (recovered === N_FEATURES) return 'ok';
  if (k < N_FEATURES) return 'few';
  return l0 >= 0.33 ? 'redundant' : 'shrunk';
}
