import { formatNumber } from '../../components/lab-kit/format';
import type { Lang } from '../../i18n';
import { PANEL, panelLayout, type Bar } from './layout';
import { RELU_MAX, type ActivationId, type LayerStats } from './model';
import { fill, strings } from './strings';

interface Props {
  layers: readonly LayerStats[];
  activation: ActivationId;
  lang: Lang;
  /** Accessible name of the whole group of panels. */
  ariaLabel: string;
  /** Preview: no second caption line. */
  compact?: boolean;
  testId?: string;
}

const pct = (share: number) => (share === 0 ? '0%' : `${(share * 100).toFixed(share > 0 && share < 0.001 ? 2 : share >= 0.9995 ? 0 : 1)}%`);
const BAR_CLASS = { bin: 'wi-bar', low: 'wi-bar-edge', high: 'wi-bar-edge' } as const;

function axisLabels(activation: ActivationId): [string, string, string] {
  return activation === 'tanh' ? ['−1', '0', '+1'] : ['0', String(RELU_MAX / 2), String(RELU_MAX)];
}

function barClass(bar: Bar, activation: ActivationId): string {
  if (bar.kind === 'high' && activation === 'relu') return 'wi-bar-over';
  return BAR_CLASS[bar.kind];
}

/**
 * Small multiples: one histogram of the activations per layer, all with the same fixed horizontal axis.
 * Middle bars show the shape (scaled to the tallest bar of the panel); the two side columns show absolute shares.
 */
export default function LayerHistograms({ layers, activation, lang, ariaLabel, compact = false, testId }: Props) {
  const labels = axisLabels(activation);
  return (
    <div className="wi-grid" role="group" aria-label={ariaLabel} data-testid={testId}>
      {layers.map((layer) => {
        const { bars, midStart, midCenter, midEnd } = panelLayout(layer.histogram);
        const std = formatNumber(layer.std, 2);
        const pos = (x: number) => `${((x / PANEL.width) * 100).toFixed(2)}%`;
        const aria =
          activation === 'tanh'
            ? fill(strings.panelAria.tanh, lang, { l: layer.layer, std, sat: pct(layer.flagged) })
            : fill(strings.panelAria.relu, lang, { l: layer.layer, std, dead: pct(layer.flagged), over: pct(layer.overflow) });
        return (
          <figure className="wi-panel" key={layer.layer} data-layer={layer.layer}>
            <figcaption className="wi-cap">
              <span className="wi-layer">{fill(strings.layer, lang, { l: layer.layer })}</span>
              <span className="wi-std">{fill(strings.panelStd, lang, { std })}</span>
            </figcaption>
            <svg className="wi-svg" viewBox={`0 0 ${PANEL.width} ${PANEL.height}`} role="img" aria-label={aria}>
              <rect className="lk-plot-bg" width={PANEL.width} height={PANEL.height} />
              <line className="wi-baseline" x1={PANEL.left} x2={PANEL.width - PANEL.right} y1={PANEL.baseline} y2={PANEL.baseline} />
              {activation === 'tanh' && (
                <line className="wi-center" x1={midCenter} x2={midCenter} y1={PANEL.baseline - PANEL.plotHeight} y2={PANEL.baseline} />
              )}
              {bars.map((bar, i) =>
                bar.height > 0 ? <rect key={i} className={barClass(bar, activation)} x={bar.x} y={bar.y} width={bar.width} height={bar.height} /> : null,
              )}
            </svg>
            <div className="wi-axis" aria-hidden="true">
              <span style={{ left: pos(midStart) }}>{labels[0]}</span>
              <span style={{ left: pos(midCenter) }}>{labels[1]}</span>
              <span style={{ left: pos(midEnd) }}>{labels[2]}</span>
            </div>
            {!compact && (
              <p className="wi-flag">
                {activation === 'tanh'
                  ? fill(strings.panelSaturated, lang, { p: pct(layer.flagged) })
                  : `${fill(strings.panelDead, lang, { p: pct(layer.flagged) })} · ${fill(strings.panelOverflow, lang, { p: pct(layer.overflow) })}`}
              </p>
            )}
          </figure>
        );
      })}
    </div>
  );
}
