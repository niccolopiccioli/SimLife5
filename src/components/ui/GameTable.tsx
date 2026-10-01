import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * Game-menu style table: fills the remaining viewport, hides the scrollbar, and
 * is navigated with ↑ ↓ (controller/joystick) — the focused row scrolls into
 * view and ENTER activates it. No pager buttons, no scrollbar.
 */
let activeTable: string | null = null;

export function GameTable({
  count,
  head,
  renderRow,
  onActivate,
  className = '',
}: {
  count: number;
  head: ReactNode;
  renderRow: (index: number, focused: boolean) => ReactNode;
  onActivate?: (index: number) => void;
  className?: string;
}) {
  const id = useId();
  const [idx, setIdx] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const s = useRef({ count, onActivate, id, idx });
  s.current = { count, onActivate, id, idx };

  useEffect(() => {
    if (!activeTable) activeTable = id;
    return () => { if (activeTable === id) activeTable = null; };
  }, [id]);

  useEffect(() => {
    if (idx >= count) setIdx(0);
  }, [idx, count]);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (activeTable !== s.current.id || s.current.count === 0) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      let next: number | null = null;
      switch (e.key) {
        case 'ArrowDown': next = Math.min(s.current.count - 1, s.current.idx + 1); break;
        case 'ArrowUp': next = Math.max(0, s.current.idx - 1); break;
        case 'Enter': {
          e.preventDefault();
          if (s.current.onActivate) s.current.onActivate(s.current.idx);
          return;
        }
        default: return;
      }
      if (next !== null) { e.preventDefault(); setIdx(next); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  useEffect(() => {
    boxRef.current?.querySelector(`[data-gidx="${idx}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  useEffect(() => {
    const measure = () => {
      const main = document.querySelector('main');
      const el = boxRef.current;
      if (!main || !el) return;
      const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top;
      const maxH = Math.max(120, main.clientHeight - top - 24);
      el.style.maxHeight = `${maxH}px`;
    };
    measure();
    const t = setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, []);

  return (
    <div ref={boxRef} className={`no-scrollbar overflow-y-auto rounded-b-2xl ${className}`} onMouseEnter={() => { activeTable = id; }}>
      <table className="tbl">
        {head}
        <tbody>
          {Array.from({ length: count }, (_, i) => (
            <tr
              key={i}
              data-gidx={i}
              onMouseEnter={() => { activeTable = id; setIdx(i); }}
              onClick={() => onActivate?.(i)}
              className={i === idx ? 'kb-focus kb-focus-draw' : ''}
            >
              {renderRow(i, i === idx)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
