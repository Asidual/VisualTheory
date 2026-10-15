/**
 * Zachary's karate club (Zachary 1977), as in networkx `karate_club_graph()`: 34 members, 78 friendships, and the two
 * factions that formed when the club split ('Mr. Hi' = 0, 'Officer' = 1). Nodes are numbered from 0 like in networkx.
 */
export const N = 34;

export const EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 10], [0, 11], [0, 12], [0, 13], [0, 17], [0, 19], [0, 21], [0, 31],
  [1, 2], [1, 3], [1, 7], [1, 13], [1, 17], [1, 19], [1, 21], [1, 30],
  [2, 3], [2, 7], [2, 8], [2, 9], [2, 13], [2, 27], [2, 28], [2, 32],
  [3, 7], [3, 12], [3, 13],
  [4, 6], [4, 10],
  [5, 6], [5, 10], [5, 16],
  [6, 16],
  [8, 30], [8, 32], [8, 33],
  [9, 33],
  [13, 33],
  [14, 32], [14, 33],
  [15, 32], [15, 33],
  [18, 32], [18, 33],
  [19, 33],
  [20, 32], [20, 33],
  [22, 32], [22, 33],
  [23, 25], [23, 27], [23, 29], [23, 32], [23, 33],
  [24, 25], [24, 27], [24, 31],
  [25, 31],
  [26, 29], [26, 33],
  [27, 33],
  [28, 31], [28, 33],
  [29, 32], [29, 33],
  [30, 32], [30, 33],
  [31, 32], [31, 33],
  [32, 33],
];

/** Faction of each member after the split: 0 = 'Mr. Hi' (the instructor, node 0), 1 = 'Officer' (the president, node 33). */
export const FACTION: readonly (0 | 1)[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];

/** The two leaders: the only labelled nodes in the semi-supervised scenario. */
export const LEADERS: readonly [number, number] = [0, 33];

/**
 * Fixed layout in the unit square: a spring layout (networkx, seed 0) computed offline, normalised, with a small push so
 * that no two nodes are closer than 0.085 (room for a numbered circle at phone width). Hard-coded, so every render agrees.
 */
export const LAYOUT: readonly (readonly [number, number])[] = [
  [0.631, 0.636], [0.545, 0.547], [0.566, 0.46], [0.346, 0.595], [0.839, 0.775], [0.85, 0.86], [0.736, 0.865], [0.468, 0.593],
  [0.464, 0.378], [0.936, 0.286], [0.996, 0.8], [0.499, 0.824], [0.121, 0.707], [0.437, 0.476], [0.148, 0.111], [0.171, 0.205],
  [0.871, 1.0], [0.356, 0.758], [0.561, 0.0], [0.792, 0.498], [0.0, 0.162], [0.899, 0.645], [0.467, 0.067], [0.579, 0.144],
  [1.0, 0.156], [0.805, 0.165], [0.259, 0.0], [0.729, 0.22], [0.779, 0.35], [0.339, 0.086], [0.319, 0.346], [0.682, 0.292],
  [0.374, 0.214], [0.476, 0.231],
];

export interface Graph {
  n: number;
  edges: readonly (readonly [number, number])[];
}

/** Adjacency lists (neighbours in increasing order). */
export function neighborsOf(graph: Graph): number[][] {
  const lists: number[][] = Array.from({ length: graph.n }, () => []);
  for (const [u, v] of graph.edges) {
    lists[u].push(v);
    lists[v].push(u);
  }
  return lists.map((list) => list.sort((a, b) => a - b));
}

export const KARATE: Graph = { n: N, edges: EDGES };
export const NEIGHBORS: readonly (readonly number[])[] = neighborsOf(KARATE);
export const DEGREE: readonly number[] = NEIGHBORS.map((list) => list.length);

/** Breadth-first distances (in hops) from `from`; unreachable nodes get Infinity. */
export function hopDistances(from: number, neighbors: readonly (readonly number[])[] = NEIGHBORS): number[] {
  const dist = new Array<number>(neighbors.length).fill(Infinity);
  dist[from] = 0;
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    const u = queue[head];
    for (const v of neighbors[u]) {
      if (dist[v] === Infinity) {
        dist[v] = dist[u] + 1;
        queue.push(v);
      }
    }
  }
  return dist;
}

/** Nodes within `k` hops of `node` (the receptive field of a k-layer GNN at that node, itself included). */
export function receptiveField(node: number, k: number): boolean[] {
  return hopDistances(node).map((d) => d <= k);
}

/** mulberry32: a small seeded generator, uniform in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal samples (Box-Muller) from a uniform generator. */
export function gaussian(rand: () => number): () => number {
  return () => {
    const u = Math.max(rand(), 1e-12);
    const v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

/** Rounds to 2 decimals for SVG attributes. */
export const r2 = (v: number): number => Math.round(v * 100) / 100;
