import { useId } from 'react';
import { interpolateViridis } from 'd3';
import type { Lang } from '../../i18n';
import { px } from '../../components/lab-kit/svg-utils';
import { groupIds, words, type GroupId, type WordEntry } from './embeddings';
import { placeLabels, type LabelRequest } from './labels';
import { norm, project, type Vec3 } from './model';

const SIZE = 400;
const CENTER = SIZE / 2;
/** Radius (px) that the longest vector of the space can reach on the chart, whatever the view angle. */
const REACH = 176;
const LONGEST = Math.max(...words.map((w) => norm(w.vec))) * 1.05;
const SCALE = REACH / LONGEST;

/**
 * Colour of a group: eight evenly spaced samples of the viridis scale, handed out so that consecutive groups get colours
 * three steps apart (and groups sharing a shape, four apart): neighbours in the list never look alike.
 */
export function groupColor(group: GroupId): string {
  const step = (groupIds.indexOf(group) * 3) % groupIds.length;
  return interpolateViridis(0.06 + (0.84 * step) / (groupIds.length - 1));
}

export type GroupShape = 'circle' | 'square' | 'triangle' | 'diamond';
const SHAPES: readonly GroupShape[] = ['circle', 'square', 'triangle', 'diamond'];

/** Marker shape of a group: colour alone cannot tell eight groups apart, colour plus shape can. */
export function groupShape(group: GroupId): GroupShape {
  return SHAPES[groupIds.indexOf(group) % SHAPES.length];
}

function polygonPoints(shape: Exclude<GroupShape, 'circle'>, x: number, y: number, r: number): string {
  const pts: [number, number][] =
    shape === 'square'
      ? [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.85, 0.85]]
      : shape === 'triangle'
        ? [[0, -1.15], [1.05, 0.8], [-1.05, 0.8]]
        : [[0, -1.2], [1.2, 0], [0, 1.2], [-1.2, 0]];
  return pts.map(([dx, dy]) => `${px(x + dx * r)},${px(y + dy * r)}`).join(' ');
}

type Point = readonly [number, number];

/** Screen position (px, y down) of a 3D vector for the given view. */
export function toScreen(v: Vec3, yaw: number): Point {
  const [x, y] = project(v, yaw);
  return [CENTER + SCALE * x, CENTER - SCALE * y];
}

interface Props {
  lang: Lang;
  yaw: number;
  /** The query point q (a for a plain neighbour search, a - lambda b + lambda c for an analogy). */
  q: Vec3;
  a: string;
  b: string | null;
  c: string | null;
  neighborIds: readonly string[];
  /** Draw the relation arrows and the query point (analogy) instead of just the links to the neighbours. */
  analogy: boolean;
  showAllLabels: boolean;
  ariaLabel: string;
  /** Click on a word: make it the starting word. Keyboard users have the select instead. */
  onPick?(id: string): void;
  testId?: string;
}

export default function WordMap({ lang, yaw, q, a, b, c, neighborIds, analogy, showAllLabels, ariaLabel, onPick, testId }: Props) {
  const markerId = useId().replace(/:/g, '');
  const byId = new Map(words.map((w) => [w.id, w] as const));
  const at = (id: string): Point => toScreen((byId.get(id) as WordEntry).vec, yaw);
  const pa = at(a);
  const pb = b === null ? null : at(b);
  const pc = c === null ? null : at(c);
  const pq = toScreen(q, yaw);
  const topId = neighborIds[0];
  const hot = new Set<string>([a, ...(b === null ? [] : [b]), ...(c === null ? [] : [c]), ...neighborIds]);

  // Draw the unlabelled dots first and the highlighted ones last, so rings and labels are never covered.
  const ordered = [...words].sort((x, y) => Number(hot.has(x.id)) - Number(hot.has(y.id)));

  // Labels in order of importance: the words of the question first, then the neighbours by rank, then the rest.
  const priority = [a, ...(b === null ? [] : [b]), ...(c === null ? [] : [c]), ...neighborIds];
  const rank = (id: string) => {
    const i = priority.indexOf(id);
    return i === -1 ? priority.length : i;
  };
  const labelled = words.filter((w) => showAllLabels || hot.has(w.id)).sort((x, y) => rank(x.id) - rank(y.id));
  const requests: LabelRequest[] = labelled.map((w) => {
    const [x, y] = at(w.id);
    return { id: w.id, x, y, text: w[lang], fontSize: hot.has(w.id) ? 12 : 10 };
  });
  const dotBoxes = words.map((w) => {
    const [x, y] = at(w.id);
    return { x0: x - 5, y0: y - 5, x1: x + 5, y1: y + 5 };
  });
  const placements = new Map(placeLabels(requests, SIZE, dotBoxes).map((p) => [p.id, p] as const));
  const label = (w: WordEntry, emphasised: boolean) => {
    const p = placements.get(w.id);
    if (!p) return null;
    return (
      <text key={`label-${w.id}`} className={`we-map-word${emphasised ? ' we-map-word-hot' : ''}`} x={px(p.x)} y={px(p.y)} textAnchor={p.anchor}>
        {w[lang]}
      </text>
    );
  };

  return (
    <svg className="lk-plot we-map" viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <defs>
        <marker id={`${markerId}-rel`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="we-map-arrow-relation" />
        </marker>
        <marker id={`${markerId}-app`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 z" className="we-map-arrow-applied" />
        </marker>
      </defs>
      <rect className="lk-plot-bg" width={SIZE} height={SIZE} />
      <g aria-hidden="true">
        {/* The origin: every vector of the space starts here. */}
        <line className="we-map-origin" x1={CENTER - 6} x2={CENTER + 6} y1={CENTER} y2={CENTER} />
        <line className="we-map-origin" x1={CENTER} x2={CENTER} y1={CENTER - 6} y2={CENTER + 6} />

        {analogy && pb && pc && (
          <line className="we-map-relation" x1={px(pb[0])} y1={px(pb[1])} x2={px(pc[0])} y2={px(pc[1])} markerEnd={`url(#${markerId}-rel)`} />
        )}
        {analogy && (
          <line className="we-map-applied" x1={px(pa[0])} y1={px(pa[1])} x2={px(pq[0])} y2={px(pq[1])} markerEnd={`url(#${markerId}-app)`} />
        )}
        {(analogy ? neighborIds.slice(0, 1) : neighborIds).map((id) => {
          const [x, y] = at(id);
          return <line key={`link-${id}`} className="we-map-link" x1={px(pq[0])} y1={px(pq[1])} x2={px(x)} y2={px(y)} />;
        })}

        {ordered.map((w) => {
          const [x, y] = at(w.id);
          const shape = groupShape(w.group);
          const r = hot.has(w.id) ? 4.6 : 3.6;
          return (
            <g key={w.id}>
              <title>{w[lang]}</title>
              {shape === 'circle' ? (
                <circle className="we-map-dot" cx={px(x)} cy={px(y)} r={r} style={{ fill: groupColor(w.group) }} />
              ) : (
                <polygon className="we-map-dot" points={polygonPoints(shape, x, y, r)} style={{ fill: groupColor(w.group) }} />
              )}
              {onPick && <circle className="we-map-hit" cx={px(x)} cy={px(y)} r={9} onClick={() => onPick(w.id)} />}
            </g>
          );
        })}

        <circle className="we-map-ring we-map-ring-a" cx={px(pa[0])} cy={px(pa[1])} r={8} />
        {pb && <circle className="we-map-ring we-map-ring-bc" cx={px(pb[0])} cy={px(pb[1])} r={8} />}
        {pc && <circle className="we-map-ring we-map-ring-bc" cx={px(pc[0])} cy={px(pc[1])} r={8} />}
        {neighborIds.map((id) => {
          const [x, y] = at(id);
          return <circle key={`ring-${id}`} className={`we-map-ring ${id === topId ? 'we-map-ring-top' : 'we-map-ring-near'}`} cx={px(x)} cy={px(y)} r={id === topId ? 10.5 : 8.5} />;
        })}
        {analogy && <rect className="we-map-query" x={px(pq[0] - 5)} y={px(pq[1] - 5)} width={10} height={10} transform={`rotate(45 ${px(pq[0])} ${px(pq[1])})`} />}

        {words.map((w) => (showAllLabels || hot.has(w.id) ? label(w, hot.has(w.id)) : null))}
      </g>
    </svg>
  );
}
