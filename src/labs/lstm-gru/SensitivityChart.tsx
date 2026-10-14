import { useMemo, useRef } from 'react';
import type { Lang } from '../../i18n';
import { exponentText, linePath, logDomain, logY, scaleX, tickExponents, timeTicks } from './chart';
import { useBoxWidth } from './hooks';
import type { Sensitivity } from './model';
import { fill, strings } from './strings';

const MIN_WIDTH = 240;
const MAX_WIDTH = 600;
const LEFT = 52;
const RIGHT = 14;
const KEY_H = 24; // row with the three line samples
const TOP = KEY_H + 8;
const PLOT_H = 190;
const AXIS_H = 40;

type SeriesId = 'rnn' | 'lstm' | 'gru';
const ORDER: SeriesId[] = ['rnn', 'lstm', 'gru'];

export interface SensitivityChartProps {
  sens: Sensitivity;
  /** Current step (1-based position of the cursor); 0 = no cursor. */
  step: number;
  lang: Lang;
  ariaLabel: string;
  testId?: string;
}

/**
 * Log-scale lines: how much the state at step 1 still moves the state at step t. Drawn at the real width of the column
 * (no horizontal scroll on phones). The three lines differ by dash pattern and thickness as well as by color.
 */
export default function SensitivityChart({ sens, step, lang, ariaLabel, testId }: SensitivityChartProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const width = useBoxWidth(boxRef, MIN_WIDTH, MAX_WIDTH);
  const T = sens.rnn.length;
  const height = TOP + PLOT_H + AXIS_H;
  const floorY = TOP + PLOT_H;
  const left = LEFT;
  const right = width - RIGHT;
  const domain = useMemo(() => logDomain([...sens.rnn, ...sens.lstm, ...sens.gru]), [sens]);
  const x = (t: number) => scaleX(t, 1, T, left + 6, right - 6);
  const y = (v: number) => logY(v, domain, TOP, PLOT_H);

  const label: Record<SeriesId, string> = {
    rnn: fill(strings.tagRnn, lang),
    lstm: fill(strings.tagLstm, lang),
    gru: fill(strings.tagGru, lang),
  };
  const keyWidth = (width - left - RIGHT) / 3;

  return (
    <div ref={boxRef} className="lg-box">
      <svg className="lk-plot lg-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          {ORDER.map((id, index) => {
            const kx = left + index * keyWidth;
            return (
              <g key={id} className={`lg-series-${id}`}>
                <path className="lg-line" d={`M${kx} ${KEY_H / 2 + 2} h22`} />
                <text className="lg-key-text" x={kx + 28} y={KEY_H / 2 + 6}>
                  {label[id]}
                </text>
              </g>
            );
          })}
          {tickExponents(domain).map((e) => (
            <g key={e}>
              <line className="lg-grid" x1={left} x2={right} y1={y(10 ** e)} y2={y(10 ** e)} />
              <text className="lg-tick" x={left - 6} y={y(10 ** e) + 4} textAnchor="end">
                10<tspan dy="-4" fontSize="80%">{exponentText(e)}</tspan>
              </text>
            </g>
          ))}
          <line className="lg-axis" x1={left} x2={right} y1={floorY} y2={floorY} />
          {timeTicks(T).map((t) => (
            <text key={t} className="lg-tick" x={x(t)} y={floorY + 15} textAnchor="middle">
              {t}
            </text>
          ))}
          {step >= 1 && step <= T && <line className="lg-cursor" x1={x(step)} x2={x(step)} y1={TOP} y2={floorY} />}
          {ORDER.map((id) => (
            <g key={id} className={`lg-series-${id}`}>
              <path className="lg-line" d={linePath(sens[id].map((v, i) => [x(i + 1), y(v)] as const))} />
              {step >= 1 && step <= T && <circle className="lg-dot" cx={x(step)} cy={y(sens[id][step - 1])} r={id === 'lstm' ? 4.5 : 3.5} />}
            </g>
          ))}
          <text className="lg-axis-label" x={(left + right) / 2} y={floorY + 33} textAnchor="middle">
            {fill(strings.chartX, lang)}
          </text>
        </g>
      </svg>
    </div>
  );
}
