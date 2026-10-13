/** Greedy placement of the text labels of the word map, so that labels do not sit on top of each other. */

export interface LabelRequest {
  id: string;
  /** Position of the dot (px). */
  x: number;
  y: number;
  text: string;
  /** Font size (px) of the label; the width is estimated from it. */
  fontSize: number;
}

export interface LabelPlacement {
  id: string;
  x: number;
  y: number;
  anchor: 'start' | 'end' | 'middle';
}

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Candidate offsets from the dot, in order of preference. */
const CANDIDATES: readonly { dx: number; dy: number; anchor: LabelPlacement['anchor'] }[] = [
  { dx: 8, dy: -7, anchor: 'start' },
  { dx: -8, dy: -7, anchor: 'end' },
  { dx: 8, dy: 15, anchor: 'start' },
  { dx: -8, dy: 15, anchor: 'end' },
  { dx: 0, dy: -16, anchor: 'middle' },
  { dx: 0, dy: 24, anchor: 'middle' },
  { dx: 9, dy: 4, anchor: 'start' },
  { dx: -9, dy: 4, anchor: 'end' },
  { dx: 8, dy: -22, anchor: 'start' },
  { dx: -8, dy: -22, anchor: 'end' },
  { dx: 8, dy: 30, anchor: 'start' },
  { dx: -8, dy: 30, anchor: 'end' },
];

/** Rough width of a label: the real font is proportional and bold for the emphasised words, so be generous. */
export function estimateWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.6 + 4;
}

function boxOf(req: LabelRequest, c: (typeof CANDIDATES)[number]): Box {
  const w = estimateWidth(req.text, req.fontSize);
  const x = req.x + c.dx;
  const y = req.y + c.dy;
  const x0 = c.anchor === 'start' ? x : c.anchor === 'end' ? x - w : x - w / 2;
  return { x0, x1: x0 + w, y0: y - req.fontSize, y1: y + 3 };
}

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Part of the box that falls outside the chart. */
function outside(box: Box, size: number): number {
  const area = (box.x1 - box.x0) * (box.y1 - box.y0);
  const w = Math.min(box.x1, size) - Math.max(box.x0, 0);
  const h = Math.min(box.y1, size) - Math.max(box.y0, 0);
  return area - Math.max(0, w) * Math.max(0, h);
}

/**
 * Places the labels in the given order (most important first). Each label takes the first candidate position that is
 * inside the chart and does not overlap a label already placed or any of the `obstacles` (boxes of the dots); if none is
 * free, the one with the smallest overlap.
 */
export function placeLabels(requests: readonly LabelRequest[], size: number, obstacles: readonly Box[] = []): LabelPlacement[] {
  const placed: Box[] = [];
  return requests.map((req) => {
    let best = { cost: Infinity, c: CANDIDATES[0], box: boxOf(req, CANDIDATES[0]) };
    for (const c of CANDIDATES) {
      const box = boxOf(req, c);
      let cost = outside(box, size) * 4;
      for (const other of placed) cost += overlap(box, other) * 2;
      for (const other of obstacles) cost += overlap(box, other) * 0.5;
      if (cost < best.cost) best = { cost, c, box };
      if (cost === 0) break;
    }
    placed.push(best.box);
    return { id: req.id, x: req.x + best.c.dx, y: req.y + best.c.dy, anchor: best.c.anchor };
  });
}

export type { Box as LabelBox };
