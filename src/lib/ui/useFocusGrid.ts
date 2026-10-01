import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Keyboard-first grid navigation.
 *
 * Tracks a focused index across a 2D grid of items and handles:
 *   ↑ ↓ ← →   move cursor (row-aware when `columns > 1`)
 *   ENTER     activate the focused item
 *   ESC       call onBack
 *
 * Returns the cursor and a ref map (`register`) so each rendered item can
 * attach `data-idx`/onPointerEnter to stay in sync with the cursor.
 */
export function useFocusGrid<T>({
  items,
  columns = 1,
  onActivate,
  onBack,
  enabled = true,
  initial = 0,
}: {
  items: T[];
  columns?: number;
  onActivate?: (item: T, index: number) => void;
  onBack?: () => void;
  enabled?: boolean;
  initial?: number;
}) {
  const [index, setIndex] = useState(initial);
  const ref = useRef({ items, onActivate, onBack, enabled, columns });
  ref.current = { items, onActivate, onBack, enabled, columns };

  useEffect(() => { if (index >= items.length) setIndex(0); }, [index, items.length]);

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    const { items: list, onActivate: activate, onBack: back, disabled, columns: cols } = ref.current as any;
    if (disabled || list.length === 0) return;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight': next = Math.min(list.length - 1, index + 1); break;
      case 'ArrowLeft': next = Math.max(0, index - 1); break;
      case 'ArrowDown': next = Math.min(list.length - 1, index + cols); break;
      case 'ArrowUp': next = Math.max(0, index - cols); break;
      case 'Enter': {
        e.preventDefault();
        const it = list[index];
        if (it !== undefined && activate) activate(it, index);
        return;
      }
      case 'Escape': {
        e.preventDefault();
        if (back) back();
        return;
      }
      default: return;
    }
    if (next !== null) { e.preventDefault(); setIndex(next); }
  }, [index]);

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onKeyDown]);

  return { index, setIndex, register: index };
}
