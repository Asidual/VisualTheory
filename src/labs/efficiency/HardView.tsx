import BarList, { type BarItem } from '../../components/lab-kit/BarList';
import Legend from '../../components/lab-kit/Legend';
import Readout from '../../components/lab-kit/Readout';
import Slider from '../../components/lab-kit/Slider';
import { Tex } from '../../components/lab-kit/tex';
import Choice from './Choice';
import { CAPACITY, evalMoe } from './derive';
import { ALPHA, EXPERTS, TOKEN_LIST } from './moe';
import Scatter from './Scatter';
import { fill, pct, strings } from './strings';
import type { ViewProps } from './views';

const billions = (v: number) => `${(v / 1e9).toFixed(1)} B`;

export default function HardView({ lang, params, edit, prompts }: ViewProps) {
  const moe = evalMoe(params);
  const regime = strings.moeRegime[moe.regime];
  const loads = moe.dispatched.load;
  const cap = moe.dispatched.capacity;
  const assignments = TOKEN_LIST.length * params.topK;

  const loadBars: BarItem[] = loads.map((load, e) => ({
    label: fill(strings.expert, lang, { i: e + 1 }),
    value: load,
    reference: cap,
    className: `ef-e${e}`,
  }));
  const loadDomain: [number, number] = [0, Math.max(...loads, cap, 1)];
  const fpBars: BarItem[] = moe.stats.f.map((f, e) => ({
    label: fill(strings.expert, lang, { i: e + 1 }),
    value: f,
    reference: moe.stats.P[e],
    className: `ef-e${e}`,
  }));

  return (
    <div className="lab-grid">
      <div className="lab-chart-col">
        <h4 className="lab-subtitle">{fill(strings.scatterTitle, lang)}</h4>
        <Scatter
          tokens={TOKEN_LIST}
          chosen={moe.routing.chosen}
          dispatched={moe.dispatched}
          bias={moe.bias}
          ariaLabel={fill(strings.scatterAria, lang, { k: params.topK, loads: loads.join(', '), dropped: moe.dispatched.dropped })}
          testId="lab-chart"
        />

        <h4 className="lab-subtitle">{fill(strings.loadTitle, lang)}</h4>
        <BarList
          items={loadBars}
          domain={loadDomain}
          format={(v) => String(Math.round(v))}
          ariaLabel={fill(strings.loadAria, lang, { loads: loads.join(', '), cap })}
          testId="lab-load"
        />

        <h4 className="lab-subtitle">{fill(strings.fpTitle, lang)}</h4>
        <Tex as="div" className="ef-formula" display tex={String.raw`\mathcal{L}_{\text{aux}}=\alpha\,E\sum_{i=1}^{E} f_i\,P_i`} />
        <BarList
          items={fpBars}
          domain={[0, 0.6]}
          format={(v) => pct(v, 1)}
          ariaLabel={fill(strings.fpAria, lang)}
          testId="lab-fp"
        />
        <p className="ef-note" data-testid="lab-fp-caption">{fill(strings.fpCaption, lang)}</p>
      </div>

      <div className="lab-side-col">
        <h4 className="lab-subtitle">{fill(strings.controlsTitle, lang)}</h4>
        <div className="lab-controls">
          <Slider
            id="topk"
            label={fill(strings.topK, lang)}
            value={params.topK}
            min={1}
            max={2}
            step={1}
            format={(k) => String(Math.round(k))}
            onChange={(k) => edit({ topK: Math.round(k) === 1 ? 1 : 2 })}
          />
          <Slider
            id="capacity"
            label={fill(strings.capacityFactor, lang)}
            value={params.capacity}
            min={CAPACITY.min}
            max={CAPACITY.max}
            step={CAPACITY.step}
            format={(c) => c.toFixed(2)}
            onChange={(capacity) => edit({ capacity })}
          />
          <Choice
            label={fill(strings.balance, lang)}
            value={params.balance}
            options={[
              { value: true, label: fill(strings.balanceOn, lang), testId: 'balance-on' },
              { value: false, label: fill(strings.balanceOff, lang), testId: 'balance-off' },
            ]}
            onChange={(balance) => edit({ balance })}
          />
          {params.balance && <p className="ef-note">{fill(strings.balanceNote, lang)}</p>}
        </div>

        <div data-testid="lab-status" className={`lk-badge lk-badge-${moe.regime === 'balanced' ? 'converged' : moe.regime === 'uneven' ? 'slow' : 'diverged'}`} role="status">
          <strong>{fill(regime.label, lang)}</strong>
          <span>{fill(regime.hint, lang)}</span>
        </div>

        <h4 className="lab-subtitle">{fill(strings.readoutTitle, lang)}</h4>
        <Readout
          items={[
            { label: String.raw`\text{${lang === 'it' ? 'scartate' : 'dropped'}}`, value: `${moe.dispatched.dropped} / ${assignments} (${pct(moe.droppedShare, 0)})`, testId: 'readout-dropped' },
            { label: String.raw`\text{${lang === 'it' ? 'picco / ideale' : 'peak / ideal'}}`, value: `${moe.peakRatio.toFixed(2)}`, testId: 'readout-peak' },
            { label: String.raw`E\sum_i f_i P_i`, value: moe.stats.scaled.toFixed(3), testId: 'readout-scaled' },
            { label: String.raw`\mathcal{L}_{\text{aux}}\ (\alpha=${ALPHA})`, value: moe.stats.loss.toFixed(4), testId: 'readout-loss' },
            { label: String.raw`\text{${lang === 'it' ? 'posti usati' : 'slots used'}}`, value: `${pct(moe.utilization, 0)}`, testId: 'readout-slots' },
            { label: String.raw`\text{${lang === 'it' ? 'param. totali' : 'total params'}}`, value: billions(moe.params.total), testId: 'readout-total' },
            { label: String.raw`\text{${lang === 'it' ? 'param. attivi' : 'active params'}}`, value: billions(moe.params.active), testId: 'readout-active' },
          ]}
        />
        <p className="ef-note">{fill(strings.mixtralNote, lang, { k: params.topK })}</p>

        <h4 className="lab-subtitle">{fill(strings.promptsTitle, lang)}</h4>
        <div className="lab-prompts">{prompts}</div>

        <Legend
          lang={lang}
          items={[
            ...Array.from({ length: EXPERTS }, (_, e) => ({
              swatchClass: `ef-shape ef-sw-${['circle', 'square', 'triangle', 'diamond'][e]} ef-e${e}`,
              label: fill(strings.legendExpert, lang, { i: e + 1 }),
            })),
            { swatchClass: 'ef-sw-ring ef-shape', label: fill(strings.legendSecond, lang) },
            { swatchClass: 'ef-sw-dashed ef-shape', label: fill(strings.legendDropped, lang) },
            { swatchClass: 'ef-sw-region', label: fill(strings.legendRegions, lang) },
            { swatchClass: 'ef-sw-experts', label: fill(strings.legendLoad, lang) },
            { swatchClass: 'ef-sw-experts', label: fill(strings.legendFp, lang) },
          ]}
          howToRead={fill(strings.howToReadMoe, lang)}
        />
      </div>
    </div>
  );
}
