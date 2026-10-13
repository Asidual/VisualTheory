import { useEffect, useRef, useState } from 'react';

/**
 * Width in px of the element the returned ref is attached to, clamped to [min, max]. Charts are drawn at this real
 * width (viewBox = width), so their text keeps its size on a phone instead of shrinking with the page.
 * `initial` is used on the server and before the first measurement.
 */
export function useMeasuredWidth(min: number, max: number, initial = max) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = (w: number) => setWidth(Math.round(Math.min(max, Math.max(min, w))));
    update(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([entry]) => update(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [min, max]);
  return [ref, width] as const;
}
