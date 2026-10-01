import { useEffect, useState } from 'react';

/**
 * Adaptive list length ("fill the viewport") for non-table lists. Measures the
 * `main` client height and returns how many items of a fixed row height fit,
 * minus a per-screen `overhead` (header + card chrome + pager + bottom padding).
 * Clamped to [min, max].
 */
export function useFitCount(itemHeight: number, overhead = 220, min = 3, max = 30) {
  const [count, setCount] = useState(max);
  useEffect(() => {
    const measure = () => {
      const main = document.querySelector('main');
      if (!main) return;
      const avail = main.clientHeight - overhead;
      const n = Math.floor(avail / itemHeight);
      setCount(Math.min(max, Math.max(min, n)));
    };
    measure();
    const t = setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [itemHeight, overhead, min, max]);
  return count;
}
