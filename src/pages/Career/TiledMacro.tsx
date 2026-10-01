import { type ReactNode } from 'react';
import { clsx } from 'clsx';
import type { Save, FootClub, FootMatchResult } from '@/types';
import type { NavMacro } from '@/pages/Career/menu';
import { Badge, Avatar } from '@/components/ui/Avatar';
import { dateLabel, weekday } from '@/lib/util/date';
import { formatMoney } from '@/lib/util/format';
import { nextFixtureDate, currentStandings } from '@/engine/football/calendar';
import { getCupRuns } from '@/engine/football/cupTrack';
import { getTransferWindow } from '@/engine/football/transferWindow';
import { getOffers, marketPlayers } from '@/engine/football/transfers';
import { getScoutCredits, getScoutedIds } from '@/engine/football/scouting';
import { getYouthLoans, academyGrade } from '@/engine/football/youth';
import { getFanState, fanMoodLabel } from '@/engine/common/fans';
import { computePowerRankings } from '@/engine/football/powerRankings';
import { listObjectiveProgress } from '@/engine/common/objectives';
import { getPendingPress } from '@/engine/common/press';
import { getTrainingPlan, footLabel } from '@/engine/common/training';
import { listRecords } from '@/engine/common/records';
import { getAchievements } from '@/engine/common/achievements';
import { getPlayerCareer, controlledPlayer } from '@/engine/football/playerCareer';

type TileSpan = '1x1' | '1x2' | '2x1' | '2x2';

interface Tile {
  id: string;
  span: TileSpan;
  kicker: string;
  title: string;
  body: ReactNode;
  onClick: () => void;
}

function spanCol(s: TileSpan): number { return s.startsWith('2') ? 2 : 1; }
function spanRow(s: TileSpan): number { return s.endsWith('2') ? 2 : 1; }

/**
 * Tiled macro page: scrollable, dense-packed 2-column grid. Every tile spans
 * 1..2 blocks wide and 1..2 blocks tall; clicks open the full section.
 */
export function TiledMacro({ macro, save, setTab }: {
  macro: NavMacro;
  save: Save;
  setTab: (id: string) => void;
}) {
  const tiles = buildTiles(macro.id, save, setTab);
  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <header className="shrink-0">
        <div className="kicker text-accent">{macro.kicker}</div>
        <h1 className="display text-3xl font-black leading-tight">{macro.label}</h1>
        <p className="text-sm text-ink-muted mt-1">{macro.subtitle}</p>
      </header>
      <div className="grid min-h-0 flex-1 content-start grid-cols-2 gap-3 auto-rows-[minmax(148px,auto)] grid-flow-dense">
        {tiles.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={t.onClick}
            style={{ gridColumn: `span ${spanCol(t.span)}`, gridRow: `span ${spanRow(t.span)}` }}
            className={clsx(
              'card group flex min-h-0 flex-col p-4 text-left transition-all hover:border-accent/40 hover:ring-1 hover:ring-accent/25',
            )}
          >
            <div className="flex shrink-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="kicker text-[11px]">{t.kicker}</div>
                <h3 className="display truncate text-[17px] font-bold leading-tight">{t.title}</h3>
              </div>
              <span className="shrink-0 text-accent/70 transition-transform group-hover:translate-x-0.5">
                <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
                  <path d="M3.5 8h9M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </div>
            <div className="mt-3 min-h-0 flex-1">{t.body}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

function buildTiles(macroId: string, save: Save, setTab: (id: string) => void): Tile[] {
  if (save.sport !== 'football') return [];
  switch (macroId) {
    case 'dashboard': return dashboardTiles(save, setTab);
    case 'team': return save.mode === 'football_player' ? playerCareerTiles(save, setTab) : squadTiles(save, setTab);
    case 'develop': return developTiles(save, setTab);
    case 'compete': return competeTiles(save, setTab);
    case 'world': return worldTiles(save, setTab);
    default: return [];
  }
}

function myClub(save: Save): FootClub | undefined {
  return save.football!.clubs.find(c => c.id === save.clubId);
}

function myLeague(save: Save) {
  return save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
}

/* ------------------------------ dashboard ------------------------------ */

function dashboardTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const club = myClub(save);
  const player = save.mode === 'football_player' ? controlledPlayer(save) : undefined;
  const league = myLeague(save);
  const st = league?.standings?.find(s => s.clubId === save.clubId);
  const next = nextFixtureDate(save);
  const nextMatch = next
    ? save.football!.competitions.flatMap(c => c.schedule).find(m => m.date === next && (m.homeId === save.clubId || m.awayId === save.clubId))
    : undefined;
  const opp = nextMatch ? save.football!.clubs.find(c => c.id === (nextMatch.homeId === save.clubId ? nextMatch.awayId : nextMatch.homeId)) : undefined;
  const isHome = nextMatch?.homeId === save.clubId;
  const avg = (sel: (p: { morale: number; fatigue: number }) => number) => {
    const rows = (club?.players ?? []).map(p => ({ morale: p.morale, fatigue: p.fatigue }));
    if (!rows.length) return 0;
    return Math.round(rows.reduce((s, r) => s + sel(r), 0) / rows.length);
  };
  const news = save.news.slice(0, 3);

  return [
    {
      id: 'hero', span: '2x1',
      kicker: player ? 'Il tuo profilo' : 'Il tuo club',
      title: player ? `${player.firstName} ${player.lastName}` : club?.name ?? 'Senza club',
      onClick: () => setTab(player ? 'profile' : 'squad'),
      body: (
        <div className="flex h-full items-center gap-4">
          <Avatar kind={player ? 'person' : 'club'} seed={player?.id ?? club?.id ?? 'club'} label={player ? `${player.firstName[0]}${player.lastName[0]}` : club?.shortName ?? '—'} size={52} ring={club?.color} src={club?.logo_url} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-ink-muted">
              {player ? `${player.position} · ${player.overall}/${player.potential} OVR` : `${league?.name ?? 'Campionato'}${st ? ` · ${st.pts} pt` : ''}`}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {player ? (
                <>
                  <Badge tone="brand">#{player.overall} OVR</Badge>
                  <Badge tone="soft">{player.position}</Badge>
                  <Badge tone={player.morale > 60 ? 'ok' : 'warn'}>Morale {player.morale}%</Badge>
                </>
              ) : (
                <>
                  <Badge tone="brand">{st?.pts ?? 0} pt</Badge>
                  <Badge tone="soft">GF-GS {st?.gf ?? 0}-{st?.ga ?? 0}</Badge>
                  <Badge tone={Number(save.flags.boardConfidence ?? 65) > 70 ? 'ok' : 'warn'}>Board {save.flags.boardConfidence ?? 65}%</Badge>
                  <Badge tone="soft">Morale {avg(p => p.morale)}%</Badge>
                </>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'next', span: '2x1',
      kicker: 'Prossimo impegno',
      title: next ? `${dateLabel(next)} · ${weekday(next)}` : 'Nessuna partita in programma',
      onClick: () => setTab('matchday'),
      body: next && opp ? (
        <div className="flex h-full items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-2xl font-bold text-slate-100">
              {isHome ? 'Casa' : 'Trasferta'} <span className="text-accent">vs</span> {opp.name}
            </div>
            <div className="mt-0.5 text-xs text-ink-muted">{nextMatch?.competition ?? ''} · {nextMatch?.round ?? ''}</div>
          </div>
          <span className="btn-primary inline-flex shrink-0 items-center gap-2 px-5 py-2.5 text-sm">▶ Match Day</span>
        </div>
      ) : (
        <div className="flex h-full items-center text-sm text-ink-muted">La stagione non è ancora iniziata.</div>
      ),
    },
    {
      id: 'standings', span: '1x2',
      kicker: 'Classifica',
      title: league?.name ?? 'Campionato',
      onClick: () => setTab('standings'),
      body: <StandingsMini save={save} leagueId={league?.id} myId={save.clubId} />,
    },
    {
      id: 'form', span: '1x1',
      kicker: 'Ultime',
      title: 'Forma',
      onClick: () => setTab('fixtures'),
      body: <FormMini save={save} clubId={save.clubId} />,
    },
    {
      id: 'objectives', span: '1x1',
      kicker: 'Obiettivi',
      title: 'Stagione',
      onClick: () => setTab('objectives'),
      body: <ObjectivesMini save={save} />,
    },
  ];
}

/* -------------------------------- squad -------------------------------- */

function squadTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const club = myClub(save);
  const starters = (club?.tactics.starting11 ?? [])
    .map(id => club?.players.find(p => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
  const injured = (club?.players ?? []).filter(p => p.injured.some(i => !i.recovered));
  const staff = club?.staff ?? [];
  const plan = getTrainingPlan(save);
  const avgFatigue = club && club.players.length
    ? Math.round(club.players.reduce((s, p) => s + p.fatigue, 0) / club.players.length) : 0;

  return [
    {
      id: 'xi', span: '2x1',
      kicker: 'Tattiche',
      title: `${club?.tactics.formation ?? '—'} · Undici titolare`,
      onClick: () => setTab('tactics'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5">
          {starters.length === 0 && <div className="text-sm text-ink-muted">Nessun undici impostato.</div>}
          {starters.map(p => (
            <div key={p.id} className="flex items-center gap-2 text-sm">
              <span className="w-8 shrink-0 text-[11px] font-bold uppercase text-ink-dim">{p.position}</span>
              <Avatar kind="person" seed={p.id} label={`${p.firstName[0]}${p.lastName[0]}`} size={22} />
              <span className="flex-1 truncate font-semibold">{p.firstName} {p.lastName}</span>
              <span className="font-black tabular-nums text-ink-muted">{p.overall}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'infirmary', span: '1x2',
      kicker: 'Infermeria',
      title: injured.length ? `${injured.length} infortunati` : 'Rosa al completo',
      onClick: () => setTab('medical'),
      body: (
        <div className="flex h-full flex-col gap-1.5">
          {injured.length === 0 && <div className="text-sm text-ink-muted">Nessun giocatore ai box.</div>}
          {injured.slice(0, 5).map(p => {
            const inj = p.injured.find(i => !i.recovered);
            return (
              <div key={p.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1 truncate">{p.firstName} {p.lastName}</span>
                <span className="shrink-0 text-[11px] text-ink-dim">{inj?.type}</span>
                <span className="shrink-0 font-black tabular-nums text-ink-muted">{inj ? inj.expectedDays - inj.elapsedDays : 0}d</span>
              </div>
            );
          })}
        </div>
      ),
    },
    {
      id: 'training', span: '1x1',
      kicker: 'Preparazione',
      title: footLabel(plan.football ?? 'recovery'),
      onClick: () => setTab('training'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Fatica rosa</span>
            <span className="font-black tabular-nums">{avgFatigue}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Infortunati</span>
            <span className="font-black tabular-nums">{injured.length}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'staff', span: '1x1',
      kicker: 'Staff',
      title: `${staff.length} membri`,
      onClick: () => setTab('staff'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1">
          {staff.slice(0, 3).map(s => (
            <div key={s.id} className="flex items-center justify-between text-sm">
              <span className="truncate">{s.firstName} {s.lastName}</span>
              <span className="shrink-0 text-[11px] text-ink-dim">{s.role}</span>
            </div>
          ))}
          {staff.length === 0 && <div className="text-sm text-ink-muted">Nessuno staff.</div>}
        </div>
      ),
    },
  ];
}

function playerCareerTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const p = controlledPlayer(save);
  const club = save.football!.clubs.find(c => c.id === save.clubId);
  const career = getPlayerCareer(save);
  const st = p?.advanced;

  return [
    {
      id: 'profile', span: '2x1',
      kicker: 'Profilo',
      title: p ? `${p.firstName} ${p.lastName}` : '—',
      onClick: () => setTab('profile'),
      body: p ? (
        <div className="flex h-full items-center gap-4">
          <Avatar kind="person" seed={p.id} label={`${p.firstName[0]}${p.lastName[0]}`} size={52} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-ink-muted">{club?.name ?? 'Senza club'} · {p.position}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge tone="brand">{p.overall} OVR</Badge>
              <Badge tone="soft">Pot. {p.potential}</Badge>
              <Badge tone={p.morale > 60 ? 'ok' : 'warn'}>Morale {p.morale}%</Badge>
              <Badge tone="soft">Forma {p.form > 0 ? `+${p.form}` : p.form}</Badge>
            </div>
          </div>
        </div>
      ) : <div className="text-sm text-ink-muted">Profilo non disponibile.</div>,
    },
    {
      id: 'season', span: '1x2',
      kicker: 'Stagione in corso',
      title: 'Numeri',
      onClick: () => setTab('mycareer'),
      body: st ? (
        <div className="grid h-full grid-cols-2 content-center gap-2">
          {[
            ['Presenze', `${st.appearances}`],
            ['Gol', `${st.goals}`],
            ['Assist', `${st.assists}`],
            ['Voto', `${st.avgRating.toFixed(1)}`],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg border border-line bg-bg-elevated px-2.5 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{l}</div>
              <div className="text-lg font-black tabular-nums">{v}</div>
            </div>
          ))}
        </div>
      ) : <div className="text-sm text-ink-muted">Nessun dato stagionale.</div>,
    },
    {
      id: 'career', span: '1x1',
      kicker: 'La tua carriera',
      title: career.happiness >= 70 ? 'Felice in squadra' : 'Situazione tesa',
      onClick: () => setTab('mycareer'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Contentezza</span>
            <span className="font-black tabular-nums">{career.happiness}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Media</span>
            <span className="font-black tabular-nums">{career.mediaHeat}%</span>
          </div>
        </div>
      ),
    },
    {
      id: 'contract', span: '1x1',
      kicker: 'Contratto',
      title: p?.wage ? formatMoney(p.wage) : '—',
      onClick: () => setTab('contract'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Valore</span>
            <span className="font-black tabular-nums">{p?.value ? formatMoney(p.value) : '—'}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Richiesta</span>
            <span className="font-black tabular-nums">{career.transferListed ? 'Sul mercato' : 'No'}</span>
          </div>
        </div>
      ),
    },
  ];
}

/* ------------------------------- develop ------------------------------- */

function developTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const win = getTransferWindow(save);
  const offers = getOffers(save);
  const candidates = marketPlayers(save, { max: 4 });
  const credits = getScoutCredits(save);
  const scouted = getScoutedIds(save).size;
  const loans = getYouthLoans(save);
  const grade = academyGrade(save);

  return [
    {
      id: 'market', span: '2x1',
      kicker: 'Mercato',
      title: win.label,
      onClick: () => setTab('transfers'),
      body: (
        <div className="flex h-full flex-col justify-center gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={win.open ? 'ok' : 'soft'}>{win.open ? 'Aperto' : 'Chiuso'}</Badge>
            <span className="text-xs text-ink-muted">{win.daysHint}</span>
            {offers.length > 0 && <Badge tone="warn">{offers.length} offerte</Badge>}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {candidates.slice(0, 2).map(({ player, club, askPrice }) => (
              <div key={player.id} className="flex items-center gap-2 rounded-lg border border-line bg-bg-elevated px-2 py-1.5">
                <Avatar kind="person" seed={player.id} label={`${player.firstName[0]}${player.lastName[0]}`} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold">{player.lastName}</div>
                  <div className="truncate text-[10px] text-ink-dim">{club.shortName} · {player.position}</div>
                </div>
                <div className="text-right">
                  <div className="text-[13px] font-black tabular-nums">{player.overall}</div>
                  <div className="text-[10px] text-ink-muted">{formatMoney(askPrice)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: 'offers', span: '1x1',
      kicker: 'Offerte',
      title: offers.length ? `${offers.length} in entrata` : 'Nessuna offerta',
      onClick: () => setTab('transfers'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5">
          {offers.slice(0, 3).map(o => {
            const p = save.football!.clubs.flatMap(c => c.players).find(x => x.id === o.playerId);
            return (
              <div key={o.id} className="flex items-center justify-between text-sm">
                <span className="truncate">{p ? `${p.firstName} ${p.lastName}` : 'Giocatore'}</span>
                <span className="shrink-0 font-black tabular-nums">{formatMoney(o.bid)}</span>
              </div>
            );
          })}
          {offers.length === 0 && <div className="text-sm text-ink-muted">Il mercato è in pausa.</div>}
        </div>
      ),
    },
    {
      id: 'scouting', span: '1x1',
      kicker: 'Scouting',
      title: `${credits} crediti`,
      onClick: () => setTab('scouting'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Giocatori scoutati</span>
            <span className="font-black tabular-nums">{scouted}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Crediti</span>
            <span className="font-black tabular-nums">{credits}</span>
          </div>
        </div>
      ),
    },
    {
      id: 'youth', span: '1x2',
      kicker: 'Giovanili',
      title: `Academy ${grade.grade}`,
      onClick: () => setTab('youth'),
      body: (
        <div className="flex h-full flex-col gap-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-muted">Voto accademia</span>
            <Badge tone="brand">{grade.grade}</Badge>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-muted">In prestito</span>
            <span className="font-black tabular-nums">{loans.length}</span>
          </div>
          <div className="mt-1 rounded-lg border border-line bg-bg-elevated px-2.5 py-1.5 text-xs text-ink-muted line-clamp-3">{grade.note}</div>
        </div>
      ),
    },
  ];
}

/* ------------------------------- compete ------------------------------- */

function competeTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const league = myLeague(save);
  const nexts = save.football!.competitions.flatMap(c => c.schedule)
    .filter(m => !m.played && m.date >= save.world.date)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  const cups = getCupRuns(save);
  const power = computePowerRankings(save).find(e => e.clubId === save.clubId);

  return [
    {
      id: 'standings', span: '2x1',
      kicker: 'Classifica',
      title: league?.name ?? 'Campionato',
      onClick: () => setTab('standings'),
      body: <StandingsMini save={save} leagueId={league?.id} myId={save.clubId} highlight />,
    },
    {
      id: 'fixtures', span: '1x2',
      kicker: 'Calendario',
      title: 'Prossime gare',
      onClick: () => setTab('fixtures'),
      body: (
        <div className="flex h-full flex-col gap-1.5">
          {nexts.length === 0 && <div className="text-sm text-ink-muted">Nessuna gara in programma.</div>}
          {nexts.map(m => {
            const h = save.football!.clubs.find(c => c.id === m.homeId);
            const a = save.football!.clubs.find(c => c.id === m.awayId);
            return (
              <div key={m.id} className="flex items-center gap-2 text-sm">
                <span className="w-16 shrink-0 text-[11px] font-bold uppercase text-ink-dim">{dateLabel(m.date)}</span>
                <span className="flex-1 truncate font-semibold">{h?.shortName} vs {a?.shortName}</span>
                <Badge tone={m.homeId === save.clubId || m.awayId === save.clubId ? 'brand' : 'soft'}>C</Badge>
              </div>
            );
          })}
        </div>
      ),
    },
    {
      id: 'cups', span: '1x1',
      kicker: 'Coppe',
      title: cups.filter(c => c.status === 'active').length ? 'In corsa' : 'Nessuna coppa attiva',
      onClick: () => setTab('cups'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5">
          {cups.filter(c => c.status === 'active').slice(0, 3).map(c => (
            <div key={c.competitionId} className="flex items-center justify-between text-sm">
              <span className="truncate">{c.name}</span>
              <span className="shrink-0 text-[11px] text-ink-dim">{c.currentRound ?? c.status}</span>
            </div>
          ))}
          {cups.filter(c => c.status === 'active').length === 0 && <div className="text-sm text-ink-muted">—</div>}
        </div>
      ),
    },
    {
      id: 'power', span: '1x1',
      kicker: 'Power Rank',
      title: power ? `#${power.rank}${power.trend === 'up' ? ' ↑' : power.trend === 'down' ? ' ↓' : ''}` : '—',
      onClick: () => setTab('power'),
      body: power ? (
        <div className="flex h-full flex-col justify-center gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Forza squadra</span>
            <span className="font-black tabular-nums">{Math.round(power.score)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Momentum</span>
            <span className="font-black tabular-nums">{Math.round(power.momentum)}</span>
          </div>
        </div>
      ) : <div className="text-sm text-ink-muted">—</div>,
    },
  ];
}

/* -------------------------------- world -------------------------------- */

function worldTiles(save: Save, setTab: (id: string) => void): Tile[] {
  const fans = getFanState(save);
  const press = getPendingPress(save);
  const recs = listRecords(save).slice(0, 4);
  const achs = getAchievements(save);

  return [
    {
      id: 'news', span: '2x1',
      kicker: 'Notizie',
      title: 'Ultime dal mondo',
      onClick: () => setTab('news'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5">
          {save.news.slice(0, 4).map(n => (
            <div key={n.id} className="flex items-start gap-2 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              <span className="min-w-0 flex-1 truncate text-slate-200">{n.headline}</span>
              <span className="shrink-0 text-[10px] text-ink-dim">{dateLabel(n.date)}</span>
            </div>
          ))}
          {save.news.length === 0 && <div className="text-sm text-ink-muted">Nessuna notizia.</div>}
        </div>
      ),
    },
    {
      id: 'fans', span: '1x2',
      kicker: 'Tifosi',
      title: fanMoodLabel(fans.sentiment),
      onClick: () => setTab('fans'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Sentiment</span>
            <span className="font-black tabular-nums">{fans.sentiment}%</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Affluenza</span>
            <span className="font-black tabular-nums">{Math.round(fans.attendanceRate * 100)}%</span>
          </div>
          <div className="mt-1 rounded-lg border border-line bg-bg-elevated px-2.5 py-1.5 text-xs text-ink-muted line-clamp-3">{fans.streakNote}</div>
        </div>
      ),
    },
    {
      id: 'press', span: '1x1',
      kicker: 'Stampa',
      title: press ? 'Conferenza in attesa' : 'Nessuna conferenza',
      onClick: () => setTab('press'),
      body: press ? (
        <div className="flex h-full flex-col justify-center gap-1 text-sm">
          <span className="truncate text-slate-200">{press.question}</span>
        </div>
      ) : (
        <div className="flex h-full items-center text-sm text-ink-muted">Nessun argomento da discutere.</div>
      ),
    },
    {
      id: 'records', span: '1x1',
      kicker: 'Archivio',
      title: `${achs.filter(a => a.unlockedAt).length}/${achs.length} achievement`,
      onClick: () => setTab('records'),
      body: (
        <div className="flex h-full flex-col justify-center gap-1">
          {recs.slice(0, 2).map(r => (
            <div key={r.id} className="flex items-center justify-between text-sm">
              <span className="truncate">{r.title}</span>
              <span className="shrink-0 font-black tabular-nums">{r.value}{r.unit}</span>
            </div>
          ))}
          {recs.length === 0 && <div className="text-sm text-ink-muted">Nessun record.</div>}
        </div>
      ),
    },
  ];
}

/* ----------------------------- mini widgets ---------------------------- */

export function StandingsMini({ save, leagueId, myId, highlight }: {
  save: Save; leagueId?: string; myId?: string; highlight?: boolean;
}) {
  if (!leagueId) return <div className="text-sm text-ink-muted">—</div>;
  const rows = currentStandings(save, leagueId).slice(0, highlight ? 6 : 5);
  return (
    <div className="flex h-full flex-col justify-center">
      <div className="grid grid-cols-[18px_1fr_28px] gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-dim">
        <span>#</span><span>Club</span><span className="text-right">Pts</span>
      </div>
      {rows.map((r, i) => {
        const club = save.football!.clubs.find(c => c.id === r.clubId);
        return (
          <div key={r.clubId} className={clsx('grid grid-cols-[18px_1fr_28px] gap-1 py-1 text-sm', r.clubId === myId && 'rounded bg-accent/10 font-bold text-accent')}>
            <span className="tabular-nums">{i + 1}</span>
            <span className="truncate">{club?.shortName ?? club?.name ?? '—'}</span>
            <span className="text-right font-black tabular-nums">{r.pts}</span>
          </div>
        );
      })}
    </div>
  );
}

export function FormMini({ save, clubId }: { save: Save; clubId?: string }) {
  const recent = save.football!.competitions.flatMap(c => c.schedule)
    .filter((m): m is FootMatchResult => m.played && (m.homeId === clubId || m.awayId === clubId)).slice(-6);
  if (!recent.length) return <div className="text-sm text-ink-muted">Nessuna partita giocata.</div>;
  const W = recent.filter(m => {
    const mine = m.homeId === clubId ? m.homeGoals! : m.awayGoals!;
    const theirs = m.homeId === clubId ? m.awayGoals! : m.homeGoals!;
    return mine > theirs;
  }).length;
  const D = recent.filter(m => (m.homeId === clubId ? m.homeGoals! : m.awayGoals!) === (m.homeId === clubId ? m.awayGoals! : m.homeGoals!)).length;
  const L = recent.length - W - D;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div className="flex gap-1.5">
        {recent.map((m, i) => {
          const mine = m.homeId === clubId ? m.homeGoals! : m.awayGoals!;
          const theirs = m.homeId === clubId ? m.awayGoals! : m.homeGoals!;
          const r = mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
          return (
            <span key={i} className="grid h-7 w-7 place-items-center rounded-md text-[11px] font-black"
              style={{ background: r === 'W' ? 'rgba(52,211,153,0.2)' : r === 'L' ? 'rgba(248,113,113,0.2)' : 'rgba(148,163,184,0.15)', color: r === 'W' ? '#34d399' : r === 'L' ? '#f87171' : '#94a3b8' }}>{r}</span>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1 text-center text-sm">
        <div><span className="text-[10px] uppercase text-ink-dim">V</span> <span className="font-black tabular-nums">{W}</span></div>
        <div><span className="text-[10px] uppercase text-ink-dim">N</span> <span className="font-black tabular-nums">{D}</span></div>
        <div><span className="text-[10px] uppercase text-ink-dim">P</span> <span className="font-black tabular-nums">{L}</span></div>
      </div>
    </div>
  );
}

export function ObjectivesMini({ save }: { save: Save }) {
  const objs = listObjectiveProgress(save);
  if (!objs.length) return <div className="text-sm text-ink-muted">Nessun obiettivo attivo.</div>;
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      {objs.slice(0, 3).map(o => (
        <div key={o.id}>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate">{o.label}</span>
            <span className="shrink-0 font-black tabular-nums">{o.progress}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/8">
            <div className="h-full rounded-full" style={{ width: `${o.progress}%`, background: o.status === 'risk' ? '#f87171' : o.status === 'done' ? '#34d399' : 'rgb(var(--acc))' }} />
          </div>
        </div>
      ))}
    </div>
  );
}