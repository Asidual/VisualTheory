import { darkTextOn, heatColor } from '../../components/lab-kit/Heatmap';
import { px } from '../../components/lab-kit/svg-utils';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import type { SmallGraph } from './depth';

interface Props {
  graph: SmallGraph;
  /** Colour id of each node (1-WL colour). */
  colors: readonly number[];
  /** Number of colour ids in use, for the palette. */
  palette: number;
  ariaLabel: string;
  testId?: string;
}

const HEIGHT = 112;
const R = 13;

/** Fill of colour id `id` out of `size`: evenly spaced stops of the viridis scale. */
export function wlFill(id: number, size: number): string {
  return heatColor(size <= 1 ? 0.5 : id / (size - 1), [0, 1], 'sequential');
}

/** Letter shown inside a node of colour id `id`: the colour is never the only cue. */
export const wlLetter = (id: number): string => String.fromCharCode(65 + id);

/** A small graph whose nodes carry a colour id (a letter and a viridis colour). */
export default function MiniGraph({ graph, colors, palette, ariaLabel, testId }: Props) {
  const { ref, width } = useMeasuredWidth(300, 200, 420);
  const pad = R + 8;
  const w = width - 2 * pad;
  const h = HEIGHT - 2 * pad;
  const at = (i: number): [number, number] => [pad + graph.layout[i][0] * w, pad + graph.layout[i][1] * h];
  return (
    <div ref={ref} className="gnn-box">
      <svg className="lk-plot gnn-graph" viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={HEIGHT} />
        <g aria-hidden="true">
          {graph.edges.map(([u, v]) => {
            const [x1, y1] = at(u);
            const [x2, y2] = at(v);
            return <line key={`${u}-${v}`} className="gnn-edge" x1={px(x1)} y1={px(y1)} x2={px(x2)} y2={px(y2)} />;
          })}
          {colors.map((id, i) => {
            const [x, y] = at(i);
            const fill = wlFill(id, palette);
            return (
              <g key={i}>
                <circle className="gnn-node" style={{ fill }} cx={px(x)} cy={px(y)} r={R} />
                <text className={`gnn-num ${darkTextOn(fill) ? 'gnn-t-dark' : 'gnn-t-light'}`} x={px(x)} y={px(y + 4)}>
                  {wlLetter(id)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
