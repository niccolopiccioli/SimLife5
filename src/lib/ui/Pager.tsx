import { useState } from 'react';
import Button from '@/components/ui/Button';

/** Slice a list into pages + expose pager state (Rule 8: no infinite tables). */
export function usePager(total: number, pageSize = 12) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(page, pages - 1);
  const start = cur * pageSize;
  const end = Math.min(total, start + pageSize);
  const go = (p: number) => setPage(Math.max(0, Math.min(pages - 1, p)));
  const slice = <T,>(arr: T[]): T[] => arr.slice(start, end);
  return { cur, pages, start, end, total, go, slice, pageSize, reset: () => cur === 0 ? null : setPage(0) };
}

export function Pager({ cur, pages, start, end, total, onGo, className }: {
  cur: number; pages: number; start: number; end: number; total: number;
  onGo: (p: number) => void; className?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-2.5 border-t border-line-soft ${className ?? ''}`}>
      <span className="text-xs text-ink-dim">Mostra {total ? start + 1 : 0}–{end} di {total}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-ink-muted">Pag. {cur + 1}/{pages}</span>
        <Button variant="subtle" disabled={cur === 0} onClick={() => onGo(cur - 1)}>◀</Button>
        <Button variant="subtle" disabled={cur >= pages - 1} onClick={() => onGo(cur + 1)}>▶</Button>
      </div>
    </div>
  );
}
