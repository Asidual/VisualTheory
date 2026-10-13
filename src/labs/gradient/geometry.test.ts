import { describe, expect, it } from 'vitest';
import { ARROW_MAX, VIEW, arrowHead, arrowLength, buildOverlay, linePath, projector, type Overlay } from './geometry';
import { PREVIEW_LEVEL, objectives, pointOnEllipse, type ObjectiveId, type Vec2 } from './model';
import { scenarios } from './scenarios';

const ids = Object.keys(objectives) as ObjectiveId[];

function numbersIn(overlay: Overlay): number[] {
  const text = JSON.stringify(overlay);
  return [...text.matchAll(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)].map((m) => Number(m[0]));
}

describe('projector', () => {
  it('maps the domain corners to the viewBox corners with y pointing down', () => {
    const project = projector({ x: [-2, 2], y: [-1, 3] });
    expect(project([-2, 3])).toEqual([0, 0]);
    expect(project([2, -1])).toEqual([VIEW, VIEW]);
    expect(project([0, 1])).toEqual([VIEW / 2, VIEW / 2]);
  });
});

describe('arrowLength', () => {
  it('grows with the gradient, is half the maximum at the scale and never exceeds the maximum', () => {
    expect(arrowLength(0, 4)).toBe(0);
    expect(arrowLength(4, 4)).toBeCloseTo(ARROW_MAX / 2, 10);
    expect(arrowLength(1, 4)).toBeLessThan(arrowLength(2, 4));
    expect(arrowLength(1e9, 4)).toBeLessThanOrEqual(ARROW_MAX);
  });

  it('is 0 for non-finite or negative input', () => {
    expect(arrowLength(NaN, 4)).toBe(0);
    expect(arrowLength(Infinity, 4)).toBe(0);
    expect(arrowLength(-1, 4)).toBe(0);
  });
});

describe('arrowHead', () => {
  it('has three vertices, the first at the tip', () => {
    const head = arrowHead([0, 0], [50, 0]);
    const vertices = head.split(' ').map((v) => v.split(',').map(Number));
    expect(vertices).toHaveLength(3);
    expect(vertices[0]).toEqual([50, 0]);
    expect(vertices[1][0]).toBeLessThan(50);
    expect(vertices[1][1]).toBeCloseTo(-vertices[2][1], 10);
  });

  it('is empty for a degenerate arrow', () => {
    expect(arrowHead([5, 5], [5, 5])).toBe('');
    expect(arrowHead([5, 5], [6, 5])).toBe('');
  });
});

describe('buildOverlay', () => {
  it('draws the gradient from the point, perpendicular to the tangent', () => {
    const obj = objectives.ellipse;
    const overlay = buildOverlay(obj, [1.5, 0.5], 45);
    const { origin, gradient, tangent } = overlay;
    expect(gradient).not.toBeNull();
    expect(tangent).not.toBeNull();
    expect(gradient!.from).toEqual(origin);
    const gx = gradient!.to[0] - origin[0];
    const gy = gradient!.to[1] - origin[1];
    const tx = tangent!.to[0] - tangent!.from[0];
    const ty = tangent!.to[1] - tangent!.from[1];
    expect(gx * tx + gy * ty).toBeCloseTo(0, 6);
    // ∇f = (3, 3) points up and to the right on screen (y is flipped).
    expect(gx).toBeGreaterThan(0);
    expect(gy).toBeLessThan(0);
    expect(gx).toBeCloseTo(-gy, 8);
  });

  it('draws the components as the legs of the gradient arrow', () => {
    const overlay = buildOverlay(objectives.ellipse, [1, 1], null);
    const { origin, gradient, partialX, partialY } = overlay;
    expect(partialX!.to[0] - origin[0]).toBeCloseTo(gradient!.to[0] - origin[0], 8);
    expect(partialY!.to[1] - origin[1]).toBeCloseTo(gradient!.to[1] - origin[1], 8);
    // ∇f = (2, 6): the y component is three times the x component.
    expect((origin[1] - partialY!.to[1]) / (partialX!.to[0] - origin[0])).toBeCloseTo(3, 8);
  });

  it('draws the direction arrow with the requested angle', () => {
    const overlay = buildOverlay(objectives.ellipse, [0, 0], 90);
    const d = overlay.direction!;
    expect(d.to[0]).toBeCloseTo(d.from[0], 8);
    expect(d.to[1]).toBeLessThan(d.from[1]);
    expect(buildOverlay(objectives.ellipse, [0, 0], null).direction).toBeNull();
  });

  it('draws no gradient arrow, components, tangent or square where the gradient is zero', () => {
    const overlay = buildOverlay(objectives.saddle, [0, 0], 30);
    expect(overlay.gradient).toBeNull();
    expect(overlay.partialX).toBeNull();
    expect(overlay.partialY).toBeNull();
    expect(overlay.tangent).toBeNull();
    expect(overlay.rightAngle).toBe('');
    expect(overlay.direction).not.toBeNull();
  });

  it('omits a component that is zero', () => {
    const overlay = buildOverlay(objectives.valley, [0.5, 0.25], null); // ∇f = (−1, 0)
    expect(overlay.partialX).not.toBeNull();
    expect(overlay.partialY).toBeNull();
  });

  it('never produces NaN or Infinity, anywhere in the domains or beyond', () => {
    for (const id of ids) {
      const obj = objectives[id];
      const points: Vec2[] = [];
      for (let i = 0; i <= 8; i++) {
        for (let j = 0; j <= 8; j++) {
          points.push([
            obj.domain.x[0] + ((obj.domain.x[1] - obj.domain.x[0]) * i) / 8,
            obj.domain.y[0] + ((obj.domain.y[1] - obj.domain.y[0]) * j) / 8,
          ]);
        }
      }
      points.push([1e6, -1e6], [0, 0]);
      for (const p of points) {
        const overlay = buildOverlay(obj, p, 123);
        const text = JSON.stringify(overlay);
        expect(text).not.toMatch(/NaN|Infinity|null,null/);
        for (const n of numbersIn(overlay)) expect(Number.isFinite(n)).toBe(true);
        expect(`${overlay.rightAngle}${linePath([0, 0], [1, 1])}`).not.toMatch(/NaN|Infinity/);
      }
    }
  });
});

const inView = (v: number) => v >= 0 && v <= VIEW;
function headInView(head: string): boolean {
  return head.split(' ').every((v) => v.split(',').map(Number).every(inView));
}

describe('arrows stay visible', () => {
  it('in the preview the gradient arrow, head included, stays inside the chart at every slider position', () => {
    for (let position = 0; position <= 360; position++) {
      const { gradient } = buildOverlay(objectives.ellipse, pointOnEllipse(PREVIEW_LEVEL, position), null);
      expect(gradient, `position ${position}`).not.toBeNull();
      expect(gradient!.head, `position ${position}`).not.toBe('');
      expect(inView(gradient!.to[0]) && inView(gradient!.to[1]), `tip at position ${position}`).toBe(true);
      expect(headInView(gradient!.head), `head at position ${position}`).toBe(true);
    }
  });

  it('the starting state of every scenario shows every arrow head inside the chart', () => {
    for (const s of scenarios) {
      const overlay = buildOverlay(objectives[s.params.objective], [s.params.x, s.params.y], s.params.phi);
      for (const seg of [overlay.gradient, overlay.partialX, overlay.partialY, overlay.direction]) {
        if (!seg) continue;
        expect(seg.head, s.id).not.toBe('');
        expect(headInView(seg.head), `${s.id}: ${seg.head}`).toBe(true);
      }
    }
  });

  it('in the starting state of every scenario the direction arrow u does not cover a component arrow', () => {
    for (const s of scenarios) {
      const { direction, partialX, partialY } = buildOverlay(objectives[s.params.objective], [s.params.x, s.params.y], s.params.phi);
      const du = [direction!.to[0] - direction!.from[0], direction!.to[1] - direction!.from[1]];
      for (const c of [partialX, partialY]) {
        if (!c) continue;
        const dc = [c.to[0] - c.from[0], c.to[1] - c.from[1]];
        const cos = (du[0] * dc[0] + du[1] * dc[1]) / (Math.hypot(du[0], du[1]) * Math.hypot(dc[0], dc[1]));
        expect(cos, s.id).toBeLessThan(0.99);
      }
    }
  });
});
