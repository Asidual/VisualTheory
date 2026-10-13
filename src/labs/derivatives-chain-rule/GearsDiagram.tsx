import { formatNumber } from '../../components/lab-kit/format';
import { px } from '../../components/lab-kit/svg-utils';
import type { Gears } from './model';

const W = 360;
const H = 262;
const BAR_X = 166;
const BAR_MAX = 184;
const AXIS_X = 20;
const TEXT_X = 44;

interface Props {
  gears: Gears;
  /** Name of the variable that receives the nudge: x or w. */
  variable: string;
  /** Text next to the cogs, e.g. "× g′ =" and "× f′(u) =". */
  cogInnerLabel: string;
  cogOuterLabel: string;
  /** Label of the dashed outline in the last row. */
  actualLabel: string;
  ariaLabel: string;
  testId?: string;
}

/** Number as shown next to a bar: signed, 3 significant digits. */
const signed = (v: number): string => formatNumber(v);

/** A cog: a ring of dashes (the teeth) around a disc. */
function Cog({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g aria-hidden="true">
      <circle className="dcr-cog-teeth" cx={cx} cy={cy} r={14} />
      <circle className="dcr-cog-disc" cx={cx} cy={cy} r={10} />
      <circle className="dcr-cog-hub" cx={cx} cy={cy} r={3} />
    </g>
  );
}

function Bar({ y, height, value, scale, className }: { y: number; height: number; value: number; scale: number; className: string }) {
  const length = Number.isFinite(value) && scale > 0 ? Math.min(BAR_MAX, (Math.abs(value) / scale) * BAR_MAX) : 0;
  // A zero nudge still leaves a thin tick, so the row never looks empty.
  const width = value === 0 ? 2 : Math.max(2, length);
  return <rect className={`${className}${value < 0 ? ' dcr-bar-neg' : ''}`} x={BAR_X} y={y} width={px(width)} height={height} rx={2} />;
}

/**
 * The chain rule as two gears: a nudge dt enters, the inner gear multiplies it by g′, the outer one by f′(u).
 * Bar lengths are proportional to |value| (the longest bar fills the row), signs are in the labels.
 */
export default function GearsDiagram({ gears, variable, cogInnerLabel, cogOuterLabel, actualLabel, ariaLabel, testId }: Props) {
  const { dt, du, dy, dyActual, gPrime, fPrime } = gears;
  const scale = Math.max(Math.abs(dt), Math.abs(du), Math.abs(dy), Math.abs(dyActual));

  const rowDt = 32;
  const cogInner = 84;
  const rowDu = 136;
  const cogOuter = 188;
  const rowDy = 228;

  return (
    <svg className="dcr-gears" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="dcr-bg" width={W} height={H} />
      <g aria-hidden="true">
        <line className="dcr-flow" x1={AXIS_X} x2={AXIS_X} y1={rowDt + 8} y2={rowDy - 4} />
        <path className="dcr-flow-head" d={`M${AXIS_X - 5} ${rowDy - 10} L${AXIS_X} ${rowDy - 2} L${AXIS_X + 5} ${rowDy - 10}`} fill="none" />

        <text className="dcr-text" x={TEXT_X} y={rowDt + 5}>{`d${variable} = ${signed(dt)}`}</text>
        <Bar y={rowDt - 7} height={14} value={dt} scale={scale} className="dcr-bar" />

        <Cog cx={AXIS_X} cy={cogInner} />
        <text className="dcr-text dcr-text-gear" x={TEXT_X} y={cogInner + 5}>{`${cogInnerLabel} ${signed(gPrime)}`}</text>

        <text className="dcr-text" x={TEXT_X} y={rowDu + 5}>{`du = ${signed(du)}`}</text>
        <Bar y={rowDu - 7} height={14} value={du} scale={scale} className="dcr-bar" />

        <Cog cx={AXIS_X} cy={cogOuter} />
        <text className="dcr-text dcr-text-gear" x={TEXT_X} y={cogOuter + 5}>{`${cogOuterLabel} ${signed(fPrime)}`}</text>

        <text className="dcr-text" x={TEXT_X} y={rowDy - 3}>{`dy = ${signed(dy)}`}</text>
        <Bar y={rowDy - 14} height={12} value={dy} scale={scale} className="dcr-bar" />
        <text className="dcr-text dcr-text-actual" x={TEXT_X} y={rowDy + 15}>{`${actualLabel} ${signed(dyActual)}`}</text>
        <Bar y={rowDy + 3} height={12} value={dyActual} scale={scale} className="dcr-bar-out" />
      </g>
    </svg>
  );
}
