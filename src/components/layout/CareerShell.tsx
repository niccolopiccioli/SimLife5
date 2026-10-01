import { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import type { NavMacro } from '@/pages/Career/menu';
import Button from '@/components/ui/Button';
import { useGameStore } from '@/store/useGameStore';
import { dateLabel, weekday } from '@/lib/util/date';
import { SportBadge, Badge, Avatar } from '@/components/ui/Avatar';

export function CareerShell({
  nav,
  activeTab,
  onChange,
  controlledName,
  children,
  sport,
  roleLabel,
  currentDate,
  season,
  hideNav,
  onNextDay,
  onNextWeek,
  onNextEvent,
  onSimSeason,
  busy = false,
  onOpenNotifications,
  backLabel,
  onBack,
  showControls = true,
  weekendLocked = false,
  racingLocked = false,
}: {
  nav: NavMacro[];
  activeTab: string;
  onChange: (id: string) => void;
  controlledName: string;
  sport: 'football' | 'f1' | 'tennis';
  children: ReactNode;
  /** Role under the name in the sidebar footer (e.g. Tennista, Team Principal). */
  roleLabel?: string;
  currentDate?: string;
  season?: number;
  hideNav?: boolean;
  onNextDay?: () => void;
  onNextWeek?: () => void;
  onNextEvent?: () => void;
  onSimSeason?: () => void;
  busy?: boolean;
  onOpenNotifications?: () => void;
  backLabel?: string;
  onBack?: () => void;
  showControls?: boolean;
  weekendLocked?: boolean;
  racingLocked?: boolean;
}) {
  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-bg career-floor" data-sport={sport}>
      <div className="fixed inset-0 sport-glow pointer-events-none" />
      <TopNav
        nav={nav}
        activeTab={activeTab}
        onChange={onChange}
        controlledName={controlledName}
        sport={sport}
        roleLabel={roleLabel}
        currentDate={currentDate}
        season={season}
        hideNav={hideNav}
        onNextDay={onNextDay}
        onNextWeek={onNextWeek}
        onNextEvent={onNextEvent}
        onSimSeason={onSimSeason}
        busy={busy}
        onOpenNotifications={onOpenNotifications}
        backLabel={backLabel}
        onBack={onBack}
        showControls={showControls}
        weekendLocked={weekendLocked}
        racingLocked={racingLocked}
      />
      <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
        {children}
      </div>
    </div>
  );
}

/** Top navigation: horizontal, scrollable right↔left (no left sidebar). */
function TopNav({
  nav,
  activeTab,
  onChange,
  controlledName,
  sport,
  roleLabel,
  currentDate,
  season,
  hideNav,
  onNextDay,
  onNextWeek,
  onNextEvent,
  onSimSeason,
  busy,
  onOpenNotifications,
  backLabel,
  onBack,
  showControls,
  weekendLocked,
  racingLocked,
}: {
  nav: NavMacro[];
  activeTab: string;
  onChange: (id: string) => void;
  controlledName: string;
  sport: 'football' | 'f1' | 'tennis';
  roleLabel?: string;
  currentDate?: string;
  season?: number;
  hideNav?: boolean;
  onNextDay?: () => void;
  onNextWeek?: () => void;
  onNextEvent?: () => void;
  onSimSeason?: () => void;
  busy?: boolean;
  onOpenNotifications?: () => void;
  backLabel?: string;
  onBack?: () => void;
  showControls?: boolean;
  weekendLocked?: boolean;
  racingLocked?: boolean;
}) {
  const navigate = useNavigate();
  const notif = useGameStore(s => s.active?.notifications ?? []);
  const decisions = useGameStore(s => s.active?.decisions?.length ?? 0);
  const unread = notif.filter(n => !n.read).length;
  const markAll = useGameStore(s => s.markAllRead);

  const role = roleLabel ?? (sport === 'tennis' ? 'Tennista' : sport === 'f1' ? 'Pilota' : 'Manager');
  const isActive = (m: NavMacro) => m.id === activeTab || m.subs.some(s => s.id === activeTab);

  return (
    <header className="app-nav shrink-0 z-30 border-b border-white/5 bg-[#07080c]/92 backdrop-blur-xl">
      <div className="flex items-center gap-2 px-3 lg:px-4 h-14">
        <button className="flex items-center gap-2.5 shrink-0 group" onClick={() => navigate('/')}>
          <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-accent to-accent-deep flex items-center justify-center display text-base font-bold text-bg shadow-[0_4px_12px_-4px_rgb(var(--acc)/0.5)]">SC</span>
          <span className="hidden lg:inline display font-black uppercase text-sm tracking-[0.14em] group-hover:text-ink-muted transition-colors whitespace-nowrap">
            {sport === 'f1' ? 'Paddock' : sport === 'tennis' ? 'Tour' : 'Club'}
          </span>
        </button>
        <span className="hidden sm:inline shrink-0 text-ink-dim"><SportBadge sport={sport} /></span>

        {currentDate !== undefined && season !== undefined && (
          <div className="shrink-0 flex items-center gap-2.5 pl-1.5">
            <div className="flex items-baseline gap-1.5">
              <span className="kicker text-[10px]">Stagione</span>
              <span className="display text-xl font-black leading-none text-accent tabular-nums session-clock">#{season}</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/8">
              <span className="text-[11px] uppercase tracking-[0.16em] text-ink-muted font-bold">{weekday(currentDate)}</span>
              <span className="text-sm font-bold tabular-nums session-clock">{dateLabel(currentDate)}</span>
            </div>
          </div>
        )}

        {/* Back navigation button if any */}
        {onBack && backLabel && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-ink-dim transition-colors hover:bg-bg-elevated hover:text-accent ml-1 shrink-0"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
              <path d="M12.5 8h-9M7.5 3.5 3 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {backLabel}
          </button>
        )}

        {weekendLocked && (
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs font-black uppercase tracking-wider shrink-0">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            Parco chiuso
          </div>
        )}
        {/* scrollable macro nav: 1-7 / Q-E / ESC da tastiera, scroll right->left quando trabocca */}
        {!hideNav && (
          <nav className="flex-1 min-w-0 overflow-x-auto no-scrollbar mx-2">
            <div className="flex items-center gap-1 min-w-max">
              {nav.map(item => {
                const active = isActive(item);
                const isWeekendTab = item.id === 'play' || item.subs.some(s => s.id === 'raceday');
                const disabled = !!racingLocked && !isWeekendTab;
                return (
                  <button
                    key={item.id}
                    onClick={() => { if (disabled) return; onChange(item.id); }}
                    disabled={disabled}
                    title={disabled ? 'Gara in corso — guarda la diretta in Race Weekend' : undefined}
                    className={clsx(
                      'flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all',
                      disabled ? 'opacity-35 cursor-not-allowed' :
                      active ? 'bg-accent/10 text-accent ring-1 ring-accent/25' : 'text-ink-muted hover:text-ink hover:bg-white/5',
                    )}
                  >
                    {item.id === 'tracks' ? <PisteIcon /> : <img src={item.icon} alt="" className="w-5 h-5 brightness-0 invert" draggable={false} />}
                    <span>{item.label}</span>
                    {item.subs.length > 1 && <span className="text-xs font-bold text-ink-dim">{item.subs.length}</span>}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Action Controls & Notifications Cluster */}
        <div className="flex items-center gap-2.5 shrink-0 ml-auto">
          {(showControls ?? true) && onNextDay && (
            <div className="flex items-center gap-1.5">
              <TimeControl label="Giorno" onClick={onNextDay} disabled={busy || decisions > 0 || !!weekendLocked} title={weekendLocked ? 'Weekend in corso — chiudi il GP' : undefined} />
              {onSimSeason && (
                <Button variant="ghost" onClick={onSimSeason} disabled={busy || decisions > 0 || !!weekendLocked} title={weekendLocked ? 'Weekend in corso — chiudi il GP' : undefined}>Stagione</Button>
              )}
              {weekendLocked && <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80 hidden sm:inline">Weekend bloccato</span>}
              {racingLocked && <span className="text-[11px] font-black uppercase tracking-wider text-red-300 hidden sm:inline">● LIVE</span>}
            </div>
          )}

          {unread > 0 && (
            <button type="button" onClick={() => onOpenNotifications?.()} className="inline-flex">
              <Badge tone="brand">{unread} novità</Badge>
            </button>
          )}
          {decisions > 0 && <Badge tone="warn">{decisions} decisioni</Badge>}
          {unread > 0 && <Button variant="ghost" onClick={() => markAll()}>Segna lette</Button>}

          <span className="hidden xl:flex items-center gap-2.5 rounded-xl bg-black/30 border border-white/8 px-2.5 py-1.5 ml-1">
            <Avatar kind="person" seed={controlledName} label={controlledName.slice(0, 2)} size={30} />
            <span className="min-w-0">
              <span className="block text-xs font-semibold leading-tight truncate max-w-[8.5rem] text-slate-100">{controlledName}</span>
              <span className="block text-[10px] uppercase tracking-wider text-ink-dim font-semibold">{role}</span>
            </span>
          </span>
          <Button variant="ghost" onClick={() => onChange('settings')} title="Impostazioni">⚙</Button>
        </div>
      </div>
    </header>
  );
}

function PisteIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-5 w-5" aria-hidden>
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

export function TopBar({ currentDate, season, onNextDay, onNextWeek, onNextEvent, onSimSeason, busy, onOpenNotifications, backLabel, onBack, showControls }: {
  currentDate: string;
  season: number;
  onNextDay: () => void;
  onNextWeek: () => void;
  onNextEvent: () => void;
  onSimSeason: () => void;
  busy: boolean;
  onOpenNotifications?: () => void;
  backLabel?: string;
  onBack?: () => void;
  showControls?: boolean;
}) {
  const notif = useGameStore(s => s.active?.notifications ?? []);
  const decisions = useGameStore(s => s.active?.decisions?.length ?? 0);
  const unread = notif.filter(n => !n.read).length;
  const markAll = useGameStore(s => s.markAllRead);
  return (
    <header className="app-bar shrink-0 border-b border-white/5 bg-[#07080c]/88 backdrop-blur-xl">
      <div className="px-4 lg:px-6 py-1.5 flex items-center gap-3 flex-wrap">
        {onBack && backLabel && (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold uppercase tracking-wider text-ink-dim transition-colors hover:bg-bg-elevated hover:text-accent"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
              <path d="M12.5 8h-9M7.5 3.5 3 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {backLabel}
          </button>
        )}
        {(showControls ?? true) && (
          <div className="flex items-center gap-1.5">
            <TimeControl label="Giorno" onClick={onNextDay} disabled={busy || decisions > 0} />
            <Button variant="ghost" onClick={onSimSeason} disabled={busy || decisions > 0}>Stagione</Button>
          </div>
        )}
        {unread > 0 && (
          <button type="button" onClick={() => { onOpenNotifications?.(); }} className="inline-flex">
            <Badge tone="brand">{unread} novità</Badge>
          </button>
        )}
        {decisions > 0 && <Badge tone="warn">{decisions} decisioni</Badge>}
        {unread > 0 && <Button variant="ghost" onClick={() => markAll()}>Segna lette</Button>}
      </div>
    </header>
  );
}

function TimeControl({ label, onClick, disabled, title }: { label: string; onClick: () => void; disabled?: boolean; title?: string }) {
  return (
    <span title={title}><Button variant="subtle" onClick={onClick} disabled={disabled}>+1 {label}</Button></span>
  );
}
