import { useRef, type ReactNode } from 'react';
import type { Lang } from '../../i18n';
import { formatNumber } from '../../components/lab-kit/format';
import { apertureRadius, finite, pipeWidth } from './chart';
import { useBoxWidth } from './hooks';
import type { CellKind, GruStep, LstmStep } from './model';
import { fill, strings } from './strings';

const MIN_WIDTH = 240;
const MAX_WIDTH = 520;
const HEIGHT = 222;
const PAD = 12;
const R = 14; // radius of a valve ring
const Y_LINE = 50; // the main memory line
const Y_VALVE = 112;
const Y_CAND = 172;
const Y_TANH = 84; // the tanh box on the read path
const Y_HIDDEN = 190; // the LSTM hidden-state line

export interface CellDiagramProps {
  cell: CellKind;
  lang: Lang;
  /** Step shown (0 = before the first input) and sequence length. */
  step: number;
  T: number;
  /** The state after `step` (null at step 0). */
  lstm: LstmStep | null;
  gru: GruStep | null;
  testId?: string;
}

const num = (v: number) => formatNumber(finite(v), 3);

/** One valve: a ring whose inner disc is as large as the gate is open. `side` places the labels. */
function Valve(props: {
  x: number;
  y: number;
  value: number | null;
  tone: string;
  name: string;
  symbol: string;
  side: 'below' | 'left' | 'right';
}) {
  const { x, y, value, tone, name, symbol, side } = props;
  const text = `${symbol}=${value === null ? '–' : num(value)}`;
  const nameAt = side === 'below' ? { x, y: y + R + 13, anchor: 'middle' as const } : side === 'left' ? { x: x - R - 6, y: y - 2, anchor: 'end' as const } : { x: x + R + 6, y: y - 2, anchor: 'start' as const };
  const valueAt = { ...nameAt, y: nameAt.y + 13 };
  return (
    <g>
      <circle className="lg-ring" cx={x} cy={y} r={R} />
      {value !== null && <circle className={`lg-open-${tone}`} cx={x} cy={y} r={apertureRadius(value, R - 3)} />}
      <text className="lg-name" x={nameAt.x} y={nameAt.y} textAnchor={nameAt.anchor}>
        {name}
      </text>
      <text className="lg-value" x={valueAt.x} y={valueAt.y} textAnchor={valueAt.anchor}>
        {text}
      </text>
    </g>
  );
}

function Pipe(props: { d: string; value: number; className?: string }) {
  return <path className={`lg-pipe${props.className ? ` ${props.className}` : ''}`} d={props.d} strokeWidth={pipeWidth(props.value)} />;
}

function Arrow({ x, y, className }: { x: number; y: number; className: string }) {
  return <polygon className={className} points={`${x},${y} ${x - 8},${y - 5} ${x - 8},${y + 5}`} />;
}

function Node({ x, y, w, label, value }: { x: number; y: number; w: number; label: string; value: number | null }): ReactNode {
  return (
    <g>
      <rect className="lg-node" x={x - w / 2} y={y - 11} width={w} height={22} rx={3} />
      <text className="lg-value" x={x} y={y + 4} textAnchor="middle">
        <tspan className="lg-sym">{label}</tspan>
        {`=${value === null ? '–' : num(value)}`}
      </text>
    </g>
  );
}

/**
 * A one-unit LSTM or GRU cell drawn as pipes and valves. Drawn at the measured width of its box so that the text keeps
 * its size on phones. A valve that sits on a line multiplies it; a valve on a side pipe limits what is written.
 */
export default function CellDiagram({ cell, lang, step, T, lstm, gru, testId }: CellDiagramProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const W = useBoxWidth(boxRef, MIN_WIDTH, MAX_WIDTH);
  const right = W - PAD;

  const ariaLabel =
    cell === 'lstm'
      ? lstm
        ? fill(strings.diagramAriaLstm, lang, { k: step, T, f: num(lstm.f), i: num(lstm.i), o: num(lstm.o), c: num(lstm.c), h: num(lstm.h) })
        : fill(strings.diagramAriaStart, lang, { cell: 'LSTM' })
      : gru
        ? fill(strings.diagramAriaGru, lang, { k: step, T, z: num(gru.z), keep: num(gru.keep), r: num(gru.r), h: num(gru.h) })
        : fill(strings.diagramAriaStart, lang, { cell: 'GRU' });

  let body: ReactNode;
  if (cell === 'lstm') {
    const xF = 0.16 * W;
    const xP = 0.46 * W;
    const xO = 0.86 * W;
    const cPrev = lstm?.cPrev ?? 0;
    const kept = lstm?.kept ?? 0;
    const c = lstm?.c ?? 0;
    const hPrev = lstm?.hPrev ?? 0;
    const h = lstm?.h ?? 0;
    const cand = lstm?.candidate ?? 0;
    const write = lstm ? lstm.i * lstm.candidate : 0;
    const yO = 128; // output valve, below the tanh box
    body = (
      <>
        {/* cell-state line (top) */}
        <text className="lg-end" x={PAD} y={Y_LINE - 22}>{`${fill(strings.labelCprev, lang)}=${num(cPrev)}`}</text>
        <text className="lg-end" x={right} y={Y_LINE - 22} textAnchor="end">{`${fill(strings.labelC, lang)}=${num(c)}`}</text>
        <Pipe d={`M${PAD} ${Y_LINE} H${xF - R}`} value={cPrev} />
        <Pipe d={`M${xF + R} ${Y_LINE} H${xP - 9}`} value={kept} />
        <Pipe d={`M${xP + 9} ${Y_LINE} H${right - 8}`} value={c} />
        <Arrow x={right} y={Y_LINE} className="lg-arrow" />
        <Valve x={xF} y={Y_LINE} value={lstm?.f ?? null} tone="forget" name={fill(strings.gateForget, lang)} symbol="fₜ" side="below" />
        <circle className="lg-op-bg" cx={xP} cy={Y_LINE} r={9} />
        <text className="lg-op" x={xP} y={Y_LINE + 5} textAnchor="middle">+</text>

        {/* write path: candidate -> input valve -> plus */}
        <Pipe d={`M${xP} ${Y_CAND - 11} V${Y_VALVE + R}`} value={cand} />
        <Pipe d={`M${xP} ${Y_VALVE - R} V${Y_LINE + 9}`} value={write} />
        <Valve x={xP} y={Y_VALVE} value={lstm?.i ?? null} tone="input" name={fill(strings.gateInput, lang)} symbol="iₜ" side="left" />
        <Node x={xP} y={Y_CAND} w={Math.min(96, 0.4 * W)} label={fill(strings.nodeCandidateC, lang)} value={lstm ? lstm.candidate : null} />

        {/* read path: tap of c -> tanh -> output valve -> hidden state */}
        <Pipe d={`M${xO} ${Y_LINE} V${Y_TANH - 10}`} value={c} className="lg-pipe-out" />
        <rect className="lg-node" x={xO - 21} y={Y_TANH - 10} width={42} height={20} rx={3} />
        <text className="lg-value" x={xO} y={Y_TANH + 4} textAnchor="middle">tanh</text>
        <Pipe d={`M${xO} ${Y_TANH + 10} V${yO - R}`} value={Math.tanh(c)} className="lg-pipe-out" />
        <Pipe d={`M${xO} ${yO + R} V${Y_HIDDEN}`} value={h} className="lg-pipe-out" />
        <Valve x={xO} y={yO} value={lstm?.o ?? null} tone="output" name={fill(strings.gateOutput, lang)} symbol="oₜ" side="left" />

        {/* hidden-state line (bottom) */}
        <Pipe d={`M${PAD} ${Y_HIDDEN} H${xO}`} value={hPrev} />
        <Pipe d={`M${xO} ${Y_HIDDEN} H${right - 8}`} value={h} />
        <Arrow x={right} y={Y_HIDDEN} className="lg-arrow" />
        <text className="lg-end" x={PAD} y={Y_HIDDEN + 18}>{`${fill(strings.labelHprev, lang)}=${num(hPrev)}`}</text>
        <text className="lg-end" x={right} y={Y_HIDDEN + 18} textAnchor="end">{`${fill(strings.labelH, lang)}=${num(h)}`}</text>
      </>
    );
  } else {
    const xK = 0.3 * W;
    const xP = 0.62 * W;
    const xR = 0.1 * W;
    const hPrev = gru?.hPrev ?? 0;
    const kept = gru?.kept ?? 0;
    const h = gru?.h ?? 0;
    const cand = gru?.candidate ?? 0;
    const write = gru ? gru.z * gru.candidate : 0;
    const resetFlow = gru ? gru.r * gru.hPrev : 0;
    body = (
      <>
        {/* state line (top) */}
        <text className="lg-end" x={PAD} y={Y_LINE - 22}>{`${fill(strings.labelHprev, lang)}=${num(hPrev)}`}</text>
        <text className="lg-end" x={right} y={Y_LINE - 22} textAnchor="end">{`${fill(strings.labelH, lang)}=${num(h)}`}</text>
        <Pipe d={`M${PAD} ${Y_LINE} H${xK - R}`} value={hPrev} />
        <Pipe d={`M${xK + R} ${Y_LINE} H${xP - 9}`} value={kept} />
        <Pipe d={`M${xP + 9} ${Y_LINE} H${right - 8}`} value={h} />
        <Arrow x={right} y={Y_LINE} className="lg-arrow" />
        <Valve x={xK} y={Y_LINE} value={gru?.keep ?? null} tone="keep" name={fill(strings.gateKeep, lang)} symbol="1−zₜ" side="below" />
        <circle className="lg-op-bg" cx={xP} cy={Y_LINE} r={9} />
        <text className="lg-op" x={xP} y={Y_LINE + 5} textAnchor="middle">+</text>

        {/* write path: candidate -> update valve -> plus */}
        <Pipe d={`M${xP} ${Y_CAND - 11} V${Y_VALVE + R}`} value={cand} />
        <Pipe d={`M${xP} ${Y_VALVE - R} V${Y_LINE + 9}`} value={write} />
        <Valve x={xP} y={Y_VALVE} value={gru?.z ?? null} tone="write" name={fill(strings.gateUpdate, lang)} symbol="zₜ" side="right" />
        <Node x={xP} y={Y_CAND} w={Math.min(96, 0.4 * W)} label={fill(strings.nodeCandidateH, lang)} value={gru ? gru.candidate : null} />

        {/* reset path: tap of the old state -> reset valve -> candidate */}
        <Pipe d={`M${xR} ${Y_LINE} V${Y_VALVE - R}`} value={hPrev} className="lg-pipe-reset" />
        <Valve x={xR} y={Y_VALVE} value={gru?.r ?? null} tone="reset" name={fill(strings.gateReset, lang)} symbol="rₜ" side="right" />
        <Pipe d={`M${xR} ${Y_VALVE + R} V${Y_CAND} H${xP - Math.min(96, 0.4 * W) / 2}`} value={resetFlow} className="lg-pipe-reset" />
      </>
    );
  }

  return (
    <div ref={boxRef} className="lg-box">
      <svg className="lk-plot lg-svg" viewBox={`0 0 ${W} ${HEIGHT}`} role="img" aria-label={ariaLabel} data-testid={testId}>
        <rect className="lk-plot-bg" width={W} height={HEIGHT} />
        <g aria-hidden="true">{body}</g>
      </svg>
    </div>
  );
}
