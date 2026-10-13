import { clampPx, linearMap } from '../../components/lab-kit/svg-utils';
import type { Domain } from '../../components/lab-kit/grid';
import { norm, unitVector, type Objective, type Vec2 } from './model';

/** Side of the square viewBox of ContourPlot: the overlay must use the same one to line up with it. */
export const VIEW = 400;
/** Longest gradient arrow, in viewBox px. */
export const ARROW_MAX = 130;
/** Length of the direction arrow u, in viewBox px. */
export const DIRECTION_LENGTH = 64;
const HEAD = 11;
const MARK = 10;
const TANGENT_HALF = 56;

export type Px = readonly [number, number];

/** Same mapping as ContourPlot: domain → viewBox px, y pointing down. */
export function projector(domain: Domain): (p: Vec2) => Px {
  const toX = linearMap(domain.x[0], domain.x[1], 0, VIEW);
  const toY = linearMap(domain.y[0], domain.y[1], VIEW, 0);
  return (p) => [clampPx(toX(p[0])), clampPx(toY(p[1]))];
}

/**
 * Length of the gradient arrow for a gradient of length `g`: grows with g, saturates at ARROW_MAX
 * (half of it when g equals `scale`). Always finite.
 */
export function arrowLength(g: number, scale: number): number {
  if (!Number.isFinite(g) || g <= 0) return 0;
  return (ARROW_MAX * g) / (g + scale);
}

/** SVG `points` of the triangular head of an arrow ending at `to` and pointing away from `from`. Empty if too short. */
export function arrowHead(from: Px, to: Px, size = HEAD): string {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  if (!(length > size * 0.6)) return '';
  const ux = dx / length;
  const uy = dy / length;
  const bx = to[0] - ux * size;
  const by = to[1] - uy * size;
  const wx = -uy * size * 0.45;
  const wy = ux * size * 0.45;
  return [to, [bx + wx, by + wy], [bx - wx, by - wy]].map(([x, y]) => `${round(x)},${round(y)}`).join(' ');
}

const round = (v: number) => Math.round(clampPx(v) * 100) / 100;
const pt = (p: Px) => `${round(p[0])} ${round(p[1])}`;

export interface Segment {
  from: Px;
  to: Px;
  head: string;
}

export interface Overlay {
  origin: Px;
  /** ∇f; null where it vanishes. */
  gradient: Segment | null;
  /** ∂f/∂x · e_x and ∂f/∂y · e_y, drawn at the same scale as the gradient. Null where the component is ~0. */
  partialX: Segment | null;
  partialY: Segment | null;
  /** The unit direction u (only when requested). */
  direction: Segment | null;
  /** Dashed tangent to the level curve through the point. Null where ∇f = 0. */
  tangent: { from: Px; to: Px } | null;
  /** Right-angle mark between ∇f and the level curve (SVG path `d`). Empty where ∇f = 0. */
  rightAngle: string;
}

function segment(from: Px, to: Px): Segment {
  return { from, to, head: arrowHead(from, to) };
}

/**
 * Everything the overlay draws for a point, in viewBox px: gradient arrow, its two components,
 * the direction arrow for D_u f, the tangent to the level curve and the right-angle mark.
 */
export function buildOverlay(obj: Objective, p: Vec2, directionDegrees: number | null): Overlay {
  const project = projector(obj.domain);
  const origin = project(p);
  const g = obj.grad(p);
  const n = norm(g);
  const length = arrowLength(n, obj.gradientScale);

  let direction: Segment | null = null;
  if (directionDegrees !== null) {
    const u = unitVector(directionDegrees);
    direction = segment(origin, [clampPx(origin[0] + u[0] * DIRECTION_LENGTH), clampPx(origin[1] - u[1] * DIRECTION_LENGTH)]);
  }

  if (!(length > 0.5)) {
    return { origin, gradient: null, partialX: null, partialY: null, direction, tangent: null, rightAngle: '' };
  }

  // Unit vector of ∇f in screen px (y down).
  const ax = g[0] / n;
  const ay = -g[1] / n;
  const scale = length / n;
  const tip: Px = [clampPx(origin[0] + g[0] * scale), clampPx(origin[1] - g[1] * scale)];
  const px = (to: Px, dx: number, dy: number) => (Math.hypot(dx, dy) > 2 ? segment(origin, to) : null);
  const xEnd: Px = [clampPx(origin[0] + g[0] * scale), origin[1]];
  const yEnd: Px = [origin[0], clampPx(origin[1] - g[1] * scale)];

  // Tangent to the level curve: ∇f rotated by 90°.
  const bx = -ay;
  const by = ax;
  const tangent = {
    from: [clampPx(origin[0] - bx * TANGENT_HALF), clampPx(origin[1] - by * TANGENT_HALF)] as Px,
    to: [clampPx(origin[0] + bx * TANGENT_HALF), clampPx(origin[1] + by * TANGENT_HALF)] as Px,
  };
  const corner1: Px = [origin[0] + ax * MARK, origin[1] + ay * MARK];
  const corner2: Px = [origin[0] + (ax + bx) * MARK, origin[1] + (ay + by) * MARK];
  const corner3: Px = [origin[0] + bx * MARK, origin[1] + by * MARK];

  return {
    origin,
    gradient: segment(origin, tip),
    partialX: px(xEnd, xEnd[0] - origin[0], 0),
    partialY: px(yEnd, 0, yEnd[1] - origin[1]),
    direction,
    tangent,
    rightAngle: `M${pt(corner1)}L${pt(corner2)}L${pt(corner3)}`,
  };
}

export const linePath = (a: Px, b: Px): string => `M${pt(a)}L${pt(b)}`;
