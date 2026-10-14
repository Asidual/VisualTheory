import { describe, expect, it } from 'vitest';
import { PATTERNS, SENTENCES, TOY, buildInput, getSentence, headPatterns, runToy, sentenceText, tokenLabels } from './data';
import {
  argmax,
  concatColumns,
  favorites,
  formatInt,
  formatWeight,
  isValidSplit,
  matMul,
  multiHeadAttention,
  shapeSummary,
  sliceColumns,
  softmaxRows,
  transpose,
} from './model';

const close = (a: number, b: number, tol = 1e-3) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe('matrix helpers', () => {
  it('multiplies, transposes, slices and concatenates', () => {
    expect(
      matMul(
        [
          [1, 2],
          [3, 4],
        ],
        [
          [0, 1],
          [1, 0],
        ],
      ),
    ).toEqual([
      [2, 1],
      [4, 3],
    ]);
    expect(
      transpose([
        [1, 2, 3],
        [4, 5, 6],
      ]),
    ).toEqual([
      [1, 4],
      [2, 5],
      [3, 6],
    ]);
    expect(sliceColumns([[1, 2, 3, 4]], 1, 3)).toEqual([[2, 3]]);
    expect(concatColumns([[[1], [2]], [[3, 4], [5, 6]]])).toEqual([
      [1, 3, 4],
      [2, 5, 6],
    ]);
  });
  it('softmax of every row is positive, sums to 1 and survives huge scores', () => {
    const out = softmaxRows([[1000, 0], [0, 0, 0], [-1000, -1001]]);
    out.forEach((row) => {
      row.forEach((x) => expect(Number.isFinite(x) && x >= 0).toBe(true));
      close(
        row.reduce((a, b) => a + b, 0),
        1,
        1e-9,
      );
    });
    expect(out[0][0]).toBe(1);
    close(out[2][0], 0.7311, 1e-3);
  });
});

describe('multiHeadAttention', () => {
  const X = buildInput(getSentence(0));

  it('has the shapes of the lesson for h = 1, 2, 4 (n = 9, model dimension 8)', () => {
    for (const h of [1, 2, 4]) {
      const r = runToy(0, h);
      const dK = 8 / h;
      expect(r.dK).toBe(dK);
      expect(r.Q).toHaveLength(h);
      r.Q.forEach((q) => expect([q.length, q[0].length]).toEqual([9, dK]));
      r.weights.forEach((a) => expect([a.length, a[0].length]).toEqual([9, 9]));
      r.heads.forEach((head) => expect([head.length, head[0].length]).toEqual([9, dK]));
      expect([r.concat.length, r.concat[0].length]).toEqual([9, 8]);
      expect([r.output.length, r.output[0].length]).toEqual([9, 8]);
    }
  });

  it('every row of every attention matrix sums to 1', () => {
    for (const h of [1, 2, 4]) {
      for (const a of runToy(1, h).weights)
        a.forEach((row) =>
          close(
            row.reduce((x, y) => x + y, 0),
            1,
            1e-9,
          ),
        );
    }
  });

  it('output = Concat(heads) W_O, and the concat is the heads side by side', () => {
    const r = runToy(0, 4);
    expect(r.concat).toEqual(concatColumns(r.heads));
    const expected = matMul(r.concat, TOY.WO);
    r.output.forEach((row, i) => row.forEach((x, c) => close(x, expected[i][c], 1e-12)));
    // W_O mixes the heads: without it (identity) the output would be different
    expect(Math.abs(r.output[2][0] - r.concat[2][0])).toBeGreaterThan(1e-3);
  });

  it('head t uses columns t*d_k .. (t+1)*d_k of the big projections (the reshape view)', () => {
    const r = runToy(0, 4);
    const Q = matMul(X, TOY.WQ);
    const K = matMul(X, TOY.WK);
    for (let t = 0; t < 4; t++) {
      const q = sliceColumns(Q, 2 * t, 2 * t + 2);
      const k = sliceColumns(K, 2 * t, 2 * t + 2);
      const scores = matMul(q, transpose(k)).map((row) => row.map((x) => x / Math.sqrt(2)));
      const weights = softmaxRows(scores);
      weights.forEach((row, i) => row.forEach((w, j) => close(w, r.weights[t][i][j], 1e-12)));
    }
  });

  it('matches an independent NumPy computation (first sentence, token 3)', () => {
    const h4 = runToy(0, 4);
    const expected = [
      [0.0833, 0.8333, 0.0833, 0.0002, 0, 0, 0, 0, 0],
      [0, 0.0199, 0.48, 0, 0.0199, 0, 0, 0, 0.48],
      [0.8969, 0.0129, 0.0129, 0.0129, 0.0129, 0.0129, 0.0129, 0.0129, 0.0129],
      [0.1126, 0.1096, 0.1158, 0.1098, 0.1066, 0.114, 0.1064, 0.114, 0.1112],
    ];
    expected.forEach((row, t) => row.forEach((w, j) => close(h4.weights[t][2][j], w, 2e-4)));
    const expectedOut = [0.6801, 0.4285, -0.2256, 0.7809, 0.6195, 0.9697, 0.239, 0.282];
    expectedOut.forEach((x, c) => close(h4.output[2][c], x, 2e-4));
    const h1 = runToy(0, 1);
    [0.041, 0.3695, 0.5892].forEach((w, j) => close(h1.weights[0][2][j], w, 2e-4));
    [0.5452, 0.6271, 0.0696, 0.8079, 0.019, 0.9661, 0.1946, 0.4092].forEach((x, c) => close(h1.output[2][c], x, 2e-4));
    const h2 = runToy(0, 2);
    [0.0008, 0.3493, 0.65].forEach((w, j) => close(h2.weights[0][2][j], w, 2e-4));
    close(h2.weights[1][2][0], 0.7173, 2e-4);
  });

  it('rejects a head count that does not divide the model dimension', () => {
    expect(() => multiHeadAttention(X, TOY.WQ, TOY.WK, TOY.WV, TOY.WO, 3)).toThrow();
    expect(() => multiHeadAttention(X, TOY.WQ, TOY.WK, TOY.WV, TOY.WO, 0)).toThrow();
  });

  it('does not mutate its inputs', () => {
    const before = JSON.stringify([X, TOY]);
    runToy(0, 4);
    expect(JSON.stringify([X, TOY])).toBe(before);
  });
});

describe('the four hand-made patterns', () => {
  it('previous token: with h = 4 head 1 puts about 0.83 on token i - 1 in every sentence', () => {
    for (const s of SENTENCES) {
      const a = runToy(s.id, 4).weights[0];
      for (let i = 1; i < s.tokens.length; i++) {
        expect(argmax(a[i])).toBe(i - 1);
        expect(a[i][i - 1]).toBeGreaterThan(0.8);
        expect(a[i][i - 1]).toBeLessThan(0.92);
      }
      expect(a[0][0]).toBeGreaterThan(0.99); // nothing to the left: the first token looks at itself
    }
  });
  it('same word: head 2 puts its weight on the tokens that are the same word', () => {
    for (const s of SENTENCES) {
      const a = runToy(s.id, 4).weights[1];
      s.words.forEach((word, i) => {
        const same = s.words.map((w, j) => (w === word ? j : -1)).filter((j) => j >= 0);
        const mass = same.reduce((sum, j) => sum + a[i][j], 0);
        expect(mass).toBeGreaterThan(0.8);
      });
    }
  });
  it('first token / punctuation: every row of head 3 is the same and sits on the sink tokens', () => {
    for (const s of SENTENCES) {
      const a = runToy(s.id, 4).weights[2];
      const sinks = s.sink.map((v, j) => (v ? j : -1)).filter((j) => j >= 0);
      a.forEach((row) => {
        expect(sinks.reduce((sum, j) => sum + row[j], 0)).toBeGreaterThan(0.85);
        row.forEach((w, j) => close(w, a[0][j], 1e-9));
      });
    }
  });
  it('diffuse: head 4 has every weight between 0.08 and 0.17', () => {
    for (const s of SENTENCES) {
      for (const row of runToy(s.id, 4).weights[3]) {
        expect(Math.max(...row)).toBeLessThan(0.17);
        expect(Math.min(...row)).toBeGreaterThan(0.08);
      }
    }
  });
  it('a single head sums the scores of the patterns, so the relations compete', () => {
    // second sentence, word "dog": H1 gives 0.83 to "the", one head gives it 0.01
    expect(runToy(1, 4).weights[0][5][4]).toBeGreaterThan(0.8);
    expect(runToy(1, 1).weights[0][5][4]).toBeLessThan(0.02);
  });
  it('headPatterns lists the four patterns in blocks of 4/h', () => {
    expect(headPatterns(4)).toEqual(PATTERNS.map((p) => [p]));
    expect(headPatterns(2)).toEqual([
      ['previous', 'same'],
      ['first', 'diffuse'],
    ]);
    expect(headPatterns(1)).toEqual([[...PATTERNS]]);
  });
});

describe('sentences', () => {
  it('have 6 to 9 tokens, the same count in both languages, and consistent word/sink arrays', () => {
    for (const s of SENTENCES) {
      expect(s.tokens.length).toBeGreaterThanOrEqual(6);
      expect(s.tokens.length).toBeLessThanOrEqual(9);
      expect(s.words).toHaveLength(s.tokens.length);
      expect(s.sink).toHaveLength(s.tokens.length);
      expect(s.sink[0]).toBe(1);
      // the same word id means the same written word in each language
      for (const lang of ['it', 'en'] as const) {
        s.words.forEach((w, i) =>
          s.words.forEach((v, j) => {
            if (w === v) expect(s.tokens[i][lang]).toBe(s.tokens[j][lang]);
          }),
        );
      }
    }
  });
  it('writes punctuation attached and numbers repeated words', () => {
    expect(sentenceText(getSentence(1), 'en')).toBe('the cat sleeps, the dog sleeps.');
    expect(tokenLabels(getSentence(0), 'en')).toEqual(['the₁', 'cat', 'drinks₁', 'the₂', 'milk', 'and', 'the₃', 'dog', 'drinks₂']);
    expect(tokenLabels(getSentence(0), 'it')[0]).toBe('il₁');
  });
});

describe('shapes and costs', () => {
  it('n = 10, d_model = 512, h = 8 (the pen-and-paper example)', () => {
    const s = shapeSummary(10, 512, 8);
    expect([s.dK, s.dV]).toEqual([64, 64]);
    expect(s.params.wq).toBe(512 * 512);
    expect(s.params.weightsOnly).toBe(4 * 512 * 512);
    expect(s.params.biases).toBe(4 * 512);
    expect(s.params.total).toBe(1050624);
    expect(s.weightsStored).toBe(8 * 100);
    expect(s.scoreMacs).toBe(10 * 10 * 512);
  });
  it('the parameter count and the score multiply-adds do not depend on h; d_k and the stored weights do', () => {
    const base = shapeSummary(9, 512, 1);
    let previousDk = Infinity;
    for (const h of [1, 2, 4, 8, 16]) {
      const s = shapeSummary(9, 512, h);
      expect(s.params.total).toBe(base.params.total);
      expect(s.scoreMacs).toBe(base.scoreMacs);
      expect(s.dK).toBe(512 / h);
      expect(s.dK).toBeLessThan(previousDk);
      expect(s.weightsStored).toBe(h * 81);
      previousDk = s.dK;
    }
  });
  it('the toy model has 4 * 8^2 + 4 * 8 = 288 parameters with biases', () => {
    expect(shapeSummary(9, 8, 4).params.total).toBe(288);
  });
  it('valid splits only', () => {
    expect(isValidSplit(512, 8)).toBe(true);
    expect(isValidSplit(8, 16)).toBe(false);
    expect(isValidSplit(512, 3)).toBe(false);
    expect(() => shapeSummary(9, 8, 16)).toThrow();
  });
  it('formats integers and weights', () => {
    expect(formatInt(1050624)).toBe('1 050 624');
    expect(formatInt(648)).toBe('648');
    expect(formatWeight(0.8333)).toBe('.83');
    expect(formatWeight(0.999)).toBe('1');
    expect(formatWeight(0.001)).toBe('0');
    expect(formatWeight(0.0123)).toBe('.01');
  });
  it('favorites returns the keys above a threshold, largest first', () => {
    expect(favorites([0.04, 0.37, 0.59], 0.2)).toEqual([2, 1]);
    expect(favorites([0.11, 0.11, 0.11], 0.2)).toEqual([]);
  });
});
