import type { Lang } from '../../i18n';
import { STACK_INPUT, rowCell, type FieldCells, type FieldInfo, type Layer } from './model';
import { fill, strings } from './strings';
import { useWidth } from './useWidth';

interface Props {
  lang: Lang;
  layers: readonly Layer[];
  sizes: readonly number[];
  field: FieldInfo;
  cells: FieldCells;
  pick: number;
  /** Layer (1-based) currently being edited, or 0 for none. */
  editing: number;
  onPick(index: number): void;
}

/**
 * A stack of 1D convolutions: one row per layer. A cell of layer l is drawn above the input pixel at its centre
 * (position i * j_l), so strides make the rows sparser and the jump is visible. The cells that influence the picked
 * output cell are highlighted in every row, down to the input.
 */
export default function StackView({ lang, layers, sizes, field, cells, pick, editing, onPick }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const cell = rowCell(width, STACK_INPUT);
  const rowWidth = cell * STACK_INPUT;
  const rowHeight = Math.max(18, Math.min(26, cell + 6));
  const L = layers.length;

  return (
    <div ref={ref} className="lp-measure">
      <div
        className="lp-rows"
        role="group"
        aria-label={fill(strings.stackAria, lang, {
          L,
          n: STACK_INPUT,
          pick,
          seen: cells.seen,
          r: field.r[L],
          j: field.j[L],
        })}
        data-testid="lab-chart"
      >
        {sizes.map((count, l) => {
          const jump = field.j[l];
          const members = new Set(cells.sets[l]);
          const layer = l > 0 ? layers[l - 1] : null;
          const side = Math.min(jump, 3) * cell;
          const last = l === L;
          return (
            <figure key={l} className={`lp-row${l === editing ? ' lp-row-edit' : ''}`}>
              <figcaption>
                <strong>
                  {l === 0
                    ? fill(strings.rowInput, lang, { n: count })
                    : fill(strings.rowLayer, lang, { l, k: layer!.k, s: layer!.s, d: layer!.d, n: count })}
                </strong>
                <span>
                  {l === 0
                    ? fill(strings.rowInfoInput, lang, { m: members.size })
                    : fill(strings.rowInfo, lang, { r: field.r[l], j: jump, m: members.size })}
                </span>
              </figcaption>
              <svg
                className={`lp-svg${last ? ' lp-pickable' : ''}`}
                width={rowWidth}
                height={rowHeight}
                viewBox={`0 0 ${rowWidth} ${rowHeight}`}
                aria-hidden="true"
              >
                {Array.from({ length: count }, (_, i) => {
                  const center = (i * jump + 0.5) * cell;
                  const x = Math.max(0, center - side / 2 + 0.5);
                  const w = Math.min(rowWidth, center + side / 2 - 0.5) - x;
                  const state = last && i === pick ? 'lp-cell-pick' : members.has(i) ? 'lp-cell-field' : 'lp-cell';
                  return (
                    <rect
                      key={i}
                      x={x}
                      y={1}
                      width={Math.max(1, w)}
                      height={rowHeight - 2}
                      className={state}
                      onClick={last ? () => onPick(i) : undefined}
                    />
                  );
                })}
              </svg>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
