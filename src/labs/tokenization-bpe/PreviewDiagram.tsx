import { nextPairPositions, type Training } from './model';
import { tintOf } from './Chips';

const WIDTH = 300;
const LABEL_W = 76;
const ROW_H = 32;
const TOP = 8;
const CHAR_W = 7.4;
const PAD = 11;
const GAP = 4;
const CHIP_H = 24;

interface Props {
  training: Training;
  k: number;
  /** Text read by assistive technology. */
  ariaLabel: string;
  tokensLabel: string;
  testId?: string;
}

/** The words of the corpus as chips in an SVG: the merges glue neighbouring chips together as k grows. */
export default function PreviewDiagram({ training, k, ariaLabel, tokensLabel, testId }: Props) {
  const state = training.states[k];
  const next = training.steps[k]?.pair;
  const fresh = k > 0 ? training.steps[k - 1].merged : null;
  const rows = training.corpus.types.slice(0, 5);
  const height = TOP + rows.length * ROW_H + 26;

  return (
    <svg className="lk-plot bpe-chart bpe-preview-svg" viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={ariaLabel} data-testid={testId}>
      <rect className="lk-plot-bg" width={WIDTH} height={height} />
      <g aria-hidden="true">
        {rows.map((word, i) => {
          const symbols = state[i];
          const marked = new Set<number>();
          if (next) for (const p of nextPairPositions(symbols, next)) marked.add(p).add(p + 1);
          let cx = LABEL_W;
          const cy = TOP + i * ROW_H;
          return (
            <g key={word.text}>
              <text className="bpe-svg-label" x={8} y={cy + 16}>
                {`${word.text} ×${word.count}`}
              </text>
              {symbols.map((symbol, j) => {
                const w = Array.from(symbol).length * CHAR_W + PAD;
                const x = cx;
                cx += w + GAP;
                const classes = [
                  'bpe-svg-chip',
                  `bpe-tint-${tintOf(symbol, training)}`,
                  marked.has(j) ? 'bpe-svg-chip-next' : '',
                  fresh !== null && symbol === fresh ? 'bpe-svg-chip-new' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <g key={j}>
                    <rect className={classes} x={x} y={cy} width={w} height={CHIP_H} rx={2} />
                    <text className="bpe-svg-text" x={x + w / 2} y={cy + 16}>
                      {symbol}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
        <text className="bpe-svg-label" x={8} y={height - 8}>
          {tokensLabel}
        </text>
      </g>
    </svg>
  );
}
