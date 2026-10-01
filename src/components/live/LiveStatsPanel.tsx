/**
 * Broadcast-style stats + telecronaca for live surfaces.
 */
import { clsx } from 'clsx';

export function LiveStatsPanel({
  title,
  rows,
  homeColor,
  awayColor,
}: {
  title?: string;
  rows: { label: string; home: string | number; away?: string | number; accent?: string; bar?: boolean }[];
  homeColor?: string;
  awayColor?: string;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/30 overflow-hidden">
      {title && (
        <div className="px-3 py-2 border-b border-white/8 text-[12px] font-black uppercase tracking-[0.16em] text-white/40">
          {title}
        </div>
      )}
      <ul>
        {rows.map(r => {
          const h = typeof r.home === 'number' ? r.home : Number(String(r.home).replace('%', ''));
          const a = typeof r.away === 'number' ? r.away : Number(String(r.away ?? '').replace('%', ''));
          const showBar = r.bar || r.label.toLowerCase().includes('poss');
          const total = (Number.isFinite(h) ? h : 0) + (Number.isFinite(a) ? a : 0);
          const pct = total > 0 ? (h / total) * 100 : 50;
          return (
            <li key={r.label} className="px-3 py-2 border-b border-white/5 last:border-0">
              <div className="grid grid-cols-3 gap-2 text-sm items-center">
                <span className="font-black tabular-nums text-right text-white" style={r.accent ? { color: r.accent } : homeColor ? { color: homeColor } : undefined}>
                  {r.home}
                </span>
                <span className="text-center text-[12px] uppercase tracking-[0.14em] text-white/35 font-bold">{r.label}</span>
                <span className="font-black tabular-nums text-left text-white" style={awayColor ? { color: awayColor } : undefined}>
                  {r.away ?? '—'}
                </span>
              </div>
              {showBar && (
                <div className="mt-1.5 h-1 rounded-full bg-white/10 overflow-hidden flex">
                  <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, background: homeColor ?? 'rgb(var(--acc))' }} />
                  <div className="h-full flex-1" style={{ background: awayColor ?? 'rgba(255,255,255,0.12)' }} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function LiveEventFeed({
  lines,
  maxHeight = 'max-h-64',
}: {
  lines: { text: string; tone?: 'goal' | 'warn' | 'bad' | 'ok' | 'accent' | 'muted' }[];
  maxHeight?: string;
}) {
  const last = lines.length - 1;
  return (
    <ul className={clsx('space-y-1 text-sm overflow-y-auto pr-1', maxHeight)}>
      {lines.map((line, i) => (
        <li
          key={`${i}-${line.text.slice(0, 24)}`}
          className={clsx(
            'border-l-2 pl-2.5 py-1 rounded-r-md animate-rise',
            i === last && 'bg-white/5',
            line.tone === 'goal' || line.tone === 'ok' ? 'border-ok text-ok font-semibold'
              : line.tone === 'warn' ? 'border-warn text-warn'
                : line.tone === 'bad' ? 'border-bad text-bad'
                  : line.tone === 'accent' ? 'border-accent text-accent'
                    : 'border-white/15 text-ink-muted',
          )}
        >
          {line.text}
        </li>
      ))}
    </ul>
  );
}
