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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <div className={clsx('relative w-full rounded-2xl border border-white/10 bg-gradient-to-b from-[#0f141e] via-[#0a0d14] to-[#070910] shadow-[0_24px_64px_-16px_rgba(0,0,0,0.7)] backdrop-blur-xl overflow-hidden', widths[size])}>
        {title && (
          <header className="flex items-center justify-between px-6 py-4 bg-white/[0.02] border-b border-white/5">
            <h3 className="display text-[18px] font-black tracking-tight text-white leading-tight">{title}</h3>
            <button onClick={onClose} className="h-8 w-8 grid place-items-center rounded-full bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-colors" aria-label="chiudi">✕</button>
          </header>
        )}
        <div className="max-h-[75vh] overflow-y-auto p-6">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 px-6 py-4 bg-black/20 border-t border-white/5">{footer}</footer>}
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
