import { describe, expect, it } from 'vitest';
import { estimateWidth, placeLabels } from './labels';

const req = (id: string, x: number, y: number, text = id) => ({ id, x, y, text, fontSize: 12 });

describe('placeLabels', () => {
  it('keeps the default position for an isolated label', () => {
    const [p] = placeLabels([req('a', 100, 100)], 400);
    expect(p).toEqual({ id: 'a', x: 108, y: 93, anchor: 'start' });
  });

  it('moves a label that would sit on another one', () => {
    const [p1, p2] = placeLabels([req('gatto', 100, 100), req('leone', 104, 102)], 400);
    expect(p1.anchor === p2.anchor && p1.x === p2.x && p1.y === p2.y).toBe(false);
    // no overlap of the estimated boxes
    const box = (p: { x: number; y: number; anchor: string }, text: string) => {
      const w = estimateWidth(text, 12);
      const x0 = p.anchor === 'start' ? p.x : p.anchor === 'end' ? p.x - w : p.x - w / 2;
      return { x0, x1: x0 + w, y0: p.y - 12, y1: p.y + 3 };
    };
    const a = box(p1, 'gatto');
    const b = box(p2, 'leone');
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    expect(w > 0 && h > 0).toBe(false);
  });

  it('separates three labels stacked on the same spot', () => {
    const placements = placeLabels([req('cane', 200, 200), req('leone', 201, 200), req('gattino', 202, 201)], 400);
    const keys = new Set(placements.map((p) => `${p.x}:${p.y}:${p.anchor}`));
    expect(keys.size).toBe(3);
  });

  it('flips a label near the right edge so that it stays inside the chart', () => {
    const [p] = placeLabels([req('portatile', 385, 100)], 400);
    expect(p.anchor).not.toBe('start');
  });
});
