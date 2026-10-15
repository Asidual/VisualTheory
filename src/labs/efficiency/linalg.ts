/**
 * Small dense linear algebra for the LoRA part of the lab: matrices are arrays of rows (number[][]).
 * The SVD is computed from the eigen-decomposition of MᵀM with the cyclic Jacobi method.
 */

export type Matrix = number[][];

export const zeros = (rows: number, cols: number): Matrix => Array.from({ length: rows }, () => new Array<number>(cols).fill(0));

export function transpose(m: Matrix): Matrix {
  const t = zeros(m[0].length, m.length);
  for (let i = 0; i < m.length; i++) for (let j = 0; j < m[0].length; j++) t[j][i] = m[i][j];
  return t;
}

export function matmul(a: Matrix, b: Matrix): Matrix {
  const out = zeros(a.length, b[0].length);
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < b.length; k++) {
      const aik = a[i][k];
      if (aik === 0) continue;
      for (let j = 0; j < b[0].length; j++) out[i][j] += aik * b[k][j];
    }
  }
  return out;
}

export const frobenius = (m: Matrix): number => Math.sqrt(m.reduce((s, row) => s + row.reduce((r, v) => r + v * v, 0), 0));

export function subtract(a: Matrix, b: Matrix): Matrix {
  return a.map((row, i) => row.map((v, j) => v - b[i][j]));
}

export interface Eigen {
  /** Eigenvalues in decreasing order. */
  values: number[];
  /** vectors[k] is the unit eigenvector of values[k]. */
  vectors: number[][];
}

/** Eigen-decomposition of a symmetric matrix (cyclic Jacobi rotations). */
export function symmetricEigen(input: Matrix, maxSweeps = 60): Eigen {
  const n = input.length;
  const a = input.map((row) => row.slice());
  const v = zeros(n, n);
  for (let i = 0; i < n; i++) v[i][i] = 1;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = a[p][q];
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k][p];
          const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
  return { values: order.map((i) => a[i][i]), vectors: order.map((i) => v.map((row) => row[i])) };
}

export interface Svd {
  /** Singular values, decreasing. */
  sigma: number[];
  /** Right singular vectors: rightVectors[k] belongs to sigma[k]. */
  rightVectors: number[][];
}

/** Singular values and right singular vectors of M, from the eigen-decomposition of MᵀM. */
export function svd(m: Matrix): Svd {
  const { values, vectors } = symmetricEigen(matmul(transpose(m), m));
  return { sigma: values.map((x) => Math.sqrt(Math.max(0, x))), rightVectors: vectors };
}

/** Best rank-r approximation of M in the Frobenius norm (Eckart-Young): M V_r V_rᵀ. */
export function truncatedApprox(m: Matrix, decomposition: Svd, rank: number): Matrix {
  const r = Math.max(0, Math.min(rank, decomposition.rightVectors.length));
  if (r === 0) return zeros(m.length, m[0].length);
  const vr = transpose(decomposition.rightVectors.slice(0, r)); // cols x r
  return matmul(matmul(m, vr), transpose(vr));
}
