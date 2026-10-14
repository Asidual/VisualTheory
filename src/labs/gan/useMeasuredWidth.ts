import { useEffect, useRef, useState } from 'react';

/**
 * Real width of a box, in whole pixels, clamped to [min, max]. The charts are drawn at this width, so their text keeps
 * its size and nothing has to hide in a horizontal scroll on phones. `initial` is used for the server render and
 * until the first measurement.
 */
export function useMeasuredWidth<T extends HTMLElement>(initial: number, min: number, max: number) {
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
