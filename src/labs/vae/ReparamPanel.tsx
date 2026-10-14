import { useId, useMemo } from 'react';
import type { Lang } from '../../i18n';
import type { Digits, LoadedModel } from './data';
import DigitPicker from './DigitPicker';
import ImageGrid from './ImageGrid';
import { PIXELS, decode, decodeLogits, epsilonDraw, klToStandardNormal, reconstructionLoss, reparameterize, signedNumber, type Vec2 } from './model';
import { SEED } from './scenarios';
import { fill, strings } from './strings';
import { useMeasuredWidth } from '../../components/lab-kit/useMeasuredWidth';
import ValueList from './ValueList';

const IMAGE = 112;
const LEFT = 52;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 34;

/** Decimals that show the ticks of a window of half-width h without repeating the same label. */
function decimalsFor(h: number): number {
  return h >= 1 ? 1 : h >= 0.1 ? 2 : h >= 0.01 ? 3 : 4;
}

const pair = (v: Vec2, digits: number): string => `(${signedNumber(v[0], digits)}, ${signedNumber(v[1], digits)})`;

interface ZoomProps {
  width: number;
  mu: Vec2;
  sigma: Vec2;
  z: Vec2;
  half: number;
  ariaLabel: string;
}

/** The Gaussian N(mu, sigma^2) of one digit, zoomed around mu: ellipses at 1 and 2 sigma, the mean and the drawn point z. */
function ZoomPlot({ width, mu, sigma, z, half, ariaLabel }: ZoomProps) {
  const clip = `${useId()}-zoom`;
  const side = Math.max(60, width - LEFT - RIGHT);
  const height = TOP + side + BOTTOM;
  const scale = side / (2 * half);
  const cx = LEFT + side / 2;
  const cy = TOP + side / 2;
  const px = (v: number) => Math.min(LEFT + side, Math.max(LEFT, cx + (v - mu[0]) * scale));
  const py = (v: number) => Math.min(TOP + side, Math.max(TOP, cy - (v - mu[1]) * scale));
  const d = decimalsFor(half);
  const zx = px(z[0]);
  const zy = py(z[1]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="vae-plane vae-plane-static" role="img" aria-label={ariaLabel} data-testid="panel-zoom">
      <clipPath id={clip}>
        <rect x={LEFT} y={TOP} width={side} height={side} />
      </clipPath>
      <rect x={LEFT} y={TOP} width={side} height={side} className="vae-frame" />
      {[-half, 0, half].map((o) => (
        <text key={`x${o}`} x={cx + o * scale} y={TOP + side + 14} textAnchor={o < 0 ? 'start' : o > 0 ? 'end' : 'middle'} className="vae-tick">
          {signedNumber(mu[0] + o, d)}
        </text>
      ))}
      {[-half, 0, half].map((o) => (
        <text key={`y${o}`} x={LEFT - 5} y={cy - o * scale + (o < 0 ? -2 : o > 0 ? 10 : 4)} textAnchor="end" className="vae-tick">
          {signedNumber(mu[1] + o, d)}
        </text>
      ))}
      <text x={LEFT + side / 2} y={TOP + side + 30} textAnchor="middle" className="vae-axis">
        z₁
      </text>
      <text x={10} y={TOP + side / 2} textAnchor="middle" className="vae-axis" transform={`rotate(-90 10 ${TOP + side / 2})`}>
        z₂
      </text>
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={cx} cy={cy} rx={sigma[0] * scale * 2} ry={sigma[1] * scale * 2} className="vae-ellipse vae-ellipse-2" />
        <ellipse cx={cx} cy={cy} rx={sigma[0] * scale} ry={sigma[1] * scale} className="vae-ellipse" />
        <line x1={cx} y1={cy} x2={zx} y2={zy} className="vae-arrow" />
        <line x1={cx - 6} x2={cx + 6} y1={cy} y2={cy} className="vae-mean" />
        <line x1={cx} x2={cx} y1={cy - 6} y2={cy + 6} className="vae-mean" />
        <circle cx={zx} cy={zy} r={5.5} className="vae-sample" />
        <text x={cx + 8} y={cy - 8} className="vae-sample-text">
          μ
        </text>
        <text x={zx + 8} y={zy + 14} className="vae-sample-text">
          z
        </text>
      </g>
    </svg>
  );
}

interface Props {
  lang: Lang;
  model: LoadedModel | null;
  digits: Digits | null;
  digit: number;
  draw: number;
  onDigit(index: number): void;
  onDraw(): void;
}

/** The reparameterization trick, step by step, for one test digit: mu and sigma from the encoder, the seeded noise eps, z = mu + sigma ⊙ eps and the decoded result. */
export default function ReparamPanel({ lang, model, digits, digit, draw, onDigit, onDraw }: Props) {
  const { ref, width } = useMeasuredWidth<HTMLDivElement>(280, 200, 360);

  const computed = useMemo(() => {
    if (!model || !digits) return null;
    const point = digits.selected[digit];
    const x = digits.pixels[digit];
    if (point === undefined || !x) return null;
    const mu = model.mu[point];
    const sigma = model.sigma[point];
    const eps = epsilonDraw(SEED, draw);
    const z = reparameterize(mu, sigma, eps);
    const image = decode(model.decoder, z);
    const recon = reconstructionLoss(x, decodeLogits(model.decoder, z));
    const reconAtMean = reconstructionLoss(x, decodeLogits(model.decoder, mu));
    const kl = klToStandardNormal(mu, sigma);
    return { x, mu, sigma, eps, z, image, recon, reconAtMean, kl };
  }, [model, digits, digit, draw]);

  const blank = useMemo(() => new Float64Array(PIXELS), []);
  const perClass = digits?.perClass ?? 10;
  const none = fill(strings.none, lang);
  const half = computed ? Math.max(3.4 * Math.max(computed.sigma[0], computed.sigma[1]), 1e-4) : 1;
  const radius = model?.radius ?? 4;

  return (
    <section className="vae-panel" data-testid="vae-panel" data-draw={draw} data-digit={digit} aria-label={fill(strings.panelTitle, lang)}>
      <h5>{fill(strings.panelTitle, lang)}</h5>
      <p className="vae-note">{fill(strings.panelIntro, lang)}</p>
      <DigitPicker lang={lang} label={fill(strings.pickDigit, lang)} value={digit} perClass={perClass} onChange={onDigit} testId="panel-picker" />
      <div className="vae-big">
        <figure className="vae-figure">
          <ImageGrid images={[computed?.x ?? blank]} cols={1} width={IMAGE} gap={0} label={fill(strings.panelOriginalAria, lang, { c: Math.floor(digit / perClass) })} testId="panel-original" />
          <figcaption className="vae-figcap">{fill(strings.panelOriginal, lang)}</figcaption>
        </figure>
        <figure className="vae-figure">
          <ImageGrid images={[computed?.image ?? blank]} cols={1} width={IMAGE} gap={0} label={fill(strings.panelDecodedAria, lang)} testId="panel-decoded" />
          <figcaption className="vae-figcap">{fill(strings.panelDecoded, lang)}</figcaption>
        </figure>
      </div>
      <div ref={ref} className="vae-box">
        {computed ? (
          <ZoomPlot
            width={width}
            mu={computed.mu}
            sigma={computed.sigma}
            z={computed.z}
            half={half}
            ariaLabel={fill(strings.zoomAria, lang, { w: signedNumber(2 * half, decimalsFor(half)), W: signedNumber(2 * radius, 1) })}
          />
        ) : (
          <p className="vae-caption" role="status">
            {fill(strings.waiting, lang)}
          </p>
        )}
        {computed && <p className="vae-caption">{fill(strings.zoomCaption, lang, { w: signedNumber(2 * half, decimalsFor(half)), W: signedNumber(2 * radius, 1) })}</p>}
      </div>
      <div className="vae-toolbar">
        <button type="button" className="lk-btn" onClick={onDraw} data-testid="panel-draw">
          {fill(strings.drawAgain, lang)}
        </button>
      </div>
      <ValueList
        testId="panel-values"
        rows={[
          { label: fill(strings.valMu, lang), value: computed ? pair(computed.mu, 3) : none, testId: 'panel-mu' },
          { label: fill(strings.valSigma, lang), value: computed ? pair(computed.sigma, 3) : none, testId: 'panel-sigma' },
          { label: fill(strings.valEps, lang), value: computed ? pair(computed.eps, 2) : none, testId: 'panel-eps' },
          { label: fill(strings.valZ, lang), value: computed ? pair(computed.z, 3) : none, testId: 'panel-z' },
          { label: fill(strings.valRecon, lang), value: computed ? computed.recon.toFixed(1) : none, testId: 'panel-recon' },
          { label: fill(strings.valKl, lang), value: computed ? computed.kl.toFixed(2) : none, testId: 'panel-kl' },
          { label: fill(strings.valNegElbo, lang), value: computed ? (computed.recon + computed.kl).toFixed(1) : none, testId: 'panel-elbo' },
        ]}
      />
      {computed && <p className="vae-caption">{fill(strings.valHint, lang, { atMean: computed.reconAtMean.toFixed(1) })}</p>}
    </section>
  );
}
