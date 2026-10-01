import { type ReactNode } from 'react';
import type { Save, FootMatchResult } from '@/types';
import { Card } from '@/components/ui/Card';
import { Badge, Avatar } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { dateLabel, weekday } from '@/lib/util/date';
import { nextFixtureDate } from '@/engine/football/calendar';
import { nextRaceDate, championshipDriverStandings, championshipConstructorStandings } from '@/engine/f1/calendar';
import { nextTournamentDate, currentOrNextTournament } from '@/engine/tennis/tournament';
import { bestSurface } from '@/engine/tennis/surfaceForm';
import { controlledTennisPlayer } from '@/engine/tennis/qualifying';

/** Dashboard di stato: identità + prossimo impegno + numeri chiave + ultime. No scroll. */
export function GameHub({ save, setTab }: {
  save: Save;
  setTab: (id: string) => void;
}) {
  const hero = buildHero(save);
  const stats = buildStats(save);
  const nextE = nextEvent(save);
  const status = statusList(save);
  const form = sportForm(save);
  const topList = sportTop(save);

  return (
    <div className="flex flex-col gap-4 min-h-0 h-full">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-line p-6" style={{ background: `linear-gradient(120deg, rgb(var(--acc)/0.16), transparent 45%), #0a0d14` }}>
        <div className="flex flex-wrap items-center gap-6">
          <Avatar kind={save.sport === 'football' ? 'club' : save.sport === 'f1' ? 'team' : 'person'} seed={hero.seed} label={hero.initials} size={96} ring={hero.color} src={hero.src} />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold uppercase tracking-[0.16em] text-ink-dim">{hero.kicker}</div>
            <h1 className="display text-5xl font-black text-slate-50 truncate leading-tight">{hero.title}</h1>
            <div className="text-lg text-slate-300 mt-1 truncate">{hero.sub}</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            {stats.map(s => (
              <div key={s.label} className="rounded-xl border border-white/5 bg-black/30 px-4 py-3 text-center min-w-[96px]">
                <div className="text-[11px] uppercase tracking-wider text-ink-dim font-bold">{s.label}</div>
                <div className="display text-2xl font-black tabular-nums" style={{ color: s.color ?? '#fff' }}>{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Prossimo impegno */}
      {nextE && (
        <Card className="match-week">
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] text-ink-muted font-semibold uppercase tracking-wider">
                  <span className="h-2.5 w-2.5 rounded-full bg-accent animate-pulse" />
                  Prossimo impegno · {dateLabel(nextE.date)} · {weekday(nextE.date)}
                </div>
                <div className="text-2xl font-bold text-slate-100 mt-1">{nextE.label}</div>
              </div>
              <div className="flex gap-3">
                <Button variant="primary" className="px-6 py-3 text-[13px] font-black uppercase tracking-[0.14em] rounded-xl shadow-[0_10px_30px_-10px_rgb(var(--acc)/0.65)]" onClick={() => setTab(nextE.playTab)}>▶ {nextE.action}</Button>
                <Button variant="ghost" className="px-6 py-3 text-[13px] font-bold uppercase tracking-[0.14em] rounded-xl text-ink-muted hover:text-accent hover:border-accent/40" onClick={() => setTab('calendar')}>Calendario</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Zona centrale: stato | forma | top | ultime */}
      <div className="grid grid-cols-12 gap-4 flex-1 min-h-0 lg:grid-rows-[1fr]">
        <Card title="Stato" className="col-span-12 sm:col-span-6 lg:col-span-3 h-full" padded={false}>
          <ul className="divide-y divide-line-soft">
            {status.map(s => (
              <li key={s.label} className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-ink-muted">{s.label}</span>
                <Badge tone={s.tone ?? 'soft'}>{s.value}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        <Card title={form.title} className="col-span-12 sm:col-span-6 lg:col-span-3 h-full" padded={false}>
          <div className="px-4 py-3">
            <div className="flex gap-1.5 mb-3">
              {form.items.length === 0 && <span className="text-xs text-ink-muted">Nessun dato</span>}
              {form.items.map((f, i) => (
                <div key={i} title={f.tooltip} className="h-8 w-8 rounded-lg grid place-items-center text-[11px] font-black"
                  style={{ background: f.r === 'W' ? 'rgba(52,211,153,0.2)' : f.r === 'L' ? 'rgba(248,113,113,0.2)' : 'rgba(148,163,184,0.15)', color: f.r === 'W' ? '#34d399' : f.r === 'L' ? '#f87171' : '#94a3b8', border: '1px solid ' + (f.r === 'W' ? 'rgba(52,211,153,0.35)' : f.r === 'L' ? 'rgba(248,113,113,0.35)' : 'rgba(148,163,184,0.25)') }}>{f.r}</div>
              ))}
            </div>
            <div className="space-y-2">
              {form.rows.map(r => (
                <div key={r.label} className="flex items-center justify-between">
                  <span className="text-sm text-ink-muted">{r.label}</span>
                  <span className="text-sm font-bold tabular-nums">{r.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title={topList.title} className="col-span-12 sm:col-span-6 lg:col-span-3 h-full" padded={false}>
          <ul className="divide-y divide-line-soft">
            {topList.items.map((t, i) => (
              <li key={t.id} className="flex items-center gap-2.5 px-4 py-2">
                <span className="w-5 text-center text-xs font-black text-ink-dim">{i + 1}</span>
                <Avatar seed={t.id} label={t.short} size={24} />
                <span className="flex-1 min-w-0 truncate text-sm">{t.name}</span>
                <span className="text-sm font-black tabular-nums">{t.value}</span>
              </li>
            ))}
            {topList.items.length === 0 && <li className="px-4 py-3 text-xs text-ink-muted">—</li>}
          </ul>
        </Card>

        <Card title="Ultime" className="col-span-12 sm:col-span-6 lg:col-span-3 h-full" padded={false}>
          <ul className="divide-y divide-line-soft">
            {save.news.slice(0, 5).map(n => (
              <li key={n.id} className="px-4 py-2.5">
                <div className="text-[12px] text-slate-300 leading-snug line-clamp-2">{n.headline}</div>
                <div className="text-[9px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
              </li>
            ))}
            {save.news.length === 0 && <li className="px-4 py-3 text-xs text-ink-muted">Nessuna notizia.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function buildHero(save: Save): { seed: string; initials: string; color?: string; src?: string; kicker: string; title: string; sub: string } {
  if (save.sport === 'football') {
    const club = save.football?.clubs.find(c => c.id === save.clubId);
    const league = save.football?.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
    const pos = club && league ? (league.standings?.findIndex(s => s.clubId === club.id) ?? -1) + 1 : 0;
    return {
      seed: club?.id ?? 'club', initials: club?.shortName ?? '—', color: club?.color, src: club?.logo_url,
      kicker: 'Il tuo club', title: club?.name ?? 'Senza club', sub: `${league?.name ?? 'Campionato'}${pos > 0 ? ` · ${pos}°` : ''}`,
    };
  }
  if (save.sport === 'f1') {
    const team = save.f1?.teams.find(t => t.id === save.teamId);
    const driver = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    const isTP = save.mode === 'f1_team_principal';
    return {
      seed: isTP ? (team?.id ?? 'team') : (driver?.id ?? 'driver'),
      initials: isTP ? (team?.shortName ?? '—') : (driver ? `${driver.firstName[0]}${driver.lastName[0]}` : '—'),
      color: team?.color, src: team?.logo_url,
      kicker: isTP ? 'La tua scuderia' : 'Il tuo posto in griglia',
      title: isTP ? (team?.name ?? 'Scuderia') : (driver ? `${driver.firstName} ${driver.lastName}` : ''),
      sub: team ? (isTP ? `Budget ${team.budget}M · Auto OVR ${team.car?.performance ?? '—'}` : `Team: ${team.shortName} · Auto OVR ${team.car?.performance ?? '—'}`) : '',
    };
  }
  const p = controlledTennisPlayer(save);
  return {
    seed: p?.id ?? 'tennista', initials: p ? `${p.firstName[0]}${p.lastName[0]}` : '—', color: '#f2c14e',
    kicker: 'Il tuo tennista', title: p ? `${p.firstName} ${p.lastName}` : '—',
    sub: p ? `#${p.ranking} · ${p.nationalityName ?? p.nationality} · ${bestSurface(p) === 'clay' ? 'Terra' : bestSurface(p) === 'grass' ? 'Erba' : 'Cemento'}` : '',
  };
}

function buildStats(save: Save): { label: string; value: string; color?: string }[] {
  if (save.sport === 'football') {
    const league = save.football?.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
    const st = league?.standings?.find(s => s.clubId === save.clubId);
    return [
      { label: 'Punti', value: `${st?.pts ?? 0}` },
      { label: 'GF-GS', value: `${st?.gf ?? 0}-${st?.ga ?? 0}` },
      { label: 'Board', value: `${save.flags.boardConfidence ?? 65}%`, color: Number(save.flags.boardConfidence ?? 65) > 70 ? '#34d399' : Number(save.flags.boardConfidence ?? 65) < 35 ? '#f87171' : undefined },
      { label: 'Morale', value: `${avgM(clubPlayers(save))}%` },
    ];
  }
  if (save.sport === 'f1') {
    const driver = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    const isTP = save.mode === 'f1_team_principal';
    if (!isTP) {
      const pos = driver ? championshipDriverStandings(save).findIndex(d => d.driver.id === driver.id) + 1 : 0;
      return [
        { label: 'Classifica', value: pos > 0 ? `#${pos}` : '—' },
        { label: 'Punti', value: `${driver?.seasonStats.points ?? 0}` },
        { label: 'Vittorie', value: `${driver?.seasonStats.wins ?? 0}` },
        { label: 'Podi', value: `${(driver?.seasonStats.podiums ?? 0)}` },
      ];
    }
    const team = save.f1?.teams.find(t => t.id === save.teamId);
    return [
      { label: 'Costrutt.', value: `${championshipConstructorStandings(save).findIndex(c => c.team.id === team?.id) + 1 || '—'}` },
      { label: 'Punti team', value: `${championshipConstructorStandings(save).find(c => c.team.id === team?.id)?.points ?? 0}` },
      { label: 'Budget', value: `${team?.budget ?? 0}M` },
      { label: 'Morale', value: `${team?.morale ?? '—'}%` },
    ];
  }
  const p = controlledTennisPlayer(save);
  return [
    { label: 'Ranking', value: p ? `#${p.ranking}` : '—' },
    { label: 'Punti', value: `${p?.rankingPoints ?? 0}` },
    { label: 'Titoli', value: `${p?.titles ?? 0}` },
    { label: 'Forma', value: (p?.form ?? 0) > 0 ? `+${p?.form ?? 0}` : `${p?.form ?? 0}` },
  ];
}

function nextEvent(save: Save): { date: string; label: string; action: string; playTab: string } | null {
  if (save.sport === 'football') {
    const d = nextFixtureDate(save);
    if (d) {
      const m = save.football!.competitions.flatMap(c => c.schedule).find(x => x.date === d && (x.homeId === save.clubId || x.awayId === save.clubId));
      const opp = m ? save.football!.clubs.find(c => c.id === (m.homeId === save.clubId ? m.awayId : m.homeId))?.name : null;
      const home = m?.homeId === save.clubId;
      return { date: d, label: `${home ? 'Casa' : 'Trasferta'} · vs ${opp ?? '—'}`, action: 'Match Day', playTab: 'matchday' };
    }
  }
  if (save.sport === 'f1') {
    const d = nextRaceDate(save);
    if (d) {
      const cal = save.f1?.calendar.find(c => c.date === d);
      const gp = cal ? save.f1!.circuits.find(c => c.id === cal.circuitId) : null;
      return { date: d, label: `GP · ${(gp as any)?.name ?? 'Prossimo GP'}`, action: 'Race Weekend', playTab: 'raceday' };
    }
  }
  if (save.sport === 'tennis') {
    const d = nextTournamentDate(save);
    const t = d ? save.tennis?.tournaments.find(x => x.id === currentOrNextTournament(save)?.id) : null;
    return { date: d ?? save.world.date, label: `Torneo · ${t ? t.name : 'Prossimo torneo'}`, action: 'Torneo', playTab: 'schedule' };
  }
  return null;
}

function statusList(save: Save): { label: string; value: string; tone?: 'ok' | 'warn' | 'bad' | 'brand' }[] {
  const base: { label: string; value: string; tone?: 'ok' | 'warn' | 'bad' | 'brand' }[] = [
    { label: 'Decisioni', value: `${save.decisions.length}`, tone: save.decisions.length > 0 ? 'warn' : 'ok' },
  ];
  if (save.sport === 'football') {
    const club = save.football?.clubs.find(c => c.id === save.clubId);
    const fat = club ? Math.round(club.players.reduce((s, p) => s + p.fatigue, 0) / Math.max(1, club.players.length)) : 0;
    return [
      ...base,
      { label: 'Fatica', value: `${fat}%`, tone: fat > 60 ? 'warn' : 'ok' },
      { label: 'Infortunati', value: `${club?.players.filter(p => p.injured.some(i => !i.recovered)).length ?? 0}` },
      { label: 'In rosa', value: `${club?.players.length ?? 0}` },
    ];
  }
  if (save.sport === 'f1') {
    const driver = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    return [
      ...base,
      { label: 'Morale', value: `${driver?.morale ?? save.f1?.teams.find(t => t.id === save.teamId)?.morale ?? '—'}%` },
      { label: 'Gare', value: `${driver?.seasonStats.races ?? 0}` },
    ];
  }
  const p = controlledTennisPlayer(save);
  return [
    ...base,
    { label: 'Fatica', value: `${Math.round(p?.fatigue ?? 0)}%`, tone: (p?.fatigue ?? 0) > 60 ? 'warn' : 'ok' },
    { label: 'Forma', value: (p?.form ?? 0) > 0 ? `+${p?.form ?? 0}` : `${p?.form ?? 0}` },
    { label: 'Titoli', value: `${p?.titles ?? 0}` },
  ];
}

function sportForm(save: Save): { title: string; items: { r: 'W' | 'L' | 'D'; tooltip: string }[]; rows: { label: string; value: string }[] } {
  if (save.sport !== 'football') return { title: save.sport === 'f1' ? 'Ultimi GP' : 'Forma', items: [], rows: [] };
  const club = save.football!.clubs.find(c => c.id === save.clubId);
  const recent = save.football!.competitions.flatMap(c => c.schedule)
    .filter((m): m is FootMatchResult => m.played && (m.homeId === club?.id || m.awayId === club?.id)).slice(-6);
  const items = recent.map(m => {
    const mine = m.homeId === club?.id ? m.homeGoals! : m.awayGoals!;
    const theirs = m.homeId === club?.id ? m.awayGoals! : m.homeGoals!;
    const r = mine > theirs ? 'W' as const : mine < theirs ? 'L' as const : 'D' as const;
    return { r, tooltip: `${mine}-${theirs}` };
  });
  const W = items.filter(i => i.r === 'W').length, L = items.filter(i => i.r === 'L').length, D = items.filter(i => i.r === 'D').length;
  return { title: 'Ultime partite', items, rows: [{ label: 'V', value: `${W}` }, { label: 'N', value: `${D}` }, { label: 'P', value: `${L}` }] };
}

function sportTop(save: Save): { title: string; items: { id: string; short: string; name: string; value: string }[] } {
  if (save.sport === 'football') {
    const club = save.football?.clubs.find(c => c.id === save.clubId);
    const items = (club?.players ?? []).slice().sort((a, b) => b.overall - a.overall).slice(0, 5)
      .map(p => ({ id: p.id, short: `${p.firstName[0]}${p.lastName[0]}`, name: `${p.firstName} ${p.lastName}`, value: `${p.overall}` }));
    return { title: 'Top rosa', items };
  }
  if (save.sport === 'f1') {
    const items = championshipDriverStandings(save).slice(0, 5)
      .map(d => ({ id: d.driver.id, short: d.driver.lastName.slice(0, 2), name: `${d.driver.firstName} ${d.driver.lastName}`, value: `${d.points}` }));
    return { title: 'Classifica piloti', items };
  }
  const p = controlledTennisPlayer(save);
  return {
    title: 'Race to Finals',
    items: [],
  };
}

function clubPlayers(save: Save): { morale: number }[] {
  const club = save.football?.clubs.find(c => c.id === save.clubId);
  return (club?.players ?? []).map(p => ({ morale: p.morale ?? 60 }));
}
function avgM(players: { morale: number }[]): number {
  if (!players.length) return 0;
  return Math.round(players.reduce((s, p) => s + p.morale, 0) / players.length);
}
