import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { useMeasuredWidth } from '../normalization/useMeasuredWidth';
import type { Stage, StageKind } from './model';
import { stageLongName, stageNames, strings } from './strings';

const X0 = 36; // x of the residual stream
const BOX_H = 28;
const ROW = 76;
const HEADER = 20;
const LN_X = X0 + 30;
const LN_W = 72;
const GAP = 16;

interface Props {
  lang: Lang;
  stages: readonly Stage[];
  /** Causal mask on (default) or off: changes only the label of the attention box. */
  masked?: boolean;
  stage: number;
  /** ‖x‖ of the residual stream for each stage where it is available (embed, sums), else undefined. */
  streamNorms: readonly (number | undefined)[];
  /** Click and keyboard handler; omit for a static picture (the preview). */
  onSelect?(stage: number): void;
  ariaLabel: string;
  groupLabel: string;
  testId?: string;
}

const boxClass: Partial<Record<StageKind, string>> = {
  embed: 'tb-box-io',
  lnf: 'tb-box-norm',
  out: 'tb-box-io',
  ln1: 'tb-box-norm',
  ln2: 'tb-box-norm',
  attn: 'tb-box-attn',
  mlp: 'tb-box-mlp',
};

function nodeLabel(kind: StageKind, lang: Lang, masked: boolean): string {
  if (kind === 'attn') return masked ? (lang === 'it' ? 'MHA mascherata' : 'Masked MHA') : 'MHA';
  if (kind === 'mlp') return 'MLP (GELU)';
  if (kind === 'out') return stageNames.out.long[lang];
  if (kind === 'embed') return stageNames.embed.long[lang];
  return stageNames[kind].short[lang];
}

function Arrow({ x, y, dir }: { x: number; y: number; dir: 1 | -1 }) {
  return <polygon className="tb-arrow" points={`${x - 7 * dir},${y - 4} ${x},${y} ${x - 7 * dir},${y + 4}`} />;
}

/**
 * The block as a picture: the residual stream is the vertical line; every sublayer taps it (dot), reads a LayerNorm copy,
 * and adds its result back in a ⊕ circle. Each box is a stage; the selected one is drawn in inverted colours.
 * Drawn at the real width of its container, so the text keeps its size on a phone.
 */
export default function Diagram({ lang, stages, masked = true, stage, streamNorms, onSelect, ariaLabel, groupLabel, testId }: Props) {
  const [ref, width] = useMeasuredWidth(300, 520, 420);
  const nodeRefs = useRef<(SVGGElement | null)[]>([]);
  const interactive = onSelect !== undefined;
  const nBlocks = stages.filter((s) => s.kind === 'res2').length;

  // Positions, computed top to bottom.
  const embedY = 6;
  const blocksTop = embedY + BOX_H + 30;
  const blockH = HEADER + 2 * ROW + 2;
  const finalY = blocksTop + nBlocks * (blockH + 6) + 6;
  const outY = finalY + BOX_H + 18;
  const height = outY + BOX_H + 8;
  const subX = LN_X + LN_W + GAP;
  const subW = Math.max(110, Math.min(150, width - subX - 12));

  const select = (index: number) => onSelect?.(index);
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const last = stages.length - 1;
    const target =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? Math.min(last, stage + 1)
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? Math.max(0, stage - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (target !== null) {
      event.preventDefault();
      select(target);
      nodeRefs.current[target]?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      select(index);
    }
  };

  const node = (index: number, children: ReactNode, name: string) => {
    const selected = index === stage;
    const className = `tb-node${selected ? ' tb-node-selected' : ''}`;
    if (!interactive) {
      return (
        <g key={index} className={className}>
          {children}
        </g>
      );
    }
    return (
      <g
        key={index}
        ref={(el) => {
          nodeRefs.current[index] = el;
        }}
        className={className}
        role="button"
        tabIndex={selected ? 0 : -1}
        aria-pressed={selected}
        aria-label={name}
        data-stage={index}
        onClick={() => select(index)}
        onKeyDown={(event) => onKeyDown(event, index)}
      >
        {children}
      </g>
    );
  };

  const fullName = (s: Stage) =>
    s.block > 0 ? `${stageLongName(s.kind, lang, masked)}, ${strings.blockWord[lang].toLowerCase()} ${s.block}` : stageLongName(s.kind, lang, masked);

  const normText = (index: number, x: number, y: number) =>
    streamNorms[index] === undefined ? null : (
      <text key={`n${index}`} className="tb-note-strong" x={x} y={y}>
        {`‖x‖ = ${formatNumber(streamNorms[index] as number, 3)}`}
      </text>
    );

  const items: ReactNode[] = [];
  const streamBottom = finalY;

  // The stream and the block frames go first, so the boxes are drawn above them.
  items.push(<line key="stream" className="tb-stream" x1={X0} x2={X0} y1={embedY + BOX_H} y2={streamBottom} />);
  for (let b = 0; b < nBlocks; b++) {
    const top = blocksTop + b * (blockH + 6);
    items.push(
      <g key={`frame${b}`}>
        <rect className="tb-block-frame" x={6} y={top} width={width - 12} height={blockH} rx={6} />
        <text className="tb-note" x={X0 + 14} y={top + 14}>
          {`${strings.blockWord[lang]} ${b + 1}`}
        </text>
      </g>,
    );
  }

  const embedIndex = 0;
  items.push(
    node(
      embedIndex,
      <>
        <rect className="tb-box tb-box-io" x={8} y={embedY} width={Math.min(210, width - 16)} height={BOX_H} rx={4} />
        <text className="tb-label" x={16} y={embedY + 18}>
          {nodeLabel('embed', lang, masked)}
        </text>
      </>,
      fullName(stages[embedIndex]),
    ),
    normText(embedIndex, X0 + 14, embedY + BOX_H + 17),
  );

  for (let b = 0; b < nBlocks; b++) {
    const top = blocksTop + b * (blockH + 6);
    for (let r = 0; r < 2; r++) {
      const base = 1 + b * 6 + r * 3;
      const rowTop = top + HEADER + r * ROW;
      const tapY = rowTop + 16;
      const addY = tapY + 34;
      const subKind: StageKind = r === 0 ? 'attn' : 'mlp';
      const subCx = subX + subW / 2;
      items.push(
        <g key={`wires${b}${r}`} aria-hidden="true">
          <circle className="tb-tap" cx={X0} cy={tapY} r={4} />
          <path className="tb-wire" d={`M ${X0} ${tapY} H ${LN_X - 1}`} />
          <Arrow x={LN_X} y={tapY} dir={1} />
          <path className="tb-wire" d={`M ${LN_X + LN_W} ${tapY} H ${subX - 1}`} />
          <Arrow x={subX} y={tapY} dir={1} />
          <path className="tb-wire" d={`M ${subCx} ${tapY + BOX_H / 2} V ${addY} H ${X0 + 12}`} />
          <Arrow x={X0 + 11} y={addY} dir={-1} />
        </g>,
        node(
          base,
          <>
            <rect className={`tb-box ${boxClass[stages[base].kind]}`} x={LN_X} y={tapY - BOX_H / 2} width={LN_W} height={BOX_H} rx={4} />
            <text className="tb-label" x={LN_X + LN_W / 2} y={tapY + 4} textAnchor="middle">
              {nodeLabel(stages[base].kind, lang, masked)}
            </text>
          </>,
          fullName(stages[base]),
        ),
        node(
          base + 1,
          <>
            <rect className={`tb-box ${boxClass[subKind]}`} x={subX} y={tapY - BOX_H / 2} width={subW} height={BOX_H} rx={4} />
            <text className="tb-label" x={subCx} y={tapY + 4} textAnchor="middle">
              {nodeLabel(subKind, lang, masked)}
            </text>
          </>,
          fullName(stages[base + 1]),
        ),
        node(
          base + 2,
          <>
            <circle className="tb-add" cx={X0} cy={addY} r={11} />
            <path className="tb-plus" d={`M ${X0 - 5} ${addY} H ${X0 + 5} M ${X0} ${addY - 5} V ${addY + 5}`} />
            {/* a transparent, larger target for fingers */}
            <circle cx={X0} cy={addY} r={16} fill="transparent" />
          </>,
          fullName(stages[base + 2]),
        ),
        normText(base + 2, X0 + 18, addY + 17),
      );
    }
  }

  const lnfIndex = stages.length - 2;
  const outIndex = stages.length - 1;
  items.push(
    <g key="final-wires" aria-hidden="true">
      <line className="tb-wire" x1={X0} x2={X0} y1={finalY + BOX_H} y2={outY - 1} />
      <polygon className="tb-arrow" points={`${X0 - 4},${outY - 7} ${X0},${outY} ${X0 + 4},${outY - 7}`} />
    </g>,
    node(
      lnfIndex,
      <>
        <rect className="tb-box tb-box-norm" x={8} y={finalY} width={Math.min(150, width - 16)} height={BOX_H} rx={4} />
        <text className="tb-label" x={16} y={finalY + 18}>
          {nodeLabel('lnf', lang, masked)}
        </text>
      </>,
      fullName(stages[lnfIndex]),
    ),
    node(
      outIndex,
      <>
        <rect className="tb-box tb-box-io" x={8} y={outY} width={Math.min(230, width - 16)} height={BOX_H} rx={4} />
        <text className="tb-label" x={16} y={outY + 18}>
          {nodeLabel('out', lang, masked)}
        </text>
      </>,
      fullName(stages[outIndex]),
    ),
  );

  return (
    <div ref={ref}>
      <svg
        className="lk-plot tb-diagram"
        viewBox={`0 0 ${width} ${height}`}
        role={interactive ? 'group' : 'img'}
        aria-label={interactive ? groupLabel : ariaLabel}
        data-testid={testId}
        data-stage={stage}
      >
        <rect className="lk-plot-bg" width={width} height={height} />
        {items}
      </svg>
    </div>
  );
}

