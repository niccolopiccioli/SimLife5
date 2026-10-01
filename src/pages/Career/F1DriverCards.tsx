import { useRef, type ReactNode } from 'react';
import { clsx } from 'clsx';
import type { Save, F1Driver, F1Team, F1Circuit } from '@/types';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { dateLabel, weekday } from '@/lib/util/date';
import { formatMoney } from '@/lib/util/format';
import { championshipDriverStandings, championshipConstructorStandings, nextRaceDate } from '@/engine/f1/calendar';
import { officialGpName } from '@/engine/f1/gpNames';
import { ensureDriverPu, puLabel, PU_QUOTA } from '@/engine/f1/powerUnit';
import { getTrainingPlan, f1Label } from '@/engine/common/training';
import { getRivalries } from '@/engine/common/rivalries';
import { getPendingPress } from '@/engine/common/press';
import { getAchievements } from '@/engine/common/achievements';
import { listRecords } from '@/engine/common/records';

/* -------------------------------------------------------------------------- */
/* FC 26 Menu Card Primitives                                                 */
/* -------------------------------------------------------------------------- */

interface FcCardProps {
  kicker: string;
  title: string;
  subtitle?: string;
  badge?: { label: string; tone?: 'brand' | 'ok' | 'warn' | 'soft' | 'bad' };
  children: ReactNode;
  onClick?: () => void;
  actionLabel?: string;
  className?: string;
  highlight?: boolean;
}

export function FcCard({
  kicker,
  title,
  subtitle,
  badge,
  children,
  onClick,
  actionLabel = 'Apri',
  className,
  highlight = false,
}: FcCardProps) {
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={e => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={clsx(
        'group relative flex flex-col rounded-2xl p-5 text-left transition-all duration-300 select-none overflow-hidden',
        'bg-gradient-to-b from-[#131824]/90 via-[#0d121c]/95 to-[#070910]/98',
        'border backdrop-blur-xl shadow-lg',
        highlight
          ? 'border-accent/40 shadow-[0_0_24px_-4px_rgb(var(--acc)/0.25)] hover:border-accent hover:shadow-[0_0_32px_-2px_rgb(var(--acc)/0.45)]'
          : 'border-white/8 hover:border-accent/50 hover:shadow-[0_12px_32px_-8px_rgb(var(--acc)/0.3)]',
        onClick && 'cursor-pointer hover:-translate-y-0.5',
        className,
      )}
    >
      {/* Ambient background glow & subtle energetic pattern */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-accent/5 blur-3xl pointer-events-none group-hover:bg-accent/12 transition-colors duration-500" />
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

      {/* Header */}
      <div className="relative z-10 flex shrink-0 items-start justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-black tracking-[0.18em] text-accent/90 bg-accent/10 px-2 py-0.5 rounded-md border border-accent/20">
              {kicker}
            </span>
            {badge && <Badge tone={badge.tone ?? 'soft'}>{badge.label}</Badge>}
          </div>
          <h3 className="display text-xl font-black text-slate-100 tracking-tight leading-snug mt-1.5 truncate group-hover:text-white transition-colors">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-ink-muted leading-tight mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        {onClick && (
          <span className="flex items-center gap-1 shrink-0 rounded-lg bg-white/5 border border-white/8 px-2.5 py-1 text-xs font-bold text-ink-muted group-hover:text-accent group-hover:border-accent/30 group-hover:bg-accent/10 transition-all">
            <span>{actionLabel}</span>
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 transform group-hover:translate-x-0.5 transition-transform"
              aria-hidden
            >
              <path
                d="M5.5 3.5 10 8l-4.5 4.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
      </div>

      {/* Body */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Helpers for F1 Driver Data                                                 */
/* -------------------------------------------------------------------------- */

function getDriverData(save: Save) {
  const driver = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
  const team = save.f1?.teams.find(t => t.id === save.teamId);
  const standings = championshipDriverStandings(save);
  const constStandings = championshipConstructorStandings(save);
  const pos = driver ? standings.findIndex(s => s.driver.id === driver.id) + 1 : 0;
  const teamPos = team ? constStandings.findIndex(c => c.team.id === team.id) + 1 : 0;
  const nextDate = nextRaceDate(save);
  const nextCal = nextDate ? save.f1?.calendar.find(c => c.date === nextDate) : null;
  const nextCircuit = nextCal ? save.f1?.circuits.find(c => c.id === nextCal.circuitId) : null;

  return {
    driver,
    team,
    standings,
    constStandings,
    pos,
    teamPos,
    nextDate,
    nextCal,
    nextCircuit,
  };
}

/* -------------------------------------------------------------------------- */
/* 0. FIRST PAGE: 5-CARD HORIZONTAL SCROLLING MENU (FC 26 Style)              */
/* -------------------------------------------------------------------------- */

export function F1DriverMainMenuCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const { driver, team, standings, pos, nextDate, nextCal, nextCircuit } = getDriverData(save);
  const pu = driver ? ensureDriverPu(save, driver.id) : null;
  const plan = getTrainingPlan(save);
  const records = listRecords(save);

  const ovr = driver
    ? Math.round(
        (driver.skills.pureSpeed +
          driver.skills.race +
          driver.skills.qualifying +
          driver.skills.tyreMgmt +
          driver.skills.consistency) /
          5,
      )
    : 82;

  const currentRound = nextCal ? save.f1?.calendar.findIndex(c => c.circuitId === nextCal.circuitId) ?? 0 : 0;
  const totalRounds = save.f1?.calendar.length ?? 24;

  return (
    <div className="flex flex-col h-full min-h-0 space-y-3">
      {/* Top Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 px-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-accent animate-pulse shadow-[0_0_8px_rgba(var(--acc),0.8)]" />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
              Menu Principale FC 26
            </span>
          </div>
          <h1 className="display text-2xl sm:text-3xl font-black text-white leading-none mt-1">
            Paddock Central
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge tone="brand" className="shadow-sm">Stagione #{save.world.season}</Badge>
          <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-white/5 border border-white/10 shadow-sm">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: team?.color ?? '#e10600' }} />
            <span className="text-xs font-bold text-slate-200">
              {driver ? `${driver.firstName} ${driver.lastName}` : 'Pilota'} · #{driver?.number ?? 1}
            </span>
          </div>
        </div>
      </div>

      {/* 5-Card Full Horizontal Layout - Fits all 5 cards side-by-side filling the card */}
      <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 items-stretch">
        {/* ================================================================== */}
        {/* CARD 1: DASHBOARD                                                  */}
        {/* ================================================================== */}
        <div
          onClick={() => setTab('f1_dashboard_detail')}
          role="button"
          tabIndex={0}
          className="group relative flex flex-col justify-between rounded-2xl p-4 lg:p-5 cursor-pointer select-none overflow-hidden transition-all duration-300 border border-teal-500/30 hover:border-teal-400 bg-gradient-to-b from-[#102624]/95 via-[#0b1719]/98 to-[#050b0e] hover:shadow-[0_20px_50px_-10px_rgba(20,184,166,0.45)] hover:-translate-y-1 w-full h-full"
        >
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-teal-500/15 blur-2xl pointer-events-none group-hover:bg-teal-500/30 transition-all duration-500" />
          <div className="absolute inset-0 bg-[radial-gradient(#2dd4bf12_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

          {/* Top Info */}
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] uppercase font-black tracking-[0.2em] px-2.5 py-0.5 rounded-md bg-teal-500/15 text-teal-300 border border-teal-500/30">
                Centro Comando
              </span>
              <span className="text-[10px] font-bold text-teal-400">Hub Rapido</span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-teal-400 to-teal-700 flex items-center justify-center text-bg shadow-lg shadow-teal-500/30 shrink-0 group-hover:scale-105 transition-transform">
                <img src="https://img.icons8.com/ios-filled/50/dashboard.png" alt="" className="w-5 h-5 brightness-0" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="display text-2xl font-black text-white tracking-tight leading-none">
                  Dashboard
                </h2>
                <p className="text-xs text-teal-200/70 font-semibold mt-0.5 truncate">
                  Panoramica & Gare
                </p>
              </div>
            </div>
          </div>

          {/* Middle Live Preview - Fills the card height */}
          <div className="relative z-10 my-3 flex-1 flex flex-col justify-between gap-2.5 text-xs">
            {/* Driver Hero Banner */}
            <div className="flex-1 flex flex-col justify-center p-3 rounded-xl bg-black/45 border border-teal-500/20 backdrop-blur-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar kind="person" seed={driver?.id ?? 'd'} label={driver ? `${driver.firstName[0]}${driver.lastName[0]}` : 'NI'} size={34} ring={team?.color} />
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase font-black tracking-wider text-teal-400 truncate">{team?.shortName ?? 'Scuderia F1'}</div>
                    <div className="text-sm font-bold text-white truncate">{driver ? `${driver.firstName} ${driver.lastName}` : 'Pilota'}</div>
                  </div>
                </div>
                <div className="text-right shrink-0 px-2 py-1 rounded-lg bg-teal-500/15 border border-teal-500/30">
                  <div className="text-[8px] uppercase font-black text-teal-300 leading-none">OVR</div>
                  <div className="display text-lg font-black text-white leading-none mt-0.5 tabular-nums">{ovr}</div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-ink-muted pt-1 border-t border-white/6">
                <span>Forma: <strong className="text-white">{driver?.form ?? 75}/100</strong></span>
                <span>Morale: <strong className="text-teal-300">{driver?.morale ?? 80}/100</strong></span>
              </div>
            </div>

            {/* Next GP Banner */}
            <div className="p-3 rounded-xl bg-black/45 border border-white/8 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-teal-400 font-bold uppercase tracking-wider">Prossimo Gran Premio</span>
                <span className="text-slate-300 font-bold">{nextDate ? dateLabel(nextDate) : 'Round 1'}</span>
              </div>
              <div className="text-sm font-black text-white truncate">
                {nextCircuit ? officialGpName(nextCircuit) : 'Gran Premio F1'}
              </div>
              <div className="text-[10px] text-ink-dim truncate">
                {nextCircuit?.country ?? 'Circuito'} · {nextCircuit?.laps ?? 57} Giri
              </div>
            </div>

            {/* KPI Standings Grid */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-white/4 border border-white/6">
                <div className="text-[8px] uppercase font-bold text-ink-dim">Posizione</div>
                <div className="display text-base font-black text-teal-300">{pos > 0 ? `#${pos}` : '—'}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/4 border border-white/6">
                <div className="text-[8px] uppercase font-bold text-ink-dim">Punti</div>
                <div className="display text-base font-black text-white">{driver?.seasonStats.points ?? 0}</div>
              </div>
              <div className="p-2 rounded-xl bg-white/4 border border-white/6">
                <div className="text-[8px] uppercase font-bold text-ink-dim">Podi</div>
                <div className="display text-base font-black text-white">{driver?.seasonStats.podiums ?? 0}</div>
              </div>
            </div>
          </div>

          {/* Button */}
          <button
            type="button"
            className="relative z-10 w-full py-4 lg:py-4.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-teal-400 via-teal-500 to-teal-600 text-bg font-black uppercase text-xs sm:text-sm lg:text-[14px] tracking-[0.14em] shadow-xl shadow-teal-500/35 group-hover:brightness-110 group-hover:shadow-teal-500/55 group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
          >
            <span>▶ Entra nella Dashboard</span>
          </button>
        </div>

        {/* ================================================================== */}
        {/* CARD 2: PILOTA (3)                                                 */}
        {/* ================================================================== */}
        <div
          onClick={() => setTab('team')}
          role="button"
          tabIndex={0}
          className="group relative flex flex-col justify-between rounded-2xl p-4 lg:p-5 cursor-pointer select-none overflow-hidden transition-all duration-300 border border-amber-500/30 hover:border-amber-400 bg-gradient-to-b from-[#281e10]/95 via-[#181108]/98 to-[#0b0804] hover:shadow-[0_20px_50px_-10px_rgba(245,158,11,0.45)] hover:-translate-y-1 w-full h-full"
        >
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-amber-500/15 blur-2xl pointer-events-none group-hover:bg-amber-500/30 transition-all duration-500" />
          <div className="absolute inset-0 bg-[radial-gradient(#f59e0b12_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

          {/* Top Info */}
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] uppercase font-black tracking-[0.2em] px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Carriera Atleta
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                3 Attività
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-700 flex items-center justify-center text-bg shadow-lg shadow-amber-500/30 shrink-0 group-hover:scale-105 transition-transform">
                <img src="https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png" alt="" className="w-5 h-5 brightness-0" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="display text-2xl font-black text-white tracking-tight leading-none">
                  Pilota
                </h2>
                <p className="text-xs text-amber-200/70 font-semibold mt-0.5 truncate">
                  Profilo, Contratto & Sponsor
                </p>
              </div>
            </div>
          </div>

          {/* Middle Live Preview - Fills the card height */}
          <div className="relative z-10 my-3 flex-1 flex flex-col justify-between gap-2.5 text-xs">
            {/* Module 1: Profilo & Abilità */}
            <div className="flex-1 flex flex-col justify-center p-3 rounded-xl bg-black/45 border border-amber-500/20 backdrop-blur-sm space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-md bg-amber-500/20 text-amber-300 grid place-items-center font-black text-[11px]">1</span>
                  <span className="font-bold text-white text-sm">Profilo & Abilità</span>
                </div>
                <span className="display text-sm font-black text-amber-300">{ovr} OVR</span>
              </div>
              <p className="text-[11px] text-ink-muted pl-7 truncate">
                Velocità {driver?.skills.pureSpeed ?? 80} · Qualifica {driver?.skills.qualifying ?? 80} · Gara {driver?.skills.race ?? 80}
              </p>
            </div>

            {/* Module 2: Contratto & Finanze */}
            <div className="flex-1 flex flex-col justify-center p-3 rounded-xl bg-black/45 border border-white/8 space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-md bg-amber-500/20 text-amber-300 grid place-items-center font-black text-[11px]">2</span>
                  <span className="font-bold text-white text-sm">Contratto Pilota</span>
                </div>
                <span className="text-[10px] font-bold text-amber-400">Fino al {driver?.contractUntil ?? 2027}</span>
              </div>
              <p className="text-xs font-bold text-slate-200 pl-7">
                {formatMoney(driver?.wage ?? 10000000)} <span className="text-[10px] text-ink-dim font-normal">/ stagione</span>
              </p>
            </div>

            {/* Module 3: Sponsor & Reputazione */}
            <div className="flex-1 flex flex-col justify-center p-3 rounded-xl bg-black/45 border border-white/8 space-y-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded-md bg-amber-500/20 text-amber-300 grid place-items-center font-black text-[11px]">3</span>
                  <span className="font-bold text-white text-sm">Sponsor & Valore</span>
                </div>
                <span className="font-black text-amber-300 text-xs">{driver?.reputation ?? 75}/100</span>
              </div>
              <p className="text-[11px] text-ink-muted pl-7 truncate">
                Partnership attive & Accordi commerciali
              </p>
            </div>
          </div>

          {/* Button */}
          <button
            type="button"
            className="relative z-10 w-full py-4 lg:py-4.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-bg font-black uppercase text-xs sm:text-sm lg:text-[14px] tracking-[0.14em] shadow-xl shadow-amber-500/35 group-hover:brightness-110 group-hover:shadow-amber-500/55 group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
          >
            <span>▶ Apri Reparto Pilota</span>
          </button>
        </div>

        {/* ================================================================== */}
        {/* CARD 3: WEEKEND (4)                                                */}
        {/* ================================================================== */}
        <div
          onClick={() => setTab('play')}
          role="button"
          tabIndex={0}
          className="group relative flex flex-col justify-between rounded-2xl p-4 lg:p-5 cursor-pointer select-none overflow-hidden transition-all duration-300 border border-rose-500/35 hover:border-rose-400 bg-gradient-to-b from-[#2e1319]/95 via-[#1a0a0f]/98 to-[#0c0407] hover:shadow-[0_20px_50px_-10px_rgba(244,63,94,0.45)] hover:-translate-y-1 w-full h-full"
        >
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-rose-500/15 blur-2xl pointer-events-none group-hover:bg-rose-500/30 transition-all duration-500" />
          <div className="absolute inset-0 bg-[radial-gradient(#f43f5e12_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

          {/* Top Info */}
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] uppercase font-black tracking-[0.2em] px-2.5 py-0.5 rounded-md bg-rose-500/15 text-rose-300 border border-rose-500/30">
                Gran Premio
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                4 Attività
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-rose-400 to-rose-700 flex items-center justify-center text-bg shadow-lg shadow-rose-500/30 shrink-0 group-hover:scale-105 transition-transform">
                <img src="https://img.icons8.com/ios-filled/50/play.png" alt="" className="w-5 h-5 brightness-0" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="display text-2xl font-black text-white tracking-tight leading-none">
                  Weekend
                </h2>
                <p className="text-xs text-rose-200/70 font-semibold mt-0.5 truncate">
                  Race Day, Setup & PU
                </p>
              </div>
            </div>
          </div>

          {/* Middle Live Preview - Fills the card height */}
          <div className="relative z-10 my-3 flex-1 flex flex-col justify-between gap-2 text-xs">
            {/* 1: Race Weekend Live */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-rose-500/25 backdrop-blur-sm space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-rose-500/20 text-rose-300 grid place-items-center font-black text-[10px]">1</span>
                  <span className="font-bold text-white text-xs">Weekend Live</span>
                </div>
                <span className="text-rose-400 font-bold text-[10px]">FP · Quali · Gara</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Sessioni di prova e gara in pista</p>
            </div>

            {/* 2: Strategia Gomme */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-rose-500/20 text-rose-300 grid place-items-center font-black text-[10px]">2</span>
                  <span className="font-bold text-white text-xs">Strategia & Pit</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">1 Sosta</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Mescole Soft 🔴 · Med 🟡 · Hard ⚪</p>
            </div>

            {/* 3: Power Unit FIA */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-rose-500/20 text-rose-300 grid place-items-center font-black text-[10px]">3</span>
                  <span className="font-bold text-white text-xs">Power Unit FIA</span>
                </div>
                <span className="text-rose-300 font-bold text-[10px]">{pu ? `${pu.ice.used}/${pu.ice.quota} ICE` : '4/4'}</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Quota ICE, ERS e usura cambio</p>
            </div>

            {/* 4: Allenamento */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-rose-500/20 text-rose-300 grid place-items-center font-black text-[10px]">4</span>
                  <span className="font-bold text-white text-xs">Allenamento</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">{f1Label(plan.f1 ?? 'simulator')}</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Fitness e riflessi al simulatore</p>
            </div>
          </div>

          {/* Button */}
          <button
            type="button"
            className="relative z-10 w-full py-4 lg:py-4.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-rose-500 via-rose-600 to-rose-700 text-white font-black uppercase text-xs sm:text-sm lg:text-[14px] tracking-[0.14em] shadow-xl shadow-rose-500/40 group-hover:brightness-110 group-hover:shadow-rose-500/60 group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
          >
            <span>▶ Vai al Race Weekend</span>
          </button>
        </div>

        {/* ================================================================== */}
        {/* CARD 4: CAMPIONATO (4)                                             */}
        {/* ================================================================== */}
        <div
          onClick={() => setTab('compete')}
          role="button"
          tabIndex={0}
          className="group relative flex flex-col justify-between rounded-2xl p-4 lg:p-5 cursor-pointer select-none overflow-hidden transition-all duration-300 border border-yellow-500/30 hover:border-yellow-400 bg-gradient-to-b from-[#262010]/95 via-[#181308]/98 to-[#0b0804] hover:shadow-[0_20px_50px_-10px_rgba(234,179,8,0.45)] hover:-translate-y-1 w-full h-full"
        >
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-yellow-500/15 blur-2xl pointer-events-none group-hover:bg-yellow-500/30 transition-all duration-500" />
          <div className="absolute inset-0 bg-[radial-gradient(#eab30812_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

          {/* Top Info */}
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] uppercase font-black tracking-[0.2em] px-2.5 py-0.5 rounded-md bg-yellow-500/15 text-yellow-300 border border-yellow-500/30">
                Mondiale FIA
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
                4 Attività
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-yellow-400 to-yellow-700 flex items-center justify-center text-bg shadow-lg shadow-yellow-500/30 shrink-0 group-hover:scale-105 transition-transform">
                <img src="https://img.icons8.com/ios-filled/50/trophy.png" alt="" className="w-5 h-5 brightness-0" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="display text-2xl font-black text-white tracking-tight leading-none">
                  Campionato
                </h2>
                <p className="text-xs text-yellow-200/70 font-semibold mt-0.5 truncate">
                  Classifiche, Calendario & Piste
                </p>
              </div>
            </div>
          </div>

          {/* Middle Live Preview - Fills the card height */}
          <div className="relative z-10 my-3 flex-1 flex flex-col justify-between gap-2 text-xs">
            {/* 1: Classifica Piloti */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-yellow-500/25 backdrop-blur-sm space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-yellow-500/20 text-yellow-300 grid place-items-center font-black text-[10px]">1</span>
                  <span className="font-bold text-white text-xs">Classifica Piloti</span>
                </div>
                <span className="font-black text-yellow-300 text-xs">{pos > 0 ? `#${pos} Pos` : '1° Leader'}</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">{driver?.seasonStats.points ?? 0} Punti stagionali</p>
            </div>

            {/* 2: Costruttori */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-yellow-500/20 text-yellow-300 grid place-items-center font-black text-[10px]">2</span>
                  <span className="font-bold text-white text-xs">Costruttori</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">{team?.shortName ?? 'Scuderia'}</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Punti e posizione team nel mondiale</p>
            </div>

            {/* 3: Calendario */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-yellow-500/20 text-yellow-300 grid place-items-center font-black text-[10px]">3</span>
                  <span className="font-bold text-white text-xs">Calendario 2026</span>
                </div>
                <span className="text-yellow-300 font-bold text-[10px]">{totalRounds} Gran Premi</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Tappe mondiali & Weekend Sprint</p>
            </div>

            {/* 4: Schede Circuiti */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-yellow-500/20 text-yellow-300 grid place-items-center font-black text-[10px]">4</span>
                  <span className="font-bold text-white text-xs">Schede Piste</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">Telemetria</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Zone DRS, curve e dettagli asfalto</p>
            </div>
          </div>

          {/* Button */}
          <button
            type="button"
            className="relative z-10 w-full py-4 lg:py-4.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600 text-bg font-black uppercase text-xs sm:text-sm lg:text-[14px] tracking-[0.14em] shadow-xl shadow-yellow-500/35 group-hover:brightness-110 group-hover:shadow-yellow-500/55 group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
          >
            <span>▶ Esplora il Mondiale</span>
          </button>
        </div>

        {/* ================================================================== */}
        {/* CARD 5: MONDO (11)                                                 */}
        {/* ================================================================== */}
        <div
          onClick={() => setTab('world')}
          role="button"
          tabIndex={0}
          className="group relative flex flex-col justify-between rounded-2xl p-4 lg:p-5 cursor-pointer select-none overflow-hidden transition-all duration-300 border border-purple-500/35 hover:border-purple-400 bg-gradient-to-b from-[#261533]/95 via-[#170b21]/98 to-[#0c0412] hover:shadow-[0_20px_50px_-10px_rgba(168,85,247,0.45)] hover:-translate-y-1 w-full h-full"
        >
          <div className="absolute top-0 right-0 -mr-16 -mt-16 h-48 w-48 rounded-full bg-purple-500/15 blur-2xl pointer-events-none group-hover:bg-purple-500/30 transition-all duration-500" />
          <div className="absolute inset-0 bg-[radial-gradient(#a855f712_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none opacity-40" />

          {/* Top Info */}
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[9px] uppercase font-black tracking-[0.2em] px-2.5 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30">
                Paddock & Media
              </span>
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40">
                11 Attività
              </span>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-purple-400 to-purple-700 flex items-center justify-center text-white shadow-lg shadow-purple-500/30 shrink-0 group-hover:scale-105 transition-transform">
                <img src="https://img.icons8.com/ios-filled/50/news.png" alt="" className="w-5 h-5 brightness-0 invert" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="display text-2xl font-black text-white tracking-tight leading-none">
                  Mondo
                </h2>
                <p className="text-xs text-purple-200/70 font-semibold mt-0.5 truncate">
                  News, Stampa, Record & Review
                </p>
              </div>
            </div>
          </div>

          {/* Middle Live Preview - Fills the card height */}
          <div className="relative z-10 my-3 flex-1 flex flex-col justify-between gap-2 text-xs">
            {/* 1: Gazzetta Paddock */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-purple-500/25 backdrop-blur-sm space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-purple-500/20 text-purple-300 grid place-items-center font-black text-[10px]">1</span>
                  <span className="font-bold text-white text-xs">Gazzetta Paddock</span>
                </div>
                <span className="text-purple-300 font-bold text-[10px]">{save.news.length} Notizie</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Ultime notizie e gossip del circus</p>
            </div>

            {/* 2: Briefing Tecnico */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-purple-500/20 text-purple-300 grid place-items-center font-black text-[10px]">2</span>
                  <span className="font-bold text-white text-xs">Briefing Tecnico</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">Report</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Report strategico dagli ingegneri</p>
            </div>

            {/* 3: Conferenze Stampa */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-purple-500/20 text-purple-300 grid place-items-center font-black text-[10px]">3</span>
                  <span className="font-bold text-white text-xs">Conferenze Stampa</span>
                </div>
                <span className="text-purple-300 font-bold text-[10px]">Media</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Interviste e dichiarazioni ai giornalisti</p>
            </div>

            {/* 4: Record & Review */}
            <div className="flex-1 flex flex-col justify-center p-2.5 rounded-xl bg-black/45 border border-white/8 space-y-0.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-4.5 w-4.5 rounded bg-purple-500/20 text-purple-300 grid place-items-center font-black text-[10px]">4</span>
                  <span className="font-bold text-white text-xs">Record & Review</span>
                </div>
                <span className="text-slate-200 font-bold text-[10px]">{records.length} Record F1</span>
              </div>
              <p className="text-[10px] text-ink-muted pl-6 truncate">Albo d'oro storico e review annuale</p>
            </div>
          </div>

          {/* Button */}
          <button
            type="button"
            className="relative z-10 w-full py-4 lg:py-4.5 rounded-xl lg:rounded-2xl bg-gradient-to-r from-purple-500 via-purple-600 to-purple-700 text-white font-black uppercase text-xs sm:text-sm lg:text-[14px] tracking-[0.14em] shadow-xl shadow-purple-500/40 group-hover:brightness-110 group-hover:shadow-purple-500/60 group-hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 shrink-0"
          >
            <span>▶ Apri il Mondo F1</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. DASHBOARD HUB (FC 26 Style)                                             */
/* -------------------------------------------------------------------------- */

export function F1DriverDashboardCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const { driver, team, standings, pos, nextDate, nextCal, nextCircuit } = getDriverData(save);
  const pu = driver ? ensureDriverPu(save, driver.id) : null;
  const news = save.news.slice(0, 3);
  const plan = getTrainingPlan(save);

  const driverStats = driver?.seasonStats ?? {
    points: 0,
    wins: 0,
    podiums: 0,
    poles: 0,
    fastestLaps: 0,
    races: 0,
    bestFinish: 20,
    avgPosition: 20,
    dnfs: 0,
  };

  const ovr = driver ? Math.round(
    (driver.skills.pureSpeed + driver.skills.race + driver.skills.qualifying + driver.skills.tyreMgmt + driver.skills.consistency) / 5
  ) : 80;

  return (
    <div className="space-y-4">
      {/* Header with back to 5-cards menu */}
      <div className="flex items-center justify-between p-3 rounded-2xl bg-white/4 border border-white/8">
        <button
          type="button"
          onClick={() => setTab('dashboard')}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 border border-accent/30 text-accent text-xs font-black uppercase tracking-wider transition-all"
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 12L6 8l4-4" />
          </svg>
          <span>← Menu 5 Card</span>
        </button>
        <span className="text-xs font-bold text-ink-muted">Dashboard Dettagliata Pilota F1</span>
      </div>

      {/* FC 26 Top Row: Hero Driver Card (Left) & Next GP Hero Action (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Hero Driver Card */}
        <div
          onClick={() => setTab('profile')}
          role="button"
          tabIndex={0}
          className="lg:col-span-7 group relative flex flex-col justify-between rounded-2xl p-6 text-left cursor-pointer overflow-hidden border border-white/10 bg-gradient-to-br from-[#181d2c] via-[#101420] to-[#070910] hover:border-accent/60 transition-all duration-300 shadow-xl hover:shadow-[0_12px_36px_-6px_rgb(var(--acc)/0.4)]"
        >
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-accent/20 via-accent/5 to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar
                  kind="person"
                  seed={driver?.id ?? 'driver'}
                  label={driver ? `${driver.firstName[0]}${driver.lastName[0]}` : 'F1'}
                  size={76}
                  ring={team?.color}
                />
                <span className="absolute -bottom-1 -right-1 bg-black/80 border border-white/20 text-accent font-black text-xs px-2 py-0.5 rounded-md shadow">
                  #{driver?.number ?? 1}
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
                    {team?.name ?? 'Formula 1 Scuderia'}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  <span className="text-xs text-ink-muted font-bold">{driver?.nationality ?? 'INT'}</span>
                </div>
                <h2 className="display text-3xl sm:text-4xl font-black text-white leading-tight tracking-tight">
                  {driver ? `${driver.firstName} ${driver.lastName}` : 'Pilota F1'}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <Badge tone={driver && driver.morale >= 70 ? 'ok' : 'warn'}>
                    Morale {driver?.morale ?? 65}%
                  </Badge>
                  <Badge tone="soft">
                    Forma {driver && driver.form > 0 ? `+${driver.form}` : driver?.form ?? 0}
                  </Badge>
                  <span className="text-xs text-ink-dim">
                    Auto OVR <strong className="text-slate-200">{team?.car.performance ?? 75}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Oversized OVR Badge FC Style */}
            <div className="rounded-2xl border border-accent/30 bg-accent/10 px-5 py-3 text-center min-w-[92px] shadow-[0_0_20px_-4px_rgb(var(--acc)/0.3)] group-hover:border-accent transition-colors">
              <div className="text-[11px] font-black uppercase tracking-[0.18em] text-accent">OVR</div>
              <div className="display text-4xl font-black text-white tabular-nums leading-none mt-0.5">
                {ovr}
              </div>
              <div className="text-[10px] font-bold text-ink-muted uppercase mt-1">
                {pos > 0 ? `#${pos} Mondiale` : 'Debutto'}
              </div>
            </div>
          </div>

          {/* Quick Stat Tiles Strip */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2 mt-6 pt-4 border-t border-white/8">
            <div className="rounded-xl bg-white/4 border border-white/6 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Punti</div>
              <div className="display text-xl font-black text-accent tabular-nums">{driverStats.points}</div>
            </div>
            <div className="rounded-xl bg-white/4 border border-white/6 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Vittorie</div>
              <div className="display text-xl font-black text-white tabular-nums">{driverStats.wins}</div>
            </div>
            <div className="rounded-xl bg-white/4 border border-white/6 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Podi</div>
              <div className="display text-xl font-black text-white tabular-nums">{driverStats.podiums}</div>
            </div>
            <div className="rounded-xl bg-white/4 border border-white/6 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Pole</div>
              <div className="display text-xl font-black text-white tabular-nums">{driverStats.poles}</div>
            </div>
          </div>
        </div>

        {/* Next GP Action Hero Tile */}
        <div
          onClick={() => setTab('raceday')}
          role="button"
          tabIndex={0}
          className="lg:col-span-5 group relative flex flex-col justify-between rounded-2xl p-6 text-left cursor-pointer overflow-hidden border border-accent/40 bg-gradient-to-br from-accent/15 via-[#0e1320] to-[#080b12] hover:border-accent hover:shadow-[0_12px_40px_-6px_rgb(var(--acc)/0.5)] transition-all duration-300 shadow-xl"
        >
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent/20 border border-accent/35 text-[10px] font-black uppercase tracking-[0.16em] text-accent">
                <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                Prossimo Gran Premio
              </span>
              <h3 className="display text-2xl font-black text-white mt-2 leading-tight">
                {nextCircuit ? officialGpName(nextCircuit) : 'Prossima Gara'}
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {nextCircuit?.name ?? 'Tracciato F1'} · {nextCircuit?.country ?? 'Circuito'}
              </p>
            </div>
            {nextCal && (
              <span className="rounded-xl bg-black/40 border border-white/10 px-3 py-1.5 text-center shrink-0">
                <div className="text-[9px] uppercase font-bold text-ink-dim">Round</div>
                <div className="display text-base font-black text-accent tabular-nums">#{nextCal.round}</div>
              </span>
            )}
          </div>

          <div className="relative z-10 my-4 rounded-xl bg-black/30 border border-white/8 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[10px] uppercase font-bold text-ink-dim">Data Evento</div>
              <div className="text-sm font-black text-slate-100">
                {nextDate ? `${dateLabel(nextDate)} (${weekday(nextDate)})` : 'In attesa'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase font-bold text-ink-dim">Giri Gara</div>
              <div className="text-sm font-black text-accent tabular-nums">
                {nextCircuit?.laps ?? 55} giri
              </div>
            </div>
          </div>

          <button
            type="button"
            className="relative z-10 w-full py-3.5 rounded-xl bg-accent text-bg font-black uppercase text-sm tracking-[0.14em] shadow-[0_8px_24px_-4px_rgb(var(--acc)/0.6)] group-hover:brightness-110 group-hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
          >
            <span>▶ Scendi in Pista</span>
            <span className="text-xs opacity-75">/ Race Weekend</span>
          </button>
        </div>
      </div>

      {/* FC 26 Middle & Bottom Bento Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Classifica Piloti Live */}
        <FcCard
          kicker="Campionato"
          title="Classifica Mondiale"
          subtitle={`Sei attualmente in ${pos > 0 ? `${pos}ª posizione` : 'griglia'}`}
          badge={{ label: `${driverStats.points} pt`, tone: 'brand' }}
          actionLabel="Classifiche"
          onClick={() => setTab('standings')}
        >
          <div className="space-y-1.5 mt-2">
            {standings.slice(0, 4).map((s, idx) => {
              const isMe = s.driver.id === driver?.id;
              return (
                <div
                  key={s.driver.id}
                  className={clsx(
                    'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors',
                    isMe
                      ? 'bg-accent/15 border border-accent/30 font-bold text-accent'
                      : 'bg-white/4 text-slate-300',
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-4 font-black tabular-nums text-ink-dim">{idx + 1}</span>
                    <span className="truncate">{s.driver.lastName}</span>
                    {isMe && <span className="text-[9px] uppercase px-1 rounded bg-accent text-bg font-black">TU</span>}
                  </div>
                  <span className="font-black tabular-nums">{s.points} pt</span>
                </div>
              );
            })}
          </div>
        </FcCard>

        {/* Card 2: Power Unit & Affidabilità */}
        <FcCard
          kicker="Meccanica"
          title="Unità Motrice"
          subtitle="Allocazione componenti FIA"
          badge={{
            label: pu && pu.pendingGrid > 0 ? `+${pu.pendingGrid} grid drop` : 'Affidabile',
            tone: pu && pu.pendingGrid > 0 ? 'warn' : 'ok',
          }}
          actionLabel="PU"
          onClick={() => setTab('powerunit')}
        >
          <div className="space-y-2 mt-2">
            {pu && (
              <>
                {(['ice', 'ers', 'gearbox'] as const).map(part => {
                  const slot = pu[part];
                  const pct = Math.min(100, Math.round((slot.used / slot.quota) * 100));
                  return (
                    <div key={part} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-muted font-bold">{puLabel(part)}</span>
                        <span className="tabular-nums font-black text-slate-200">
                          {slot.used} / {slot.quota}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${pct}%`,
                            background: slot.used >= slot.quota ? '#f87171' : 'rgb(var(--acc))',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </FcCard>

        {/* Card 3: Strategia & Assetto */}
        <FcCard
          kicker="Tattica"
          title="Strategia & Assetto"
          subtitle="Gomme di partenza e pit stop"
          badge={{ label: f1Label(plan.f1 ?? 'simulator'), tone: 'soft' }}
          actionLabel="Strategia"
          onClick={() => setTab('strategy')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-white/4 p-2">
              <span className="text-ink-muted">Piano Soste</span>
              <span className="font-bold text-accent">1 Sosta Consigliata</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/4 p-2">
              <span className="text-ink-muted">Gomme Partenza</span>
              <span className="font-bold text-slate-200">Medium (Gialla)</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-white/4 p-2">
              <span className="text-ink-muted">Focus Allenamento</span>
              <span className="font-bold text-slate-200">{f1Label(plan.f1 ?? 'simulator')}</span>
            </div>
          </div>
        </FcCard>

        {/* Card 4: Notizie & Paddock */}
        <FcCard
          kicker="Media"
          title="Gazzetta Paddock"
          subtitle="Ultime notizie e dichiarazioni"
          badge={{ label: `${save.news.length} news`, tone: 'soft' }}
          actionLabel="Notizie"
          onClick={() => setTab('news')}
        >
          <div className="space-y-2 mt-2">
            {news.length === 0 && <div className="text-xs text-ink-muted">Nessuna notizia recente.</div>}
            {news.map(n => (
              <div key={n.id} className="text-xs border-l-2 border-accent/40 pl-2 py-0.5">
                <div className="text-slate-200 font-semibold line-clamp-1">{n.headline}</div>
                <div className="text-[10px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
              </div>
            ))}
          </div>
        </FcCard>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. PILOTA HUB (FC 26 Style)                                                */
/* -------------------------------------------------------------------------- */

export function F1DriverPilotaCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const { driver, team, pos } = getDriverData(save);
  const rivalries = getRivalries(save);

  const skills = driver?.skills ?? {
    pureSpeed: 80,
    qualifying: 80,
    race: 80,
    tyreMgmt: 80,
    overtaking: 80,
    defending: 80,
    consistency: 80,
    concentration: 80,
    pressureHandling: 80,
    technicalFeedback: 80,
  };

  return (
    <div className="space-y-4">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-black/40 to-transparent border border-white/8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-black uppercase tracking-wider transition-all"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 12L6 8l4-4" />
            </svg>
            <span>← Menu 5 Card</span>
          </button>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">Reparto Pilota</div>
            <h2 className="display text-2xl font-black text-white">Scheda & Gestione Pilota</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">#{driver?.number ?? 1} {driver?.code ?? 'Pilota'}</Badge>
          <Badge tone="soft">{team?.name ?? 'Scuderia'}</Badge>
          {driver?.drivingStyle && driver.drivingStyle !== 'balanced' && (
            <Badge tone="soft">{driver.drivingStyle === 'aggressive' ? 'Aggressivo' : 'Risparmia-gomme'}</Badge>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Tile 1: Profilo & Abilità Tecniche */}
        <FcCard
          kicker="Abilità"
          title="Profilo & Statistiche"
          subtitle="Valori di guida e telemetria pilota"
          badge={{ label: `Forma ${driver?.form ?? 0}`, tone: 'brand' }}
          actionLabel="Apri Scheda"
          onClick={() => setTab('profile')}
        >
          <div className="space-y-2 mt-2">
            {[
              { label: 'Velocità pura', val: skills.pureSpeed },
              { label: 'Qualifica', val: skills.qualifying },
              { label: 'Passo gara', val: skills.race },
              { label: 'Gestione gomme', val: skills.tyreMgmt },
              { label: 'Sorpassi', val: skills.overtaking },
              { label: 'Costanza', val: skills.consistency },
            ].map(s => (
              <div key={s.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">{s.label}</span>
                  <span className="font-black tabular-nums text-slate-200">{s.val}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{ width: `${s.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </FcCard>

        {/* Tile 2: Contratto & Valore */}
        <FcCard
          kicker="Finanze"
          title="Contratto & Stipendio"
          subtitle="Accordo scuderia e durata"
          badge={{ label: `Scadenza ${driver?.contractUntil ?? 2027}`, tone: 'ok' }}
          actionLabel="Contratto"
          onClick={() => setTab('contract')}
        >
          <div className="space-y-3 mt-2 text-xs">
            <div className="rounded-xl bg-white/4 border border-white/6 p-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase font-bold text-ink-dim">Stipendio Annuo</div>
                <div className="display text-lg font-black text-amber-400 tabular-nums">
                  {formatMoney(driver?.wage ?? 12000000)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-ink-dim">Valore Mercato</div>
                <div className="display text-base font-black text-slate-200 tabular-nums">
                  {formatMoney(driver?.value ?? 45000000)}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                <span className="text-ink-muted">Bonus Vittoria</span>
                <span className="font-black text-slate-200 tabular-nums">
                  {formatMoney(driver?.bonusWin ?? 250000)}
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                <span className="text-ink-muted">Bonus Podio</span>
                <span className="font-black text-slate-200 tabular-nums">
                  {formatMoney(driver?.bonusPodium ?? 100000)}
                </span>
              </div>
            </div>
          </div>
        </FcCard>

        {/* Tile 3: Sponsor & Partnership */}
        <FcCard
          kicker="Commerciale"
          title="Sponsor Personali"
          subtitle="Accordi commerciali attivi"
          badge={{ label: 'Attivi', tone: 'soft' }}
          actionLabel="Sponsor"
          onClick={() => setTab('sponsors')}
        >
          <div className="space-y-3 mt-2 text-xs">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3">
              <div className="text-[10px] font-black uppercase text-amber-400">Partnership Attive</div>
              <div className="text-sm font-bold text-slate-100 mt-1">
                Introiti & Sponsor di caratura internazionale
              </div>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                Raggiungi gli obiettivi in pista per sbloccare bonus sponsor aggiuntivi ogni weekend.
              </p>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
              <span className="text-ink-muted">Reputazione Pilota</span>
              <span className="font-black text-amber-400 tabular-nums">
                {driver?.reputation ?? 75}/100
              </span>
            </div>
          </div>
        </FcCard>

        {/* Tile 4: Rivalità & Testa a Testa */}
        <FcCard
          kicker="Paddock"
          title="Rivalità in Pista"
          subtitle="Testa a testa e duelli storici"
          badge={{ label: `${rivalries.length} rivali`, tone: 'warn' }}
          actionLabel="Rivalità"
          onClick={() => setTab('rivalry')}
        >
          <div className="space-y-2 mt-2">
            {rivalries.length === 0 && (
              <div className="text-xs text-ink-muted">Nessuna rivalità accesa al momento.</div>
            )}
            {rivalries.slice(0, 3).map(r => (
              <div key={r.id} className="p-2.5 rounded-lg bg-white/4 border border-white/6 text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-200">{r.targetName || r.name}</div>
                  <div className="text-[10px] text-ink-dim">{r.wins}V - {r.losses}P · H2H</div>
                </div>
                <Badge tone={r.intensity >= 70 ? 'bad' : 'warn'}>Tensione {r.intensity}%</Badge>
              </div>
            ))}
          </div>
        </FcCard>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. WEEKEND HUB (FC 26 Style)                                               */
/* -------------------------------------------------------------------------- */

export function F1DriverWeekendCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const { driver, nextDate, nextCal, nextCircuit } = getDriverData(save);
  const pu = driver ? ensureDriverPu(save, driver.id) : null;
  const plan = getTrainingPlan(save);

  return (
    <div className="space-y-4">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-rose-500/15 via-black/40 to-transparent border border-white/8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-black uppercase tracking-wider transition-all"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 12L6 8l4-4" />
            </svg>
            <span>← Menu 5 Card</span>
          </button>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-400">Gran Premio</div>
            <h2 className="display text-2xl font-black text-white">Race Weekend Hub</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">
            {nextCircuit ? officialGpName(nextCircuit) : 'Prossimo GP'}
          </Badge>
          <span className="text-xs font-bold text-ink-muted">
            {nextDate ? dateLabel(nextDate) : 'Data da definire'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-3">
        <FcCard
          kicker="Pista"
          title="Sessioni di Gara"
          subtitle="Prove Libere, Qualifiche e Gran Premio — il weekend completo"
          badge={{ label: 'Live', tone: 'brand' }}
          actionLabel="Entra"
          highlight
          onClick={() => setTab('raceday')}
        >
          <div className="space-y-3 mt-2 text-xs">
            <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted font-semibold">1. Prove Libere (FP)</span>
                <span className="font-bold text-slate-200">Setup & Assetto</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted font-semibold">2. Qualifiche Ufficiali</span>
                <span className="font-bold text-rose-400">Q1 / Q2 / Q3</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted font-semibold">3. Gran Premio</span>
                <span className="font-bold text-white">{nextCircuit?.laps ?? 55} Giri</span>
              </div>
            </div>
            <button
              type="button"
              className="w-full py-2.5 rounded-lg bg-rose-500 text-white font-black uppercase text-xs tracking-wider shadow"
            >
              ▶ Avvia Weekend di Gara
            </button>
          </div>
        </FcCard>
        </div>

        {/* Tile 2: Strategia di Gara */}
        <FcCard
          kicker="Assetto"
          title="Strategia Gomme & Pit"
          subtitle="Scelta mescola e finestre di sosta"
          badge={{ label: 'Tattica', tone: 'soft' }}
          actionLabel="Modifica"
          onClick={() => setTab('strategy')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
              <span className="text-ink-muted">Piano Soste</span>
              <span className="font-black text-rose-400">Una sosta (Consigliata)</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
              <span className="text-ink-muted">Gomma Start</span>
              <span className="font-black text-slate-200">Medium (Gialla)</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
              <span className="text-ink-muted">Finestra Pit</span>
              <span className="font-black text-slate-200">Giro 20 - 26</span>
            </div>
          </div>
        </FcCard>

        {/* Tile 3: Unità Motrice */}
        <FcCard
          kicker="Meccanica"
          title="Unità Motrice FIA"
          subtitle="Allocazione componenti e affidabilità"
          badge={{
            label: pu && pu.pendingGrid > 0 ? `+${pu.pendingGrid} grid drop` : 'Regolare',
            tone: pu && pu.pendingGrid > 0 ? 'warn' : 'ok',
          }}
          actionLabel="Componenti"
          onClick={() => setTab('powerunit')}
        >
          <div className="space-y-2 mt-2 text-xs">
            {pu && (
              <>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                  <span className="text-ink-muted">ICE (Motore Termico)</span>
                  <span className="font-black tabular-nums text-slate-200">{pu.ice.used} / {pu.ice.quota}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                  <span className="text-ink-muted">ERS (Ibrido & Batteria)</span>
                  <span className="font-black tabular-nums text-slate-200">{pu.ers.used} / {pu.ers.quota}</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                  <span className="text-ink-muted">Cambio & Trasmissione</span>
                  <span className="font-black tabular-nums text-slate-200">{pu.gearbox.used} / {pu.gearbox.quota}</span>
                </div>
              </>
            )}
          </div>
        </FcCard>

        {/* Tile 4: Allenamento & Preparazione */}
        <FcCard
          kicker="Fitness"
          title="Allenamento Pilota"
          subtitle="Preparazione fisica e simulatore"
          badge={{ label: f1Label(plan.f1 ?? 'simulator'), tone: 'brand' }}
          actionLabel="Piano"
          onClick={() => setTab('training')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <div className="p-3 rounded-xl bg-white/4 border border-white/6">
              <div className="text-[10px] uppercase font-bold text-ink-dim">Piano Attivo</div>
              <div className="text-sm font-black text-slate-100 mt-0.5">
                {f1Label(plan.f1 ?? 'simulator')}
              </div>
              <p className="text-xs text-ink-muted mt-1 leading-tight">
                Migliora il feeling di guida e la prontezza nei sorpassi per la gara.
              </p>
            </div>
          </div>
        </FcCard>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. CAMPIONATO HUB (FC 26 Style)                                            */
/* -------------------------------------------------------------------------- */

export function F1DriverCampionatoCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const { driver, standings, constStandings, pos, teamPos } = getDriverData(save);

  return (
    <div className="space-y-4">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-yellow-500/15 via-black/40 to-transparent border border-white/8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/30 text-yellow-300 text-xs font-black uppercase tracking-wider transition-all"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 12L6 8l4-4" />
            </svg>
            <span>← Menu 5 Card</span>
          </button>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-yellow-400">FIA Formula One World Championship</div>
            <h2 className="display text-2xl font-black text-white">Mondiale & Competizioni</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">Stagione #{save.world.season}</Badge>
          <Badge tone="soft">24 Gran Premi</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Tile 1: Classifica Piloti Completa */}
        <FcCard
          kicker="Mondiale"
          title="Classifica Piloti"
          subtitle="Graduatoria mondiale piloti F1"
          badge={{ label: pos > 0 ? `#${pos}` : 'In gara', tone: 'brand' }}
          actionLabel="Classifiche"
          highlight
          onClick={() => setTab('standings')}
        >
          <div className="space-y-1.5 mt-2">
            {standings.slice(0, 5).map((s, idx) => {
              const isMe = s.driver.id === driver?.id;
              return (
                <div
                  key={s.driver.id}
                  className={clsx(
                    'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs',
                    isMe
                      ? 'bg-yellow-500/15 border border-yellow-500/30 font-bold text-yellow-400'
                      : 'bg-white/4 text-slate-300',
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-4 font-black tabular-nums text-ink-dim">{idx + 1}</span>
                    <span className="truncate">{s.driver.firstName} {s.driver.lastName}</span>
                    {isMe && <span className="text-[9px] uppercase px-1 rounded bg-yellow-400 text-bg font-black">TU</span>}
                  </div>
                  <span className="font-black tabular-nums">{s.points} pt</span>
                </div>
              );
            })}
          </div>
        </FcCard>

        {/* Tile 2: Classifica Costruttori */}
        <FcCard
          kicker="Scuderie"
          title="Mondiale Costruttori"
          subtitle="Punteggi team e scuderie"
          badge={{ label: teamPos > 0 ? `#${teamPos}` : 'Costruttori', tone: 'soft' }}
          actionLabel="Costruttori"
          onClick={() => setTab('standings')}
        >
          <div className="space-y-1.5 mt-2">
            {constStandings.slice(0, 5).map((c, idx) => (
              <div
                key={c.team.id}
                className={clsx(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs',
                  c.team.id === save.teamId
                    ? 'bg-yellow-500/15 border border-yellow-500/30 font-bold text-yellow-400'
                    : 'bg-white/4 text-slate-300',
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-4 font-black tabular-nums text-ink-dim">{idx + 1}</span>
                  <span className="truncate">{c.team.name}</span>
                </div>
                <span className="font-black tabular-nums">{c.points} pt</span>
              </div>
            ))}
          </div>
        </FcCard>

        {/* Tile 3: Calendario Stagionale */}
        <FcCard
          kicker="Stagione"
          title="Calendario Gran Premi"
          subtitle="Tutte le tappe del campionato"
          badge={{ label: `${save.f1?.calendar.length ?? 24} gare`, tone: 'soft' }}
          actionLabel="Calendario"
          onClick={() => setTab('calendar')}
        >
          <div className="space-y-2 mt-2 text-xs">
            {save.f1?.calendar.slice(0, 4).map(cal => {
              const cir = save.f1?.circuits.find(c => c.id === cal.circuitId);
              return (
                <div key={cal.round} className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                  <div className="truncate">
                    <span className="font-black text-yellow-400 mr-1.5">R{cal.round}</span>
                    <span className="font-bold text-slate-200">{cir ? officialGpName(cir) : 'GP'}</span>
                  </div>
                  <span className="text-[10px] text-ink-dim">{dateLabel(cal.date)}</span>
                </div>
              );
            })}
          </div>
        </FcCard>

        {/* Tile 4: Circuiti & Piste */}
        <FcCard
          kicker="Tracciati"
          title="Schede Circuiti & DRS"
          subtitle="Curve, layout e caratteristiche piste"
          badge={{ label: 'Tecnica', tone: 'soft' }}
          actionLabel="Piste"
          onClick={() => setTab('tracks')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <p className="text-ink-muted leading-relaxed">
              Esplora i dettagli tecnici di tutti i circuiti mondiali: zone DRS, velocità media, curve critiche e consumo pneumatici.
            </p>
            <div className="p-2.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 font-bold text-center">
              Visualizza Galleria Circuiti
            </div>
          </div>
        </FcCard>

        {/* Tile 5: Risultati & Cronache */}
        <FcCard
          kicker="Archivio"
          title="Risultati Gare"
          subtitle="Podi, cronache e statistiche passate"
          badge={{ label: 'Storico', tone: 'soft' }}
          actionLabel="Risultati"
          onClick={() => setTab('results')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <p className="text-ink-muted leading-relaxed">
              Consulta l'ordine d'arrivo, i giri veloci e i ritiri di tutte le gare disputate nella stagione corrente.
            </p>
          </div>
        </FcCard>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. MONDO HUB (FC 26 Style)                                                 */
/* -------------------------------------------------------------------------- */

export function F1DriverMondoCards({
  save,
  setTab,
}: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const press = getPendingPress(save);
  const achievements = getAchievements(save);
  const records = listRecords(save);

  return (
    <div className="space-y-4">
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-purple-500/15 via-black/40 to-transparent border border-white/8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-black uppercase tracking-wider transition-all"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 12L6 8l4-4" />
            </svg>
            <span>← Menu 5 Card</span>
          </button>
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-400">Paddock & Carriera</div>
            <h2 className="display text-2xl font-black text-white">Mondo Formula 1</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">Media & Paddock</Badge>
          <Badge tone="soft">{save.news.length} Notizie</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Tile 1: Notizie Paddock */}
        <FcCard
          kicker="News"
          title="Notizie & Gossip Paddock"
          subtitle="Tutte le novità dal circus della F1"
          badge={{ label: `${save.news.length} articoli`, tone: 'brand' }}
          actionLabel="Leggi"
          highlight
          onClick={() => setTab('news')}
        >
          <div className="space-y-2 mt-2 text-xs">
            {save.news.slice(0, 3).map(n => (
              <div key={n.id} className="p-2 rounded-lg bg-white/4 border border-white/6">
                <div className="font-semibold text-slate-200 line-clamp-1">{n.headline}</div>
                <div className="text-[10px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
              </div>
            ))}
          </div>
        </FcCard>

        {/* Tile 2: Briefing Tecnico */}
        <FcCard
          kicker="Ingegneri"
          title="Briefing Pre-Gara"
          subtitle="Analisi strategica del team"
          badge={{ label: 'Tecnico', tone: 'soft' }}
          actionLabel="Briefing"
          onClick={() => setTab('briefing')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <p className="text-ink-muted leading-relaxed">
              Leggi le note degli ingegneri su meteo, insidie del tracciato e piani di sviluppo per il weekend.
            </p>
          </div>
        </FcCard>

        {/* Tile 3: Conferenze Stampa */}
        <FcCard
          kicker="Media"
          title="Conferenza Stampa"
          subtitle="Interviste e dichiarazioni ai giornalisti"
          badge={{ label: press ? 'In attesa' : 'Completata', tone: press ? 'warn' : 'ok' }}
          actionLabel="Stampa"
          onClick={() => setTab('press')}
        >
          <div className="space-y-2 mt-2 text-xs">
            {press ? (
              <div className="p-2.5 rounded-lg bg-warn/10 border border-warn/25 text-slate-200">
                <div className="text-[10px] font-bold text-warn uppercase">Domanda in attesa</div>
                <div className="mt-1 font-semibold line-clamp-2">{press.question}</div>
              </div>
            ) : (
              <p className="text-ink-muted leading-relaxed">
                Nessuna intervista pendente. Rispondi alle domande dei media per influenzare morale e tifosi.
              </p>
            )}
          </div>
        </FcCard>

        {/* Tile 4: Record & Hall of Fame */}
        <FcCard
          kicker="Storia"
          title="Record della Formula 1"
          subtitle="Albo d'oro e primati mondiali"
          badge={{ label: `${records.length} record`, tone: 'soft' }}
          actionLabel="Record"
          onClick={() => setTab('records')}
        >
          <div className="space-y-1.5 mt-2 text-xs">
            {records.slice(0, 3).map(r => (
              <div key={r.id} className="flex items-center justify-between p-2 rounded-lg bg-white/4">
                <span className="truncate text-ink-muted">{r.title}</span>
                <span className="font-black text-slate-100 tabular-nums">{r.value}{r.unit}</span>
              </div>
            ))}
          </div>
        </FcCard>

        {/* Tile 5: Achievement Carriera */}
        <FcCard
          kicker="Traguardi"
          title="Obiettivi & Achievement"
          subtitle="Traguardi sbloccati nella carriera"
          badge={{
            label: `${achievements.filter(a => a.unlockedAt).length}/${achievements.length}`,
            tone: 'brand',
          }}
          actionLabel="Achievement"
          onClick={() => setTab('achievements')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-white/4">
              <span className="text-ink-muted">Sbloccati</span>
              <span className="font-black text-accent tabular-nums">
                {achievements.filter(a => a.unlockedAt).length} su {achievements.length}
              </span>
            </div>
          </div>
        </FcCard>

        {/* Tile 6: Season Review */}
        <FcCard
          kicker="Bilancio"
          title="Review di Fine Stagione"
          subtitle="Riepilogo cinematografico dell'anno"
          badge={{ label: 'Review', tone: 'soft' }}
          actionLabel="Review"
          onClick={() => setTab('seasonreview')}
        >
          <div className="space-y-2 mt-2 text-xs">
            <p className="text-ink-muted leading-relaxed">
              Consulta i voti della stagione, i premi assegnati e la celebrazione del campione del mondo.
            </p>
          </div>
        </FcCard>
      </div>
    </div>
  );
}
