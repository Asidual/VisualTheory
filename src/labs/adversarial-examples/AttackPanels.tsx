import BarList from '../../components/lab-kit/BarList';
import type { Lang } from '../../i18n';
import ImagePanel from './ImagePanel';
import { EPS_MAX } from './params';
import { fill, percent, strings } from './strings';

const CLASS_LABELS = Array.from({ length: 10 }, (_, k) => String(k));
const BLANK = new Float64Array(784);

interface Props {
  lang: Lang;
  /** null while the data is loading. */
  x: ArrayLike<number> | null;
  delta: ArrayLike<number> | null;
  xAdv: ArrayLike<number> | null;
  before: ArrayLike<number> | null;
  after: ArrayLike<number> | null;
  prediction: number | null;
}

/** The three images (original, perturbation, adversarial) and the probabilities before and after. */
export function ImageRow({ lang, x, delta, xAdv }: Pick<Props, 'lang' | 'x' | 'delta' | 'xAdv'>) {
  const panel = (title: string, note: string) => fill(strings.panelAria, lang, { title, note });
  const o = fill(strings.panelOriginal, lang);
  const d = fill(strings.panelDelta, lang);
  const a = fill(strings.panelAdversarial, lang);
  return (
    <div className="adv-row" data-testid="lab-images">
      <ImagePanel title={o} values={x ?? BLANK} domain={[0, 1]} scheme="gray" label={panel(o, fill(strings.grayNote, lang))} testId="lab-original" />
      <ImagePanel
        title={d}
        values={delta ?? BLANK}
        domain={[-EPS_MAX, EPS_MAX]}
        scheme="diverging"
        label={panel(d, fill(strings.deltaNote, lang))}
        note={fill(strings.deltaNote, lang)}
        testId="lab-delta"
      />
      <ImagePanel title={a} values={xAdv ?? BLANK} domain={[0, 1]} scheme="gray" label={panel(a, fill(strings.grayNote, lang))} testId="lab-adversarial" />
    </div>
  );
}

/** Probabilities of the ten classes after the attack (filled bars) against before (dashed outline). */
export function Probabilities({ lang, before, after, prediction }: Pick<Props, 'lang' | 'before' | 'after' | 'prediction'>) {
  const items = CLASS_LABELS.map((label, k) => ({
    label,
    value: after ? after[k] : 0,
    reference: before ? before[k] : undefined,
    className: 'lk-bar-default',
  }));
  const aria = after && before && prediction !== null
    ? `${fill(strings.probTitle, lang)}. ${fill(strings.probNote, lang)} ${CLASS_LABELS.map((label, k) => `${label} ${percent(after[k])} (${percent(before[k])})`).join(', ')}.`
    : fill(strings.probTitle, lang);
  return (
    <>
      <BarList items={items} domain={[0, 1]} format={(v) => percent(v)} highlight={prediction ?? undefined} ariaLabel={aria} testId="lab-chart" />
      <p className="adv-bar-note">{fill(strings.probNote, lang)}</p>
    </>
  );
}
