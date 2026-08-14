import { useState, type ReactNode } from 'react';
import { clsx } from 'clsx';

export interface TabItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  content: ReactNode;
}

export function Tabs({ items, initial }: { items: TabItem[]; initial?: string }) {
  const [active, setActive] = useState(initial ?? items[0]?.id ?? '');
  const current = items.find(i => i.id === active) ?? items[0];
  return (
    <div>
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-line pb-1 mb-3">
        {items.map(item => (
          <button
            key={item.id}
            className={clsx('tab', item.id === active ? 'tab-active' : 'tab-idle')}
            onClick={() => setActive(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div>{current?.content}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={clsx('relative card w-full ring-1 ring-line shadow-2xl', widths[size])}>
        {title && (
          <header className="flex items-center justify-between px-4 py-3 border-b border-line">
            <h3 className="display text-[15px] font-semibold leading-tight">{title}</h3>
            <button onClick={onClose} className="text-ink-dim hover:text-ink transition-colors" aria-label="chiudi">✕</button>
          </header>
        )}
        <div className="max-h-[75vh] overflow-y-auto p-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 px-4 py-3 border-t border-line">{footer}</footer>}
      </div>
    </div>
  );
}

export function KeyValue({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-line-soft last:border-0">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={strong ? 'text-sm font-semibold text-ink' : 'text-sm text-ink'}>{value}</dd>
    </div>
  );
}