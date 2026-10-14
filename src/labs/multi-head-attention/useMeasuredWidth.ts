import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Width (in CSS pixels) of an element, kept up to date with a ResizeObserver. The first render (server and client) uses
 * `fallback`; the real width arrives right after mounting, so the chart is drawn at the size it really has.
 */
export function useMeasuredWidth<T extends HTMLElement>(fallback = 300): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      const next = Math.floor(element.getBoundingClientRect().width);
      if (next > 0) setWidth((current) => (Math.abs(current - next) >= 1 ? next : current));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
