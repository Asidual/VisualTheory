import { useMemo } from 'react';
import type { Lang } from '../../i18n';
import { HIDDEN, aliveCount, isDropped } from './model';
import { fill, strings } from './strings';

/** Units drawn per hidden layer: the first SHOWN of the HIDDEN real ones (same masks as the training). */
export const SHOWN = 8;

const W = 300;
const H = 236;
const COL_X = { input: 30, hidden1: 106, hidden2: 194, output: 270 } as const;
const TOP = 26;
const GAP = 22;
const RADIUS = 7.5;
const MID = TOP + ((SHOWN - 1) * GAP) / 2;

const unitY = (i: number) => TOP + i * GAP;

interface Props {
  lang: Lang;
  seed: number;
  /** Training step whose mask is drawn. */
  step: number;
  p: number;
  testId?: string;
}

/**
 * The network 1 → 32 → 32 → 1 with the dropout mask of one training example at one step.
 * Switched-off units are hollow with a cross, and every connection that touches one is dashed and faint.
 */
export default function NetworkDiagram({ lang, seed, step, p, testId }: Props) {
  const mask = useMemo(() => {
    const layer = (l: number) => Array.from({ length: SHOWN }, (_, u) => isDropped(seed, step, 0, l, u, p));
    return { h1: layer(1), h2: layer(2) };
  }, [seed, step, p]);

  const shownOn1 = mask.h1.filter((d) => !d).length;
  const shownOn2 = mask.h2.filter((d) => !d).length;
  const aria = fill(strings.diagramAria, lang, { n: HIDDEN, p, t: step, shown: SHOWN, s1: shownOn1, s2: shownOn2 });

  const edges: { x1: number; y1: number; x2: number; y2: number; off: boolean; key: string }[] = [];
  for (let j = 0; j < SHOWN; j++) {
    edges.push({ x1: COL_X.input, y1: MID, x2: COL_X.hidden1, y2: unitY(j), off: mask.h1[j], key: `a${j}` });
    edges.push({ x1: COL_X.hidden2, y1: unitY(j), x2: COL_X.output, y2: MID, off: mask.h2[j], key: `c${j}` });
    for (let k = 0; k < SHOWN; k++) {
      edges.push({ x1: COL_X.hidden1, y1: unitY(j), x2: COL_X.hidden2, y2: unitY(k), off: mask.h1[j] || mask.h2[k], key: `b${j}-${k}` });
    }
  }

  const unit = (x: number, i: number, off: boolean, key: string) => {
    const y = unitY(i);
    return (
      <g key={key} className={off ? 'dr-unit-off' : 'dr-unit-on'} data-dropped={off ? 'true' : 'false'}>
        <circle cx={x} cy={y} r={RADIUS} />
        {off && (
          <path className="dr-cross" d={`M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x - 4} ${y + 4}L${x + 4} ${y - 4}`} />
        )}
      </g>
    );
  };

  const label = (x: number, text: string) => (
    <text className="dr-col-label" x={x} y={H - 6} textAnchor="middle">
      {text}
    </text>
  );

  return (
    <svg className="lk-plot dr-diagram" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria} data-testid={testId}>
      <rect className="lk-plot-bg" width={W} height={H} />
      <g aria-hidden="true">
        {edges.map((e) => (
          <line key={e.key} className={e.off ? 'dr-edge-off' : 'dr-edge-on'} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} />
        ))}
        <g>
          <circle className="dr-io" cx={COL_X.input} cy={MID} r={RADIUS} />
          <circle className="dr-io" cx={COL_X.output} cy={MID} r={RADIUS} />
        </g>
        {Array.from({ length: SHOWN }, (_, i) => unit(COL_X.hidden1, i, mask.h1[i], `h1-${i}`))}
        {Array.from({ length: SHOWN }, (_, i) => unit(COL_X.hidden2, i, mask.h2[i], `h2-${i}`))}
        <text className="dr-dots" x={COL_X.hidden1} y={unitY(SHOWN - 1) + 20} textAnchor="middle">
          ⋮
        </text>
        <text className="dr-dots" x={COL_X.hidden2} y={unitY(SHOWN - 1) + 20} textAnchor="middle">
          ⋮
        </text>
        {label(COL_X.input, fill(strings.colInput, lang))}
        {label(COL_X.hidden1, fill(strings.colHidden1, lang))}
        {label(COL_X.hidden2, fill(strings.colHidden2, lang))}
        {label(COL_X.output, fill(strings.colOutput, lang))}
      </g>
    </svg>
  );
}

/** Number of units on in the full layer (all 32), for the caption. */
export function aliveInLayer(seed: number, step: number, layer: number, p: number): number {
  return aliveCount(seed, step, 0, layer, p);
}
