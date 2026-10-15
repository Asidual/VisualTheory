import { describe, expect, it } from 'vitest';
import { MODELS } from './data';
import { overlaps, placeLabels, type Box } from './labels';
import { AXES } from './model';
import { scatterLayout } from './ScatterChart';

describe('placeLabels', () => {
  const bounds: Box = { x0: 0, y0: 0, x1: 200, y1: 100 };

  it('puts a lone label to the right of its dot, above the dot center', () => {
    const [label] = placeLabels([{ id: 'a', cx: 50, cy: 50, text: 'AlexNet' }], [], bounds);
    expect(label.anchor).toBe('start');
    expect(label.x).toBe(59);
    expect(label.box.y1).toBeLessThan(50);
  });

  it('moves a label that would leave the chart to the left', () => {
    const [label] = placeLabels([{ id: 'a', cx: 190, cy: 50, text: 'AlexNet' }], [], bounds);
    expect(label.anchor).not.toBe('start');
    expect(label.box.x1).toBeLessThanOrEqual(bounds.x1);
  });

  it('does not put two labels on top of each other', () => {
    const labels = placeLabels(
      [
        { id: 'a', cx: 50, cy: 50, text: 'first' },
        { id: 'b', cx: 52, cy: 50, text: 'second' },
      ],
      [],
      bounds,
    );
    expect(overlaps(labels[0].box, labels[1].box)).toBe(false);
  });

  it('avoids the other dots but not its own', () => {
    const [label] = placeLabels(
      [{ id: 'a', cx: 50, cy: 50, text: 'one' }],
      [
        { id: 'a', box: { x0: 42, y0: 42, x1: 58, y1: 58 } },
        { id: 'b', box: { x0: 60, y0: 40, x1: 76, y1: 48 } },
      ],
      bounds,
    );
    expect(overlaps(label.box, { x0: 60, y0: 40, x1: 76, y1: 48 })).toBe(false);
  });
});

describe('scatter layout', () => {
  for (const width of [300, 340, 480]) {
    for (const axis of AXES) {
      for (const showFrontier of [false, true]) {
        it(`no label touches another label or another dot (axis ${axis}, frontier ${showFrontier}, width ${width})`, () => {
          const problems: string[] = [];
          for (const model of MODELS) {
            const layout = scatterLayout(axis, model.id, showFrontier, width, false);
            layout.labels.forEach((label, i) => {
              layout.labels.slice(i + 1).forEach((other) => {
                if (overlaps(label.box, other.box)) problems.push(`${label.id} x ${other.id} (selected ${model.id})`);
              });
              for (const dot of layout.dots) {
                if (dot.id === label.id) continue;
                const box = { x0: dot.cx - 5, y0: dot.cy - 5, x1: dot.cx + 5, y1: dot.cy + 5 };
                if (overlaps(label.box, box)) problems.push(`${label.id} on dot ${dot.id} (selected ${model.id})`);
              }
              expect(label.box.x0).toBeGreaterThanOrEqual(0);
              expect(label.box.x1).toBeLessThanOrEqual(width);
            });
          }
          expect(problems).toEqual([]);
        });
      }
    }
  }

  it('draws LeNet-5 on the year and parameters axes but not on the GFLOPs axis', () => {
    expect(scatterLayout('year', 'alexnet', false, 340, false).dots.some((d) => d.id === 'lenet5')).toBe(true);
    expect(scatterLayout('params', 'alexnet', false, 340, false).dots.some((d) => d.id === 'lenet5')).toBe(true);
    expect(scatterLayout('gflops', 'alexnet', false, 340, false).dots.some((d) => d.id === 'lenet5')).toBe(false);
  });

  it('puts every coordinate inside the drawing and rounds it to one decimal', () => {
    for (const axis of AXES) {
      const layout = scatterLayout(axis, 'resnet50', true, 340, false);
      for (const dot of layout.dots) {
        expect(dot.cx).toBeGreaterThan(44);
        expect(dot.cx).toBeLessThan(340);
        expect(dot.cy).toBeGreaterThan(0);
        expect(dot.cy).toBeLessThan(layout.height);
        expect(Number.isFinite(dot.cx + dot.cy)).toBe(true);
        expect(Math.round(dot.cx * 10) / 10).toBe(dot.cx);
        expect(Math.round(dot.cy * 10) / 10).toBe(dot.cy);
      }
    }
  });
});
