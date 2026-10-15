import { describe, expect, it } from 'vitest';
import { DEGREE, EDGES, FACTION, LAYOUT, LEADERS, N, NEIGHBORS, hopDistances, mulberry32, receptiveField } from './data';

/** Degrees of networkx.karate_club_graph() (Zachary 1977), node 0 first. */
const NETWORKX_DEGREES = [16, 9, 10, 6, 3, 4, 4, 4, 5, 2, 3, 1, 2, 5, 2, 2, 2, 2, 2, 3, 2, 2, 2, 5, 3, 3, 2, 4, 3, 4, 4, 6, 12, 17];

describe("Zachary's karate club", () => {
  it('has 34 nodes and 78 distinct edges, each listed once with u < v', () => {
    expect(N).toBe(34);
    expect(EDGES).toHaveLength(78);
    expect(new Set(EDGES.map(([u, v]) => `${u}-${v}`)).size).toBe(78);
    for (const [u, v] of EDGES) {
      expect(u).toBeLessThan(v);
      expect(u).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(N);
    }
  });

  it('has the degrees of networkx karate_club_graph', () => {
    expect([...DEGREE]).toEqual(NETWORKX_DEGREES);
    expect(DEGREE.reduce((a, b) => a + b, 0)).toBe(2 * 78);
  });

  it('has two factions of 17 members led by nodes 0 and 33', () => {
    expect(FACTION).toHaveLength(N);
    expect(FACTION.filter((f) => f === 0)).toHaveLength(17);
    expect(FACTION.filter((f) => f === 1)).toHaveLength(17);
    expect([FACTION[LEADERS[0]], FACTION[LEADERS[1]]]).toEqual([0, 1]);
  });

  it('is connected, with the two leaders at distance 2', () => {
    const dist = hopDistances(0);
    expect(dist.every(Number.isFinite)).toBe(true);
    expect(dist[33]).toBe(2);
    expect(Math.max(...dist)).toBeLessThanOrEqual(3);
  });

  it('has symmetric neighbour lists', () => {
    NEIGHBORS.forEach((list, i) => list.forEach((j) => expect(NEIGHBORS[j]).toContain(i)));
  });

  it('receptive fields grow with k', () => {
    const sizes = [0, 1, 2, 3, 4].map((k) => receptiveField(33, k).filter(Boolean).length);
    expect(sizes).toEqual([1, 18, 24, 33, 34]);
  });
});

describe('layout', () => {
  it('lies in the unit square and keeps nodes apart', () => {
    expect(LAYOUT).toHaveLength(N);
    let min = Infinity;
    LAYOUT.forEach(([x, y], i) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(1);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(1);
      for (let j = i + 1; j < N; j++) min = Math.min(min, Math.hypot(x - LAYOUT[j][0], y - LAYOUT[j][1]));
    });
    expect(min).toBeGreaterThanOrEqual(0.08);
  });
});

describe('mulberry32', () => {
  it('is deterministic and uniform in [0, 1)', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs).toEqual(Array.from({ length: 1000 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(xs.reduce((s, x) => s + x, 0) / 1000).toBeCloseTo(0.5, 1);
  });
});
