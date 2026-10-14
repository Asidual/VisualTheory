import { useCallback, useSyncExternalStore } from 'react';
import type { KatexOptions } from 'katex';

type Katex = typeof import('katex').default;

/*
 * KaTeX (~250 KB) is loaded lazily in the browser, so that it is not part of the chunk every lab shares.
 * On the server it is loaded eagerly: the static HTML always contains the rendered formulas. While the
 * browser is still fetching KaTeX, `useTex()` returns '' — React does not compare `innerHTML` when it
 * hydrates, so the server-rendered formula stays in place — and re-renders once KaTeX is there.
 */
let katex: Katex | null = null;
if (import.meta.env.SSR) katex = (await import('katex')).default;

const listeners = new Set<() => void>();
let pending: Promise<void> | null = null;

/** Starts loading KaTeX (once) and resolves when it is ready. */
export function loadKatex(): Promise<void> {
  pending ??= import('katex').then((module) => {
    katex = module.default;
    listeners.forEach((listener) => listener());
  });
  return pending;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void loadKatex();
  return () => listeners.delete(listener);
}

const isReady = () => katex !== null;

export type TexRenderer = (tex: string, options?: KatexOptions) => string;

/**
 * TeX → HTML with KaTeX (`throwOnError: false`), or '' while KaTeX is still loading in the browser. An element that
 * receives it through `dangerouslySetInnerHTML` needs `suppressHydrationWarning` (React dev compares the innerHTML).
 */
export function renderTex(tex: string, options?: KatexOptions): string {
  return katex ? katex.renderToString(tex, { throwOnError: false, ...options }) : '';
}

/** Returns a TeX → HTML renderer; the component re-renders when KaTeX finishes loading. */
export function useTex(): TexRenderer {
  const ready = useSyncExternalStore(subscribe, isReady, isReady);
  // A new function identity once KaTeX is ready, so that memoized formulas are computed again.
  return useCallback<TexRenderer>((tex, options) => renderTex(tex, options), [ready]);
}

interface TexProps {
  tex: string;
  display?: boolean;
  className?: string;
  /** Default `span`; `dt`/`div`/`p` keep the surrounding markup valid. */
  as?: 'span' | 'div' | 'p' | 'dt' | 'dd';
  /** KaTeX output; the Readout uses 'htmlAndMathml' so screen readers get the MathML. */
  output?: KatexOptions['output'];
}

/** A TeX formula rendered with KaTeX. */
export function Tex({ tex, display = false, className, as: Tag = 'span', output }: TexProps) {
  const render = useTex();
  const html = render(tex, { displayMode: display, ...(output ? { output } : {}) });
  // The browser may hydrate before KaTeX has loaded (html = ''): the server HTML stays, so the difference is expected.
  return <Tag className={className} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
