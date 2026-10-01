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
            {typeof title === 'string' ? <h3 className="display text-[18px] font-bold leading-tight truncate">{title}</h3> : title}
            {subtitle && <p className="text-[13px] text-ink-dim mt-0.5 truncate">{subtitle}</p>}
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
      <div className="text-[12px] uppercase tracking-[0.14em] font-bold text-ink-dim">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <div className={`display text-[25px] font-semibold leading-none tabular-nums ${color}`}>{value}</div>
        {typeof delta === 'number' && delta !== 0 && (
          <span className={`text-[13px] font-bold tabular-nums ${delta > 0 ? 'text-ok' : 'text-bad'}`}>{delta > 0 ? '↑' : '↓'}{Math.abs(delta)}</span>
        )}
      </div>
      {sub && <div className="text-[13px] text-ink-dim mt-1">{sub}</div>}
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
      <h2 className="display text-[15px] font-semibold uppercase tracking-[0.14em] text-ink-muted flex items-center gap-2">
        <span className="h-3 w-[3px] rounded-full bg-accent inline-block" />
        {children}
      </h2>
      {action}
    </div>
  );
}

export interface PageHeaderStat {
  label: ReactNode;
  value: ReactNode;
  accent?: 'brand' | 'ok' | 'warn' | 'bad' | 'gold' | 'ink';
  sub?: ReactNode;
}

/**
 * Page-level identity: kicker + display title + subtitle, with optional
 * KPI tiles and actions. One per section, always the first element.
 */
export function PageHeader({ kicker, title, subtitle, actions, stats }: {
  kicker?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  stats?: PageHeaderStat[];
}) {
  return (
    <header className="page-header flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 max-w-full">
        {kicker && (
          <div className="ph-kicker flex items-center gap-2 mb-1">
            <span className="h-3 w-[3px] rounded-full bg-accent inline-block shrink-0" />
            <span className="kicker text-accent">{kicker}</span>
          </div>
        )}
        <h1 className="ph-title display text-[26px] sm:text-[32px] font-black uppercase leading-[1.02] tracking-[0.01em] text-ink truncate">
          {title}
        </h1>
        {subtitle && <p className="ph-sub text-[14px] text-ink-muted mt-1 max-w-2xl">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {stats?.map(s => {
          const color =
            s.accent === 'ok' ? 'text-ok' : s.accent === 'warn' ? 'text-warn'
              : s.accent === 'bad' ? 'text-bad' : s.accent === 'gold' ? 'text-gold'
                : s.accent === 'brand' ? 'text-accent' : 'text-ink';
          return (
            <div key={String(s.label)} className="ph-stat rounded-xl bg-bg-card border border-line px-3 py-1.5 text-center min-w-[66px]">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-dim">{s.label}</div>
              <div className={`ph-value display text-lg font-black tabular-nums leading-none mt-0.5 ${color}`}>{s.value}</div>
              {s.sub && <div className="text-[11px] text-ink-dim mt-0.5">{s.sub}</div>}
            </div>
          );
        })}
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>
    </header>
  );
}
