import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../../components/lab-kit/format';
import { exponentText, labelledLayers, logDomain, logY, tickExponents } from './chart';

const MAX_WIDTH = 520; // drawing width before the first measurement, and the upper bound
const MIN_WIDTH = 300; // below this the region scrolls instead of shrinking the text
const LEFT = 58;
const RIGHT = 12;
const TOP = 16;
const PLOT_H = 190;
const AXIS_H = 52; // tick numbers + two lines of axis labels
const TOTAL_BAR_SLOT = 48;
const TOTAL_GAP = 18;
const MAX_BAR = 30;

export interface BarChartProps {
  /** One value per layer, layer 1 first. */
  values: readonly number[];
  /** Same length as `values`, drawn as a narrower bar on top when given (gradients after clipping). */
  overlay?: readonly number[];
  /** Total norm before (and, with clipping on, after) clipping: two extra bars at the right. Omit to hide them. */
  totals?: { before: number; after: number; clip: boolean; threshold: number };
  xLabel: string;
  xLabelBackward: string;
  totalLabel: string;
  beforeLabel: string;
  afterLabel: string;
  thresholdLabel: string;
  ariaLabel: string;
  /** Accessible name of the scrollable region around the chart. */
  regionLabel: string;
  testId?: string;
}

const short = (v: number) => formatNumber(v, 2);

/**
 * Log-scale bars, one per layer from the input (left) to the output (right). Backpropagation runs from right to left.
 * Solid bar = value before clipping; narrow bar on top = after clipping; dashed line = clipping threshold τ.
 */
export default function BarChart({
  values,
  overlay,
  totals,
  xLabel,
  xLabelBackward,
  totalLabel,
  beforeLabel,
  afterLabel,
  thresholdLabel,
  ariaLabel,
  regionLabel,
  testId,
}: BarChartProps) {
  // Draw at the real width of the column, so the text keeps its size and the totals stay visible on phones.
  const regionRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(MAX_WIDTH);
  useEffect(() => {
    const el = regionRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, entry.contentRect.width))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const depth = values.length;
  const totalsW = totals ? TOTAL_GAP + (totals.clip ? 2 * TOTAL_BAR_SLOT : TOTAL_BAR_SLOT) : 0;
  const layersW = width - LEFT - RIGHT - totalsW;
  const pitch = layersW / depth;
  const barW = Math.min(MAX_BAR, pitch * 0.72);
  const height = TOP + PLOT_H + AXIS_H;

  const domainValues = [...values, ...(overlay ?? [])];
  if (totals) domainValues.push(totals.before, ...(totals.clip ? [totals.after, totals.threshold] : []));
  const domain = logDomain(domainValues);
  const y = (v: number) => logY(v, domain, TOP, PLOT_H);
  const floorY = TOP + PLOT_H;
  const layerX = (l: number) => LEFT + (l - 1) * pitch + (pitch - barW) / 2; // left edge of the bar of layer l
  const labelled = labelledLayers(depth);
  const clippedAny = overlay !== undefined && overlay.some((v, i) => v < values[i] * 0.999999);

  const valueLabel = (text: string, x: number, barTop: number, anchor: 'start' | 'middle' | 'end') => {
    const above = barTop - 4 >= TOP + 8;
    return (
      <text className={above ? 'vg-value' : 'vg-value vg-value-inside'} x={x} y={above ? barTop - 4 : barTop + 12} textAnchor={anchor}>
        {text}
      </text>
    );
  };

  const totalBars = (() => {
    if (!totals) return null;
    const x0 = LEFT + layersW + TOTAL_GAP;
    const slot = (k: number) => x0 + k * TOTAL_BAR_SLOT + (TOTAL_BAR_SLOT - Math.min(MAX_BAR, TOTAL_BAR_SLOT * 0.6)) / 2;
    const w = Math.min(MAX_BAR, TOTAL_BAR_SLOT * 0.6);
    const items = [{ k: 0, value: totals.before, cls: 'vg-bar', label: totals.clip ? beforeLabel : totalLabel }];
    if (totals.clip) items.push({ k: 1, value: totals.after, cls: 'vg-bar-clipped', label: afterLabel });
    return (
      <g data-testid="vg-totals">
        {items.map((item) => (
          <g key={item.k}>
            <rect className={item.cls} x={slot(item.k)} y={y(item.value)} width={w} height={Math.max(0, floorY - y(item.value))} rx={1} />
            {valueLabel(short(item.value), slot(item.k) + w / 2, y(item.value), 'middle')}
            <text className="vg-tick" x={slot(item.k) + w / 2} y={floorY + 14} textAnchor="middle">
              {item.label}
            </text>
          </g>
        ))}
        {totals.clip && (
          <text className="vg-tick" x={x0 + TOTAL_BAR_SLOT} y={floorY + 28} textAnchor="middle">
            {totalLabel}
          </text>
        )}
      </g>
    );
  })();

  const thresholdY = totals?.clip ? y(totals.threshold) : null;

  return (
    <div ref={regionRef} className="lk-hscroll" tabIndex={0} role="region" aria-label={regionLabel}>
      <svg
        className="lk-plot vg-chart"
        viewBox={`0 0 ${width} ${height}`}
        style={{ minWidth: width }}
        role="img"
        aria-label={ariaLabel}
        data-testid={testId}
      >
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {tickExponents(domain).map((e) => (
            <g key={e}>
              <line className="vg-grid" x1={LEFT} x2={width - RIGHT} y1={y(10 ** e)} y2={y(10 ** e)} />
              <text className="vg-tick" x={LEFT - 6} y={y(10 ** e) + 4} textAnchor="end">
                10<tspan dy="-4" fontSize="80%">{exponentText(e)}</tspan>
              </text>
            </g>
          ))}
          <line className="vg-axis" x1={LEFT} x2={width - RIGHT} y1={floorY} y2={floorY} />

          {values.map((v, i) => (
            <rect key={i} className="vg-bar" x={layerX(i + 1)} y={y(v)} width={barW} height={Math.max(0, floorY - y(v))} rx={1} />
          ))}
          {clippedAny &&
            overlay?.map((v, i) => (
              <rect
                key={i}
                className="vg-bar-clipped"
                x={layerX(i + 1) + barW * 0.2}
                y={y(v)}
                width={barW * 0.6}
                height={Math.max(0, floorY - y(v))}
                rx={1}
              />
            ))}
          {valueLabel(short(values[0]), layerX(1), y(values[0]), 'start')}
          {depth > 1 && valueLabel(short(values[depth - 1]), layerX(depth) + barW, y(values[depth - 1]), 'end')}

          {labelled.map((l) => (
            <text key={l} className="vg-tick" x={layerX(l) + barW / 2} y={floorY + 14} textAnchor="middle">
              {l}
            </text>
          ))}
          {totalBars}
          {thresholdY !== null && (
            <g>
              <line className="vg-threshold" x1={LEFT} x2={width - RIGHT} y1={thresholdY} y2={thresholdY} />
              <text className="vg-threshold-label" x={LEFT + 4} y={thresholdY - 4}>
                {thresholdLabel}
              </text>
            </g>
          )}
          <text className="vg-axis-label" x={LEFT} y={floorY + 30}>
            {xLabel}
          </text>
          <text className="vg-axis-label" x={LEFT} y={floorY + 46}>
            {xLabelBackward}
          </text>
        </g>
      </svg>
    </div>
  );
}
