import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import type { MenuSection } from '@/pages/Career/menu';
import Button from '@/components/ui/Button';
import { useGameStore } from '@/store/useGameStore';
import { dateLabel, weekday } from '@/lib/util/date';
import { SportBadge, Badge, Avatar } from '@/components/ui/Avatar';

export function CareerShell({ menu, activeTab, onChange, controlledName, children, sport, roleLabel }: {
  menu: MenuSection[];
  activeTab: string;
  onChange: (id: string) => void;
  controlledName: string;
  sport: 'football' | 'f1' | 'tennis';
  children: ReactNode;
  /** Role under the name in the sidebar footer (e.g. Tennista, Team Principal). */
  roleLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-full flex bg-bg career-floor" data-sport={sport}>
      <div className="fixed inset-0 sport-glow pointer-events-none" />
      {open && (
        <button
          type="button"
          className="lg:hidden fixed inset-0 z-20 bg-black/55 backdrop-blur-[2px]"
          aria-label="Chiudi menu"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        className={clsx(
          'fixed lg:static inset-y-0 left-0 z-30 w-[15.5rem] shrink-0 carbon-side border-r border-white/5 flex flex-col transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <SidebarHeader sport={sport} />
        <nav className="flex-1 overflow-y-auto no-scrollbar px-2 py-3 space-y-3">
          {menu.map(section => (
            <div key={section.title}>
              <div className="menu-label">{section.title}</div>
              <ul className="space-y-0.5">
                {section.items.map(item => (
                  <li key={item.id}>
                    <button
                      className={clsx('menu-item group w-full', activeTab === item.id && 'menu-item-active')}
                      onClick={() => { onChange(item.id); setOpen(false); }}
                    >
                      <span className="w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity grid place-items-center">
                        {item.id === 'tracks' ? <PisteIcon /> : item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <SidebarFooter controlledName={controlledName} sport={sport} roleLabel={roleLabel} />
      </aside>
      {/* Mobile menu button */}
      <button onClick={() => setOpen(o => !o)} className="lg:hidden fixed bottom-4 right-4 z-30 h-12 w-12 rounded-full bg-accent text-bg shadow-acc-glow flex items-center justify-center text-xl" aria-label="Menu">
        {open ? '✕' : '☰'}
      </button>
      <div className="flex-1 min-w-0 flex flex-col relative">
        {children}
      </div>
    </div>
  );
}

function PisteIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
      <path
        d="M3.2 11.2c.2-2.4 1.6-3.6 3.4-4.1 1.5-.4 2.6.1 3.6.7 1 .6 1.8 1 2.8.4 1.1-.6 1.6-2.2.9-3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M4.1 4.6c-.8 1-.7 2.4.3 3.2 1.2 1 2.8.4 4.1-.2 1.2-.6 2.6-1.1 3.7-.2.8.7 1 1.9.5 2.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.55"
      />
      <g transform="translate(2.1 10.4) rotate(-28)">
        <rect x="-1.05" y="-1.7" width="1.05" height="1.7" fill="currentColor" />
        <rect x="0" y="-1.7" width="1.05" height="1.7" fill="currentColor" opacity="0.28" />
        <rect x="-1.05" y="0" width="1.05" height="1.7" fill="currentColor" opacity="0.28" />
        <rect x="0" y="0" width="1.05" height="1.7" fill="currentColor" />
      </g>
    </svg>
  );
}

function SidebarHeader({ sport }: { sport: 'football' | 'f1' | 'tennis' }) {
  const navigate = useNavigate();
  return (
    <div className="h-14 flex items-center gap-2.5 px-3.5 border-b border-white/5">
      <button className="flex items-center gap-2.5 group" onClick={() => navigate('/')}>
        <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-accent to-accent-deep flex items-center justify-center display text-sm font-bold text-bg shadow-[0_4px_12px_-4px_rgb(var(--acc)/0.5)]">SC</span>
        <span className="hidden lg:inline display font-black uppercase text-[13px] tracking-[0.14em] group-hover:text-ink-muted transition-colors">
          {sport === 'f1' ? 'Paddock' : sport === 'tennis' ? 'Tour' : 'Club'}
        </span>
      </button>
      <span className="ml-auto">
        <SportBadge sport={sport} />
      </span>
    </div>
  );
}

function SidebarFooter({ controlledName, sport, roleLabel }: {
  controlledName: string;
  sport: 'football' | 'f1' | 'tennis';
  roleLabel?: string;
}) {
  const navigate = useNavigate();
  const flush = useGameStore(s => s.flushActive);
  const role = roleLabel
    ?? (sport === 'tennis' ? 'Tennista' : sport === 'f1' ? 'Pilota' : 'Manager');
  return (
    <div className="border-t border-white/5 p-3 space-y-2">
      <div className="flex items-center gap-2.5 rounded-xl bg-black/40 border border-white/8 px-2.5 py-2.5">
        <Avatar kind="person" seed={controlledName} label={controlledName.slice(0, 2)} size={32} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold truncate text-slate-100">{controlledName}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-dim font-semibold">{role}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="subtle" onClick={() => { flush(); }}>Salva</Button>
        <Button variant="ghost" onClick={() => { navigate('/'); }}>Home</Button>
      </div>
    </div>
  );
}

export function TopBar({ currentDate, season, onNextDay, onNextWeek, onNextEvent, onSimSeason, busy, onOpenNotifications }: {
  currentDate: string;
  season: number;
  onNextDay: () => void;
  onNextWeek: () => void;
  onNextEvent: () => void;
  onSimSeason: () => void;
  busy: boolean;
  onOpenNotifications?: () => void;
}) {
  const notif = useGameStore(s => s.active?.notifications ?? []);
  const decisions = useGameStore(s => s.active?.decisions?.length ?? 0);
  const unread = notif.filter(n => !n.read).length;
  const markAll = useGameStore(s => s.markAllRead);
  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-[#07080c]/88 backdrop-blur-xl">
      <div className="px-4 lg:px-6 py-2 flex items-center gap-3 flex-wrap">
        <div className="flex items-baseline gap-2">
          <span className="kicker">Stagione</span>
          <span className="display text-[28px] font-black leading-none text-accent tabular-nums session-clock">#{season}</span>
        </div>
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/5 border border-white/8">
          <span className="text-[10px] uppercase tracking-[0.16em] text-ink-muted font-bold">{weekday(currentDate)}</span>
          <span className="text-sm font-bold tabular-nums session-clock">{dateLabel(currentDate)}</span>
        </div>
        {unread > 0 && (
          <button type="button" onClick={() => { onOpenNotifications?.(); }} className="inline-flex">
            <Badge tone="brand">{unread} novità</Badge>
          </button>
        )}
        {decisions > 0 && <Badge tone="warn">{decisions} decisioni</Badge>}
        <div className="ml-auto flex items-center gap-1.5">
          {unread > 0 && <Button variant="ghost" onClick={() => markAll()}>Segna lette</Button>}
          <TimeControl label="Giorno" onClick={onNextDay} disabled={busy || decisions > 0} />
          <TimeControl label="Settimana" onClick={onNextWeek} disabled={busy || decisions > 0} />
          <Button variant="primary" onClick={onNextEvent} disabled={busy || decisions > 0}>Avanza evento</Button>
          <Button variant="ghost" onClick={onSimSeason} disabled={busy || decisions > 0}>Stagione</Button>
        </div>
      </div>
    </header>
  );
}

function TimeControl({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="subtle" onClick={onClick} disabled={disabled}>+1 {label}</Button>
  );
}
