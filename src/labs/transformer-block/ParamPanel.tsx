import Slider from '../../components/lab-kit/Slider';
import type { Lang, LangText } from '../../i18n';
import {
  BLOCKS_RANGE,
  D_CHOICES,
  PRESETS,
  matchingPreset,
  modelParams,
  share,
  type CountBase,
  type CountParams,
} from './count';
import { fill, strings } from './strings';

interface Part {
  className: string;
  dot: string;
  label: LangText;
  value: number;
}

interface Props {
  lang: Lang;
  count: CountParams;
  onChange(next: CountParams): void;
}

/** Whole number with the thousands separators of the language (7.087.872 / 7,087,872). */
export const groupDigits = (n: number, lang: Lang) => Math.round(n).toLocaleString(lang);
/** Percentage with one decimal (two below 1%, so that 0.04% does not become 0.0%). */
export const percentText = (p: number) => (100 * p).toFixed(p > 0 && p < 0.01 ? 2 : 1);

function Split({ parts, ariaLabel }: { parts: { className: string; value: number }[]; ariaLabel: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="tb-split" role="img" aria-label={ariaLabel}>
      {parts.map((p) => (
        <span key={p.className} className={p.className} style={{ width: `${(100 * share(p.value, total)).toFixed(3)}%` }} />
      ))}
    </div>
  );
}

/**
 * The parameter-counting panel: choose a model (toy or GPT-2 small) or move d and the number of blocks, and see where the
 * parameters of one block live and how the whole model divides between the blocks and the embedding table.
 */
export default function ParamPanel({ lang, count, onChange }: Props) {
  const model = modelParams(count);
  const { block } = model;
  const preset = matchingPreset(count);
  const dIndex = Math.max(0, D_CHOICES.findIndex((d) => d >= count.d));
  const choose = (key: CountBase) => onChange({ ...PRESETS[key], bias: count.bias });

  const blockParts: Part[] = [
    { className: 'tb-split-attn', dot: 'tb-dot-attn', label: strings.partAttention, value: block.attention },
    { className: 'tb-split-mlp', dot: 'tb-dot-mlp', label: strings.partMlp, value: block.mlp },
    { className: 'tb-split-norm', dot: 'tb-dot-norm', label: strings.partNorm, value: block.layerNorm },
  ];
  const modelParts: Part[] = [
    { className: 'tb-split-blocks', dot: 'tb-dot-blocks', label: strings.partBlocks, value: model.blocks },
    { className: 'tb-split-outside', dot: 'tb-dot-outside', label: strings.partOutside, value: model.outside },
  ];
  const splitAria = (parts: Part[]) =>
    fill(strings.splitAria, lang, {
      parts: parts.map((p) => `${p.label[lang]} ${percentText(share(p.value, parts.reduce((s, q) => s + q.value, 0)))}%`).join(', '),
    });
  const list = (parts: Part[], total: number, testPrefix: string) => (
    <ul className="tb-parts">
      {parts.map((p) => (
        <li key={p.className}>
          <span className={`tb-dot ${p.dot}`} aria-hidden="true" />
          <span className="tb-part-label">{p.label[lang]}</span>
          <span className="tb-part-value" data-testid={`${testPrefix}-${p.className.replace('tb-split-', '')}`}>
            {groupDigits(p.value, lang)} · {percentText(share(p.value, total))}%
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="tb-fieldset" data-testid="tb-params">
      <div className="lab-toolbar" role="group" aria-label={strings.presetLabel[lang]}>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={preset === 'toy'} data-preset="toy" onClick={() => choose('toy')}>
          {strings.presetToy[lang]}
        </button>
        <button type="button" className="lk-btn lk-btn-small" aria-pressed={preset === 'gpt2'} data-preset="gpt2" onClick={() => choose('gpt2')}>
          {strings.presetGpt2[lang]}
        </button>
      </div>
      <Slider
        id="d-model"
        label={strings.dModel[lang]}
        value={dIndex}
        min={0}
        max={D_CHOICES.length - 1}
        step={1}
        format={(v) => String(D_CHOICES[Math.round(v)])}
        onChange={(index) => onChange({ ...count, d: D_CHOICES[Math.round(index)] })}
      />
      <Slider
        id="blocks"
        label={strings.blocksLabel[lang]}
        value={count.blocks}
        min={BLOCKS_RANGE.min}
        max={BLOCKS_RANGE.max}
        step={1}
        format={(v) => String(Math.round(v))}
        onChange={(blocks) => onChange({ ...count, blocks: Math.round(blocks) })}
      />
      <div className="tb-controls-row">
        <button
          type="button"
          className="lk-btn"
          aria-pressed={count.bias}
          data-testid="tb-bias-toggle"
          onClick={() => onChange({ ...count, bias: !count.bias })}
        >
          {count.bias ? strings.biasOn[lang] : strings.biasOff[lang]}
        </button>
        <p className="tb-legend-text" data-testid="tb-formula">
          {`${count.bias ? strings.formulaWith[lang] : strings.formulaWithout[lang]} = ${groupDigits(block.total, lang)}`}
        </p>
      </div>
      <p className="tb-note-text">{strings.vocabNote[count.base][lang]}</p>

      <h4 className="lab-subtitle">{strings.blockSplitTitle[lang]}</h4>
      <Split parts={blockParts} ariaLabel={splitAria(blockParts)} />
      {list(blockParts, block.total, 'tb-block')}

      <h4 className="lab-subtitle">{strings.modelSplitTitle[lang]}</h4>
      <Split parts={modelParts} ariaLabel={splitAria(modelParts)} />
      {list(modelParts, model.total, 'tb-model')}
    </div>
  );
}
