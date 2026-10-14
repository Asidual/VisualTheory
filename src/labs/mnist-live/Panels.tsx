import type { Lang } from '../../i18n';
import { formatNumber } from '../../components/lab-kit/format';
import HeatCanvas from './HeatCanvas';
import { INPUT, KERNEL, BOX, CLASSES, ranking, percent } from './model';
import { fill, strings } from './strings';

/** The 28 x 28 image the network receives, with the 20 x 20 MNIST box and the centre of mass drawn over it. */
export function InputView({
  image,
  mass,
  lang,
  testId,
}: {
  image: ArrayLike<number>;
  mass: { x: number; y: number } | null;
  lang: Lang;
  testId?: string;
}) {
  const label = mass
    ? fill(strings.inputAria, lang, { x: formatNumber(mass.x, 3), y: formatNumber(mass.y, 3) })
    : fill(strings.inputAriaEmpty, lang);
  const edge = (INPUT - BOX) / 2;
  return (
    <div className="mn-input" data-testid={testId}>
      <HeatCanvas values={image} size={INPUT} max={1} scheme="gray" label={label} className="mn-input-canvas" />
      <svg className="mn-input-overlay" viewBox={`0 0 ${INPUT} ${INPUT}`} aria-hidden="true" focusable="false">
        <rect className="mn-frame" x={edge} y={edge} width={BOX} height={BOX} />
        {mass && (
          <g className="mn-mass">
            <line x1={mass.x + 0.5 - 1.2} y1={mass.y + 0.5} x2={mass.x + 0.5 + 1.2} y2={mass.y + 0.5} />
            <line x1={mass.x + 0.5} y1={mass.y + 0.5 - 1.2} x2={mass.x + 0.5} y2={mass.y + 0.5 + 1.2} />
          </g>
        )}
      </svg>
    </div>
  );
}

/** Ten horizontal bars, one per digit; the most probable one is highlighted. */
export function ProbBars({ probabilities, lang }: { probabilities: ArrayLike<number> | null; lang: Lang }) {
  const top = probabilities ? ranking(probabilities)[0] : -1;
  return (
    <ul className="mn-bars" aria-label={fill(strings.probAria, lang)} data-testid="lab-bars">
      {Array.from({ length: CLASSES }, (_, k) => {
        const p = probabilities ? probabilities[k] : 0;
        return (
          <li key={k} className={k === top ? 'mn-bar mn-bar-top' : 'mn-bar'} aria-label={fill(strings.barAria, lang, { k, p: percent(p) })}>
            <span className="mn-bar-digit" aria-hidden="true">
              {k}
            </span>
            <span className="mn-bar-track" aria-hidden="true">
              <span className="mn-bar-fill" style={{ width: `${(Math.max(0, Math.min(1, p)) * 100).toFixed(2)}%` }} />
            </span>
            <span className="mn-bar-value" aria-hidden="true">
              {percent(p)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A stack of feature maps in a grid; with `onPick` every map is a button (used for the maps of convolution 1). */
export function MapStack({
  values,
  count,
  size,
  max,
  stage,
  lang,
  selected,
  onPick,
}: {
  values: ArrayLike<number>;
  count: number;
  size: number;
  max: number;
  stage: string;
  lang: Lang;
  selected?: number;
  onPick?(index: number): void;
}) {
  return (
    <div className="mn-maps">
      {Array.from({ length: count }, (_, k) => {
        let peak = 0;
        for (let i = 0; i < size * size; i++) peak = Math.max(peak, values[k * size * size + i]);
        const canvas = (
          <HeatCanvas
            values={values}
            offset={k * size * size}
            size={size}
            max={max}
            decorative={Boolean(onPick)}
            label={fill(strings.mapAria, lang, { k: k + 1, stage, max: formatNumber(peak, 2) })}
          />
        );
        return onPick ? (
          <button
            key={k}
            type="button"
            className="mn-map mn-map-button"
            aria-pressed={selected === k}
            aria-label={`${fill(strings.mapPick, lang, { k: k + 1 })}. ${fill(strings.mapAria, lang, { k: k + 1, stage, max: formatNumber(peak, 2) })}`}
            data-map={k}
            onClick={() => onPick(k)}
          >
            {canvas}
            <span className="mn-map-index" aria-hidden="true">
              {k + 1}
            </span>
          </button>
        ) : (
          <div key={k} className="mn-map">
            {canvas}
          </div>
        );
      })}
    </div>
  );
}

/** The 5 x 5 weights of one first-layer filter. Orange = positive, blue = negative; the numbers carry the same information. */
export function KernelView({ weights, lang, k }: { weights: ArrayLike<number>; lang: Lang; k: number }) {
  let peak = 0;
  for (let i = 0; i < KERNEL * KERNEL; i++) peak = Math.max(peak, Math.abs(weights[i]));
  peak = peak > 0 ? peak : 1;
  return (
    <table className="mn-kernel" aria-label={fill(strings.kernelAria, lang, { k: k + 1 })} data-testid="lab-kernel">
      <tbody>
        {Array.from({ length: KERNEL }, (_, u) => (
          <tr key={u}>
            {Array.from({ length: KERNEL }, (_, v) => {
              const w = weights[u * KERNEL + v];
              const strength = Math.round((Math.abs(w) / peak) * 40);
              const token = w >= 0 ? 'var(--path)' : 'var(--start)';
              return (
                <td key={v} style={{ background: `color-mix(in srgb, ${token} ${strength}%, var(--bg))` }}>
                  {w.toFixed(2).replace('-', '−')}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
