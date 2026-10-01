/**
 * Night-stadium broadcast view for live football.
 * Home attacks right. Markers use formation coords (x width, y own-goal→opp).
 */
import { clsx } from 'clsx';

export interface PitchMarker {
  id: string;
  name: string;
  side: 'home' | 'away';
  x: number;
  y: number;
}

export function FootballPitch({
  homeName,
  awayName,
  homeGoals,
  awayGoals,
  minute,
  phase,
  ballSide = 0,
  pressureHome = 50,
  homeColor = '#34d399',
  awayColor = '#60a5fa',
  markers = [],
  lastKind,
  weather,
  competition,
}: {
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  minute: number;
  phase: string;
  ballSide?: number;
  pressureHome?: number;
  homeColor?: string;
  awayColor?: string;
  markers?: PitchMarker[];
  lastKind?: string;
  weather?: string;
  competition?: string;
}) {
  const ballX = 50 + ballSide * 34;
  const ballY = phase === 'live' ? 46 + Math.sin(minute * 0.55) * 10 : 50;
  const phaseLabel =
    phase === 'pre' ? 'PRE' : phase === 'ht' ? 'HT' : phase === 'ft' ? 'FT' : `${minute}'`;
  const wet = weather === 'wet' || weather === 'light_rain' || weather === 'heavy_rain';
  const flash = lastKind === 'goal' || lastKind === 'red' || lastKind === 'yellow';

  return (
    <div className="broadcast-frame relative overflow-hidden rounded-2xl border border-white/10 bg-[#050806]">
      <div className="broadcast-scorebar">
        <div className="flex items-center gap-2 min-w-0">
          <span className="broadcast-live">{phase === 'live' ? 'LIVE' : phaseLabel}</span>
          {competition && <span className="hidden sm:inline text-[12px] uppercase tracking-[0.16em] text-white/40 truncate">{competition}</span>}
        </div>
        <div className="flex items-center gap-3 min-w-0">
          <span className="display text-sm sm:text-base font-black truncate max-w-[7rem] sm:max-w-[10rem]" style={{ color: homeColor }}>{homeName}</span>
          <span className="display text-2xl sm:text-3xl font-black tabular-nums text-white tracking-tight">
            {homeGoals}<span className="text-white/35 mx-1">–</span>{awayGoals}
          </span>
          <span className="display text-sm sm:text-base font-black truncate max-w-[7rem] sm:max-w-[10rem] text-right" style={{ color: awayColor }}>{awayName}</span>
        </div>
        <div className="text-right text-[12px] uppercase tracking-wider text-white/45 font-bold tabular-nums">
          {phase === 'live' ? `${minute}'` : phaseLabel}
          {weather && <div className="font-medium normal-case tracking-normal text-white/35">{weatherLabel(weather)}</div>}
        </div>
      </div>

      <div className="relative h-56 sm:h-72 md:h-80 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-10 stadium-crowd pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-8 stadium-crowd stadium-crowd-flip pointer-events-none" />
        <div className="floodlight floodlight-l pointer-events-none" />
        <div className="floodlight floodlight-r pointer-events-none" />

        <div
          className="absolute inset-[14px] sm:inset-4 rounded-lg overflow-hidden pitch-grass"
          style={{
            boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.18), inset 0 0 40px rgba(0,0,0,0.35)',
          }}
        >
          <div className="absolute inset-0 pointer-events-none pitch-lines">
            <div className="absolute inset-[6%] border-2 border-white/35" />
            <div className="absolute left-1/2 top-[6%] bottom-[6%] w-px bg-white/35" />
            <div className="absolute left-1/2 top-1/2 h-20 w-20 sm:h-24 sm:w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/35" />
            <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50" />
            <div className="absolute left-[6%] top-[28%] bottom-[28%] w-[12%] border-2 border-white/30 border-l-0" />
            <div className="absolute right-[6%] top-[28%] bottom-[28%] w-[12%] border-2 border-white/30 border-r-0" />
            <div className="absolute left-[6%] top-[38%] bottom-[38%] w-[5%] border-2 border-white/25 border-l-0" />
            <div className="absolute right-[6%] top-[38%] bottom-[38%] w-[5%] border-2 border-white/25 border-r-0" />
            <div className="absolute left-[6%] top-1/2 h-8 w-1.5 -translate-y-1/2 -translate-x-1/2 bg-white/70 rounded-sm" />
            <div className="absolute right-[6%] top-1/2 h-8 w-1.5 -translate-y-1/2 translate-x-1/2 bg-white/70 rounded-sm" />
          </div>

          {markers.map(m => {
            const pos = markerPos(m);
            return (
              <div
                key={`${m.side}-${m.id}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                style={{ left: `${pos.left}%`, top: `${pos.top}%` }}
              >
                <span
                  className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full border border-black/40 shadow-md"
                  style={{
                    background: m.side === 'home' ? homeColor : awayColor,
                    boxShadow: `0 0 10px ${m.side === 'home' ? homeColor : awayColor}99`,
                  }}
                />
                <span className="hidden sm:block mt-0.5 text-[10px] font-bold uppercase tracking-wide text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] max-w-[3.4rem] truncate">
                  {m.name}
                </span>
              </div>
            );
          })}

          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 ease-out"
            style={{ left: `${ballX}%`, top: `${ballY}%` }}
          >
            <div className={clsx('pitch-ball', phase === 'live' && 'pitch-ball-live')} />
          </div>

          {wet && <div className="absolute inset-0 rain-sheet pointer-events-none" />}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: `linear-gradient(90deg, ${homeColor}26 0%, transparent 22%, transparent 78%, ${awayColor}26 100%)`,
          }} />
        </div>

        {flash && lastKind === 'goal' && <div key={`g-${minute}`} className="goal-flash pointer-events-none" />}
        {flash && lastKind === 'red' && <div key={`r-${minute}`} className="card-flash-red pointer-events-none" />}
        {flash && lastKind === 'yellow' && <div key={`y-${minute}`} className="card-flash-yellow pointer-events-none" />}

        <div className="absolute bottom-2 left-3 right-3 flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-white/50 w-8">{homeName.slice(0, 3)}</span>
          <div className="flex-1 h-1.5 rounded-full bg-black/50 overflow-hidden border border-white/10">
            <div
              className="h-full transition-all duration-700"
              style={{ width: `${pressureHome}%`, background: `linear-gradient(90deg, ${homeColor}, ${homeColor}cc)` }}
            />
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-white/50 w-8 text-right">{awayName.slice(0, 3)}</span>
        </div>
      </div>
    </div>
  );
}

function markerPos(m: PitchMarker): { left: number; top: number } {
  if (m.side === 'home') {
    return { left: 8 + m.y * 0.40, top: m.x };
  }
  return { left: 92 - m.y * 0.40, top: 100 - m.x };
}

function weatherLabel(w: string): string {
  return ({
    dry: 'Sereno', cloudy: 'Nuvoloso', wet: 'Bagnato',
    light_rain: 'Pioggia', heavy_rain: 'Temporale',
  } as Record<string, string>)[w] ?? w;
}

export function BroadcastKickoff({
  homeName,
  awayName,
  homeColor,
  awayColor,
  dateLabel: when,
  competition,
  onPlay,
  onManual,
  onSim,
}: {
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
  dateLabel: string;
  competition: string;
  onPlay: () => void;
  onManual: () => void;
  onSim: () => void;
}) {
  return (
    <div className="broadcast-frame relative overflow-hidden rounded-2xl border border-white/10 min-h-[280px] flex flex-col justify-end">
      <div className="absolute inset-0 kickoff-bg" />
      <div className="absolute inset-0" style={{
        background: `linear-gradient(120deg, ${homeColor}33 0%, transparent 40%, transparent 60%, ${awayColor}33 100%)`,
      }} />
      <div className="relative p-6 sm:p-8 text-center space-y-4">
        <div className="text-[12px] font-black uppercase tracking-[0.22em] text-white/50">{competition}</div>
        <div className="flex items-center justify-center gap-4 sm:gap-8">
          <div className="min-w-0">
            <div className="display text-2xl sm:text-4xl font-black text-white leading-none truncate">{homeName}</div>
          </div>
          <div className="display text-xl sm:text-2xl font-black text-white/30">VS</div>
          <div className="min-w-0">
            <div className="display text-2xl sm:text-4xl font-black text-white leading-none truncate">{awayName}</div>
          </div>
        </div>
        <div className="text-xs text-white/45">{when}</div>
        <div className="flex flex-wrap gap-2 justify-center pt-1">
          <button type="button" className="btn-primary" onClick={onPlay}>▶ Diretta automatica</button>
          <button type="button" className="btn-subtle" onClick={onManual}>Manuale</button>
          <button type="button" className="btn-ghost" onClick={onSim}>Simula intera</button>
        </div>
      </div>
    </div>
  );
}
