import { useEffect, useState } from 'react';

/**
 * Adaptive pagination ("fill the viewport"). Stable: measures the real row
 * height and the fixed distance from the first `<tbody>` down to the viewport
 * bottom, so a paginated table fills the window without scrolling at any size.
 *
 * `footerSpace` = fixed px below the table rows (pager footer + extra cards
 * under the table + bottom padding).
 */
export function useFitRows(footerSpace = 62, min = 4, max = 14) {
  const [rows, setRows] = useState(max);
  useEffect(() => {
    const measure = () => {
      const main = document.querySelector('main');
      const tbody = document.querySelector('main tbody');
      if (!main || !tbody) return;
      const row = tbody.querySelector('tr');
      const rowH = row ? row.getBoundingClientRect().height : 46;
      const above = tbody.getBoundingClientRect().top - main.getBoundingClientRect().top;
      const avail = main.clientHeight - above - footerSpace;
      const n = Math.floor(avail / rowH);
      setRows(Math.min(max, Math.max(min, n)));
    };
    measure();
    const t = setTimeout(measure, 60); // re-measure once rows settle
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, [footerSpace, min, max]);
  return { rows };
}
