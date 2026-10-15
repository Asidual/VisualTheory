import { useCallback, useEffect, useState } from 'react';
import { withBase } from '../../lib/paths';
import { parseDigits, type Dataset } from './model';

/**
 * Loading of `public/data/latent-spaces/digits.json` (written by scripts/precompute/latent-spaces.py): the pixels of the
 * first 600 MNIST test digits, the same ones whose labels are in `public/data/vae/digits.json`. Only the hard scenario
 * asks for it, and only when the learner picks the digits.
 */

export const DIGITS_URL = () => withBase('data/latent-spaces/digits.json');

// One request for the whole page. A failure is not cached, so that "Try again" really asks again.
let pending: Promise<Dataset> | null = null;

export function loadDigits(): Promise<Dataset> {
  if (!pending) {
    const request = fetch(DIGITS_URL())
      .then((response) => {
        if (!response.ok) throw new Error(`${response.status} ${DIGITS_URL()}`);
        return response.json() as Promise<unknown>;
      })
      .then((raw) => {
        const data = parseDigits(raw);
        if (!data) throw new Error('latent-spaces: unexpected data format in digits.json');
        return data;
      });
    pending = request;
    request.catch(() => {
      if (pending === request) pending = null;
    });
  }
  return pending;
}

export type DigitsState = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dataset };

/** Loads the digits when `enabled` becomes true (never before); `retry` asks again after an error. */
export function useDigits(enabled: boolean): { state: DigitsState; retry(): void } {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<DigitsState>({ status: 'idle' });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState((current) => (current.status === 'ready' ? current : { status: 'loading' }));
    loadDigits().then(
      (data) => !cancelled && setState({ status: 'ready', data }),
      () => !cancelled && setState({ status: 'error' }),
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
