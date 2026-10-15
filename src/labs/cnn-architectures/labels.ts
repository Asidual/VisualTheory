/** Greedy placement of the chart labels: each one takes the first position that touches no other label and no dot. */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LabelRequest {
  id: string;
  cx: number;
  cy: number;
  text: string;
  bold?: boolean;
}

export interface Obstacle {
  id: string;
  box: Box;
}

export interface PlacedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  anchor: 'start' | 'end' | 'middle';
  box: Box;
  /** A thin line from the dot to the label, only when the label had to move away from the dot. */
  leader: { x1: number; y1: number; x2: number; y2: number } | null;
}

export const LABEL_H = 12;
const GAP = 9;
const r1 = (v: number): number => Math.round(v * 10) / 10;

export const overlaps = (a: Box, b: Box): boolean => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

export const dotBox = (id: string, cx: number, cy: number, r = 8): Obstacle => ({ id, box: { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r } });

/** Width in pixels of a label of 11 px text (a little generous, bold is wider). */
export const labelWidth = (text: string, bold = false): number => Math.ceil(text.length * (bold ? 6.2 : 5.6)) + 2;

interface Candidate {
  box: Box;
  anchor: PlacedLabel['anchor'];
  far: boolean;
}

export function placeLabels(requests: readonly LabelRequest[], obstacles: readonly Obstacle[], bounds: Box): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const inside = (b: Box) => b.x0 >= bounds.x0 && b.x1 <= bounds.x1 && b.y0 >= bounds.y0 && b.y1 <= bounds.y1;

  for (const request of requests) {
    const w = labelWidth(request.text, request.bold);
    const { cx, cy } = request;
    const h = LABEL_H;
    const near = (box: Box, anchor: Candidate['anchor']): Candidate => ({ box, anchor, far: false });
    const far = (box: Box, anchor: Candidate['anchor']): Candidate => ({ box, anchor, far: true });
    const candidates: Candidate[] = [
      near({ x0: cx + GAP, x1: cx + GAP + w, y0: cy - 3 - h, y1: cy - 3 }, 'start'),
      near({ x0: cx + GAP, x1: cx + GAP + w, y0: cy + 3, y1: cy + 3 + h }, 'start'),
      near({ x0: cx - GAP - w, x1: cx - GAP, y0: cy - 3 - h, y1: cy - 3 }, 'end'),
      near({ x0: cx - GAP - w, x1: cx - GAP, y0: cy + 3, y1: cy + 3 + h }, 'end'),
      near({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - 9 - h, y1: cy - 9 }, 'middle'),
      near({ x0: cx - w / 2, x1: cx + w / 2, y0: cy + 9, y1: cy + 9 + h }, 'middle'),
      near({ x0: cx + GAP, x1: cx + GAP + w, y0: cy - h / 2, y1: cy + h / 2 }, 'start'),
      near({ x0: cx - GAP - w, x1: cx - GAP, y0: cy - h / 2, y1: cy + h / 2 }, 'end'),
      ...[24, 38, 52].flatMap((d) => [
        far({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - d - h, y1: cy - d }, 'middle'),
        far({ x0: cx - w / 2, x1: cx + w / 2, y0: cy + d, y1: cy + d + h }, 'middle'),
        far({ x0: cx + GAP, x1: cx + GAP + w, y0: cy - d - h, y1: cy - d }, 'start'),
        far({ x0: cx - GAP - w, x1: cx - GAP, y0: cy - d - h, y1: cy - d }, 'end'),
        far({ x0: cx + GAP, x1: cx + GAP + w, y0: cy + d, y1: cy + d + h }, 'start'),
        far({ x0: cx - GAP - w, x1: cx - GAP, y0: cy + d, y1: cy + d + h }, 'end'),
        far({ x0: cx + d, x1: cx + d + w, y0: cy - h / 2, y1: cy + h / 2 }, 'start'),
        far({ x0: cx - d - w, x1: cx - d, y0: cy - h / 2, y1: cy + h / 2 }, 'end'),
      ]),
    ];

    let best = candidates[0];
    let bestScore = Infinity;
    candidates.forEach((candidate, index) => {
      const clashes =
        obstacles.filter((o) => o.id !== request.id && overlaps(candidate.box, o.box)).length +
        placed.filter((p) => overlaps(candidate.box, p.box)).length;
      const score = clashes * 1000 + (inside(candidate.box) ? 0 : 100000) + index;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    });

    const x = best.anchor === 'start' ? best.box.x0 : best.anchor === 'end' ? best.box.x1 : (best.box.x0 + best.box.x1) / 2;
    // the leader goes from the dot to the nearest point of the label box
    const nx = Math.min(best.box.x1, Math.max(best.box.x0, cx));
    const ny = Math.min(best.box.y1, Math.max(best.box.y0, cy));
    const leader = best.far ? { x1: r1(cx), y1: r1(cy), x2: r1(nx), y2: r1(ny) } : null;
    placed.push({ id: request.id, text: request.text, x: r1(x), y: r1(best.box.y1 - 2.5), anchor: best.anchor, box: best.box, leader });
  }
  return placed;
}
