import { useState } from 'react';
import type { Lang } from '../../i18n';
import { formatNumber } from '../../components/lab-kit/format';
import type { Kernel } from './model';
import { KERNEL_LIMIT } from './scenarios';
import { fill, strings } from './strings';

interface Props {
  lang: Lang;
  kernel: Kernel;
  onChange(kernel: Kernel): void;
}

/**
 * The nine weights as number inputs. While a cell is being typed in, its raw text is kept as a draft
 * so that intermediate strings such as "-" or "0." do not get rewritten under the cursor.
 */
export default function KernelEditor({ lang, kernel, onChange }: Props) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});

  const edit = (index: number, text: string) => {
    setDrafts((previous) => ({ ...previous, [index]: text }));
    const parsed = Number(text);
    if (text.trim() === '' || !Number.isFinite(parsed)) return;
    const value = Math.min(KERNEL_LIMIT, Math.max(-KERNEL_LIMIT, parsed));
    onChange(kernel.map((k, i) => (i === index ? value : k)));
  };

  const endEdit = (index: number) =>
    setDrafts((previous) => {
      const { [index]: _dropped, ...rest } = previous;
      return rest;
    });

  return (
    <fieldset className="lc-kernel" data-testid="kernel-editor">
      <legend className="visually-hidden">{fill(strings.kernelGroup, lang)}</legend>
      {kernel.map((value, index) => (
        <input
          key={index}
          className="lc-kernel-input"
          type="number"
          inputMode="decimal"
          step={0.1}
          min={-KERNEL_LIMIT}
          max={KERNEL_LIMIT}
          data-testid={`kernel-${Math.floor(index / 3)}-${index % 3}`}
          aria-label={fill(strings.kernelCell, lang, { r: Math.floor(index / 3), c: index % 3 })}
          value={drafts[index] ?? formatNumber(value)}
          onChange={(event) => edit(index, event.currentTarget.value)}
          onBlur={() => endEdit(index)}
        />
      ))}
    </fieldset>
  );
}
