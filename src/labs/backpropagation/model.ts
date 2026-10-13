/**
 * Pure math of the backpropagation lab: a tiny computational graph (micrograd style) with a forward pass,
 * a reverse-mode backward pass recorded node by node, finite-difference checking and a gradient step.
 * No React, no DOM.
 *
 * Vocabulary: a node is a scalar variable. A *leaf* has no inputs (a parameter or a data value); every other
 * node is computed by one *op* from its inputs. The loss is the single output node, L.
 */

export type Op = 'leaf' | 'add' | 'sub' | 'mul' | 'tanh' | 'square';

export interface NodeDef {
  id: string;
  op: Op;
  inputs: readonly string[];
  /** Layout cell (column, row); rows may be fractional. */
  col: number;
  row: number;
  /** Leaves only: true for trainable parameters (they move in a gradient step), false for data. */
  param?: boolean;
}

export interface Graph {
  id: string;
  /** TeX of the whole expression, for the caption. */
  tex: string;
  /** The same expression in plain text, for aria labels. */
  plain: string;
  /** Nodes in a valid topological order (every node comes after its inputs). */
  nodes: readonly NodeDef[];
  output: string;
}

export type Values = Record<string, number>;

const ARITY: Record<Op, number> = { leaf: 0, add: 2, sub: 2, mul: 2, tanh: 1, square: 1 };

// ---- The three graphs of the lab ---------------------------------------------------------------------------

/** L = (w·x + b − y)²: the exercise of the lesson. */
export const linearGraph: Graph = {
  id: 'linear',
  plain: 'L = (w·x + b − y)²',
  tex: String.raw`L=(w\,x+b-y)^2`,
  output: 'L',
  nodes: [
    { id: 'w', op: 'leaf', inputs: [], col: 0, row: 0, param: true },
    { id: 'x', op: 'leaf', inputs: [], col: 0, row: 1 },
    { id: 'm', op: 'mul', inputs: ['w', 'x'], col: 1, row: 0.5 },
    { id: 'b', op: 'leaf', inputs: [], col: 1, row: 1.6, param: true },
    { id: 'p', op: 'add', inputs: ['m', 'b'], col: 2, row: 1 },
    { id: 'y', op: 'leaf', inputs: [], col: 2, row: 2.2 },
    { id: 'e', op: 'sub', inputs: ['p', 'y'], col: 3, row: 1.6 },
    { id: 'L', op: 'square', inputs: ['e'], col: 4, row: 1.6 },
  ],
};

/** L = (tanh(w·x + b) − y)²: a single neuron with a saturating activation. */
export const neuronGraph: Graph = {
  id: 'neuron',
  plain: 'L = (tanh(w·x + b) − y)²',
  tex: String.raw`L=\big(\tanh(w\,x+b)-y\big)^2`,
  output: 'L',
  nodes: [
    { id: 'w', op: 'leaf', inputs: [], col: 0, row: 0, param: true },
    { id: 'x', op: 'leaf', inputs: [], col: 0, row: 1 },
    { id: 'm', op: 'mul', inputs: ['w', 'x'], col: 1, row: 0.5 },
    { id: 'b', op: 'leaf', inputs: [], col: 1, row: 1.6, param: true },
    { id: 'z', op: 'add', inputs: ['m', 'b'], col: 2, row: 1 },
    { id: 'o', op: 'tanh', inputs: ['z'], col: 3, row: 1 },
    { id: 'y', op: 'leaf', inputs: [], col: 3, row: 2.2 },
    { id: 'e', op: 'sub', inputs: ['o', 'y'], col: 4, row: 1.6 },
    { id: 'L', op: 'square', inputs: ['e'], col: 5, row: 1.6 },
  ],
};

/** The same neuron with the weight w used twice: its gradient is the sum over two paths. */
export const sharedGraph: Graph = {
  id: 'shared',
  plain: 'L = (tanh(w·x₁ + w·x₂ + b) − y)²',
  tex: String.raw`L=\big(\tanh(w\,x_1+w\,x_2+b)-y\big)^2`,
  output: 'L',
  nodes: [
    { id: 'x1', op: 'leaf', inputs: [], col: 0, row: 0 },
    { id: 'w', op: 'leaf', inputs: [], col: 0, row: 1.2, param: true },
    { id: 'x2', op: 'leaf', inputs: [], col: 0, row: 2.4 },
    { id: 'm1', op: 'mul', inputs: ['w', 'x1'], col: 1, row: 0.6 },
    { id: 'm2', op: 'mul', inputs: ['w', 'x2'], col: 1, row: 1.8 },
    { id: 's', op: 'add', inputs: ['m1', 'm2'], col: 2, row: 1.2 },
    { id: 'b', op: 'leaf', inputs: [], col: 2, row: 2.6, param: true },
    { id: 'z', op: 'add', inputs: ['s', 'b'], col: 3, row: 1.8 },
    { id: 'o', op: 'tanh', inputs: ['z'], col: 4, row: 1.8 },
    { id: 'y', op: 'leaf', inputs: [], col: 4, row: 3 },
    { id: 'e', op: 'sub', inputs: ['o', 'y'], col: 5, row: 2.4 },
    { id: 'L', op: 'square', inputs: ['e'], col: 6, row: 2.4 },
  ],
};

export const graphs = { linear: linearGraph, neuron: neuronGraph, shared: sharedGraph } as const;
export type GraphId = keyof typeof graphs;

// ---- Structure -----------------------------------------------------------------------------------------------

export function nodeOf(graph: Graph, id: string): NodeDef {
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`Unknown node: ${id}`);
  return node;
}

export const leaves = (graph: Graph): NodeDef[] => graph.nodes.filter((n) => n.op === 'leaf');
export const opNodes = (graph: Graph): NodeDef[] => graph.nodes.filter((n) => n.op !== 'leaf');

/** Nodes that consume `id`, in graph order (the *fan-out* of a node). */
export const consumers = (graph: Graph, id: string): NodeDef[] => graph.nodes.filter((n) => n.inputs.includes(id));

/** Throws when the graph is malformed: wrong arity, forward references, unknown inputs, duplicate ids. */
export function validateGraph(graph: Graph): void {
  const seen = new Set<string>();
  for (const node of graph.nodes) {
    if (seen.has(node.id)) throw new Error(`Duplicate node id: ${node.id}`);
    if (node.inputs.length !== ARITY[node.op]) throw new Error(`Node ${node.id}: ${node.op} needs ${ARITY[node.op]} inputs`);
    for (const input of node.inputs) {
      if (!seen.has(input)) throw new Error(`Node ${node.id} uses ${input} before it is defined`);
    }
    seen.add(node.id);
  }
  if (!seen.has(graph.output)) throw new Error(`Unknown output: ${graph.output}`);
  if (graph.nodes[graph.nodes.length - 1].id !== graph.output) throw new Error('The output must be the last node');
}

// ---- Forward pass ----------------------------------------------------------------------------------------------

function apply(op: Op, inputs: readonly number[]): number {
  switch (op) {
    case 'add':
      return inputs[0] + inputs[1];
    case 'sub':
      return inputs[0] - inputs[1];
    case 'mul':
      return inputs[0] * inputs[1];
    case 'tanh':
      return Math.tanh(inputs[0]);
    case 'square':
      return inputs[0] * inputs[0];
    case 'leaf':
      throw new Error('A leaf has no op to apply');
  }
}

/** Value of every node, given the value of every leaf. */
export function forward(graph: Graph, leafValues: Values): Values {
  const values: Values = {};
  for (const node of graph.nodes) {
    if (node.op === 'leaf') {
      const v = leafValues[node.id];
      if (v === undefined) throw new Error(`Missing value for leaf ${node.id}`);
      values[node.id] = v;
    } else {
      values[node.id] = apply(node.op, node.inputs.map((i) => values[i]));
    }
  }
  return values;
}

// ---- Local derivatives ------------------------------------------------------------------------------------------

/** ∂node/∂input for every input of the node, evaluated at the forward values. */
export function localDerivatives(node: NodeDef, values: Values): number[] {
  const [a, b] = node.inputs.map((i) => values[i]);
  switch (node.op) {
    case 'add':
      return [1, 1];
    case 'sub':
      return [1, -1];
    case 'mul':
      return [b, a];
    case 'tanh': {
      const out = values[node.id];
      return [1 - out * out];
    }
    case 'square':
      return [2 * a];
    case 'leaf':
      return [];
  }
}

// ---- Backward pass -----------------------------------------------------------------------------------------------

export interface Contribution {
  input: string;
  /** ∂node/∂input. */
  local: number;
  /** upstream × local: what this edge adds to the input's gradient. */
  product: number;
  /** Gradient of the input before and after this addition. */
  before: number;
  after: number;
}

export interface BackStep {
  kind: 'seed' | 'propagate';
  node: string;
  /** ∂L/∂node, final when the step runs (every consumer has already been processed). */
  upstream: number;
  contributions: Contribution[];
}

export interface BackwardResult {
  steps: BackStep[];
  /** Final ∂L/∂node for every node. */
  grads: Values;
}

/**
 * Reverse-mode differentiation. Step 0 seeds ∂L/∂L = 1; then every op node is processed in reverse topological
 * order and *adds* upstream × local to the gradient of each of its inputs (a node used twice gets two additions).
 */
export function backward(graph: Graph, values: Values): BackwardResult {
  const grads: Values = {};
  for (const node of graph.nodes) grads[node.id] = 0;
  grads[graph.output] = 1;

  const steps: BackStep[] = [{ kind: 'seed', node: graph.output, upstream: 1, contributions: [] }];
  for (const node of [...opNodes(graph)].reverse()) {
    const upstream = grads[node.id];
    const locals = localDerivatives(node, values);
    const contributions = node.inputs.map((input, k): Contribution => {
      const product = upstream * locals[k];
      const before = grads[input];
      grads[input] = before + product;
      return { input, local: locals[k], product, before, after: grads[input] };
    });
    steps.push({ kind: 'propagate', node: node.id, upstream, contributions });
  }
  return { steps, grads };
}

/** Gradients known after the first `count` backward steps (nodes not reached yet are absent). */
export function gradsAfter(steps: readonly BackStep[], count: number): Values {
  const known: Values = {};
  for (const step of steps.slice(0, count)) {
    if (step.kind === 'seed') known[step.node] = step.upstream;
    for (const c of step.contributions) known[c.input] = c.after;
  }
  return known;
}

// ---- Checking and training -----------------------------------------------------------------------------------------

/** Central finite difference of the output with respect to one leaf. */
export function finiteDifference(graph: Graph, leafValues: Values, leafId: string, h = 1e-6): number {
  const at = (v: number) => forward(graph, { ...leafValues, [leafId]: v })[graph.output];
  return (at(leafValues[leafId] + h) - at(leafValues[leafId] - h)) / (2 * h);
}

/** One step of gradient descent on the trainable leaves: θ ← θ − η ∂L/∂θ. Data leaves are left untouched. */
export function gradientStep(graph: Graph, leafValues: Values, grads: Values, eta: number): Values {
  const next: Values = { ...leafValues };
  for (const leaf of leaves(graph)) {
    if (leaf.param) next[leaf.id] = leafValues[leaf.id] - eta * grads[leaf.id];
  }
  return next;
}

/** Magnitude above which an update is treated as a divergence (leaves and loss). */
export const DIVERGENCE_LIMIT = 1e6;

/** True when a leaf assignment or its loss is non-finite or beyond `limit` in magnitude. */
export function isDiverged(graph: Graph, leafValues: Values, limit = DIVERGENCE_LIMIT): boolean {
  const loss = forward(graph, leafValues)[graph.output];
  return (
    !Number.isFinite(loss) ||
    Math.abs(loss) > limit ||
    leaves(graph).some((l) => !Number.isFinite(leafValues[l.id]) || Math.abs(leafValues[l.id]) > limit)
  );
}

/** Loss of a leaf assignment. */
export const lossOf = (graph: Graph, leafValues: Values): number => forward(graph, leafValues)[graph.output];

// ---- Timeline -----------------------------------------------------------------------------------------------------------

export interface Timeline {
  /** Number of forward steps: one per op node. */
  forwardSteps: number;
  /** Number of backward steps: the seed plus one per op node. */
  backwardSteps: number;
  total: number;
}

export function timeline(graph: Graph): Timeline {
  const ops = opNodes(graph).length;
  return { forwardSteps: ops, backwardSteps: ops + 1, total: 2 * ops + 1 };
}

export type Phase = 'start' | 'forward' | 'forward-done' | 'backward' | 'done';

/**
 * Where the learner is, given the global step index (0 = nothing computed, `forwardSteps` = forward pass
 * finished, `total` = every gradient known).
 */
export function phaseAt(graph: Graph, stage: number): { phase: Phase; forwardDone: number; backwardDone: number } {
  const t = timeline(graph);
  const clamped = Math.max(0, Math.min(t.total, Math.floor(stage)));
  const forwardDone = Math.min(clamped, t.forwardSteps);
  const backwardDone = Math.max(0, clamped - t.forwardSteps);
  const phase: Phase =
    clamped === 0 ? 'start' : clamped < t.forwardSteps ? 'forward' : clamped === t.forwardSteps ? 'forward-done' : clamped < t.total ? 'backward' : 'done';
  return { phase, forwardDone, backwardDone };
}

// ---- Names and formulas for the step explanation ----------------------------------------------------------------------

/** TeX of a node name: x1 → x_1. */
export const texName = (id: string): string => id.replace(/^([A-Za-z])(\d+)$/, '$1_{$2}');

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
/** Plain-text name for SVG labels: x1 → x₁. */
export const plainName = (id: string): string => id.replace(/^([A-Za-z])(\d+)$/, (_, letter: string, digits: string) => letter + [...digits].map((d) => SUBSCRIPTS[Number(d)]).join(''));

export const opSymbol: Record<Op, string> = { leaf: '', add: '+', sub: '−', mul: '×', tanh: 'tanh', square: 'x²' };

/** TeX of "node = op(inputs)" with names only, e.g. `m = w \cdot x`. */
export function expressionTex(node: NodeDef): string {
  const [a, b] = node.inputs.map(texName);
  const name = texName(node.id);
  switch (node.op) {
    case 'add':
      return `${name} = ${a} + ${b}`;
    case 'sub':
      return `${name} = ${a} - ${b}`;
    case 'mul':
      return `${name} = ${a} \\cdot ${b}`;
    case 'tanh':
      return `${name} = \\tanh(${a})`;
    case 'square':
      return `${name} = ${a}^2`;
    case 'leaf':
      return name;
  }
}

/** TeX of the forward computation with numbers, e.g. `m = w \cdot x = 2 \cdot 3 = 6`. */
export function forwardTex(node: NodeDef, values: Values, fmt: (v: number) => string): string {
  const [a, b] = node.inputs.map((i) => fmt(values[i]));
  const paren = (s: string) => (s.startsWith('-') ? `(${s})` : s);
  const result = fmt(values[node.id]);
  switch (node.op) {
    case 'add':
      return `${expressionTex(node)} = ${a} + ${paren(b)} = ${result}`;
    case 'sub':
      return `${expressionTex(node)} = ${a} - ${paren(b)} = ${result}`;
    case 'mul':
      return `${expressionTex(node)} = ${paren(a)} \\cdot ${paren(b)} = ${result}`;
    case 'tanh':
      return `${expressionTex(node)} = \\tanh(${a}) = ${result}`;
    case 'square':
      return `${expressionTex(node)} = ${paren(a)}^2 = ${result}`;
    case 'leaf':
      return `${texName(node.id)} = ${result}`;
  }
}

/** TeX of the symbolic local derivative ∂node/∂input_k, e.g. `x` for ∂m/∂w or `1-o^2` for tanh. */
export function localSymbolTex(node: NodeDef, k: number): string {
  const [a, b] = node.inputs.map(texName);
  switch (node.op) {
    case 'add':
      return '1';
    case 'sub':
      return k === 0 ? '1' : '-1';
    case 'mul':
      return k === 0 ? (b ?? '') : (a ?? '');
    case 'tanh':
      return `1-${texName(node.id)}^2`;
    case 'square':
      return `2${a}`;
    case 'leaf':
      return '';
  }
}

/** TeX of one backward contribution: `\frac{∂L}{∂p} += \frac{∂L}{∂e}\cdot\frac{∂e}{∂p} = (-6)\cdot 1 = -6`. */
export function backwardTex(node: NodeDef, contribution: Contribution, output: string, upstream: number, fmt: (v: number) => string): string {
  const L = texName(output);
  const inputName = texName(contribution.input);
  const nodeName = texName(node.id);
  const frac = (num: string, den: string) => `\\frac{\\partial ${num}}{\\partial ${den}}`;
  const paren = (s: string) => (s.startsWith('-') ? `(${s})` : s);
  return (
    `${frac(L, inputName)} \\mathrel{+}= ${frac(L, nodeName)} \\cdot ${frac(nodeName, inputName)}` +
    ` = ${paren(fmt(upstream))} \\cdot ${paren(fmt(contribution.local))} = ${fmt(contribution.product)}`
  );
}

/** TeX of a local derivative with its symbol and value, e.g. `\frac{\partial m}{\partial w} = x = 3`. */
export function localDerivativeTex(node: NodeDef, k: number, value: number, fmt: (v: number) => string): string {
  const symbol = localSymbolTex(node, k);
  const number = fmt(value);
  const head = `\\frac{\\partial ${texName(node.id)}}{\\partial ${texName(node.inputs[k])}} = ${symbol}`;
  return symbol === number ? head : `${head} = ${number}`;
}
