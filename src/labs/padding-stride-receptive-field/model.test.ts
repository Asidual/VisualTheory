import { describe, expect, it } from 'vitest';
import {
  GRID_GAP,
  LIMITS,
  MAX_CELL,
  STACK_INPUT,
  STACK_LIMITS,
  clampLayer,
  convSize,
  coverage1d,
  fieldCells,
  footprint,
  gridLayout,
  isPadding,
  isLeftover,
  middleCell,
  outputCell,
  receptiveField,
  rowCell,
  samePadding,
  stackSizes,
  type ConvConfig,
  type Layer,
} from './model';

const cfg = (n: number, k: number, p = 0, s = 1, d = 1): ConvConfig => ({ n, k, p, s, d });

/** Reference implementation: slide the window over the padded row and count the positions that fit. */
function bruteForceSize({ n, k, p, s, d }: ConvConfig): number {
  const padded = n + 2 * p;
  const span = d * (k - 1) + 1;
  let count = 0;
  for (let start = 0; start + span <= padded; start += s) count += 1;
  return count;
}

describe('convSize', () => {
  it('matches the pen-and-paper example: n=32, k=5, s=2, p=1 gives 15', () => {
    const size = convSize(cfg(32, 5, 1, 2));
    expect(size.numerator).toBe(29);
    expect(size.size).toBe(15);
    expect(size.leftover).toBe(1);
    // The unused cell is the last padded one, i.e. zero padding: no real pixel is lost.
    expect(size.lostReal).toBe(0);
    expect(size.status).toBe('ok');
  });

  it('agrees with a brute-force window count on the whole parameter grid', () => {
    for (let n = LIMITS.n.min; n <= LIMITS.n.max; n++)
      for (let k = LIMITS.k.min; k <= LIMITS.k.max; k++)
        for (let p = LIMITS.p.min; p <= LIMITS.p.max; p++)
          for (let s = LIMITS.s.min; s <= LIMITS.s.max; s++)
            for (let d = LIMITS.d.min; d <= LIMITS.d.max; d++) {
              const c = cfg(n, k, p, s, d);
              expect(convSize(c).size, JSON.stringify(c)).toBe(bruteForceSize(c));
            }
  });

  it('valid padding shrinks by k - 1 and same padding p = (k - 1)/2 keeps the size', () => {
    expect(convSize(cfg(6, 3, 0)).size).toBe(4);
    expect(convSize(cfg(6, 3, 1)).size).toBe(6);
    expect(convSize(cfg(6, 5, 2)).size).toBe(6);
    expect(convSize(cfg(28, 3, 0)).size).toBe(26);
  });

  it('same padding with dilation needs p = d(k - 1)/2', () => {
    expect(convSize(cfg(32, 3, 3, 1, 3)).size).toBe(32);
    expect(convSize(cfg(32, 3, 0, 1, 3)).size).toBe(26);
    expect(convSize(cfg(32, 3, 0, 1, 4)).size).toBe(24);
  });

  it('with same padding and stride s the size is ceil(n / s)', () => {
    for (let n = 3; n <= 40; n++)
      for (const s of [1, 2, 3, 4]) {
        const c = cfg(n, 3, 1, s);
        expect(convSize(c).size, `${n},${s}`).toBe(Math.ceil(n / s));
      }
  });

  it('reports an empty output when the effective kernel is larger than the padded input', () => {
    const empty = convSize(cfg(6, 7, 0));
    expect(empty.numerator).toBe(-1);
    expect(empty.raw).toBe(0);
    expect(empty.size).toBe(0);
    expect(empty.status).toBe('empty');
    // A raw value below zero is clamped for drawing but still reported as the formula gives it.
    const worse = convSize(cfg(3, 7, 0, 2));
    expect(worse.raw).toBeLessThan(0);
    expect(worse.size).toBe(0);
    expect(convSize(cfg(6, 7, 1)).size).toBe(2);
  });

  it('counts the cells the windows never reach (and how many are real pixels)', () => {
    const lost = convSize(cfg(8, 3, 0, 2));
    expect(lost.size).toBe(3);
    expect(lost.leftover).toBe(1);
    expect(lost.lostReal).toBe(1);
    expect(lost.status).toBe('lost');
    // With p = 1 the leftover cell is the last zero of the padding ring: nothing real is lost.
    const padded = convSize(cfg(8, 3, 1, 2));
    expect(padded.size).toBe(4);
    expect(padded.leftover).toBe(1);
    expect(padded.lostReal).toBe(0);
    expect(padded.status).toBe('ok');
  });

  it('never returns NaN or a negative size', () => {
    for (let n = LIMITS.n.min; n <= LIMITS.n.max; n++)
      for (let k = LIMITS.k.min; k <= LIMITS.k.max; k++)
        for (let s = LIMITS.s.min; s <= LIMITS.s.max; s++) {
          const r = convSize(cfg(n, k, 0, s, 3));
          for (const v of Object.values(r)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
          expect(r.size).toBeGreaterThanOrEqual(0);
        }
  });
});

describe('window geometry', () => {
  it('walks the output row-major and clamps the index', () => {
    expect(outputCell(3, 0)).toEqual([0, 0]);
    expect(outputCell(3, 4)).toEqual([1, 1]);
    expect(outputCell(3, 8)).toEqual([2, 2]);
    expect(outputCell(3, 99)).toEqual([2, 2]);
    expect(outputCell(0, 5)).toEqual([0, 0]);
  });

  it('places the k x k taps d cells apart, starting at row*s and col*s', () => {
    const taps = footprint(cfg(8, 3, 1, 2, 2), 1, 2);
    expect(taps).toHaveLength(9);
    expect(taps[0]).toEqual([2, 4]);
    expect(taps[1]).toEqual([2, 6]);
    expect(taps[3]).toEqual([4, 4]);
    expect(taps[8]).toEqual([6, 8]);
  });

  it('every tap of every window stays inside the padded grid', () => {
    for (const c of [cfg(6, 3, 1), cfg(8, 3, 0, 2), cfg(10, 3, 2, 3, 2), cfg(12, 7, 4, 4, 3), cfg(5, 5, 0, 1, 1)]) {
      const { size, padded } = convSize(c);
      for (let row = 0; row < size; row++)
        for (let col = 0; col < size; col++)
          for (const [r, q] of footprint(c, row, col)) {
            expect(r).toBeGreaterThanOrEqual(0);
            expect(q).toBeGreaterThanOrEqual(0);
            expect(r).toBeLessThan(padded);
            expect(q).toBeLessThan(padded);
          }
    }
  });

  it('marks the padding ring and the leftover trailing cells', () => {
    const c = cfg(8, 3, 0, 2);
    expect(isPadding(c, 0, 0)).toBe(false);
    expect(isPadding(cfg(6, 3, 1), 0, 3)).toBe(true);
    expect(isPadding(cfg(6, 3, 1), 1, 1)).toBe(false);
    expect(isPadding(cfg(6, 3, 1), 7, 7)).toBe(true);
    expect(isLeftover(c, 7, 2)).toBe(true);
    expect(isLeftover(c, 2, 7)).toBe(true);
    expect(isLeftover(c, 6, 6)).toBe(false);
    expect(isLeftover(cfg(6, 3, 1), 7, 7)).toBe(false);
  });

  it('the leftover cells start right after the extent of the last window', () => {
    for (const c of [cfg(8, 3, 0, 2), cfg(9, 4, 0, 3), cfg(10, 3, 1, 4), cfg(7, 3, 1, 2), cfg(8, 3, 1, 2)]) {
      const { size, padded, kEff, leftover } = convSize(c);
      const lastEnd = (size - 1) * c.s + kEff; // first padded index after the last window
      expect(padded - lastEnd, JSON.stringify(c)).toBe(leftover);
      for (let r = 0; r < padded; r++) expect(isLeftover(c, r, 0), `${JSON.stringify(c)}@${r}`).toBe(r >= lastEnd);
    }
  });
});

describe('coverage1d (why padding keeps border information)', () => {
  it('without padding the borders are seen less often', () => {
    expect(coverage1d(cfg(5, 3, 0))).toEqual([1, 2, 3, 2, 1]);
  });
  it('with same padding the first pixel is seen p + 1 times instead of once', () => {
    expect(coverage1d(cfg(5, 3, 1))).toEqual([2, 3, 3, 3, 2]);
    // In 2D the corner pixel is in (p + 1)^2 windows: 1 without padding, 4 with p = 1, 9 with p = 2.
    expect(coverage1d(cfg(5, 3, 1))[0] ** 2).toBe(4);
    expect(coverage1d(cfg(5, 3, 2))[0] ** 2).toBe(9);
  });
  it('with full padding p = k - 1 every pixel is seen k times', () => {
    expect(coverage1d(cfg(5, 3, 2))).toEqual([3, 3, 3, 3, 3]);
  });
});

describe('gridLayout', () => {
  it('fits two grids side by side on wide containers and stacks them on narrow ones', () => {
    const wide = gridLayout(416, 9, 7);
    expect(wide.sideBySide).toBe(true);
    expect(wide.cell * (9 + 7) + GRID_GAP).toBeLessThanOrEqual(416);
    const narrow = gridLayout(296, 20, 18);
    expect(narrow.sideBySide).toBe(false);
    expect(narrow.cell * 20).toBeLessThanOrEqual(296);
  });
  it('never exceeds the container, whatever the sizes', () => {
    for (let width = 150; width <= 900; width += 37)
      for (let padded = 3; padded <= 20; padded += 1)
        for (let out = 0; out <= padded; out += 1) {
          const layout = gridLayout(width, padded, out);
          const used = layout.sideBySide ? layout.cell * (padded + out) + GRID_GAP : layout.cell * padded;
          expect(used, `${width},${padded},${out}`).toBeLessThanOrEqual(width);
          expect(layout.cell).toBeGreaterThanOrEqual(1);
          expect(layout.cell).toBeLessThanOrEqual(MAX_CELL);
        }
  });
  it('keeps cells big enough to tap on a 360 px phone (about 296 px of container)', () => {
    expect(gridLayout(296, 20, 18).cell).toBeGreaterThanOrEqual(14);
    expect(gridLayout(296, 8, 6).cell).toBeGreaterThanOrEqual(16);
  });
  it('rowCell fits the row in the container', () => {
    for (let width = 150; width <= 800; width += 50) expect(rowCell(width, STACK_INPUT) * STACK_INPUT).toBeLessThanOrEqual(Math.max(width, 3 * STACK_INPUT));
  });
});

describe('receptive field', () => {
  const plain = (count: number): Layer[] => Array.from({ length: count }, () => ({ k: 3, s: 1, d: 1 }));

  it('without stride or dilation grows by k - 1 per layer: r = 1 + L(k - 1)', () => {
    for (let L = 1; L <= 6; L++) expect(receptiveField(plain(L)).r[L]).toBe(1 + 2 * L);
  });

  it('matches the worked examples of the lesson', () => {
    expect(receptiveField([{ k: 3, s: 1, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 2 }])).toEqual({ r: [1, 3, 5, 13], j: [1, 1, 2, 2] });
    expect(receptiveField([{ k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }]).r[3]).toBe(11);
    expect(receptiveField([{ k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 2, d: 1 }]).r[3]).toBe(7);
    expect(receptiveField([{ k: 5, s: 1, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }])).toEqual({ r: [1, 5, 7, 11], j: [1, 1, 2, 4] });
  });

  it('doubling dilations 1, 2, 4 give 2^(L+1) - 1', () => {
    const stack = [1, 2, 4, 8].map((d) => ({ k: 3, s: 1, d }));
    for (let L = 1; L <= 4; L++) expect(receptiveField(stack.slice(0, L)).r[L]).toBe(2 ** (L + 1) - 1);
  });

  it('the jump is the product of the strides', () => {
    const { j } = receptiveField([{ k: 3, s: 2, d: 1 }, { k: 3, s: 3, d: 1 }, { k: 1, s: 2, d: 1 }]);
    expect(j).toEqual([1, 2, 6, 12]);
  });

  it('is the span of the input cells that really reach an interior output cell', () => {
    const stacks: Layer[][] = [
      plain(3),
      [{ k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }],
      [{ k: 3, s: 1, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 2 }],
      [{ k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 4 }],
      [{ k: 5, s: 1, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }],
      [{ k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }],
    ];
    const big = 201; // large enough that the middle cell is never near the border
    for (const stack of stacks) {
      const sizes = stackSizes(big, stack);
      const pick = Math.floor(sizes[sizes.length - 1] / 2);
      const { sets, clipped } = fieldCells(big, stack, pick);
      expect(clipped).toBe(false);
      const input = sets[0];
      expect(input[input.length - 1] - input[0] + 1, JSON.stringify(stack)).toBe(receptiveField(stack).r[stack.length]);
    }
  });
});

describe('stackSizes', () => {
  it('uses same padding: stride 1 keeps the length, stride 2 halves it (rounding up)', () => {
    expect(stackSizes(25, [{ k: 3, s: 1, d: 1 }, { k: 5, s: 1, d: 2 }])).toEqual([25, 25, 25]);
    expect(stackSizes(25, [{ k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 1 }])).toEqual([25, 13, 7, 7]);
  });
  it('same padding is an integer for every allowed layer', () => {
    for (let k = STACK_LIMITS.k.min; k <= STACK_LIMITS.k.max; k += STACK_LIMITS.k.step)
      for (let d = STACK_LIMITS.d.min; d <= STACK_LIMITS.d.max; d++) expect(Number.isInteger(samePadding({ k, s: 1, d }))).toBe(true);
  });
  it('clampLayer forces odd kernels and the allowed ranges', () => {
    expect(clampLayer({ k: 4, s: 9, d: 0 })).toEqual({ k: 3, s: 3, d: 1 });
    expect(clampLayer({ k: 99, s: -1, d: 99 })).toEqual({ k: 7, s: 1, d: 4 });
  });
});

describe('fieldCells', () => {
  it('walks back through the layers and lists the contributing cells (dilations 1, 2, 4: no holes)', () => {
    const stack: Layer[] = [{ k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 4 }];
    const { sets, seen, holes, clipped } = fieldCells(STACK_INPUT, stack, 12);
    expect(clipped).toBe(false);
    expect(sets[3]).toEqual([12]);
    expect(sets[2]).toEqual([8, 12, 16]);
    expect(sets[1]).toEqual([6, 8, 10, 12, 14, 16, 18]);
    expect(seen).toBe(15);
    expect(holes).toBe(0);
    expect(sets[0][0]).toBe(5);
    expect(sets[0][14]).toBe(19);
  });

  it('three layers of dilation 2 see only 7 of their 13 input cells (gridding)', () => {
    const { seen, holes, sets } = fieldCells(STACK_INPUT, [{ k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }], 12);
    expect(receptiveField([{ k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }]).r[3]).toBe(13);
    expect(sets[0]).toEqual([6, 8, 10, 12, 14, 16, 18]);
    expect(seen).toBe(7);
    expect(holes).toBe(6);
  });

  it('a final layer with dilation 1 fills the holes: d = 2, 2, 1 gives 11 contiguous cells', () => {
    const { seen, holes, sets } = fieldCells(STACK_INPUT, [{ k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 2 }, { k: 3, s: 1, d: 1 }], 12);
    expect(sets[0]).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(seen).toBe(11);
    expect(holes).toBe(0);
  });

  it('a stride in the first layer makes the same three 3-tap layers see 11 cells instead of 7', () => {
    const plain = fieldCells(STACK_INPUT, [{ k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }], 12);
    expect(plain.seen).toBe(7);
    const strided = [{ k: 3, s: 2, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }];
    const sizes = stackSizes(STACK_INPUT, strided);
    expect(sizes).toEqual([25, 13, 13, 13]);
    const { seen, holes, sets } = fieldCells(STACK_INPUT, strided, 6);
    expect(sets[1]).toEqual([4, 5, 6, 7, 8]);
    expect(sets[0]).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(seen).toBe(11);
    expect(holes).toBe(0);
  });

  it('flags a field cut by the border', () => {
    const { clipped, seen } = fieldCells(STACK_INPUT, [{ k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }, { k: 3, s: 1, d: 1 }], 0);
    expect(clipped).toBe(true);
    expect(seen).toBeLessThan(7);
  });

  it('clamps a pick that is out of range', () => {
    const stack: Layer[] = [{ k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }];
    const sizes = stackSizes(STACK_INPUT, stack);
    expect(fieldCells(STACK_INPUT, stack, 999).sets[2]).toEqual([sizes[2] - 1]);
    expect(fieldCells(STACK_INPUT, stack, -4).sets[2]).toEqual([0]);
  });

  it('the middle cell of the last row is a valid pick', () => {
    const stack: Layer[] = [{ k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }, { k: 3, s: 2, d: 1 }];
    const sizes = stackSizes(STACK_INPUT, stack);
    expect(middleCell(STACK_INPUT, stack)).toBe(Math.floor(sizes[3] / 2));
  });

  it('uniform 3-tap kernels weight the input like (1+x+x^2)^3: 1 3 6 7 6 3 1 (lesson deep-dive)', () => {
    let w = [1];
    for (let i = 0; i < 3; i++) {
      const next = new Array<number>(w.length + 2).fill(0);
      w.forEach((v, a) => [1, 1, 1].forEach((u, b) => (next[a + b] += v * u)));
      w = next;
    }
    expect(w).toEqual([1, 3, 6, 7, 6, 3, 1]);
    expect(w.reduce((a, b) => a + b, 0)).toBe(27);
  });
});
