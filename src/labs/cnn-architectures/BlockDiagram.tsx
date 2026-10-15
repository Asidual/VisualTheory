import type { Lang } from '../../i18n';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import { boxText, describeBlock, type BlockSpec } from './blocks';

const r1 = (v: number): number => Math.round(v * 10) / 10;

const BOX_H = 24;
const GAP = 14;
const PAD = 8;
const SKIP_LANE = 26;
const CHAR_W = 6.4;

interface Props {
  spec: BlockSpec;
  lang: Lang;
  testId?: string;
}

/** A block drawn as boxes and arrows: input on top, branches in the middle, join at the bottom. */
export default function BlockDiagram({ spec, lang, testId }: Props) {
  const { ref, width } = useMeasuredWidth(340, 260, 560);
  const nb = spec.branches.length;
  const left = PAD + (spec.skip ? SKIP_LANE : 0);
  const regionW = width - left - PAD;
  const colW = regionW / nb;
  const maxLen = Math.max(...spec.branches.map((chain) => chain.length));
  const longest = Math.max(...spec.branches.flat().map((b) => boxText(b, lang).length));
  const boxW = r1(Math.min(colW - 8, nb === 1 ? 200 : 130, Math.max(longest * CHAR_W + 16, 60)));
  const cx = (i: number) => r1(left + colW * (i + 0.5));
  const centerX = r1(left + regionW / 2);

  const inputY = 14;
  const chainTop = inputY + 24;
  const rowY = (j: number) => chainTop + j * (BOX_H + GAP);
  const joinTop = rowY(maxLen) - 2;
  const hasJoin = spec.join !== undefined;
  const joinH = spec.join === 'concat' ? 22 : 20;
  const joinCenterY = r1(joinTop + joinH / 2);
  const outY = hasJoin ? joinTop + joinH : rowY(maxLen) - GAP;
  const height = Math.round(outY + 26);
  const joinW = spec.join === 'concat' ? 76 : 20;

  const arrowHead = (x: number, y: number) => `M${r1(x - 3.5)} ${r1(y - 6)}L${r1(x)} ${r1(y)}L${r1(x + 3.5)} ${r1(y - 6)}Z`;

  return (
    <div ref={ref} className="ca-chart-box">
      <svg className="lk-plot ca-diagram" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describeBlock(spec, lang)} data-testid={testId}>
        <rect className="lk-plot-bg" width={width} height={height} />
        <g aria-hidden="true">
          <circle className="ca-io" cx={centerX} cy={inputY} r={4} />
          <text className="ca-io-text" x={r1(centerX + 9)} y={inputY + 4}>
            x
          </text>

          {spec.branches.map((chain, i) => {
            const x = cx(i);
            const first = rowY(0);
            const lastBottom = rowY(chain.length - 1) + BOX_H;
            return (
              <g key={`branch${i}`}>
                {/* fan-out from the input */}
                <path
                  className="ca-wire"
                  d={nb === 1 ? `M${x} ${inputY + 4}V${first - 6}` : `M${centerX} ${inputY + 4}V${r1(chainTop - 9)}H${x}V${first - 6}`}
                  fill="none"
                />
                <path className="ca-arrow" d={arrowHead(x, first)} />
                {chain.map((box, j) => (
                  <g key={j}>
                    <rect className={`ca-box ca-box-${box.kind}`} x={r1(x - boxW / 2)} y={rowY(j)} width={boxW} height={BOX_H} rx={3} />
                    <text className="ca-box-text" x={x} y={r1(rowY(j) + BOX_H / 2 + 4)} textAnchor="middle">
                      {boxText(box, lang)}
                    </text>
                    {j < chain.length - 1 && (
                      <>
                        <path className="ca-wire" d={`M${x} ${rowY(j) + BOX_H}V${rowY(j + 1) - 6}`} fill="none" />
                        <path className="ca-arrow" d={arrowHead(x, rowY(j + 1))} />
                      </>
                    )}
                  </g>
                ))}
                {/* to the join, or the end of the block */}
                {hasJoin ? (
                  <path
                    className="ca-wire"
                    d={nb === 1 ? `M${x} ${lastBottom}V${joinTop - 6}` : `M${x} ${lastBottom}V${r1(joinTop - 9)}H${centerX}V${joinTop - 6}`}
                    fill="none"
                  />
                ) : (
                  <>
                    <path className="ca-wire" d={`M${x} ${lastBottom}V${lastBottom + 14}`} fill="none" />
                    <path className="ca-arrow" d={arrowHead(x, lastBottom + 14)} />
                  </>
                )}
              </g>
            );
          })}

          {hasJoin && (
            <g>
              <path className="ca-arrow" d={arrowHead(centerX, joinTop)} />
              {spec.join === 'concat' ? (
                <>
                  <rect className="ca-box ca-box-join" x={r1(centerX - joinW / 2)} y={joinTop} width={joinW} height={joinH} rx={3} />
                  <text className="ca-box-text" x={centerX} y={r1(joinTop + joinH / 2 + 4)} textAnchor="middle">
                    {lang === 'it' ? 'concatena' : 'concat'}
                  </text>
                </>
              ) : (
                <>
                  <circle className="ca-box ca-box-join" cx={centerX} cy={joinCenterY} r={10} />
                  <text className="ca-join-plus" x={centerX} y={r1(joinCenterY + 5)} textAnchor="middle">
                    +
                  </text>
                </>
              )}
              <path className="ca-wire" d={`M${centerX} ${joinTop + joinH}V${r1(outY + 14)}`} fill="none" />
              <path className="ca-arrow" d={arrowHead(centerX, outY + 14)} />
            </g>
          )}

          {spec.skip && hasJoin && (
            <path
              className="ca-skip"
              d={`M${centerX} ${inputY}H${r1(PAD + 8)}V${joinCenterY}H${r1(centerX - joinW / 2 - 2)}`}
              fill="none"
            />
          )}
          {spec.skip && hasJoin && <path className="ca-arrow ca-arrow-skip" d={`M${r1(centerX - joinW / 2 - 8)} ${r1(joinCenterY - 3.5)}L${r1(centerX - joinW / 2 - 2)} ${joinCenterY}L${r1(centerX - joinW / 2 - 8)} ${r1(joinCenterY + 3.5)}Z`} />}
        </g>
      </svg>
    </div>
  );
}
