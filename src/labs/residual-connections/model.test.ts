import { describe, expect, it } from 'vitest';
import {
  BATCH,
  BETA_RANGE,
  DEPTH_RANGE,
  WIDTH,
  activations,
  chainProducts,
  classifyRegime,
  clampDepth,
  compute,
  computeNet,
  dphi,
  initStd,
  phi,
  type Activation,
  type Params,
} from './model';

const base: Params = { depth: 6, activation: 'tanh', beta: 0.7 };

describe('the plain network is the one of lesson 2.8', () => {
  it('reproduces its numbers for 20 sigmoid layers: r ≈ 1.4e-12, r_δ ≈ 1.42e-12, ρ̂ ≈ 0.235', () => {
    const { plain } = compute({ depth: 20, activation: 'sigmoid', beta: 1 });
    expect(plain.ratio / 1.4e-12).toBeGreaterThan(0.97);
    expect(plain.ratio / 1.4e-12).toBeLessThan(1.03);
    expect(plain.deltaRatio / 1.42e-12).toBeGreaterThan(0.97);
    expect(plain.deltaRatio / 1.42e-12).toBeLessThan(1.03);
    expect(plain.rhoPredicted).toBeCloseTo(0.235, 2);
  });

  it('gives r ≈ 2.7e-3 at 5 sigmoid layers and r ≈ 0.95 at 3 tanh layers', () => {
    expect(compute({ depth: 5, activation: 'sigmoid', beta: 1 }).plain.ratio).toBeCloseTo(2.71e-3, 5);
    expect(compute({ depth: 3, activation: 'tanh', beta: 1 }).plain.ratio).toBeCloseTo(0.953, 2);
  });
});

describe('backpropagation against finite differences', () => {
  const eps = 1e-6; // small enough not to cross a ReLU kink
  const cases: { name: string; params: Params; residual: boolean; layer: number }[] = [];
  for (const residual of [false, true]) {
    for (const activation of activations) {
      // The stem (1), a block in the middle (3) and the head (6).
      for (const layer of [1, 3, 6]) cases.push({ name: `${residual ? 'residual' : 'plain'} ${activation} layer ${layer}`, params: { ...base, activation }, residual, layer });
    }
  }

  it.each(cases)('$name', ({ params, residual, layer }) => {
    const net = computeNet(params, residual);
    for (const [row, col] of [
      [0, 0],
      [5, 11],
      [WIDTH - 1, 3],
    ]) {
      const up = computeNet(params, residual, { layer, row, col, delta: eps }).loss;
      const down = computeNet(params, residual, { layer, row, col, delta: -eps }).loss;
      const numeric = (up - down) / (2 * eps);
      const analytic = net.gradients[layer - 1][row * WIDTH + col];
      expect(Math.abs(numeric - analytic), `∂ℒ/∂W[${row},${col}]`).toBeLessThan(1e-6 * (1 + Math.abs(analytic)));
    }
  });

  it('reports norms that match the stored gradients', () => {
    const net = computeNet(base, true);
    net.gradients.forEach((g, i) => expect(net.norms[i]).toBeCloseTo(Math.sqrt(g.reduce((s, v) => s + v * v, 0)), 9));
    expect(net.total).toBeCloseTo(Math.sqrt(net.norms.reduce((s, n) => s + n * n, 0)), 9);
  });
});

describe('skip connections', () => {
  it('keep the gradient alive in the deep sigmoid network where the plain one loses 12 decades', () => {
    const { plain, residual } = compute({ depth: 20, activation: 'sigmoid', beta: 1 });
    expect(plain.ratio).toBeLessThan(1e-10);
    expect(plain.regime).toBe('vanishing');
    expect(residual.ratio).toBeGreaterThan(0.1);
    expect(residual.ratio).toBeLessThan(0.3);
    expect(residual.regime).toBe('balanced');
  });

  it('do not get worse with depth: 50 layers give nearly the same r as 20', () => {
    const r20 = compute({ depth: 20, activation: 'sigmoid', beta: 1 }).residual.ratio;
    const r50 = compute({ depth: 50, activation: 'sigmoid', beta: 1 }).residual.ratio;
    expect(r50 / r20).toBeGreaterThan(0.5);
    expect(r50 / r20).toBeLessThan(2);
  });

  it('coincide with the plain network when there is no block (L = 2)', () => {
    const { plain, residual, blocks } = compute({ depth: 2, activation: 'tanh', beta: 1 });
    expect(blocks).toBe(0);
    expect(residual.norms).toEqual(plain.norms);
    expect(residual.loss).toBe(plain.loss);
  });

  it('can explode when the branch is too strong, and β tames it (ReLU, 20 layers)', () => {
    const strong = compute({ depth: 20, activation: 'relu', beta: 1 });
    expect(strong.plain.regime).toBe('balanced');
    expect(strong.residual.regime).toBe('exploding');
    expect(strong.residual.deltaRatio).toBeGreaterThan(1e3);
    expect(strong.residual.total).toBeGreaterThan(1e7);
    const tamed = compute({ depth: 20, activation: 'relu', beta: 0.3 });
    expect(tamed.residual.regime).toBe('balanced');
    expect(tamed.residual.total).toBeLessThan(1000);
  });

  it('a smaller β shrinks the total gradient of the residual network (ReLU)', () => {
    const totals = [2, 1, 0.3, 0.1].map((beta) => compute({ depth: 20, activation: 'relu', beta }).residual.total);
    for (let i = 1; i < totals.length; i++) expect(totals[i]).toBeLessThan(totals[i - 1]);
  });

  it('leave the plain network unaffected by β', () => {
    const a = compute({ depth: 12, activation: 'tanh', beta: 0.1 }).plain;
    const b = compute({ depth: 12, activation: 'tanh', beta: 2 }).plain;
    expect(a.norms).toEqual(b.norms);
  });
});

describe('the per-layer factor of the lesson', () => {
  const configs: Params[] = [
    { depth: 20, activation: 'sigmoid', beta: 1 },
    { depth: 14, activation: 'tanh', beta: 0.3 },
    { depth: 14, activation: 'tanh', beta: 1 },
    { depth: 20, activation: 'relu', beta: 0.3 },
    { depth: 20, activation: 'relu', beta: 1 },
    { depth: 50, activation: 'sigmoid', beta: 1 },
  ];
  it.each(configs)('predicted and measured ρ agree within 20% ($activation, L = $depth, β = $beta)', (params) => {
    const { plain, residual } = compute(params);
    for (const net of [plain, residual]) {
      expect(net.rhoPredicted / net.rhoMeasured).toBeGreaterThan(0.8);
      expect(net.rhoPredicted / net.rhoMeasured).toBeLessThan(1.25);
    }
  });
});

describe('robustness', () => {
  it('stays finite and non-negative for every activation, at the extremes of depth and β', () => {
    for (const activation of activations as readonly Activation[]) {
      for (const depth of [DEPTH_RANGE.min, DEPTH_RANGE.max]) {
        for (const beta of [BETA_RANGE.min, BETA_RANGE.max]) {
          const { plain, residual } = compute({ depth, activation, beta });
          for (const net of [plain, residual]) {
            const numbers = [net.loss, net.total, net.ratio, net.deltaRatio, net.rhoMeasured, net.rhoPredicted, ...net.norms, ...net.deltaNorms];
            for (const v of numbers) {
              expect(Number.isFinite(v), `${activation} L=${depth} β=${beta}`).toBe(true);
              expect(v).toBeGreaterThanOrEqual(0);
            }
          }
        }
      }
    }
  });

  it('clamps the depth and rounds it to an integer', () => {
    expect(clampDepth(0)).toBe(DEPTH_RANGE.min);
    expect(clampDepth(999)).toBe(DEPTH_RANGE.max);
    expect(clampDepth(7.6)).toBe(8);
    expect(compute({ depth: 3.4, activation: 'tanh', beta: 1 }).plain.norms.length).toBe(3);
  });

  it('is deterministic', () => {
    expect(compute({ depth: 9, activation: 'relu', beta: 0.5 })).toEqual(compute({ depth: 9, activation: 'relu', beta: 0.5 }));
  });

  it('uses the batch and the width of lesson 2.8', () => {
    expect([BATCH, WIDTH]).toEqual([16, 24]);
    expect(initStd('relu')).toBeCloseTo(Math.sqrt(2 / 24), 12);
    expect(initStd('sigmoid')).toBeCloseTo(Math.sqrt(1 / 24), 12);
  });

  it('classifies the regimes by either ratio', () => {
    expect(classifyRegime(1, 1)).toBe('balanced');
    expect(classifyRegime(1, 1e-3)).toBe('vanishing');
    expect(classifyRegime(1e-3, 1)).toBe('vanishing');
    expect(classifyRegime(1, 1e3)).toBe('exploding');
    expect(classifyRegime(1e3, 1)).toBe('exploding');
  });

  it('has activations whose derivative matches a finite difference', () => {
    for (const a of activations) {
      for (const z of [-2.3, -0.4, 0.6, 1.9]) {
        const numeric = (phi(a, z + 1e-6) - phi(a, z - 1e-6)) / 2e-6;
        expect(dphi(a, z)).toBeCloseTo(numeric, 5);
      }
    }
  });
});

describe('the products of the lesson (one neuron per layer)', () => {
  it('multiplies f′ for the plain chain and 1 + f′ for the residual one', () => {
    const { plain, residual } = chainProducts([0.5, 0.5, 0.5, 0.5]);
    expect(plain).toBeCloseTo(0.0625, 12);
    expect(residual).toBeCloseTo(1.5 ** 4, 12);
  });

  it('keeps the residual product near 1 when every f′ is small: (1 + 0.05)^10', () => {
    const { plain, residual } = chainProducts(Array.from({ length: 10 }, () => 0.05));
    expect(plain).toBeLessThan(1e-12);
    expect(residual).toBeCloseTo(1.05 ** 10, 12);
  });
});
