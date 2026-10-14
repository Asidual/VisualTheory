import type { MouseEvent } from 'react';
import type { Lang } from '../../i18n';
import { convSize, footprint, gridLayout, isLeftover, isPadding, outputCell, type ConvConfig } from './model';
import { fill, strings } from './strings';
import { useWidth } from './useWidth';

interface Props {
  lang: Lang;
  config: ConvConfig;
  /** Index of the window position (row-major over the output). */
  step: number;
  /** True once every output cell is computed (otherwise only cells up to `step`). */
  showAll: boolean;
  /** Called with the clicked output cell index (full lab only). */
  onPick?(index: number): void;
  /** Preview wording for the screen-reader label. */
  preview?: boolean;
}

/**
 * One convolution drawn on grids: the padded input with its ring of zeros and the window of kernel taps,
 * and the output that fills in as the window slides. Cells are sized from the measured container width.
 */
export default function SingleView({ lang, config, step, showAll, onPick, preview = false }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const { n, k, p, s, d } = config;
  const info = convSize(config);
  const { padded, size, kEff } = info;
  const { cell, sideBySide } = gridLayout(width, padded, size);
  const total = size * size;
  const current = Math.min(step, Math.max(0, total - 1));
  const [row, col] = outputCell(size, current);
  const taps = size > 0 ? footprint(config, row, col) : [];
  const tapKeys = new Set(taps.map(([r, c]) => `${r},${c}`));

  const inputSide = padded * cell;
  const outputSide = size * cell;
  const zeroFont = Math.min(14, Math.max(11, cell * 0.55));

  const handleClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!onPick || size === 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    const c = Math.min(size - 1, Math.max(0, Math.floor(((event.clientX - bounds.left) / bounds.width) * size)));
    const r = Math.min(size - 1, Math.max(0, Math.floor(((event.clientY - bounds.top) / bounds.height) * size)));
    onPick(r * size + c);
  };

  const inputLabel =
    size === 0
      ? fill(strings.inputAriaEmpty, lang, { n, p, padded, kEff })
      : fill(strings.inputAria, lang, { n, p, padded, k, d, row, col });
  const outputLabel = preview
    ? fill(strings.outputAriaPreview, lang, { size, s })
    : fill(strings.outputAria, lang, { size, done: showAll ? total : current + 1, total, row, col });

  return (
    <div ref={ref} className="lp-measure">
      <div className={`lp-grids${sideBySide ? '' : ' lp-grids-col'}`}>
        <figure className="lp-fig">
          <svg
            className="lp-svg"
            width={inputSide}
            height={inputSide}
            viewBox={`0 0 ${inputSide} ${inputSide}`}
            role="img"
            aria-label={inputLabel}
            data-testid="lab-chart"
          >
            {Array.from({ length: padded * padded }, (_, index) => {
              const r = Math.floor(index / padded);
              const c = index % padded;
              const pad = isPadding(config, r, c);
              return (
                <g key={index}>
                  <rect x={c * cell} y={r * cell} width={cell} height={cell} className={pad ? 'lp-pad' : 'lp-real'} />
                  {pad && cell >= 18 && (
                    <text x={c * cell + cell / 2} y={r * cell + cell / 2} fontSize={zeroFont} className="lp-zero">
                      0
                    </text>
                  )}
                  {isLeftover(config, r, c) && <rect x={c * cell} y={r * cell} width={cell} height={cell} className="lp-left" />}
                  {tapKeys.has(`${r},${c}`) && (
                    <rect x={c * cell + 1} y={r * cell + 1} width={cell - 2} height={cell - 2} className="lp-tap" />
                  )}
                </g>
              );
            })}
            {size > 0 && (
              <rect
                x={col * s * cell + 1}
                y={row * s * cell + 1}
                width={kEff * cell - 2}
                height={kEff * cell - 2}
                className="lp-extent"
                strokeDasharray={d > 1 ? '5 3' : undefined}
              />
            )}
          </svg>
          <figcaption>{fill(strings.inputTitle, lang, { padded })}</figcaption>
        </figure>

        <figure className="lp-fig">
          {size > 0 ? (
            <svg
              className={`lp-svg${onPick ? ' lp-pickable' : ''}`}
              width={outputSide}
              height={outputSide}
              viewBox={`0 0 ${outputSide} ${outputSide}`}
              role="img"
              aria-label={outputLabel}
              data-testid="lab-output-map"
              onClick={onPick ? handleClick : undefined}
            >
              {Array.from({ length: total }, (_, index) => {
                const r = Math.floor(index / size);
                const c = index % size;
                const state = index === current ? 'lp-out-now' : showAll || index < current ? 'lp-out-done' : 'lp-out-empty';
                return <rect key={index} x={c * cell} y={r * cell} width={cell} height={cell} className={state} />;
              })}
            </svg>
          ) : (
            <p className="lp-note" data-testid="lab-output-map">
              {fill(strings.outputNone, lang)}
            </p>
          )}
          <figcaption>{fill(strings.outputTitle, lang, { size })}</figcaption>
        </figure>
      </div>
    </div>
  );
}
