import { useEffect, useRef, useState } from 'react';

/**
 * Real width of a box, in whole pixels, clamped to [min, max]. Charts are drawn at this width (viewBox = width), so
 * their text keeps its size on a phone and nothing has to hide in a horizontal scroll. `initial` is used for the
 * server render and until the first measurement. Attach `ref` to the element whose width the chart should fill.
 */
export function useMeasuredWidth<T extends HTMLElement = HTMLDivElement>(initial: number, min: number, max: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (w: number) => {
      if (w > 0) setWidth(Math.round(Math.min(max, Math.max(min, w))));
    };
    measure(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min, max]);
  return { ref, width };
}
