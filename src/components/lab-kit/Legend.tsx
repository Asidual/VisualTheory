import { t, type Lang } from '../../i18n';

interface Props {
  lang: Lang;
  /** `swatchClass` is a CSS class such as `lk-swatch-path` (see lab.css). */
  items: { swatchClass: string; label: string }[];
  howToRead: string;
}

export default function Legend({ lang, items, howToRead }: Props) {
  return (
    <section className="lk-legend" data-testid="lab-legend" aria-label={t(lang, 'lab.legend')}>
      <h4 className="lk-legend-title">{t(lang, 'lab.legend')}</h4>
      <ul className="lk-legend-list">
        {items.map((item) => (
          <li key={item.label}>
            <span className={`lk-swatch ${item.swatchClass}`} aria-hidden="true" />
            {item.label}
          </li>
        ))}
      </ul>
      <h4 className="lk-legend-title">{t(lang, 'lab.howToRead')}</h4>
      <p className="lk-legend-how">{howToRead}</p>
    </section>
  );
}
