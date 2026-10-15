import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { px } from '../../components/lab-kit/svg-utils';
import { EDGES, LAYOUT, N, r2 } from './data';

export interface NodeVisual {
  /** Faction colours: 'a' = --start (blue), 'b' = --path (orange), 'n' = neutral. Ignored when `fill` is given. */
  tone?: 'a' | 'b' | 'n';
  /** A heat colour (viridis or diverging) computed with the kit's functions. */
  fill?: string;
  /** Text colour on a heat colour. */
  textDark?: boolean;
  /** Thick outline. */
  thick?: boolean;
  /** Square instead of circle. */
  square?: boolean;
  /** Dashed outer ring (the observed node). */
  observed?: boolean;
}

interface Props {
  nodes: readonly NodeVisual[];
  ariaLabel: string;
  testId?: string;
  /** Click on a node (extra to the sliders, which give the same choice to keyboard users). */
  onPick?(node: number): void;
}

const ASPECT = 0.86;

/** The karate club drawn at the measured width of its column, so node numbers keep a readable size on a phone. */
export default function GraphView({ nodes, ariaLabel, testId, onPick }: Props) {
  const { ref, width } = useMeasuredWidth(360, 240, 640);
  const radius = Math.max(9, Math.min(13, Math.round(width / 30)));
  const pad = radius + 7;
  const w = width - 2 * pad;
  const h = Math.round(w * ASPECT);
  const height = h + 2 * pad;
  const at = (i: number): [number, number] => [pad + LAYOUT[i][0] * w, pad + LAYOUT[i][1] * h];

  return (
    <div ref={ref} className="gnn-box">
      <svg className="lk-plot gnn-graph" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {EDGES.map(([u, v]) => {
            const [x1, y1] = at(u);
            const [x2, y2] = at(v);
            return <line key={`${u}-${v}`} className="gnn-edge" x1={px(x1)} y1={px(y1)} x2={px(x2)} y2={px(y2)} />;
          })}
          {Array.from({ length: N }, (_, i) => {
            const node = nodes[i] ?? { tone: 'n' as const };
            const [x, y] = at(i);
            const fillClass = node.fill ? '' : ` gnn-fill-${node.tone ?? 'n'}`;
            const shapeClass = `gnn-node${node.thick ? ' gnn-node-thick' : ''}${fillClass}`;
            const textClass = node.fill ? (node.textDark ? 'gnn-t-dark' : 'gnn-t-light') : node.tone === 'a' || node.tone === 'b' ? 'gnn-t-inv' : 'gnn-t-text';
            const side = r2(radius * 1.8);
            return (
              <g key={i} className={onPick ? 'gnn-pick' : undefined} onClick={onPick ? () => onPick(i) : undefined}>
                {node.observed && <circle className="gnn-obs-ring" cx={px(x)} cy={px(y)} r={px(radius + 5)} />}
                {node.square ? (
                  <rect className={shapeClass} style={node.fill ? { fill: node.fill } : undefined} x={px(x - side / 2)} y={px(y - side / 2)} width={px(side)} height={px(side)} rx={3} />
                ) : (
                  <circle className={shapeClass} style={node.fill ? { fill: node.fill } : undefined} cx={px(x)} cy={px(y)} r={radius} />
                )}
                <text className={`gnn-num ${textClass}`} x={px(x)} y={px(y + 4)}>
                  {i}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
