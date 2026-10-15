import { heatColor } from '../../components/lab-kit/Heatmap';
import { GRID, N_PATCH } from './model';

interface Props {
  /** 16 x 16 cosine similarities between the position embeddings of the patches. */
  similarity: readonly (readonly number[])[];
  selected: number;
  onSelect(patch: number): void;
  ariaLabel(patch: number): string;
  caption(patch: number): string;
}

const DOMAIN: readonly [number, number] = [-1, 1];

/**
 * 16 small maps on a 4 x 4 grid (as in Fig. 7 of Dosovitskiy et al.): the map at row r, column c is the similarity of the
 * position embedding of patch (r, c) with all 16 patches, drawn in the same 4 x 4 layout. Diverging scale, fixed on [-1, 1].
 */
export default function PositionMaps({ similarity, selected, onSelect, ariaLabel, caption }: Props) {
  return (
    <div className="vt-sims" data-testid="vt-position-maps">
      {Array.from({ length: N_PATCH }, (_, k) => (
        <button key={k} type="button" className="vt-sim" aria-pressed={k === selected} aria-label={ariaLabel(k)} onClick={() => onSelect(k)} data-patch={k}>
          <svg viewBox={`0 0 ${GRID} ${GRID}`} aria-hidden="true" focusable="false">
            {similarity[k].map((v, j) => (
              <rect key={j} x={j % GRID} y={Math.floor(j / GRID)} width={0.94} height={0.94} fill={heatColor(v, DOMAIN, 'diverging')} />
            ))}
          </svg>
          <span className="vt-sim-index" title={caption(k)}>
            {k + 1}
          </span>
        </button>
      ))}
    </div>
  );
}
