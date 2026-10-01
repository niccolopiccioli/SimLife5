import { useEffect, useState, type ReactNode } from 'react';
import type { Save, FootClub, FootPlayer, FootPosition, FootTacticStyle } from '@/types';
import { Badge, Avatar } from '@/components/ui/Avatar';
import { dateLabel, weekday, diffDays, yearOf, ageAt } from '@/lib/util/date';
import { formatMoney } from '@/lib/util/format';
import { Rng, hashStr } from '@/lib/util/rng';
import { nextFixtureDate, currentStandings } from '@/engine/football/calendar';
import { getCupRuns } from '@/engine/football/cupTrack';
import { getTransferWindow } from '@/engine/football/transferWindow';
import { getOffers, getListings } from '@/engine/football/transfers';
import { getFanState, fanMoodLabel } from '@/engine/common/fans';
import { getPendingPress } from '@/engine/common/press';
import { getRivalries } from '@/engine/common/rivalries';
import { computePowerRankings } from '@/engine/football/powerRankings';
import { buildPrematchReport } from '@/engine/football/prematch';
import { getFixtureWeather, rollMatchWeather } from '@/engine/football/weather';
import { NEWS_CATEGORY_LABEL, newsCategoryTone } from '@/pages/Career/sections';

type MacroSpan = '1x1' | '1x2' | '2x1' | '2x2';

interface MacroTile {
  id: string;
  span: MacroSpan;
  kicker: string;
  title: string;
  subtitle: string;
  header?: ReactNode;
  headerRight?: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
  cta?: string;
}

const PAGES: string[][] = [
  ['dashboard'],
  ['team', 'play', 'develop'],
  ['compete', 'world'],
];

/**
 * Macro menu pager: the career macros packed on 2×2 grids (each block is
 * 50% width / 50% height; a 2 span = full edge). Split in 3 pages that you
 * flip with the arrows (or ←/→ keys).
 */
export function MacroMenu({ save, onOpen }: { save: Save; onOpen: (macroId: string) => void }) {
  const [page, setPage] = useState(0);
  const tiles = buildMacroTiles(save, onOpen);
  const byId = new Map(tiles.map(t => [t.id, t]));
  const total = PAGES.length;

  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setPage(p => Math.min(p + 1, total - 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setPage(p => Math.max(p - 1, 0)); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [total]);

  return (
    <div className="relative h-full overflow-hidden">
      <div
        className="flex h-full transition-transform duration-300 ease-out"
        style={{ transform: `translateX(-${page * 100}%)` }}
      >
        {PAGES.map((group, gi) => (
          <div key={gi} className="grid h-full w-full shrink-0 grid-cols-2 grid-rows-2 gap-3">
            {group.map(id => {
              const t = byId.get(id);
              if (!t) return null;
              return <TileButton key={t.id} tile={t} onOpen={onOpen} />;
            })}
          </div>
        ))}
      </div>

      <button
        type="button"
        aria-label="Pagina precedente"
        disabled={page === 0}
        onClick={() => setPage(p => Math.max(p - 1, 0))}
        className="absolute top-1/2 left-2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-line bg-bg-elevated/90 text-xl text-ink shadow-lg backdrop-blur transition-opacity hover:text-accent disabled:opacity-30 disabled:hover:text-ink"
      >‹</button>
      <button
        type="button"
        aria-label="Pagina successiva"
        disabled={page === total - 1}
        onClick={() => setPage(p => Math.min(p + 1, total - 1))}
        className="absolute top-1/2 right-2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-line bg-bg-elevated/90 text-xl text-ink shadow-lg backdrop-blur transition-opacity hover:text-accent disabled:opacity-30 disabled:hover:text-ink"
      >›</button>

      <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2">
        {PAGES.map((g, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Pagina ${i + 1}: ${g.map(id => byId.get(id)?.title ?? id).join(', ')}`}
            onClick={() => setPage(i)}
            className="group grid place-items-center"
          >
            <span className={`block h-2 rounded-full transition-all ${i === page ? 'w-6 bg-accent' : 'w-2 bg-white/25 group-hover:bg-white/50'}`} />
          </button>
        ))}
        <span className="ml-2 text-[11px] font-bold tabular-nums text-ink-dim">{page + 1}/{total}</span>
      </div>
    </div>
  );
}

const arrow = (
  <span className="shrink-0 text-accent/70 transition-transform group-hover:translate-x-0.5">
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
      <path d="M3.5 8h9M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

function TileButton({ tile, onOpen }: { tile: MacroTile; onOpen: (macroId: string) => void }) {
  const compact = tile.span !== '2x2' && tile.span !== '1x2';
  return (
    <button
      type="button"
      onClick={() => onOpen(tile.id)}
      style={{ gridColumn: `span ${tile.span.startsWith('2') ? 2 : 1}`, gridRow: `span ${tile.span.endsWith('2') ? 2 : 1}` }}
      className={`card group flex h-full min-h-0 flex-col text-left transition-all hover:border-accent/40 hover:ring-1 hover:ring-accent/25 ${compact ? 'px-3 py-1.5' : 'p-4'}`}
    >
      {tile.header ?? (
        compact ? (
          <div className="flex shrink-0 items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="kicker text-[9.5px]">{tile.kicker}</span>
                <h3 className="display truncate text-[14px] font-black leading-tight">{tile.title}</h3>
              </div>
            </div>
            <span className="shrink-0">{tile.headerRight ?? arrow}</span>
          </div>
        ) : (
          <div className="flex shrink-0 items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="kicker text-[11px]">{tile.kicker}</div>
              <h3 className="display truncate text-[18px] font-black leading-tight">{tile.title}</h3>
              <div className="mt-0.5 truncate text-[13px] text-ink-muted">{tile.subtitle}</div>
            </div>
            {arrow}
          </div>
        )
      )}
      <div className={`${compact ? 'mt-2' : 'mt-2.5'} min-h-0 flex-1 overflow-hidden`}>{tile.body}</div>
      {tile.footer ?? (tile.cta && (
        <div className={`flex shrink-0 items-center gap-2 font-bold text-accent/80 ${compact ? 'mt-1 text-[10.5px]' : 'mt-2 text-[13px]'}`}>
          <span className={`rounded-full bg-accent ${compact ? 'h-1 w-1' : 'h-1.5 w-1.5'}`} />
          {tile.cta}
        </div>
      ))}
    </button>
  );
}

function buildMacroTiles(save: Save, onOpen: (macroId: string) => void): MacroTile[] {
  const player = controlled(save);
  const playerClub = player ? save.football!.clubs.find(c => c.players.some(p => p.id === player.id)) : undefined;
  const club = myClub(save) ?? playerClub;
  const league = save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(club?.id ?? ''));
  const st = league?.standings?.find(s => s.clubId === club?.id);
  const next = nextFixtureDate(save);
  const nextMatch = next
    ? save.football!.competitions.flatMap(c => c.schedule).find(m => m.date === next && (m.homeId === club?.id || m.awayId === club?.id))
    : undefined;
  const opp = nextMatch ? save.football!.clubs.find(c => c.id === (nextMatch.homeId === club?.id ? nextMatch.awayId : nextMatch.homeId)) : undefined;
  const isHome = nextMatch?.homeId === club?.id;
  const compName = nextMatch
    ? (save.football!.competitions.find(c => c.id === nextMatch.competition)?.name ?? league?.name ?? '—')
    : league?.name ?? '—';
  const win = getTransferWindow(save);
  const offers = getOffers(save);
  const listings = getListings(save).length;
  const cups = getCupRuns(save);
  const activeCups = cups.filter(c => c.status === 'active');
  const power = computePowerRankings(save).find(e => e.clubId === club?.id);
  const fans = getFanState(save);
  const sentimentPct = Math.round(fans.sentiment);
  const press = getPendingPress(save);
  const pre = buildPrematchReport(save);
  const riv = opp ? getRivalries(save).find(r => r.targetId === opp.id) : undefined;
  const rivLabel = riv
    ? (riv.intensity >= 80 ? 'Molto Alta' : riv.intensity >= 60 ? 'Alta' : riv.intensity >= 40 ? 'Media' : 'Bassa')
    : undefined;
  const starters = (club?.tactics.starting11 ?? [])
    .map(id => club?.players.find(p => p.id === id)).filter((p): p is FootPlayer => !!p);
  const bench = (club?.tactics.bench ?? [])
    .map(id => club?.players.find(p => p.id === id)).filter((p): p is FootPlayer => !!p);
  const injuredCount = (club?.players ?? []).filter(p => p.injured.some(i => !i.recovered)).length;
  const suspendedCount = (club?.players ?? []).filter(p => p.suspended > 0).length;
  const avgAge = club?.players.length
    ? (club.players.reduce((s, p) => s + ageAt(p.birthDate, save.world.date), 0) / club.players.length).toFixed(1)
    : '—';
  const totalWages = club?.players.reduce((s, p) => s + p.wage, 0) ?? 0;
  const capPct = club?.wageBudget ? Math.round((totalWages / club.wageBudget) * 100) : 0;
  const conf = Math.round(Number(save.flags.boardConfidence ?? 65) * 10) / 10;
  const confTrend = conf >= 78 ? 'In crescita' : conf <= 50 ? 'In calo' : 'Stabile';
  const media = club?.reputation ?? 60;
  const mediaLabel = media >= 85 ? 'Alta' : media >= 70 ? 'Media' : 'Bassa';
  const condition = player
    ? Math.round(100 - player.fatigue)
    : starters.length
      ? Math.round(100 - starters.reduce((s, p) => s + p.fatigue, 0) / starters.length)
      : 100;
  const daysTo = next != null ? diffDays(save.world.date, next) : null;
  const wx = nextMatch
    ? (getFixtureWeather(save, nextMatch.id) ?? rollMatchWeather(new Rng(`${save.id}:wx:${nextMatch.id}`), Number(save.world.date.slice(5, 7))))
    : null;
  const tempC = nextMatch ? 14 + Math.round((hashStr(nextMatch.id + ':t') % 13) * 10) / 10 : 0;
  const roundLabel = pre?.round ?? nextMatch?.round ?? '—';
  const formLine = pre && pre.myForm.length ? pre.myForm.slice(-5).join(' - ') : 'nessuna gara giocata';
  const f = pre ? forecast(pre.predicted.home, pre.predicted.away) : null;
  const need = weakestGroup(starters);
  const mv = marketValue(need.avg);
  const estLow = Math.round((mv * 0.8) / 5) * 5;
  const estHigh = Math.round((mv * 1.25) / 5) * 5;
  const untouchables = (club?.players ?? []).filter(p => p.overall >= 84).length;
  const topNews = save.news[0];
  const topNews2 = save.news[1];
  const confTime = 12 + (hashStr(save.id) % 5);
  const clubYear = yearOf(save.world.date);
  const closeDate = win.phase === 'winter' ? `${clubYear + 1}-01-31` : `${clubYear}-08-31`;
  const daysLeft = win.open ? diffDays(save.world.date, closeDate) : null;
  const standings = league ? currentStandings(save, league.id) : [];
  const top3 = standings.slice(0, 3);
  const bestAttack = standings.reduce((b, r) => (!b || r.gf > b.gf) ? r : b, standings[0]);
  const bestAttackClub = bestAttack ? save.football!.clubs.find(c => c.id === bestAttack.clubId) : undefined;
  const topScorer = league
    ? league.clubs.flatMap(cid => save.football!.clubs.find(c => c.id === cid)?.players ?? [])
        .reduce((b, p) => (!b || p.seasonStats.goals > b.seasonStats.goals) ? p : b, undefined as FootPlayer | undefined)
    : undefined;

  return [
    {
      id: 'dashboard', span: '2x2',
      kicker: 'Dashboard',
      title: player ? `${player.firstName} ${player.lastName}` : club?.name ?? 'Senza club',
      subtitle: player ? `${player.position} · ${league?.name ?? ''}` : `${league?.name ?? 'Campionato'} · Stagione ${save.world.season}`,
      header: (
        <div className="flex shrink-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar kind={player ? 'person' : 'club'} seed={player?.id ?? club?.id ?? 'club'} label={player ? `${player.firstName[0]}${player.lastName[0]}` : club?.shortName ?? '—'} size={50} ring={club?.color} src={club?.logo_url} />
            <div className="min-w-0">
              <div className="kicker text-[11px]">Dashboard</div>
              <h3 className="display truncate text-[22px] font-black leading-tight">{player ? `${player.firstName} ${player.lastName}` : club?.name}</h3>
              <div className="truncate text-[13px] font-semibold text-ink-muted">
                {player ? `${player.position} · ${league?.name ?? ''}` : `${club?.shortName} · ${league?.name ?? ''} · Stagione ${save.world.season}`}
                <span className="text-ink-dim"> · Condizione fisica {condition}%{daysTo != null ? ` · prossimo impegno tra ${daysTo} ${daysTo === 1 ? 'giorno' : 'giorni'}` : ' · nessun impegno in programma'}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Pill label="Morale" value={player ? `${Math.round(player.morale)}%` : `Rosa ${moraleAvg(club)}%`} tone={moraleTone(player ? player.morale : moraleAvg(club))} />
            <Pill label={player ? 'Forma' : 'Board'} value={player ? `${player.form > 0 ? '+' : ''}${player.form.toFixed(1)}` : `${conf}%`} tone={player ? formTone(player.form) : conf > 60 ? '#34d399' : '#fbbf24'} />
            <Pill label="Decisioni" value={`${save.decisions.length}`} tone="#fb923c" />
          </div>
        </div>
      ),
      cta: 'Apri la dashboard',
      body: (
        <div className="flex h-full flex-col gap-2.5">
          <div className={`grid min-h-0 flex-1 grid-cols-4 gap-2 ${nextMatch ? '' : 'content-center'}`}>
            {player ? (
              <>
                <StatBox big label="OVR" value={`${player.overall}`} />
                <StatBox big label="Gol" value={`${player.advanced.goals}`} />
                <StatBox big label="Pres" value={`${player.advanced.appearances}`} />
                <StatBox big label="VdM" value={formatMoney(player.value)} />
              </>
            ) : (
              <>
                <StatBox big label="Punti" value={`${st?.pts ?? 0}`} />
                <StatBox big label="GF-GS" value={`${st?.gf ?? 0}-${st?.ga ?? 0}`} />
                <StatBox big label="Board" value={`${conf}%`} />
                <StatBox big label="Pos" value={league && st ? `#${league.standings.indexOf(st) + 1}` : '—'} />
              </>
            )}
          </div>
          {nextMatch && opp && (
            <div className="shrink-0 rounded-xl border border-line bg-bg-elevated px-5 py-7">
              <div className="flex items-center gap-4">
                <div className="shrink-0 border-r border-line pr-4 text-right">
                  <div className="text-[13px] font-black uppercase tracking-wider text-accent">{isHome ? 'Casa' : 'Trasferta'}</div>
                  <div className="text-[21px] font-black tabular-nums leading-tight">{weekday(next!)} {dateLabel(next!)}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[22px] font-black leading-snug">
                    {isHome ? 'GARA CASALINGA' : 'GARA IN TRASFERTA'} · vs {opp.name}
                  </div>
                  <div className="truncate text-[15px] text-ink-muted">
                    {compName} · {roundLabel} · Meteo: {wx ? wx.label : '—'} ({tempC}°C) · xG stimato: {pre?.predicted.home ?? '—'} - {pre?.predicted.away ?? '—'}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={e => { e.stopPropagation(); onOpen('play'); }}
                    className="btn-primary shrink-0 cursor-pointer px-6 py-3 text-[16px]"
                  >▶ Match Day</span>
                  {rivLabel && <span className="text-[12px] font-bold text-ink-dim">Rivalità: {rivLabel}</span>}
                </div>
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'team', span: '1x2',
      kicker: 'Squadra',
      title: player ? 'Carriera' : 'Rosa & tattiche',
      subtitle: player ? 'Profilo, numeri e contratto' : `${club?.tactics.formation ?? '—'} · ${injuredCount} infortunati`,
      cta: player ? 'Apri carriera' : 'Apri rosa',
      body: (
        <div className="flex h-full flex-col gap-2">
          <div className="grid h-[122px] grid-cols-3 gap-1.5">
            <StatBox label="Titolari" value={`${starters.length}`} />
            <StatBox label="Riserve" value={`${bench.length}`} />
            <StatBox label="Età media" value={`${avgAge}`} />
          </div>
          <div className="flex flex-1 flex-col justify-center space-y-1 rounded-lg border border-line bg-bg-elevated px-3 py-1.5 text-[30px]">
            {player ? (
              <>
                <DetailRow label="Stipendio" value={`${formatMoney(player.wage / 52)}/sett`} />
                <DetailRow label="Scadenza" value={`${player.contractUntil}`} />
                <DetailRow label="Valore" value={formatMoney(player.value)} />
                <DetailRow label="Squalifiche" value={player.suspended > 0 ? `${player.suspended} giornate` : 'Nessuna'} />
              </>
            ) : (
              <>
                <DetailRow label="Infermeria" value={injuredCount ? `${injuredCount} infortunati` : 'Tutti disponibili'} />
                <DetailRow label="Squalificati" value={suspendedCount ? `${suspendedCount} giocatori` : 'Nessuno'} />
                <DetailRow label="Stipendi" value={`${formatMoney(totalWages / 52)}/sett`} />
                <DetailRow label="Massa salariale" value={`${capPct}% del tetto`} />
              </>
            )}
          </div>
          <div className="grid h-[100px] grid-cols-2 gap-1.5">
            <div className="flex items-center justify-between gap-0.5 rounded-lg border border-line bg-bg-elevated px-3 py-1.5 text-[17px]">
              <span className="text-ink-muted">Board</span>
              <span className="truncate font-black tabular-nums" style={{ color: conf > 60 ? '#34d399' : '#fbbf24' }}>{conf}% · {confTrend}</span>
            </div>
            <div className="flex items-center justify-between gap-0.5 rounded-lg border border-line bg-bg-elevated px-3 py-1.5 text-[17px]">
              <span className="text-ink-muted">Tifosi</span>
              <span className="truncate font-black tabular-nums" style={{ color: fans.sentiment > 60 ? '#34d399' : '#fbbf24' }}>{sentimentPct}% {fanMoodLabel(fans.sentiment)}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'play', span: '1x1',
      kicker: 'Partita',
      title: 'Match Day',
      subtitle: next ? `Prossimo: ${dateLabel(next)}` : 'Nessuna in programma',
      cta: 'Vai al campo',
      body: opp ? (
        <div className="flex h-full flex-col justify-center gap-1.5 text-[20px]">
          <div className="flex items-center gap-2">
            <Badge tone={isHome ? 'ok' : 'warn'}>{isHome ? 'IN CASA' : 'IN TRASFERTA'}</Badge>
            <span className="truncate font-black text-[22px]">{opp.name}</span>
          </div>
          <div className="truncate font-semibold text-ink-dim">Ultimi 5: {formLine}</div>
          <div className="truncate text-ink-muted">
            Avversario: {opp.tactics.formation} {styleLabel[opp.tactics.style]}{pre?.keyThreats[0] ? ` · Pericolo: ${pre.keyThreats[0].name} (${pre.keyThreats[0].position})` : ''}
          </div>
          <div className="truncate text-ink-muted">
            {f ? `Pronostico IA: Casa ${f.hw}% · Par ${f.dw}% · Ospiti ${f.aw}%` : 'Pronostico in attesa'}
          </div>
        </div>
      ) : (
        <div className="flex h-full items-center text-sm text-ink-muted">La stagione non è ancora iniziata.</div>
      ),
    },
    {
      id: 'develop', span: '1x1',
      kicker: 'Mercato',
      title: 'Sessione ' + (win.open ? 'aperta' : 'chiusa'),
      subtitle: win.daysHint,
      cta: 'Vai al mercato',
      body: (
<div className="flex h-full flex-col justify-center gap-1.5 text-[20px]">
          <div className="flex items-center justify-between gap-2">
            <Badge tone={win.open ? 'ok' : 'warn'}>{win.open ? 'APERTO' : 'CHIUSO'}</Badge>
            <span className="font-black tabular-nums text-[22px]">{win.phase === 'winter' ? 'Sessione Invernale' : 'Sessione Estiva'}</span>
          </div>
          <div className="truncate font-semibold text-ink-dim">
            {daysLeft != null ? `Chiude ${win.phase === 'winter' ? '31 Gen' : '31 Ago'} · mancano ${daysLeft} giorni` : 'Prossima sessione: estate'}
          </div>
          <div className="truncate text-ink-muted">Obiettivo: {need.label} ({formatMoney(estLow * 1e6)} - {formatMoney(estHigh * 1e6)})</div>
          <div className="truncate text-ink-muted">Incedibili: {untouchables} · Liste trasferimenti: {listings} · Offerte: {offers.length}</div>
        </div>
      ),
    },
    {
      id: 'compete', span: '2x1',
      kicker: 'Campionato',
      title: league?.name ?? 'Classifiche',
      subtitle: `${activeCups.length} copp${activeCups.length === 1 ? 'a' : 'e'} attive${power ? ` · Power #${power.rank}` : ''}`,
      headerRight: power ? (
        <span className="rounded-full border border-line bg-bg-elevated px-2 py-0.5 text-[20px] font-black text-accent">POWER #{power.rank}</span>
      ) : arrow,
      cta: 'Vedi classifica',
      body: (
        <div className="flex h-full flex-col justify-center gap-1">
          <div className="min-h-0 flex-1">
            {top3.length ? top3.map((r, i) => {
              const c = save.football!.clubs.find(x => x.id === r.clubId);
              const mine = r.clubId === club?.id;
              return (
                <div
                  key={r.clubId}
                  className={`grid grid-cols-[20px_1fr_24px_20px_20px_20px_28px_32px] gap-1 rounded py-0 text-[20px] leading-[20px] ${i < 4 ? 'bg-ok/5' : ''} ${mine ? 'bg-accent/10 font-black text-accent' : ''}`}
                >
                  <span className="tabular-nums">{i + 1}</span>
                  <span className="truncate">{c?.shortName ?? c?.name ?? '—'}</span>
                  <span className="text-right tabular-nums">{r.played}</span>
                  <span className="text-right tabular-nums">{r.won}</span>
                  <span className="text-right tabular-nums">{r.drawn}</span>
                  <span className="text-right tabular-nums">{r.lost}</span>
                  <span className="text-right tabular-nums">{r.gf - r.ga}</span>
                  <span className="text-right font-black tabular-nums">{r.pts}</span>
                </div>
              );
            }) : <div className="py-1 text-sm text-ink-muted">Nessuna classifica.</div>}
          </div>
          <div className="truncate border-t border-line pt-0 text-[20px] font-semibold text-ink-dim">
            Miglior attacco: {bestAttackClub?.shortName ?? '—'} ({bestAttack?.gf ?? 0} GF) · Top scorer: {topScorer ? `${topScorer.lastName} (${topScorer.seasonStats.goals}G)` : '—'} · Prossimo turno: {roundLabel}
          </div>
        </div>
      ),
    },
    {
      id: 'world', span: '2x1',
      kicker: 'Mondo',
      title: 'Notizie & stampa',
      subtitle: `${sentimentPct}% sentiment · ${fanMoodLabel(fans.sentiment)}`,
      header: (
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="kicker text-[10px]">Mondo</span>
              <h3 className="display truncate text-[15px] font-black leading-tight">Notizie & stampa</h3>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="rounded-full border border-line bg-bg-elevated px-2 py-0.5 text-[20px] font-bold text-ink"><span className="text-ink-dim">Tifosi</span> {sentimentPct}% {fanMoodLabel(fans.sentiment)}</span>
            <span className="rounded-full border border-line bg-bg-elevated px-2 py-0.5 text-[20px] font-bold text-ink"><span className="text-ink-dim">Media</span> {mediaLabel}</span>
          </div>
        </div>
      ),
      cta: 'Esplora il mondo',
      body: (
        <div className="flex h-full min-h-0 gap-3">
          <div className="flex min-w-0 flex-[4] flex-col justify-center gap-1.5 overflow-hidden">
            {topNews ? (
              <>
                <div className="rounded-lg border border-line bg-bg-elevated px-2.5 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <Badge tone={newsCategoryTone(topNews.category)}>{NEWS_CATEGORY_LABEL[topNews.category] ?? topNews.category.toUpperCase()}</Badge>
                    <span className="truncate text-[20px] text-ink-dim">Fonte: {OUTLETS[topNews.category] ?? 'Ufficio Stampa'} · {hoursAgo(topNews.date, save.world.date)} ore fa</span>
                  </div>
                  <div className="mt-0.5 truncate text-[20px] font-black">{topNews.headline}</div>
                </div>
                {topNews2 && (
                  <div className="flex items-center gap-1.5 px-1">
                    <Badge tone={newsCategoryTone(topNews2.category)}>{NEWS_CATEGORY_LABEL[topNews2.category] ?? topNews2.category.toUpperCase()}</Badge>
                    <div className="truncate text-[20px] font-semibold text-ink-muted">{topNews2.headline}</div>
                    <span className="shrink-0 text-[20px] text-ink-dim">· {hoursAgo(topNews2.date, save.world.date)}h</span>
                  </div>
                )}
              </>
            ) : <div className="text-sm text-ink-muted">Nessuna notizia.</div>}
          </div>
          <div className="flex w-[22%] shrink-0 flex-col justify-center gap-1 border-l border-line pl-3 text-[20px]">
            <div className="text-[20px] font-bold uppercase tracking-wider text-ink-dim">Stampa</div>
            <div className="font-black text-[20px]">{press ? 'Conferenza in attesa' : 'Nessuna conferenza'}</div>
            {press && <div className="text-ink-muted">(Ore {confTime}:00)</div>}
          </div>
        </div>
      ),
    },
  ];
}

function myClub(save: Save): FootClub | undefined {
  return save.football!.clubs.find(c => c.id === save.clubId);
}

function controlled(save: Save): FootPlayer | undefined {
  if (!save.football || !save.controlledAthleteId) return undefined;
  return save.football.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)
    ?? save.football.freeAgents.find(p => p.id === save.controlledAthleteId);
}

function moraleAvg(club?: FootClub): number {
  if (!club || !club.players.length) return 0;
  return Math.round(club.players.reduce((s, p) => s + p.morale, 0) / club.players.length);
}

function moraleTone(v: number): string {
  if (v >= 75) return '#34d399';
  if (v >= 55) return '#fbbf24';
  return '#f87171';
}

function formTone(v: number): string {
  if (v >= 1) return '#34d399';
  if (v >= 0) return '#fbbf24';
  return '#f87171';
}

function Pill({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg-elevated px-3 py-1.5 text-[12px] font-bold">
      <span className="text-ink-dim">{label}</span>
      <span className="tabular-nums" style={{ color: tone }}>{value}</span>
    </span>
  );
}

function StatBox({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-xl border border-line bg-bg-elevated text-center ${big ? 'h-full px-2 py-3' : 'px-2 py-2'}`}>
      <div className={`font-bold uppercase tracking-wider text-ink-dim ${big ? 'text-[11px]' : 'text-[12px]'}`}>{label}</div>
      <div className={`font-black tabular-nums leading-tight ${big ? 'text-4xl' : 'text-2xl'}`}>{value}</div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-ink-muted">{label}</span>
      <span className="truncate font-black tabular-nums">{value}</span>
    </div>
  );
}

const styleLabel: Record<FootTacticStyle, string> = {
  possession: 'Possesso palla',
  pressing: 'Pressing alto',
  counter: 'Contropiede',
  defensive: 'Blocco basso',
  balanced: 'Equilibrato',
  attacking: 'Attacco totale',
};

const OUTLETS: Record<string, string> = {
  result: 'La Gazzetta dello Sport',
  transfer_in: 'Corriere dello Sport',
  transfer_out: 'Corriere dello Sport',
  contract: 'Tuttosport',
  injury: 'Sky Sport 24',
  medical: 'Sky Sport 24',
  scouting: 'TuttoMercatoWeb',
  market: 'Calciomercato.com',
  wages: 'Il Sole 24 Ore',
  prize: 'Il Corriere',
  facilities: 'Forbes',
  title: 'La Gazzetta dello Sport',
  cup: 'La Gazzetta dello Sport',
  rivalry: 'The Athletic',
  press: 'Tuttosport',
  fans: 'Corriere dello Sport',
  board: 'La Repubblica',
  season: 'L’Équipe',
  info: 'Ufficio Stampa',
  career: 'Il Tempo',
  youth: 'Calciomercato.com',
};

function hoursAgo(date: string, now: string): number {
  const ms = new Date(now + 'T00:00:00Z').getTime() - new Date(date + 'T00:00:00Z').getTime();
  return Math.max(1, Math.round(ms / 3600000));
}

function forecast(h: number, a: number): { hw: number; dw: number; aw: number } {
  let hw = 0, dw = 0, aw = 0;
  for (let x = 0; x <= 8; x++) {
    for (let y = 0; y <= 8; y++) {
      const p = Math.exp(-h) * Math.pow(h, x) / fact(x) * Math.exp(-a) * Math.pow(a, y) / fact(y);
      if (x > y) hw += p;
      else if (x < y) aw += p;
      else dw += p;
    }
  }
  return { hw: Math.round(hw * 100), dw: Math.round(dw * 100), aw: Math.round(aw * 100) };
}

function fact(n: number): number {
  return n <= 1 ? 1 : n * fact(n - 1);
}

const NEED: Record<string, string> = {
  GK: 'Portiere titolare',
  DF: 'Difensore centrale',
  MF: 'Centrocampista titolare',
  FW: 'Attaccante titolare',
};

function weakestGroup(starters: FootPlayer[]): { label: string; avg: number } {
  const groups: Record<'GK' | 'DF' | 'MF' | 'FW', FootPlayer[]> = { GK: [], DF: [], MF: [], FW: [] };
  for (const p of starters) {
    const g: 'GK' | 'DF' | 'MF' | 'FW' = p.position === 'GK' ? 'GK'
      : ['RB', 'CB', 'LB', 'LWB', 'RWB'].includes(p.position) ? 'DF'
      : ['CDM', 'CM', 'CAM', 'LM', 'RM', 'RW', 'LW'].includes(p.position) ? 'MF' : 'FW';
    groups[g].push(p);
  }
  let worst: { g: 'GK' | 'DF' | 'MF' | 'FW'; avg: number } | null = null;
  for (const g of Object.keys(groups) as Array<'GK' | 'DF' | 'MF' | 'FW'>) {
    if (!groups[g].length) continue;
    const avg = groups[g].reduce((s, p) => s + p.overall, 0) / groups[g].length;
    if (!worst || avg < worst.avg) worst = { g, avg };
  }
  return worst ? { label: NEED[worst.g], avg: worst.avg } : { label: 'Rinforzo generale', avg: 70 };
}

function marketValue(ovr: number): number {
  return Math.pow(ovr / 10, 4.5) * 3;
}