import { describe, expect, it } from 'vitest';
import {
  forward,
  forwardBatch,
  formatShape,
  inactiveCount,
  layerParamCount,
  layerShapes,
  matMul,
  matVec,
  networks,
  neuronBreakdown,
  paramCount,
  relu,
  softmax,
  transpose,
  type Network,
  type NetworkId,
} from './model';

const ids: NetworkId[] = ['xor', 'classifier', 'deep'];

describe('matrix helpers', () => {
  it('multiplies matrices with the right shapes', () => {
    const a = [
      [1, 2, 3],
      [4, 5, 6],
    ];
    const b = [
      [1, 0],
      [0, 1],
      [2, 2],
    ];
    expect(matMul(a, b)).toEqual([
      [7, 8],
      [16, 17],
    ]);
  });

  it('refuses incompatible shapes', () => {
    expect(() => matMul([[1, 2]], [[1, 2]])).toThrow(/Shape mismatch/);
  });

  it('matVec is a product with a column', () => {
    expect(matVec([[1, -1], [2, 0]], [3, 4])).toEqual([-1, 6]);
  });

  it('transposes', () => {
    expect(transpose([[1, 2, 3], [4, 5, 6]])).toEqual([[1, 4], [2, 5], [3, 6]]);
  });

  it('relu and softmax basics', () => {
    expect(relu(-2)).toBe(0);
    expect(relu(0)).toBe(0);
    expect(relu(1.5)).toBe(1.5);
    expect(softmax([0, 0, 0])).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(softmax([1000, 1000])).toEqual([0.5, 0.5]);
  });
});

describe('networks are well formed', () => {
  for (const id of ids) {
    it(`${id}: weight and bias shapes follow the layer sizes`, () => {
      const net = networks[id];
      expect(net.weights).toHaveLength(net.sizes.length - 1);
      expect(net.biases).toHaveLength(net.sizes.length - 1);
      for (let l = 1; l < net.sizes.length; l++) {
        expect(net.weights[l - 1]).toHaveLength(net.sizes[l]);
        for (const row of net.weights[l - 1]) expect(row).toHaveLength(net.sizes[l - 1]);
        expect(net.biases[l - 1]).toHaveLength(net.sizes[l]);
      }
    });
  }

  it('the deep network is deterministic (same weights at every build)', () => {
    expect(networks.deep.weights[0][0]).toEqual([-0.3, 0.1, 0.4, 0.6]);
    expect(networks.deep.biases[0]).toEqual([0.5, 0.4, 0, 0.1, 0.4]);
  });
});

describe('forward pass', () => {
  it('computes XOR exactly with the hand-made network', () => {
    const table: [number[], number][] = [
      [[0, 0], 0],
      [[0, 1], 1],
      [[1, 0], 1],
      [[1, 1], 0],
    ];
    for (const [x, y] of table) expect(forward(networks.xor, x).output).toEqual([y]);
  });

  it('XOR hidden activations for (1, 1) are (2, 1), as in the lesson', () => {
    const f = forward(networks.xor, [1, 1]);
    expect(f.layers[0].z).toEqual([2, 1]);
    expect(f.layers[0].a).toEqual([2, 1]);
  });

  it('keeps pre-activation and activation of every layer', () => {
    const f = forward(networks.classifier, [1, 0, 0]);
    expect(f.layers).toHaveLength(2);
    expect(f.layers[0].z).toEqual([1, 0, -0.7, 0]);
    expect(f.layers[0].a).toEqual([1, 0, 0, 0]);
    expect(f.layers[1].z).toEqual([2, -1]);
    expect(f.output[0]).toBeCloseTo(0.9525741268, 9);
    expect(f.output[1]).toBeCloseTo(0.0474258732, 9);
  });

  it('softmax outputs sum to 1 and are positive, for several inputs', () => {
    for (const id of ['classifier', 'deep'] as const) {
      const n = networks[id].sizes[0];
      for (const x of [Array(n).fill(0), Array(n).fill(1), Array(n).fill(-1), Array.from({ length: n }, (_, i) => (i % 2 ? 0.7 : -0.3))]) {
        const out = forward(networks[id], x).output;
        expect(out.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
        for (const p of out) expect(p).toBeGreaterThan(0);
      }
    }
  });

  it('is symmetric in x₁ and x₃ for the classifier (swapping them swaps the classes)', () => {
    const a = forward(networks.classifier, [0.9, 0.3, 0.1]).output;
    const b = forward(networks.classifier, [0.1, 0.3, 0.9]).output;
    expect(a[0]).toBeCloseTo(b[1], 12);
    expect(a[1]).toBeCloseTo(b[0], 12);
  });

  it('rejects an input of the wrong size', () => {
    expect(() => forward(networks.xor, [1, 2, 3])).toThrow(/Expected 2 inputs/);
  });

  it('counts the switched-off ReLUs', () => {
    expect(inactiveCount(forward(networks.classifier, [1, 0, 0]), 1)).toBe(3);
    expect(inactiveCount(forward(networks.deep, [1, 0, 0, 0]), 1)).toBe(2);
    expect(inactiveCount(forward(networks.xor, [1, 1]), 1)).toBe(0);
  });

  it('works with a tanh hidden layer', () => {
    const net: Network = { ...networks.xor, hidden: 'tanh' };
    const f = forward(net, [1, 1]);
    expect(f.layers[0].a[0]).toBeCloseTo(Math.tanh(2), 12);
    expect(f.layers[0].a[1]).toBeCloseTo(Math.tanh(1), 12);
  });
});

describe('batch forward pass = column-wise single passes', () => {
  for (const id of ids) {
    it(`${id}: a matrix of B examples gives the same outputs as B separate passes`, () => {
      const net = networks[id];
      const n = net.sizes[0];
      const examples = [0, 1, 2, 3, 4].map((s) => Array.from({ length: n }, (_, i) => Math.sin(1 + s * 2 + i)));
      const columns = transpose(examples); // n × B
      const out = forwardBatch(net, columns); // n_L × B
      expect(out).toHaveLength(net.sizes[net.sizes.length - 1]);
      expect(out[0]).toHaveLength(examples.length);
      examples.forEach((x, b) => {
        const single = forward(net, x).output;
        single.forEach((v, row) => expect(out[row][b]).toBeCloseTo(v, 12));
      });
    });
  }
});

describe('parameter counts and shapes', () => {
  it('counts n_l·n_{l−1} + n_l per layer', () => {
    expect(layerParamCount([784, 128, 10], 1)).toBe(100480);
    expect(layerParamCount([784, 128, 10], 2)).toBe(1290);
    expect(paramCount([784, 128, 10])).toBe(101770);
  });

  it('counts the parameters of the three networks', () => {
    expect(paramCount(networks.xor.sizes)).toBe(9);
    expect(paramCount(networks.classifier.sizes)).toBe(4 * 3 + 4 + 2 * 4 + 2);
    expect(paramCount(networks.deep.sizes)).toBe(64);
  });

  it('matches the number of numbers stored in the weights and biases', () => {
    for (const id of ids) {
      const net = networks[id];
      const stored = net.weights.flat(2).length + net.biases.flat().length;
      expect(stored).toBe(paramCount(net.sizes));
    }
  });

  it('gives W: n_l × n_{l−1}, A: n_{l−1} × B, Z: n_l × B', () => {
    const s = layerShapes([4, 5, 4, 3], 2, 8);
    expect(s.W).toEqual([4, 5]);
    expect(s.A).toEqual([5, 8]);
    expect(s.b).toEqual([4, 1]);
    expect(s.Z).toEqual([4, 8]);
    expect(formatShape(s.Z)).toBe('4×8');
  });

  it('the shapes compose: the number of columns of W equals the number of rows of A, and the result is rows(W) × cols(A)', () => {
    for (const id of ids) {
      const { sizes } = networks[id];
      for (let l = 1; l < sizes.length; l++) {
        const s = layerShapes(sizes, l, 5);
        expect(s.W[1]).toBe(s.A[0]);
        expect(s.Z).toEqual([s.W[0], s.A[1]]);
      }
    }
  });
});

describe('neuron breakdown', () => {
  it('lists the products w·a, the bias, z and the activation of one neuron', () => {
    const f = forward(networks.xor, [1, 1]);
    const b = neuronBreakdown(networks.xor, f, 1, 1);
    expect(b.terms).toEqual([
      { weight: 1, input: 1, product: 1 },
      { weight: 1, input: 1, product: 1 },
    ]);
    expect(b.bias).toBe(-1);
    expect(b.z).toBe(1);
    expect(b.a).toBe(1);
  });

  it('for every neuron, sum of products + bias equals z', () => {
    for (const id of ids) {
      const net = networks[id];
      const n = net.sizes[0];
      const f = forward(net, Array.from({ length: n }, (_, i) => 0.3 * (i + 1) - 0.4));
      for (let l = 1; l < net.sizes.length; l++) {
        for (let j = 0; j < net.sizes[l]; j++) {
          const b = neuronBreakdown(net, f, l, j);
          expect(b.terms.reduce((s, t) => s + t.product, 0) + b.bias).toBeCloseTo(b.z, 12);
        }
      }
    }
  });
});
