import { formatNumber } from '../../components/lab-kit/format';
import { D, mean, variance, type Matrix } from './model';

const LEFT = 30;
const RIGHT = 14;
const TITLE_H = 20;
const AXIS_H = 24;
const PANEL_GAP = 10;
const MIN_STRIP = 12;
const MAX_STRIP = 22;
const STRIP_BUDGET = 150;

interface Props {
  before: Matrix;
  after: Matrix;
  axis: 'column' | 'row';
  /** Highlighted group, 0-based; -1 highlights nothing. */
  group: number;
  /** Half-range of the horizontal axis of each panel (the axis runs from -half to +half). */
  halfBefore: number;
  halfAfter: number;
  /** Drawing width in px (measured), so that the text keeps its size. */
  width: number;
  titleBefore: string;
  titleAfter: string;
  ariaLabel: string;
  testId?: string;
}

const groupsOf = (m: Matrix, axis: 'column' | 'row'): number[][] =>
  axis === 'column' ? Array.from({ length: D }, (_, j) => m.map((row) => row[j])) : m.map((row) => row.slice());

const finite = (v: number, fallback = 0) => (Number.isFinite(v) ? v : fallback);

/**
 * Two stacked dot plots on their own axes: before (top) and after (bottom) the normalization. One strip per group
 * (a feature for BatchNorm, an example for LayerNorm and RMSNorm); the dots are the values of the group, the dark tick
 * their mean and the bar mean ± one standard deviation. The highlighted group is drawn in the path color.
 */
export default function DotPlot({
  before,
  after,
  axis,
  group,
  halfBefore,
  halfAfter,
  width,
  titleBefore,
  titleAfter,
  ariaLabel,
  testId,
}: Props) {
  const strips = axis === 'column' ? D : before.length;
  const stripH = Math.min(MAX_STRIP, Math.max(MIN_STRIP, STRIP_BUDGET / strips));
  const panelH = TITLE_H + strips * stripH + AXIS_H;
  const height = 2 * panelH + PANEL_GAP;
  const plotW = Math.max(40, width - LEFT - RIGHT);
  const labelEvery = stripH >= 14 || strips <= 8 ? 1 : 2;

  const panel = (m: Matrix, half: number, title: string, top: number, key: string) => {
    const x = (v: number) => LEFT + ((Math.min(half, Math.max(-half, finite(v))) + half) / (2 * half)) * plotW;
    const groups = groupsOf(m, axis);
    const ticks = [-half, -half / 2, 0, half / 2, half];
    const stripsTop = top + TITLE_H;
    const axisY = stripsTop + strips * stripH;
    return (
      <g key={key}>
        <text className="nm-panel-title" x={LEFT} y={top + 13}>
          {title}
        </text>
        {ticks.map((t) => (
          <line key={t} className={t === 0 ? 'nm-zero' : 'nm-axis'} x1={x(t)} x2={x(t)} y1={stripsTop} y2={axisY} opacity={t === 0 ? 1 : 0.35} />
        ))}
        {groups.map((values, g) => {
          const yc = stripsTop + (g + 0.5) * stripH;
          const mu = mean(values);
          const sd = Math.sqrt(variance(values));
          const hl = g === group;
          return (
            <g key={g}>
              {hl && <rect className="nm-strip-bg" x={LEFT} y={stripsTop + g * stripH} width={plotW} height={stripH} />}
              {(g % labelEvery === 0 || hl) && (
                <text className={hl ? 'nm-strip-label nm-strip-label-hl' : 'nm-strip-label'} x={LEFT - 6} y={yc + 4} textAnchor="end">
                  {g + 1}
                </text>
              )}
              <line className={hl ? 'nm-whisker-hl' : 'nm-whisker'} x1={x(mu - sd)} x2={x(mu + sd)} y1={yc} y2={yc} />
              {values.map((v, k) => (
                <circle key={k} className={hl ? 'nm-dot-hl' : 'nm-dot'} cx={x(v)} cy={yc} r={hl ? 3.6 : 3} />
              ))}
              <line className="nm-meantick" x1={x(mu)} x2={x(mu)} y1={yc - stripH * 0.4} y2={yc + stripH * 0.4} />
            </g>
          );
        })}
        <line className="nm-axis" x1={LEFT} x2={LEFT + plotW} y1={axisY} y2={axisY} />
        {ticks.map((t) => (
          <text key={`l${t}`} className="nm-tick" x={x(t)} y={axisY + 16} textAnchor={t === -half ? 'start' : t === half ? 'end' : 'middle'}>
            {formatNumber(t, 3).replace('-', '−')}
          </text>
        ))}
      </g>
    );
  };

  return (
    <svg
      className="nm-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
    >
      <g aria-hidden="true">
        {panel(before, halfBefore, titleBefore, 0, 'before')}
        {panel(after, halfAfter, titleAfter, panelH + PANEL_GAP, 'after')}
      </g>
    </svg>
  );
}
