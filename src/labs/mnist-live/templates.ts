import type { Point, Stroke } from './model';

/** Points of an elliptical arc (angles in degrees, y pointing down). */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps = 14): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as const;
  });
}

/**
 * Hand-made digits for the scenarios, in canvas pixels (the drawing surface is 280 x 280), centred on the surface.
 * They are plain polylines: the lab draws them with the same brush as the learner's strokes.
 */
export const templates = {
  /** A "2": an arc, a diagonal and a base line. */
  two: [[...arc(140, 100, 65, 45, 200, 360), [205, 120], [75, 225], [215, 225]]],
} as const satisfies Record<string, readonly (readonly Point[])[]>;

export type TemplateId = keyof typeof templates;

export function templateStrokes(id: TemplateId, radius: number): Stroke[] {
  return templates[id].map((points) => ({ r: radius, points: points.map((p) => [p[0], p[1]] as const) }));
}
