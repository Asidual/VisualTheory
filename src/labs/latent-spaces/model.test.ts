import { describe, expect, it } from 'vitest';
import {
  CLOUD_N,
  CLOUD_STD,
  CLUSTERS,
  DIGITS_DIM,
  DIGITS_N,
  EXAGGERATION_ITERATIONS,
  LatentJob,
  PCS,
  ROLL_N,
  TSNE_ITERATIONS,
  centroid,
  clusterGeometry,
  cloudVarianceShares,
  effectivePerplexity,
  fitBounds,
  gaussians,
  keptForPoint,
  makeCloud,
  makeClusters,
  makeRoll,
  mulberry32,
  nearestFromDistances,
  nearestNeighbours,
  neighbourhoodPreserved,
  parseDigits,
  rmsRadius,
  rotate,
  runJob,
  sameLabelShare,
  type Dataset,
} from './model';

/** Eigenvalues of a symmetric matrix (n x n, row-major) by the Jacobi method: an independent check of the power iteration. */
function jacobiEigenvalues(matrix: Float64Array, n: number): number[] {
  const a = Float64Array.from(matrix);
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p * n + q] ** 2;
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p * n + q]) < 1e-300) continue;
        const theta = (a[q * n + q] - a[p * n + p]) / (2 * a[p * n + q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k * n + p];
          const akq = a[k * n + q];
          a[k * n + p] = c * akp - s * akq;
          a[k * n + q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p * n + k];
          const aqk = a[q * n + k];
          a[p * n + k] = c * apk - s * aqk;
          a[q * n + k] = s * apk + c * aqk;
        }
      }
    }
  }
  return Array.from({ length: n }, (_, i) => a[i * n + i]).sort((x, y) => y - x);
}

/** Covariance matrix (divide by n) of an n x d data matrix. */
function covariance(x: Float64Array, n: number, d: number): Float64Array {
  const mean = new Float64Array(d);
  for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) mean[a] += x[i * d + a] / n;
  const c = new Float64Array(d * d);
  for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) c[a * d + b] += ((x[i * d + a] - mean[a]) * (x[i * d + b] - mean[b])) / n;
  return c;
}

function randomData(n: number, d: number, seed: number): Dataset {
  const g = gaussians(mulberry32(seed));
  const x = new Float64Array(n * d);
  for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) x[i * d + a] = g() * (1 + a * 0.4);
  return { id: 'cloud', n, d, x, hue: null, labels: null, classes: 0 };
}

describe('random numbers', () => {
  it('mulberry32 is deterministic and uniform enough', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
    expect(first.every((v) => v >= 0 && v < 1)).toBe(true);
    const r = mulberry32(7);
    const mean = Array.from({ length: 4000 }, r).reduce((s, v) => s + v, 0) / 4000;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it('gaussians have mean about 0 and variance about 1', () => {
    const g = gaussians(mulberry32(3));
    const values = Array.from({ length: 6000 }, g);
    const mean = values.reduce((s, v) => s + v, 0) / values.length;
    const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
    expect(Math.abs(mean)).toBeLessThan(0.05);
    expect(Math.abs(variance - 1)).toBeLessThan(0.07);
  });
});

describe('data sets', () => {
  it('the cloud has exactly the variances 9, 2.25 and thin^2 along its own axes: PCA finds the closed-form shares', () => {
    for (const thin of [0.1, 0.3, 0.8, 1.5, 2]) {
      const data = makeCloud(thin);
      expect(data.n).toBe(CLOUD_N);
      const job = new LatentJob(data, { perplexity: 30 }).runPca();
      const pca = job.pca!;
      const expected = cloudVarianceShares(thin);
      pca.variances.forEach((v, k) => expect(v / pca.total).toBeCloseTo(expected[k], 5));
      // total variance = 9 + 2.25 + thin^2 (rounding the coordinates to 4 decimals costs ~1e-8)
      expect(pca.total).toBeCloseTo(CLOUD_STD[0] ** 2 + CLOUD_STD[1] ** 2 + thin ** 2, 3);
    }
  });

  it('the cloud is rotated: its first principal axis is not a coordinate axis, and its colour runs from 0 to 1', () => {
    const data = makeCloud(0.3);
    const job = new LatentJob(data, { perplexity: 30 }).runPca();
    const axis = Array.from(job.pca!.axes.slice(0, 3));
    expect(Math.hypot(...axis)).toBeCloseTo(1, 6);
    expect(Math.max(...axis.map(Math.abs))).toBeLessThan(0.95);
    expect(Math.min(...(data.hue as Float64Array))).toBe(0);
    expect(Math.max(...(data.hue as Float64Array))).toBe(1);
  });

  it('thin changes only the third axis: the other two coordinates keep their variance', () => {
    const a = new LatentJob(makeCloud(0.3), { perplexity: 30 }).runPca().pca!;
    const b = new LatentJob(makeCloud(0.6), { perplexity: 30 }).runPca().pca!;
    expect(a.variances[0]).toBeCloseTo(b.variances[0], 3);
    expect(a.variances[1]).toBeCloseTo(b.variances[1], 3);
  });

  it('the swiss roll is generated from fixed seeds: same coordinates, noise scales smoothly, colour in [0, 1]', () => {
    const a = makeRoll(0.05);
    const b = makeRoll(0.05);
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(a.n).toBe(ROLL_N);
    const clean = makeRoll(0);
    const noisy = makeRoll(0.3);
    // the same points, displaced by noise only
    expect(Array.from(clean.hue as Float64Array)).toEqual(Array.from(noisy.hue as Float64Array));
    let moved = 0;
    for (let i = 0; i < clean.x.length; i++) moved += Math.abs(clean.x[i] - noisy.x[i]);
    expect(moved / clean.x.length).toBeGreaterThan(0.1);
    expect(Math.min(...(a.hue as Float64Array))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...(a.hue as Float64Array))).toBeLessThanOrEqual(1);
    // noise 0: every point is exactly on the surface (x, z) = t (cos t, sin t) / 5 with radius t / 5 in [1.5 pi, 3.5 pi] / 5
    for (let i = 0; i < clean.n; i++) {
      const radius = Math.hypot(clean.x[3 * i], clean.x[3 * i + 2]);
      expect(radius).toBeGreaterThan((1.5 * Math.PI) / 5 - 1e-3);
      expect(radius).toBeLessThan((3.5 * Math.PI) / 5 + 1e-3);
    }
  });

  it('the clusters have exactly the declared centres and standard deviations', () => {
    const data = makeClusters();
    expect(data.n).toBe(300);
    let row = 0;
    CLUSTERS.forEach((spec, index) => {
      const c = centroid(data.x, 3, row, row + spec.n);
      spec.centre.forEach((v, a) => expect(c[a]).toBeCloseTo(v, 3));
      // isotropic: the RMS distance to the centre is sigma * sqrt(3)
      let s = 0;
      for (let i = row; i < row + spec.n; i++) for (let a = 0; a < 3; a++) s += (data.x[3 * i + a] - c[a]) ** 2;
      expect(Math.sqrt(s / spec.n)).toBeCloseTo(spec.sigma * Math.sqrt(3), 3);
      for (let i = row; i < row + spec.n; i++) expect(data.labels![i]).toBe(index);
      row += spec.n;
    });
  });
});

describe('cluster geometry', () => {
  it('in the data the wide cluster is exactly 4 times the tight one and the gap B-C is 2.43 times the gap A-B', () => {
    const { radiusRatio, gapRatio } = clusterGeometry(makeClusters().x, 3);
    expect(radiusRatio).toBeCloseTo(4, 3);
    expect(gapRatio).toBeCloseTo(Math.hypot(12, 0, 3) / Math.hypot(5, -1, 0), 3);
    expect(gapRatio.toFixed(2)).toBe('2.43');
  });

  it('rmsRadius works in any dimension: a cube corner set has radius sqrt(dim)', () => {
    const corners = Float64Array.from([1, 1, 1, -1, -1, -1]); // two opposite corners of a cube, centred at the origin
    expect(rmsRadius(corners, 0, 2, 3)).toBeCloseTo(Math.sqrt(3), 12);
  });
});

describe('digits file', () => {
  it('parseDigits rejects a file of the wrong shape and decodes two pixels per byte', () => {
    expect(parseDigits(null)).toBeNull();
    expect(parseDigits({})).toBeNull();
    expect(parseDigits({ count: 600, dim: 784, levels: 16, labels: [], pixels: '' })).toBeNull();
    const labels = Array.from({ length: DIGITS_N }, (_, i) => i % 10);
    const bytes = new Uint8Array((DIGITS_N * DIGITS_DIM) / 2).fill(0x0f); // pixels 0 and 15 alternate
    const pixels = Buffer.from(bytes).toString('base64');
    const data = parseDigits({ count: DIGITS_N, dim: DIGITS_DIM, levels: 16, labels, pixels });
    expect(data).not.toBeNull();
    expect(Array.from(data!.x.slice(0, 4))).toEqual([0, 1, 0, 1]);
    expect(parseDigits({ count: DIGITS_N, dim: DIGITS_DIM, levels: 16, labels: labels.map(() => 11), pixels })).toBeNull();
  });
});

describe('PCA by power iteration with deflation', () => {
  it('matches the eigenvalues of the covariance matrix (Jacobi) when there are more points than dimensions', () => {
    const data = randomData(80, 6, 11);
    const job = new LatentJob(data, { perplexity: 10 }).runPca();
    const exact = jacobiEigenvalues(covariance(data.x, 80, 6), 6);
    for (let k = 0; k < PCS; k++) expect(job.pca!.variances[k]).toBeCloseTo(exact[k], 6);
    expect(job.pca!.total).toBeCloseTo(exact.reduce((s, v) => s + v, 0), 8);
  });

  it('works through the Gram matrix when there are more dimensions than points (the digits case)', () => {
    const data = randomData(25, 40, 12);
    const job = new LatentJob(data, { perplexity: 5 }).runPca();
    const exact = jacobiEigenvalues(covariance(data.x, 25, 40), 40);
    for (let k = 0; k < PCS; k++) expect(job.pca!.variances[k]).toBeCloseTo(exact[k], 5);
  });

  it('the scores are the projections of the centred data on the unit principal axes, and the axes are orthogonal', () => {
    const data = randomData(60, 5, 13);
    const job = new LatentJob(data, { perplexity: 10 }).runPca();
    const { axes, scores, variances } = job.pca!;
    const mean = centroid(data.x, 5, 0, 60);
    for (let k = 0; k < PCS; k++) {
      let norm = 0;
      for (let a = 0; a < 5; a++) norm += axes[k * 5 + a] ** 2;
      expect(norm).toBeCloseTo(1, 6);
      for (let l = k + 1; l < PCS; l++) {
        let dot = 0;
        for (let a = 0; a < 5; a++) dot += axes[k * 5 + a] * axes[l * 5 + a];
        expect(Math.abs(dot)).toBeLessThan(1e-5);
      }
      // the variance of the scores along PC_k is the eigenvalue
      let sum = 0;
      for (let i = 0; i < 60; i++) {
        let projection = 0;
        for (let a = 0; a < 5; a++) projection += (data.x[i * 5 + a] - mean[a]) * axes[k * 5 + a];
        expect(scores[i * PCS + k]).toBeCloseTo(projection, 5);
        sum += scores[i * PCS + k] ** 2;
      }
      expect(sum / 60).toBeCloseTo(variances[k], 6);
    }
  });

  it('an eigenvalue is the variance of the data along its axis, and no direction has more variance than PC1', () => {
    const data = randomData(100, 4, 14);
    const job = new LatentJob(data, { perplexity: 10 }).runPca();
    const best = job.pca!.variances[0];
    const mean = centroid(data.x, 4, 0, 100);
    const g = gaussians(mulberry32(99));
    for (let trial = 0; trial < 50; trial++) {
      const v = Array.from({ length: 4 }, g);
      const norm = Math.hypot(...v);
      let s = 0;
      for (let i = 0; i < 100; i++) {
        let p = 0;
        for (let a = 0; a < 4; a++) p += ((data.x[i * 4 + a] - mean[a]) * v[a]) / norm;
        s += (p * p) / 100;
      }
      expect(s).toBeLessThanOrEqual(best + 1e-9);
    }
  });

  it('keeps zero for components that do not exist (a flat data set) without NaN', () => {
    const x = new Float64Array(30 * 3);
    for (let i = 0; i < 30; i++) {
      x[3 * i] = i;
      x[3 * i + 1] = (i % 5) * 0.5;
    }
    const job = new LatentJob({ n: 30, d: 3, x }, { perplexity: 5 }).runPca();
    const { variances, scores, axes } = job.pca!;
    expect(variances[2]).toBeCloseTo(0, 8);
    expect([...variances, ...scores, ...axes].every(Number.isFinite)).toBe(true);
  });
});

describe('neighbourhoods', () => {
  it('nearestNeighbours returns the k closest points, nearest first, never the point itself', () => {
    const points = Float64Array.from([0, 0, 1, 0, 3, 0, 10, 0]); // four points on a line
    const out = nearestNeighbours(points, 4, 2, 2);
    expect(Array.from(out)).toEqual([1, 2, 0, 2, 1, 0, 2, 1]);
  });

  it('nearestFromDistances agrees with nearestNeighbours', () => {
    const data = randomData(40, 3, 15);
    const n = data.n;
    const dist = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let a = 0; a < 3; a++) dist[i * n + j] += (data.x[3 * i + a] - data.x[3 * j + a]) ** 2;
    expect(Array.from(nearestFromDistances(dist, n))).toEqual(Array.from(nearestNeighbours(data.x, n, 3)));
  });

  it('a map that is the data itself keeps every neighbour; a shuffled map keeps about k / n of them', () => {
    const data = randomData(120, 2, 16);
    const truth = nearestNeighbours(data.x, 120, 2);
    expect(neighbourhoodPreserved(truth, truth, 120)).toBe(1);
    const shuffled = new Float64Array(data.x.length);
    for (let i = 0; i < 120; i++) {
      const j = (i * 37 + 11) % 120;
      shuffled[2 * i] = data.x[2 * j];
      shuffled[2 * i + 1] = data.x[2 * j + 1];
    }
    expect(neighbourhoodPreserved(truth, nearestNeighbours(shuffled, 120, 2), 120)).toBeLessThan(0.3);
    expect(keptForPoint(truth, truth, 5)).toBe(10);
  });

  it('sameLabelShare counts the neighbours of the same class', () => {
    const neighbours = Int32Array.from([1, 2, 0, 2, 0, 1]);
    expect(sameLabelShare(neighbours, Int32Array.from([0, 0, 1]), 3, 2)).toBeCloseTo(2 / 6, 12);
  });

  it('rmsRadius and centroid of a square', () => {
    const map = Float64Array.from([-1, -1, 1, -1, 1, 1, -1, 1]);
    expect(rmsRadius(map, 0, 4)).toBeCloseTo(Math.sqrt(2), 12);
    expect(centroid(map, 2, 0, 4)).toEqual([0, 0]);
  });
});

describe('t-SNE', () => {
  const data = makeRoll(0.05);

  it('calibrates sigma_i so that the perplexity 2^H is the one asked for, for every point and several perplexities', () => {
    for (const perplexity of [5, 30, 90]) {
      const job = new LatentJob(data, { perplexity }).runToEnd();
      for (const i of [0, 77, 250, 499]) {
        const { p, entropyBits, sigma } = job.conditionalRow(i);
        expect(2 ** entropyBits).toBeCloseTo(perplexity, 4);
        expect(p.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
        expect(p[i]).toBe(0);
        expect(sigma).toBeGreaterThan(0);
      }
    }
  }, 30_000);

  it('a larger perplexity needs a wider Gaussian', () => {
    const narrow = new LatentJob(data, { perplexity: 5 }).runPca().conditionalRow(10).sigma;
    const wide = new LatentJob(data, { perplexity: 50 }).runPca().conditionalRow(10).sigma;
    expect(wide).toBeGreaterThan(narrow);
  });

  it('the reported KL divergence is KL(P || Q) computed independently from the map it was measured on', () => {
    const job = new LatentJob(data, { perplexity: 30, iterations: 60, frameEvery: 1 }).runToEnd();
    const n = data.n;
    const cond = Array.from({ length: n }, (_, i) => job.conditionalRow(i).p);
    // the KL reported after iteration 60 is the one of the map that iteration started from: the map after 59 updates
    const y = job.frames[59].map;
    expect(job.frames[59].iteration).toBe(59);
    const kernel = (i: number, j: number) => 1 / (1 + (y[2 * i] - y[2 * j]) ** 2 + (y[2 * i + 1] - y[2 * j + 1]) ** 2);
    let z = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) z += kernel(i, j);
    let kl = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const p = Math.max((cond[i][j] + cond[j][i]) / (2 * n), 1e-12);
        kl += p * Math.log(p / (kernel(i, j) / z));
      }
    }
    expect(job.kl as number).toBeCloseTo(kl, 4);
  });

  it('the KL divergence decreases once early exaggeration is over, and the run is not NaN', () => {
    const job = new LatentJob(data, { perplexity: 30 });
    job.advanceIterations(EXAGGERATION_ITERATIONS + 5);
    const klAfterExaggeration = job.kl as number;
    job.runToEnd();
    expect(job.iteration).toBe(TSNE_ITERATIONS);
    expect(job.done).toBe(true);
    expect(job.kl as number).toBeLessThan(klAfterExaggeration);
    expect(Array.from(job.map!).every(Number.isFinite)).toBe(true);
  });

  it('starts from the PCA map (scaled to 1e-4) and iteration 0 has no KL yet', () => {
    const job = new LatentJob(data, { perplexity: 30 }).runPca();
    expect(job.iteration).toBe(0);
    expect(job.kl).toBeNull();
    const map = job.map!;
    const pca = job.pcaMap()!;
    // the same picture, scaled: both coordinates are proportional to the first two principal components
    const scale = map[0] / pca[0];
    expect(Math.abs(scale)).toBeLessThan(1e-3);
    expect(Math.abs(scale)).toBeGreaterThan(0);
    for (let i = 0; i < data.n; i++) {
      expect(map[2 * i] / scale).toBeCloseTo(pca[2 * i], 8);
      expect(map[2 * i + 1] / scale).toBeCloseTo(pca[2 * i + 1], 8);
    }
  });

  it('gives the same map whatever the slicing of the work: time budgets, iteration steps, or one go', () => {
    const iterations = 40;
    const whole = new LatentJob(data, { perplexity: 20, iterations }).runToEnd();
    const sliced = new LatentJob(data, { perplexity: 20, iterations });
    let guard = 0;
    while (!sliced.advance(0.01, 3) && guard++ < 10_000);
    expect(sliced.done).toBe(true);
    expect(Array.from(sliced.map!)).toEqual(Array.from(whole.map!));
    const stepped = new LatentJob(data, { perplexity: 20, iterations });
    while (!stepped.advanceIterations(1));
    expect(Array.from(stepped.map!)).toEqual(Array.from(whole.map!));
    expect(sliced.kl).toBe(whole.kl);
  });

  it('restart gives exactly the run of a new job, and setPerplexity before the PCA part only records the value', () => {
    const fresh = new LatentJob(data, { perplexity: 20, iterations: 30 }).runToEnd();
    const again = new LatentJob(data, { perplexity: 40, iterations: 30 }).runToEnd();
    again.setPerplexity(20);
    expect(again.iteration).toBe(0);
    expect(again.kl).toBeNull();
    again.runToEnd();
    expect(Array.from(again.map!)).toEqual(Array.from(fresh.map!));
    const early = new LatentJob(data, { perplexity: 40, iterations: 30 });
    early.setPerplexity(20);
    expect(early.perplexity).toBe(20);
    expect(early.phase).toBe('gram');
    early.runToEnd();
    expect(Array.from(early.map!)).toEqual(Array.from(fresh.map!));
    expect(() => new LatentJob(data, { perplexity: 20 }).restart()).toThrow();
  });

  it('keeps frames every few iterations when asked, including iteration 0 and the last one', () => {
    const job = new LatentJob(data, { perplexity: 20, iterations: 25, frameEvery: 10 }).runToEnd();
    expect(job.frames.map((f) => f.iteration)).toEqual([0, 10, 20, 25]);
    expect(job.frames[1].map).not.toBe(job.map);
  });

  it('caps the perplexity at a third of the points', () => {
    expect(effectivePerplexity(100, 300)).toBe(100);
    expect(effectivePerplexity(100, 120)).toBe(40);
    expect(effectivePerplexity(1, 300)).toBe(1.5);
    expect(new LatentJob(makeClusters(), { perplexity: 500 }).perplexity).toBe(100);
  });

  it('runJob is the whole job at once, and the 3D view maths keeps lengths', () => {
    const small = randomData(30, 3, 17);
    const job = runJob(small, 5, 20);
    expect(job.done).toBe(true);
    const v = [1, 2, 3] as const;
    for (const [yaw, pitch] of [[0, 0], [37, 20], [200, -55]]) expect(Math.hypot(...rotate(v, yaw, pitch))).toBeCloseTo(Math.hypot(...v), 12);
    expect(rotate(v, 0, 0)).toEqual([1, 2, 3]);
    const bounds = fitBounds(Float64Array.from([0, 0, 2, 4]), 2);
    expect(bounds).toEqual({ cx: 1, cy: 2, half: 2 });
  });
});
