import { useCallback, useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import { PIXELS } from './augment';

/**
 * Loading of public/data/vae/digits.json (read only: it belongs to the vae lab). The file holds 600 labels, the pixels of
 * `perClass` digits per class (100 pictures, class by class). The shape is checked by hand so that the lab does not ship a schema library to the browser.
 */

export interface Digits {
  /** Labels of the pictures, class by class: picture `i` is a `Math.floor(i / perClass)`. */
  pictureLabels: number[];
  perClass: number;
  /** Pixels in [0, 1] of the pictures. */
  pictures: Float64Array[];
}

export const DIGITS_FILE = 'data/vae/digits.json';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;
const numbers = (v: unknown, n: number): v is number[] =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x));

function images(text: unknown, count: number): Float64Array[] | null {
  if (typeof text !== 'string') return null;
  let binary: string;
  try {
    binary = atob(text);
  } catch {
    return null;
  }
  if (binary.length !== count * PIXELS) return null;
  return Array.from({ length: count }, (_, i) => {
    const image = new Float64Array(PIXELS);
    for (let p = 0; p < PIXELS; p++) image[p] = binary.charCodeAt(i * PIXELS + p) / 255;
    return image;
  });
}

/** Returns null when the file does not have the expected shape. */
export function parseDigits(raw: unknown): Digits | null {
  if (!isObject(raw)) return null;
  const { count, perClass, labels, selected, pixels } = raw;
  if (!isCount(count) || !isCount(perClass) || !numbers(labels, count) || !numbers(selected, perClass * 10)) return null;
  if (!selected.every((index) => Number.isInteger(index) && index >= 0 && index < count)) return null;
  const pictures = images(pixels, selected.length);
  if (!pictures) return null;
  const pictureLabels = selected.map((index) => labels[index]);
  if (pictureLabels.some((label, i) => label !== Math.floor(i / perClass))) return null;
  return { pictureLabels, perClass, pictures };
}

let pending: Promise<Digits> | null = null;

/** One request per page; a failure is not cached, so that "Try again" really asks again. */
export function loadDigits(): Promise<Digits> {
  if (!pending) {
    const url = withBase(DIGITS_FILE);
    pending = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status} ${url}`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        const parsed = parseDigits(raw);
        if (!parsed) throw new Error(`unexpected data format in ${url}`);
        return parsed;
      });
    pending.catch(() => {
      pending = null;
    });
  }
  return pending;
}

export type DigitsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; digits: Digits };

export function useDigits(): { state: DigitsState; retry(): void } {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DigitsState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    loadDigits().then(
      (digits) => !cancelled && setState({ status: 'ready', digits }),
      () => !cancelled && setState({ status: 'error' }),
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
