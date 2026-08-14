import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface CardProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  kicker?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  flat?: boolean;
  children?: ReactNode;
  padded?: boolean;
}

export function Card({ title, subtitle, kicker, actions, className, bodyClassName, flat, children, padded = true }: CardProps) {
  return (
    <section className={clsx(flat ? 'card-soft' : 'card', className)}>
      {(title || kicker || actions) && (
        <header className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-3 border-b border-line-soft">
          <div className="min-w-0">
            {kicker && <div className="kicker mb-0.5">{kicker}</div>}
            {typeof title === 'string' ? <h3 className="display text-[16px] font-bold leading-tight truncate">{title}</h3> : title}
            {subtitle && <p className="text-[11px] text-ink-dim mt-0.5 truncate">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>
      )}
      <div className={clsx(padded ? 'p-4' : '', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, accent, delta }: { label: ReactNode; value: ReactNode; sub?: ReactNode; accent?: 'brand' | 'ok' | 'warn' | 'bad' | 'gold'; delta?: number }) {
  const color = accent === 'ok' ? 'text-ok' : accent === 'warn' ? 'text-warn' : accent === 'bad' ? 'text-bad' : accent === 'gold' ? 'text-gold' : accent === 'brand' ? 'text-accent' : 'text-ink';
  return (
    <div className="stat-tile">
      <div className="text-[10px] uppercase tracking-[0.14em] font-bold text-ink-dim">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <div className={`display text-[22px] font-semibold leading-none tabular-nums ${color}`}>{value}</div>
        {typeof delta === 'number' && delta !== 0 && (
          <span className={`text-[11px] font-bold tabular-nums ${delta > 0 ? 'text-ok' : 'text-bad'}`}>{delta > 0 ? '↑' : '↓'}{Math.abs(delta)}</span>
        )}
      </div>
      {sub && <div className="text-[11px] text-ink-dim mt-1">{sub}</div>}
    </div>
  );
}

export function ProgressBar({ value, max = 100, accent = 'brand', className }: { value: number; max?: number; accent?: 'brand' | 'ok' | 'warn' | 'bad' | 'gold'; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const bar = accent === 'ok' ? 'bg-ok' : accent === 'warn' ? 'bg-warn' : accent === 'bad' ? 'bg-bad' : accent === 'gold' ? 'bg-gold' : 'bg-accent';
  return (
    <div className={clsx('h-1.5 bg-bg-elevated rounded-full overflow-hidden', className)}>
      <div className={clsx('h-full transition-all', bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6">
      {icon && <div className="text-ink-dim mb-3">{icon}</div>}
      <div className="text-base font-medium text-ink">{title}</div>
      {hint && <div className="text-sm text-ink-muted mt-1">{hint}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="display text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center gap-2">
        <span className="h-3 w-[3px] rounded-full bg-accent inline-block" />
        {children}
      </h2>
      {action}
    </div>
  );
}
