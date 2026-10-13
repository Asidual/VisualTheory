import type { KeyboardEvent } from 'react';
import type { ForwardResult, Network } from './model';

const W = 480;
const GAP = 54;
const RADIUS = 18;
const TOP = 34;
const SIDE = 58;

export interface Selection {
  layer: number;
  index: number;
}

interface Props {
  net: Network;
  trace: ForwardResult;
  /** Layers 0 … step are computed and shown. */
  step: number;
  selected: Selection | null;
  /** When false (preview) the neurons are not focusable. */
  interactive: boolean;
  onSelect?(sel: Selection): void;
  /** One title per layer, shown above the column. */
  layerTitles: string[];
  neuronLabel(layer: number, index: number, computed: boolean): string;
  ariaLabel: string;
  /** Accessible name of the scrollable region around the diagram. */
  regionLabel: string;
  testId?: string;
}

/** Compact number for the inside of a circle: at most 5 characters. */
export function shortNumber(v: number): string {
  if (Math.abs(v) < 0.005) return '0';
  const r = Math.round(v * 100) / 100;
  return String(r).replace('-', '−');
}

export function layout(sizes: readonly number[]): { positions: { x: number; y: number }[][]; height: number } {
  const maxN = Math.max(...sizes);
  const height = TOP + maxN * GAP + 8;
  const cy = TOP + (maxN * GAP) / 2;
  const positions = sizes.map((n, l) => {
    const x = sizes.length === 1 ? W / 2 : SIDE + ((W - 2 * SIDE) * l) / (sizes.length - 1);
    return Array.from({ length: n }, (_, i) => ({ x, y: cy + (i - (n - 1) / 2) * GAP }));
  });
  return { positions, height };
}

/** The network as columns of circles joined by weighted lines, with the values of the forward pass. */
export default function NetworkDiagram({ net, trace, step, selected, interactive, onSelect, layerTitles, neuronLabel, ariaLabel, regionLabel, testId }: Props) {
  const { positions, height } = layout(net.sizes);
  const L = net.sizes.length - 1;
  const maxWeight = Math.max(...net.weights.flat(2).map(Math.abs), 1e-9);

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, sel: Selection) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(sel);
    }
  };

  return (
    <div className="lk-hscroll" tabIndex={0} role="region" aria-label={regionLabel}>
    <svg
      className="mlp-diagram"
      viewBox={`0 0 ${W} ${height}`}
      style={{ minWidth: W }}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
    >
      <rect className="mlp-bg" width={W} height={height} />
      <g aria-hidden="true">
        {layerTitles.map((title, l) => (
          <text key={l} className="mlp-layer-title" x={positions[l][0].x} y={18} textAnchor="middle">
            {title}
          </text>
        ))}
        {/* connections first, so that circles sit on top of them */}
        {net.weights.map((matrix, li) =>
          matrix.map((row, j) =>
            row.map((w, k) => {
              const from = positions[li][k];
              const to = positions[li + 1][j];
              const highlighted = selected !== null && selected.layer === li + 1 && selected.index === j;
              const width = 0.6 + 3.2 * Math.min(1, Math.abs(w) / maxWeight);
              return (
                <g key={`${li}-${j}-${k}`}>
                  <line
                    className={`mlp-edge ${w >= 0 ? 'mlp-pos' : 'mlp-neg'} ${highlighted ? 'mlp-hi' : selected ? 'mlp-dim' : ''}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    strokeWidth={width}
                  />
                  {highlighted && (
                    <text
                      className="mlp-weight"
                      x={from.x + (to.x - from.x) * 0.62}
                      y={from.y + (to.y - from.y) * 0.62 - 4}
                      textAnchor="middle"
                    >
                      {shortNumber(w)}
                    </text>
                  )}
                </g>
              );
            }),
          ),
        )}
      </g>
      {positions.map((column, l) =>
        column.map((p, i) => {
          const computed = l <= step;
          const value = l === 0 ? trace.input[i] : trace.layers[l - 1].a[i];
          const z = l === 0 ? undefined : trace.layers[l - 1].z[i];
          const isSelected = selected !== null && selected.layer === l && selected.index === i;
          const off = computed && l > 0 && l < L && net.hidden === 'relu' && value === 0;
          const scale = l === L ? (net.output === 'softmax' ? 1 : 2) : 2;
          const glow = computed ? Math.min(0.55, (Math.abs(value) / scale) * 0.55) : 0;
          const clickable = interactive && l > 0;
          return (
            <g
              key={`${l}-${i}`}
              className={`mlp-node${isSelected ? ' mlp-selected' : ''}${off ? ' mlp-off' : ''}${computed ? '' : ' mlp-pending'}`}
              transform={`translate(${p.x} ${p.y})`}
              tabIndex={clickable ? 0 : undefined}
              role={clickable ? 'button' : undefined}
              aria-pressed={clickable ? isSelected : undefined}
              aria-label={clickable ? neuronLabel(l, i, computed) : undefined}
              data-testid={clickable ? `neuron-${l}-${i}` : undefined}
              onMouseEnter={clickable ? () => onSelect?.({ layer: l, index: i }) : undefined}
              onFocus={clickable ? () => onSelect?.({ layer: l, index: i }) : undefined}
              onClick={clickable ? () => onSelect?.({ layer: l, index: i }) : undefined}
              onKeyDown={clickable ? (e) => onKeyDown(e, { layer: l, index: i }) : undefined}
            >
              <circle className="mlp-body" r={RADIUS} />
              <circle className="mlp-glow" r={RADIUS - 1} fillOpacity={glow} />
              <text className="mlp-value" textAnchor="middle" dy="0.35em" aria-hidden="true">
                {computed ? shortNumber(value) : '·'}
              </text>
              {l === 0 && (
                <text className="mlp-input-label" y={RADIUS + 12} textAnchor="middle" aria-hidden="true">
                  {`x${i + 1}`}
                </text>
              )}
              {z !== undefined && computed && l < L && (
                <title>{`z = ${shortNumber(z)}`}</title>
              )}
            </g>
          );
        }),
      )}
    </svg>
    </div>
  );
}
