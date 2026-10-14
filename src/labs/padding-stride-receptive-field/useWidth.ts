import { useEffect, useRef, useState, type RefObject } from 'react';

/** Width used for the first render (server and hydration), before the real width is measured. */
export const INITIAL_WIDTH = 320;

/**
 * Measures the width of an element and follows its changes, so that grids can be drawn to fit
 * (a 360 px phone leaves about 296 px) instead of overflowing or hiding part of the chart in a scroll box.
 */
export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(INITIAL_WIDTH);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => {
      const measured = Math.floor(element.getBoundingClientRect().width);
      if (measured > 0) setWidth((previous) => (previous === measured ? previous : measured));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}
