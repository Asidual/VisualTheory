import type { Training } from './model';

/** Colour index of a symbol: decoration only (the text of the chip is the information). */
export function tintOf(symbol: string, training: Training): number {
  const id = training.idOf.get(symbol);
  return id === undefined ? 3 : id % 3;
}

interface ChipProps {
  text: string;
  tint: number;
  next?: boolean;
  fresh?: boolean;
  byte?: boolean;
  /** Token id shown under the text. */
  id?: number;
}

export function Chip({ text, tint, next, fresh, byte, id }: ChipProps) {
  const classes = ['bpe-chip', `bpe-tint-${tint}`, next ? 'bpe-next' : '', fresh ? 'bpe-new' : '', byte ? 'bpe-byte' : '']
    .filter(Boolean)
    .join(' ');
  return (
    <li className={classes} data-token={text}>
      <span>{text}</span>
      {id !== undefined && (
        <span className="bpe-chip-id">
          {id}
        </span>
      )}
    </li>
  );
}
