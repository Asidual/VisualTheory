import { useEffect, useRef, useState } from 'react';
import { FALLBACK_PALETTE, readPalette, type Palette } from './palette';

/**
 * The heat-map palette of the current theme. `ref` goes on an element inside the lab; the palette is read after
 * mounting and again whenever the theme attribute of the document changes.
 */
export function usePalette<T extends Element>() {
  const ref = useRef<T>(null);
  const [palette, setPalette] = useState<Palette>(FALLBACK_PALETTE);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = readPalette(el);
      setPalette((old) => (old.surface === next.surface && old.real === next.real && old.fake === next.fake ? old : next));
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    media?.addEventListener('change', update);
    return () => {
      observer.disconnect();
      media?.removeEventListener('change', update);
    };
  }, []);
  return { ref, palette };
}
