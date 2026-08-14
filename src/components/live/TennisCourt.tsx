/**
 * Aerial broadcast tennis court — surface, lines, players, ball, ATP scorebug.
 */
import { clsx } from 'clsx';

const SURFACES: Record<string, {
  a: string; b: string; alley: string; line: string; label: string; indoor?: boolean;
}> = {
  clay: { a: '#c45a28', b: '#a8441c', alley: '#8f3616', line: '#f4efe4', label: 'Terra battuta' },
  grass: { a: '#4a8f3c', b: '#3b7630', alley: '#2f5f26', line: '#f7f7f2', label: 'Erba' },
  hard: { a: '#2b6bc4', b: '#2157a3', alley: '#1a4584', line: '#f4f7fb', label: 'Cemento' },
};

export function TennisCourt({
  p1Name,
  p2Name,
  p1Rank,
  p2Rank,
  scoreLine,
  setsWon,
  games,
  server,
  surface = 'hard',
  indoor = false,
  ballSide = 0,
  phase,
  lastKind,
  tournamentName,
  roundName,
  pointScore,
}: {
  p1Name: string;
  p2Name: string;
  p1Rank?: number;
  p2Rank?: number;
  scoreLine: string;
  setsWon: { p1: number; p2: number };
  games: { p1: number; p2: number };
  server: 0 | 1;
  surface?: string;
  indoor?: boolean;
  ballSide?: number;
  phase: string;
  lastKind?: string;
  tournamentName?: string;
  roundName?: string;
  pointScore?: string;
}) {
  const pal = SURFACES[surface] ?? SURFACES.hard;
  const live = phase === 'playing' || phase === 'live';
  const phaseLabel = phase === 'done' ? 'FINE' : phase === 'pre' ? 'PRONTO' : 'LIVE';
  const ballX = 90 + ballSide * 0;
  const ballY = 195 + ballSide * 118;
  const stripe = surface === 'grass';

  return (
    <div className="broadcast-frame relative overflow-hidden rounded-2xl border border-white/10 bg-[#07080c]">
      <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-white/8 bg-black/40">
        <div className="flex items-center gap-2 min-w-0">
          <span className={clsx('broadcast-live', phase === 'done' && 'opacity-40')}>{phaseLabel}</span>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/45 truncate">
              {roundName || pal.label}{indoor ? ' · Indoor' : ''}
            </div>
            {tournamentName && (
              <div className="text-[11px] font-semibold text-white/70 truncate">{tournamentName}</div>
            )}
          </div>
        </div>
        <div className="display text-lg sm:text-2xl font-black tabular-nums text-white leading-none">
          {scoreLine || '0-0'}
        </div>
      </div>

      <div className="relative h-64 sm:h-80 md:h-[22rem] overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-10 stadium-crowd pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-9 stadium-crowd stadium-crowd-flip pointer-events-none" />
        {indoor && (
          <>
            <div className="floodlight floodlight-l pointer-events-none" />
            <div className="floodlight floodlight-r pointer-events-none" />
          </>
        )}

        <svg
          viewBox="0 0 180 390"
          className="absolute inset-3 sm:inset-4 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] mx-auto"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <pattern id="tn-stripe" width="18" height="390" patternUnits="userSpaceOnUse">
              <rect width="9" height="390" fill={pal.a} />
              <rect x="9" width="9" height="390" fill={pal.b} />
            </pattern>
            <linearGradient id="tn-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#000" stopOpacity="0.22" />
              <stop offset="0.45" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.28" />
            </linearGradient>
          </defs>

          <rect x="8" y="8" width="164" height="374" rx="3" fill={stripe ? 'url(#tn-stripe)' : pal.a} />
          {!stripe && (
            <>
              <rect x="8" y="8" width="22" height="374" fill={pal.alley} opacity="0.85" />
              <rect x="150" y="8" width="22" height="374" fill={pal.alley} opacity="0.85" />
            </>
          )}
          <rect x="8" y="8" width="164" height="374" fill="url(#tn-shade)" />

          <g fill="none" stroke={pal.line} strokeWidth="1.35" opacity="0.92">
            <rect x="14" y="18" width="152" height="354" />
            <rect x="30" y="18" width="120" height="354" />
            <rect x="30" y="78" width="120" height="117" />
            <rect x="30" y="195" width="120" height="117" />
            <line x1="90" y1="78" x2="90" y2="312" />
            <line x1="14" y1="195" x2="166" y2="195" strokeWidth="2.2" />
            <line x1="84" y1="18" x2="96" y2="18" strokeWidth="2" />
            <line x1="84" y1="372" x2="96" y2="372" strokeWidth="2" />
          </g>
          <rect x="12" y="192.2" width="156" height="5.6" fill="#ece7dc" opacity="0.92" />
          <rect x="87.4" y="188" width="5.2" height="14" rx="0.6" fill="#d7d1c4" />

          <g transform="translate(90 44)">
            <ellipse cx="0" cy="10" rx="7" ry="2.2" fill="#000" opacity="0.25" />
            <circle cy="-8" r="4.2" fill="#f1d6b0" />
            <rect x="-5" y="-4" width="10" height="13" rx="3" fill="#1e3a5f" />
            <rect x="5" y="-2" width="9" height="1.6" rx="0.6" fill="#d4d4d8" transform="rotate(-28 5 -2)" />
            <ellipse cx="16" cy="-6" rx="5.5" ry="3.2" fill="none" stroke="#e5e7eb" strokeWidth="1.2" transform="rotate(-28 16 -6)" />
          </g>
          <g transform="translate(90 346)">
            <ellipse cx="0" cy="10" rx="7" ry="2.2" fill="#000" opacity="0.25" />
            <rect x="-5" y="-10" width="10" height="13" rx="3" fill="#7f1d1d" />
            <circle cy="-14" r="4.2" fill="#e8c39a" />
            <rect x="-14" y="-4" width="9" height="1.6" rx="0.6" fill="#d4d4d8" transform="rotate(28 -14 -4)" />
            <ellipse cx="-18" cy="0" rx="5.5" ry="3.2" fill="none" stroke="#e5e7eb" strokeWidth="1.2" transform="rotate(28 -18 0)" />
          </g>

          <g className={live ? 'tn-ball-live' : undefined} transform={`translate(${ballX} ${ballY})`}>
            <ellipse cx="0" cy="7" rx="5" ry="2" fill="#000" opacity="0.28" />
            <circle r="5.2" fill="#d6ef3a" />
            <path d="M-3.2-2.6c2.4 1 3.6 3.2 3.2 5.4" fill="none" stroke="#fff" strokeWidth="0.7" />
          </g>
        </svg>

        {lastKind === 'ace' && <div key="ace" className="goal-flash pointer-events-none" />}
        {lastKind === 'break' && <div key="brk" className="card-flash-yellow pointer-events-none" />}
        {lastKind === 'match' && <div key="win" className="goal-flash pointer-events-none" />}
      </div>

      <div className="tn-scorebug">
        <ScoreRow
          name={p1Name}
          rank={p1Rank}
          sets={setsWon.p1}
          games={games.p1}
          serving={server === 0 && phase !== 'done'}
          point={server === 0 ? pointScore?.split('-')[0] : pointScore?.split('-')[1]}
          accent="#93c5fd"
        />
        <ScoreRow
          name={p2Name}
          rank={p2Rank}
          sets={setsWon.p2}
          games={games.p2}
          serving={server === 1 && phase !== 'done'}
          point={server === 1 ? pointScore?.split('-')[0] : pointScore?.split('-')[1]}
          accent="#fca5a5"
        />
      </div>
    </div>
  );
}

function ScoreRow({
  name, rank, sets, games, serving, point, accent,
}: {
  name: string; rank?: number; sets: number; games: number; serving: boolean; point?: string; accent: string;
}) {
  return (
    <div className={clsx('tn-scorebug-row', serving && 'tn-scorebug-row-on')}>
      <span className="tn-scorebug-dot" style={{ background: serving ? '#facc15' : 'transparent' }} />
      <span className="truncate font-black uppercase tracking-wide" style={{ color: accent }}>{name}</span>
      {rank != null && <span className="text-white/35 tabular-nums text-[10px]">#{rank}</span>}
      <span className="ml-auto flex items-center gap-1.5 tabular-nums">
        <span className="tn-setbox">{sets}</span>
        <span className="tn-setbox tn-setbox-g">{games}</span>
        {point && <span className="w-8 text-right text-white/80 text-xs font-bold">{point}</span>}
      </span>
    </div>
  );
}
