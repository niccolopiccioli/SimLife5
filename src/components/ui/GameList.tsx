import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * Game-menu style list: fills its parent height, hides the scrollbar, and is
 * navigated with the keyboard (↑ ↓ ← →) like a controller/joystick — the
 * focused row scrolls into view (top/bottom) and ENTER activates it. No pager
 * buttons, no scrollbar (Rule 3/9).
 *
 * Only the most-recently hovered/focused GameList on the page reacts to keys.
 */
let activeList: string | null = null;

export function GameList<T>({
  items,
  columns = 1,
  renderItem,
  onActivate,
  className = '',
  gridClass,
  initial = 0,
}: {
  items: T[];
  columns?: number;
  renderItem: (item: T, index: number, focused: boolean) => ReactNode;
  onActivate?: (item: T, index: number) => void;
  className?: string;
  gridClass?: string;
  initial?: number;
}) {
  const id = useId();
  const [idx, setIdx] = useState(initial);
  const listRef = useRef<HTMLDivElement>(null);
  const s = useRef({ idx, items, columns, onActivate, id });
  s.current = { idx, items, columns, onActivate, id };

  useEffect(() => {
    if (!activeList) activeList = id;
    return () => { if (activeList === id) activeList = null; };
  }, [id]);

  useEffect(() => {
    if (idx >= items.length) setIdx(0);
  }, [idx, items.length]);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const { items: list, columns: cols, onActivate: act, id: myId } = s.current;
      if (activeList !== myId || list.length === 0) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      let next: number | null = null;
      switch (e.key) {
        case 'ArrowDown': next = Math.min(list.length - 1, s.current.idx + cols); break;
        case 'ArrowUp': next = Math.max(0, s.current.idx - cols); break;
        case 'ArrowRight': next = Math.min(list.length - 1, s.current.idx + 1); break;
        case 'ArrowLeft': next = Math.max(0, s.current.idx - 1); break;
        case 'Enter': {
          const it = list[s.current.idx];
          if (it !== undefined && act) { e.preventDefault(); act(it, s.current.idx); }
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
    listRef.current?.querySelector(`[data-gidx="${idx}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  // Fill the remaining viewport height with internal scroll (no scrollbar).
  useEffect(() => {
    const measure = () => {
      const main = document.querySelector('main');
      const el = listRef.current;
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
    <div
      ref={listRef}
      className={`no-scrollbar overflow-y-auto ${gridClass ?? ''} ${className}`}
      onMouseEnter={() => { activeList = id; }}
      role="listbox"
      aria-label="Lista navigabile"
    >
      {items.map((it, i) => (
        <div
          key={i}
          data-gidx={i}
          onMouseEnter={() => { activeList = id; setIdx(i); }}
          onClick={() => onActivate?.(it, i)}
          role="option"
          aria-selected={i === idx}
          className={i === idx ? 'kb-focus kb-focus-draw' : ''}
        >
          {renderItem(it, i, i === idx)}
        </div>
      ))}
    </div>
  );
}
