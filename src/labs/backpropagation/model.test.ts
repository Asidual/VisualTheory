import { describe, expect, it } from 'vitest';
import {
  backward,
  backwardTex,
  consumers,
  finiteDifference,
  forward,
  forwardTex,
  gradientStep,
  gradsAfter,
  graphs,
  isDiverged,
  leaves,
  linearGraph,
  localDerivativeTex,
  localDerivatives,
  lossOf,
  neuronGraph,
  nodeOf,
  opNodes,
  phaseAt,
  plainName,
  sharedGraph,
  texName,
  timeline,
  validateGraph,
  type Graph,
  type Values,
} from './model';

const fmt = (v: number) => String(Math.round(v * 1000) / 1000);

const linearBase: Values = { w: 2, x: 3, b: 1, y: 10 };
const neuronBase: Values = { w: 0.5, x: 2, b: -0.5, y: -1 };
const sharedBase: Values = { w: 0.5, x1: 1, x2: 2, b: -0.5, y: 0 };

/** Small deterministic generator, so the random checks are reproducible. */
function lcg(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('graph structure', () => {
  it('every graph is well formed: topological order, arity, output last', () => {
    for (const graph of Object.values(graphs)) expect(() => validateGraph(graph)).not.toThrow();
  });

  it('validateGraph rejects forward references, wrong arity and unknown outputs', () => {
    const base = linearGraph.nodes;
    expect(() => validateGraph({ ...linearGraph, nodes: [base[2], ...base.filter((n) => n.id !== 'm')] })).toThrow(/before it is defined/);
    expect(() => validateGraph({ ...linearGraph, nodes: base.map((n) => (n.id === 'L' ? { ...n, inputs: ['e', 'e'] } : n)) })).toThrow(/needs 1 inputs/);
    expect(() => validateGraph({ ...linearGraph, output: 'nope' })).toThrow(/Unknown output/);
  });

  it('draws left to right, with no two nodes on top of each other', () => {
    for (const graph of Object.values(graphs)) {
      for (const node of graph.nodes) {
        for (const input of node.inputs) expect(nodeOf(graph, input).col, `${graph.id}: ${input} -> ${node.id}`).toBeLessThan(node.col);
      }
      for (const a of graph.nodes) {
        for (const b of graph.nodes) {
          if (a.id < b.id && a.col === b.col) expect(Math.abs(a.row - b.row), `${graph.id}: ${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(0.9);
        }
      }
    }
  });

  it('the shared weight has two consumers, every other node at most one', () => {
    expect(consumers(sharedGraph, 'w').map((n) => n.id)).toEqual(['m1', 'm2']);
    for (const graph of Object.values(graphs)) {
      for (const node of graph.nodes) {
        if (!(graph === sharedGraph && node.id === 'w')) expect(consumers(graph, node.id).length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('lists leaves and op nodes', () => {
    expect(leaves(linearGraph).map((n) => n.id)).toEqual(['w', 'x', 'b', 'y']);
    expect(opNodes(linearGraph).map((n) => n.id)).toEqual(['m', 'p', 'e', 'L']);
    expect(leaves(sharedGraph).filter((n) => n.param).map((n) => n.id)).toEqual(['w', 'b']);
  });
});

describe('forward pass', () => {
  it('linear graph: L = (w x + b - y)^2 at (2, 3, 1, 10)', () => {
    const v = forward(linearGraph, linearBase);
    expect(v).toMatchObject({ m: 6, p: 7, e: -3, L: 9 });
  });

  it('neuron graph: tanh(0.5) and the loss', () => {
    const v = forward(neuronGraph, neuronBase);
    expect(v.z).toBeCloseTo(0.5, 12);
    expect(v.o).toBeCloseTo(0.4621171572600098, 12);
    expect(v.L).toBeCloseTo(2.137786581554092, 12);
  });

  it('shared graph: the weight is used twice', () => {
    const v = forward(sharedGraph, sharedBase);
    expect(v.m1).toBe(0.5);
    expect(v.m2).toBe(1);
    expect(v.s).toBe(1.5);
    expect(v.z).toBe(1);
    expect(v.L).toBeCloseTo(0.5800256583859739, 12);
  });

  it('a missing leaf is an error', () => {
    expect(() => forward(linearGraph, { w: 1, x: 1, b: 1 })).toThrow(/Missing value for leaf y/);
  });
});

describe('local derivatives', () => {
  const values = forward(linearGraph, linearBase);
  it('add, sub, mul and square', () => {
    expect(localDerivatives(nodeOf(linearGraph, 'p'), values)).toEqual([1, 1]);
    expect(localDerivatives(nodeOf(linearGraph, 'e'), values)).toEqual([1, -1]);
    expect(localDerivatives(nodeOf(linearGraph, 'm'), values)).toEqual([3, 2]); // [x, w]
    expect(localDerivatives(nodeOf(linearGraph, 'L'), values)).toEqual([-6]); // 2 e
  });

  it('tanh: 1 - tanh^2', () => {
    const v = forward(neuronGraph, neuronBase);
    expect(localDerivatives(nodeOf(neuronGraph, 'o'), v)[0]).toBeCloseTo(0.7864477329659274, 12);
  });
});

describe('backward pass', () => {
  it('reproduces the hand computation of the lesson (exact numbers)', () => {
    const { grads } = backward(linearGraph, forward(linearGraph, linearBase));
    expect(grads).toEqual({ L: 1, e: -6, p: -6, y: 6, m: -6, b: -6, w: -18, x: -12 });
  });

  it('the neuron gradients match the closed form 2 (o - y)(1 - o^2) x', () => {
    const v = forward(neuronGraph, neuronBase);
    const { grads } = backward(neuronGraph, v);
    expect(grads.z).toBeCloseTo(2.299757447315442, 12);
    expect(grads.w).toBeCloseTo(2 * (v.o - neuronBase.y) * (1 - v.o ** 2) * neuronBase.x, 12);
    expect(grads.b).toBeCloseTo(grads.z, 12);
    expect(grads.x).toBeCloseTo(grads.z * neuronBase.w, 12);
  });

  it('steps: a seed, then every op node in reverse order', () => {
    const { steps } = backward(linearGraph, forward(linearGraph, linearBase));
    expect(steps.map((s) => `${s.kind}:${s.node}`)).toEqual(['seed:L', 'propagate:L', 'propagate:e', 'propagate:p', 'propagate:m']);
    expect(steps[0].upstream).toBe(1);
    expect(steps[1].contributions).toEqual([{ input: 'e', local: -6, product: -6, before: 0, after: -6 }]);
    const mStep = steps[4];
    expect(mStep.contributions.map((c) => [c.input, c.local, c.product])).toEqual([
      ['w', 3, -18],
      ['x', 2, -12],
    ]);
  });

  it('a node is processed only after all its consumers: upstream is already its final gradient', () => {
    for (const [graph, leafValues] of [
      [linearGraph, linearBase],
      [neuronGraph, neuronBase],
      [sharedGraph, sharedBase],
    ] as [Graph, Values][]) {
      const { steps, grads } = backward(graph, forward(graph, leafValues));
      for (const step of steps.filter((s) => s.kind === 'propagate')) expect(step.upstream).toBe(grads[step.node]);
    }
  });

  it('every gradient is the sum of the products that reached the node', () => {
    for (const [graph, leafValues] of [
      [neuronGraph, neuronBase],
      [sharedGraph, sharedBase],
    ] as [Graph, Values][]) {
      const { steps, grads } = backward(graph, forward(graph, leafValues));
      for (const node of graph.nodes) {
        if (node.id === graph.output) continue;
        const received = steps.flatMap((s) => s.contributions).filter((c) => c.input === node.id);
        expect(received.reduce((sum, c) => sum + c.product, 0)).toBeCloseTo(grads[node.id], 12);
        // before/after chain: each addition starts where the previous one stopped.
        received.forEach((c, i) => expect(c.before).toBe(i === 0 ? 0 : received[i - 1].after));
      }
    }
  });

  it('accumulation: the shared weight receives two additions that sum to g (x1 + x2)', () => {
    const v = forward(sharedGraph, sharedBase);
    const { steps, grads } = backward(sharedGraph, v);
    const toW = steps.flatMap((s) => s.contributions).filter((c) => c.input === 'w');
    expect(toW).toHaveLength(2);
    expect(toW[0].before).toBe(0);
    expect(toW[1].before).toBe(toW[0].after);
    expect(grads.w).toBeCloseTo(0.6397000084492246 * 3, 12);
    expect(grads.w).toBeCloseTo(1.9191000253476738, 12);
    expect(Math.abs(toW[0].product)).not.toBeCloseTo(Math.abs(toW[1].product), 3);
  });

  it('cancellation: with x2 = -x1 the two paths cancel exactly', () => {
    const { grads } = backward(sharedGraph, forward(sharedGraph, { ...sharedBase, x2: -1 }));
    expect(grads.w).toBe(0);
    expect(grads.b).not.toBe(0);
  });

  it('a zero error switches the whole gradient off', () => {
    const { grads } = backward(linearGraph, forward(linearGraph, { ...linearBase, y: 7 }));
    expect(Object.values(grads).filter((g) => g !== 0)).toEqual([1]);
  });

  it('an input equal to zero blocks the weight gradient but not the bias one', () => {
    const { grads } = backward(linearGraph, forward(linearGraph, { ...linearBase, x: 0 }));
    expect(grads.w).toBeCloseTo(0, 12);
    expect(grads.b).toBe(-18);
    expect(grads.x).toBe(-36);
  });

  it('saturation: the loss is almost maximal but the gradient almost vanishes', () => {
    const v = forward(neuronGraph, { ...neuronBase, w: 3 });
    const { grads } = backward(neuronGraph, v);
    expect(v.L).toBeGreaterThan(3.99);
    expect(Math.abs(grads.w)).toBeLessThan(1e-3);
    expect(grads.w).toBeCloseTo(0.0005344276, 8);
  });

  it('at z = 0 tanh passes the signal unchanged (local derivative 1)', () => {
    const v = forward(neuronGraph, { ...neuronBase, w: 0, b: 0 });
    const { grads } = backward(neuronGraph, v);
    expect(grads.z).toBe(2);
    expect(grads.w).toBe(4);
    expect(grads.x).toBe(0);
  });
});

describe('gradient checking against finite differences', () => {
  const cases: [Graph, Values][] = [
    [linearGraph, linearBase],
    [neuronGraph, neuronBase],
    [sharedGraph, sharedBase],
  ];

  for (const [graph, base] of cases) {
    it(`${graph.id}: backprop equals the central difference at the lab starting point`, () => {
      const { grads } = backward(graph, forward(graph, base));
      for (const leaf of leaves(graph)) {
        expect(grads[leaf.id], leaf.id).toBeCloseTo(finiteDifference(graph, base, leaf.id), 5);
      }
    });

    it(`${graph.id}: ... and at 40 random points`, () => {
      const rand = lcg(2024);
      for (let trial = 0; trial < 40; trial++) {
        const point: Values = {};
        for (const leaf of leaves(graph)) point[leaf.id] = (rand() - 0.5) * 6;
        const { grads } = backward(graph, forward(graph, point));
        for (const leaf of leaves(graph)) {
          const numeric = finiteDifference(graph, point, leaf.id);
          expect(Math.abs(grads[leaf.id] - numeric), `${graph.id} ${leaf.id} at ${JSON.stringify(point)}`).toBeLessThan(1e-5 * Math.max(1, Math.abs(numeric)));
        }
      }
    });
  }

  it('an internal node: ∂L/∂e is 2e', () => {
    const v = forward(linearGraph, linearBase);
    expect(backward(linearGraph, v).grads.e).toBe(2 * v.e);
  });
});

describe('gradient step', () => {
  it('moves only the parameters: w 2 -> 2.18, b 1 -> 1.06, loss 9 -> 5.76', () => {
    const { grads } = backward(linearGraph, forward(linearGraph, linearBase));
    const next = gradientStep(linearGraph, linearBase, grads, 0.01);
    expect(next.w).toBeCloseTo(2.18, 12);
    expect(next.b).toBeCloseTo(1.06, 12);
    expect(next.x).toBe(3);
    expect(next.y).toBe(10);
    expect(lossOf(linearGraph, next)).toBeCloseTo(5.76, 10);
  });

  it('neuron: one step with eta 0.1 lowers the loss from 2.138 to 0.184', () => {
    const { grads } = backward(neuronGraph, forward(neuronGraph, neuronBase));
    const next = gradientStep(neuronGraph, neuronBase, grads, 0.1);
    expect(lossOf(neuronGraph, next)).toBeCloseTo(0.1835366, 6);
  });

  it('shared graph: one step with eta 0.1 lowers the loss from 0.580 to 0.119', () => {
    const { grads } = backward(sharedGraph, forward(sharedGraph, sharedBase));
    const next = gradientStep(sharedGraph, sharedBase, grads, 0.1);
    expect(next.w).toBeCloseTo(0.3080899974652326, 12);
    expect(lossOf(sharedGraph, next)).toBeCloseTo(0.1193552, 6);
  });

  it('a small step always lowers the loss (descent direction)', () => {
    const rand = lcg(7);
    for (const graph of Object.values(graphs)) {
      for (let trial = 0; trial < 20; trial++) {
        const point: Values = {};
        for (const leaf of leaves(graph)) point[leaf.id] = (rand() - 0.5) * 4;
        const { grads } = backward(graph, forward(graph, point));
        const moved = gradientStep(graph, point, grads, 1e-4);
        const gradNorm = leaves(graph).filter((l) => l.param).reduce((s, l) => s + grads[l.id] ** 2, 0);
        if (gradNorm > 1e-8) expect(lossOf(graph, moved)).toBeLessThan(lossOf(graph, point));
      }
    }
  });
});

describe('divergence guard', () => {
  it('repeated updates with a large eta are detected well before values become NaN', () => {
    let point: Values = { w: 4, x: 4, b: 4, y: 12 };
    let detectedAt = -1;
    for (let i = 1; i <= 300; i++) {
      const { grads } = backward(linearGraph, forward(linearGraph, point));
      const next = gradientStep(linearGraph, point, grads, 0.5);
      if (isDiverged(linearGraph, next)) {
        detectedAt = i;
        break;
      }
      point = next;
    }
    expect(detectedAt).toBeGreaterThan(0);
    expect(detectedAt).toBeLessThan(40);
    expect(Object.values(point).every(Number.isFinite)).toBe(true);
  });

  it('accepts ordinary values and rejects non-finite ones', () => {
    expect(isDiverged(linearGraph, linearBase)).toBe(false);
    expect(isDiverged(linearGraph, { ...linearBase, w: Number.NaN })).toBe(true);
    expect(isDiverged(linearGraph, { ...linearBase, w: Infinity })).toBe(true);
  });
});

describe('timeline', () => {
  it('counts forward, backward and total steps', () => {
    expect(timeline(linearGraph)).toEqual({ forwardSteps: 4, backwardSteps: 5, total: 9 });
    expect(timeline(sharedGraph)).toEqual({ forwardSteps: 7, backwardSteps: 8, total: 15 });
  });

  it('phaseAt', () => {
    expect(phaseAt(linearGraph, 0)).toEqual({ phase: 'start', forwardDone: 0, backwardDone: 0 });
    expect(phaseAt(linearGraph, 2)).toEqual({ phase: 'forward', forwardDone: 2, backwardDone: 0 });
    expect(phaseAt(linearGraph, 4)).toEqual({ phase: 'forward-done', forwardDone: 4, backwardDone: 0 });
    expect(phaseAt(linearGraph, 6)).toEqual({ phase: 'backward', forwardDone: 4, backwardDone: 2 });
    expect(phaseAt(linearGraph, 9)).toEqual({ phase: 'done', forwardDone: 4, backwardDone: 5 });
    expect(phaseAt(linearGraph, 99).phase).toBe('done');
    expect(phaseAt(linearGraph, -3).phase).toBe('start');
  });

  it('gradsAfter reveals the gradients one backward step at a time', () => {
    const { steps } = backward(linearGraph, forward(linearGraph, linearBase));
    expect(gradsAfter(steps, 0)).toEqual({});
    expect(gradsAfter(steps, 1)).toEqual({ L: 1 });
    expect(gradsAfter(steps, 2)).toEqual({ L: 1, e: -6 });
    expect(gradsAfter(steps, 5)).toEqual({ L: 1, e: -6, p: -6, y: 6, m: -6, b: -6, w: -18, x: -12 });
  });
});

describe('formulas shown to the learner', () => {
  const v = forward(linearGraph, linearBase);
  const { steps } = backward(linearGraph, v);

  it('names', () => {
    expect(texName('x1')).toBe('x_{1}');
    expect(texName('w')).toBe('w');
    expect(plainName('x2')).toBe('x₂');
    expect(plainName('m')).toBe('m');
  });

  it('forward text substitutes the numbers', () => {
    expect(forwardTex(nodeOf(linearGraph, 'm'), v, fmt)).toBe('m = w \\cdot x = 2 \\cdot 3 = 6');
    expect(forwardTex(nodeOf(linearGraph, 'e'), v, fmt)).toBe('e = p - y = 7 - 10 = -3');
    expect(forwardTex(nodeOf(linearGraph, 'L'), v, fmt)).toBe('L = e^2 = (-3)^2 = 9');
  });

  it('backward text shows the local chain-rule product', () => {
    const mStep = steps[4];
    const tex = backwardTex(nodeOf(linearGraph, 'm'), mStep.contributions[0], 'L', mStep.upstream, fmt);
    expect(tex).toContain('\\frac{\\partial L}{\\partial w} \\mathrel{+}= \\frac{\\partial L}{\\partial m} \\cdot \\frac{\\partial m}{\\partial w}');
    expect(tex).toContain('= (-6) \\cdot 3 = -18');
    expect(localDerivativeTex(nodeOf(linearGraph, 'm'), 0, 3, fmt)).toBe('\\frac{\\partial m}{\\partial w} = x = 3');
    expect(localDerivativeTex(nodeOf(linearGraph, 'p'), 0, 1, fmt)).toBe('\\frac{\\partial p}{\\partial m} = 1');
    expect(localDerivativeTex(nodeOf(linearGraph, 'L'), 0, -6, fmt)).toBe('\\frac{\\partial L}{\\partial e} = 2e = -6');
  });
});
