import { px } from '../../components/lab-kit/svg-utils';
import { T, getSchedule, type ScheduleKind } from './model';

const HEIGHT = 150;
const MARGIN = { top: 10, right: 12, bottom: 24, left: 34 };
const X_TICKS = [0, 250, 500, 750, 1000];
const Y_TICKS = [0, 0.5, 1];
const SAMPLES = 100;

interface Props {
  width: number;
  schedule: ScheduleKind;
  /** Current timestep, marked with a dot on the selected schedule. */
  t: number;
  ariaLabel: string;
  testId?: string;
}

/** Curves of abar_t for both schedules: the selected one solid, the other dashed (so color is not the only cue). */
export default function ScheduleChart({ width, schedule, t, ariaLabel, testId }: Props) {
  const plotW = width - MARGIN.left - MARGIN.right;
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom;
  const sx = (v: number) => MARGIN.left + (v / T) * plotW;
  const sy = (v: number) => MARGIN.top + (1 - v) * plotH;
  const curve = (kind: ScheduleKind) => {
    const { ab } = getSchedule(kind);
    let d = '';
    for (let i = 0; i <= SAMPLES; i++) {
      const step = Math.round((i * T) / SAMPLES);
      d += `${i === 0 ? 'M' : 'L'}${px(sx(step))} ${px(sy(ab[step]))}`;
    }
    return d;
  };
  const other: ScheduleKind = schedule === 'linear' ? 'cosine' : 'linear';
  const tNow = Math.min(T, Math.max(0, Math.round(t)));
  const abNow = getSchedule(schedule).ab[tNow];

  return (
    <svg className="df-chart" viewBox={`0 0 ${width} ${HEIGHT}`} width={width} height={HEIGHT} role="img" aria-label={ariaLabel} data-testid={testId}>
      <g aria-hidden="true">
        {Y_TICKS.map((v) => (
          <g key={v}>
            <line className="df-axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={sy(v)} y2={sy(v)} />
            <text className="df-tick" x={MARGIN.left - 6} y={sy(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {X_TICKS.map((v) => (
          <text key={v} className="df-tick" x={sx(v)} y={HEIGHT - 6} textAnchor={v === 0 ? 'start' : v === T ? 'end' : 'middle'}>
            {v}
          </text>
        ))}
        <path className="df-sched-other" d={curve(other)} />
        <path className="df-sched-selected" d={curve(schedule)} />
        <line className="df-cursor" x1={sx(tNow)} x2={sx(tNow)} y1={MARGIN.top} y2={MARGIN.top + plotH} />
        <circle className="df-cursor-dot" cx={px(sx(tNow))} cy={px(sy(abNow))} r={4.5} />
      </g>
    </svg>
  );
}
