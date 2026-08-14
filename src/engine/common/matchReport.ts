/**
 * Build human-readable match/race/tournament reports (highlight reels).
 */
import type { Save, FootMatchResult, F1RaceResult } from '@/types';

export interface HighlightLine {
  minute?: number;
  text: string;
  tone: 'goal' | 'card' | 'injury' | 'chance' | 'info' | 'podium' | 'dnf';
}

export interface MatchReport {
  title: string;
  subtitle: string;
  scoreline: string;
  resultTone: 'ok' | 'bad' | 'soft';
  highlights: HighlightLine[];
  ratings: { name: string; rating: number }[];
  stats: { label: string; home: string | number; away: string | number }[];
}

export function footballMatchReport(save: Save, m: FootMatchResult): MatchReport {
  const home = save.football!.clubs.find(c => c.id === m.homeId);
  const away = save.football!.clubs.find(c => c.id === m.awayId);
  const hName = home?.name ?? m.homeId;
  const aName = away?.name ?? m.awayId;
  const mine = save.clubId;
  let resultTone: 'ok' | 'bad' | 'soft' = 'soft';
  if (mine && (m.homeId === mine || m.awayId === mine)) {
    const myG = m.homeId === mine ? m.homeGoals : m.awayGoals;
    const thG = m.homeId === mine ? m.awayGoals : m.homeGoals;
    resultTone = myG > thG ? 'ok' : myG < thG ? 'bad' : 'soft';
  }

  const playerName = (id?: string) => {
    if (!id) return '?';
    const p = save.football!.clubs.flatMap(c => c.players).find(x => x.id === id);
    return p ? `${p.firstName[0]}. ${p.lastName}` : id.slice(0, 6);
  };

  const highlights: HighlightLine[] = m.events.slice(0, 24).map(e => {
    const who = playerName(e.playerId);
    const club = e.clubId === m.homeId ? home?.shortName : away?.shortName;
    if (e.type === 'goal') return { minute: e.minute, text: `GOL! ${who} (${club}) ${e.detail ?? ''}`.trim(), tone: 'goal' };
    if (e.type === 'assist') return { minute: e.minute, text: `Assist di ${who}`, tone: 'chance' };
    if (e.type === 'yellow') return { minute: e.minute, text: `Giallo per ${who}`, tone: 'card' };
    if (e.type === 'red') return { minute: e.minute, text: `Rosso! ${who} espulso`, tone: 'card' };
    if (e.type === 'injury') return { minute: e.minute, text: `Infortunio: ${who}`, tone: 'injury' };
    if (e.type === 'sub') return { minute: e.minute, text: `Sostituzione (${club}): ${e.detail ?? who}`, tone: 'info' };
    if (e.type === 'save') return { minute: e.minute, text: `Parata di ${who}`, tone: 'chance' };
    return { minute: e.minute, text: e.detail ?? e.type, tone: 'info' };
  });

  if (!highlights.length) {
    highlights.push({ text: m.homeGoals + m.awayGoals === 0 ? 'Partita chiusa, pochi spunti offensivi.' : 'Cronaca sintetica non disponibile.', tone: 'info' });
  }

  const allPlayers = [...(home?.players ?? []), ...(away?.players ?? [])];
  const ratings = Object.entries(m.ratings ?? {})
    .map(([id, rating]) => {
      const p = allPlayers.find(x => x.id === id);
      return { name: p ? `${p.lastName}` : id.slice(0, 5), rating };
    })
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8);

  return {
    title: `${hName} — ${aName}`,
    subtitle: `${m.competition} · ${m.round} · ${m.date}`,
    scoreline: `${m.homeGoals} - ${m.awayGoals}`,
    resultTone,
    highlights,
    ratings,
    stats: [
      { label: 'xG', home: m.homeXg.toFixed(2), away: m.awayXg.toFixed(2) },
      { label: 'Possesso %', home: m.possesionHome, away: 100 - m.possesionHome },
      { label: 'Tiri', home: m.shotsHome, away: m.shotsAway },
    ],
  };
}

export function f1RaceReport(save: Save, race: F1RaceResult): MatchReport {
  const circuit = save.f1!.circuits.find(c => c.id === race.circuitId);
  const driverName = (id: string) => {
    const d = save.f1!.teams.flatMap(t => t.drivers).find(x => x.id === id);
    return d ? `${d.firstName[0]}. ${d.lastName}` : id.slice(0, 6);
  };
  const winner = race.finishers.find(f => f.pos === 1);
  const highlights: HighlightLine[] = [];
  if (winner) highlights.push({ text: `Vince ${driverName(winner.driverId)} partendo dalla griglia ${winner.grid}`, tone: 'podium' });
  if (race.fastestLapDriverId) {
    highlights.push({ text: `Giro veloce: ${driverName(race.fastestLapDriverId)}`, tone: 'info' });
  }
  for (const f of race.finishers.filter(x => x.status === 'dnf').slice(0, 5)) {
    highlights.push({ text: `Ritiro: ${driverName(f.driverId)}${f.reason ? ` (${f.reason})` : ''}`, tone: 'dnf' });
  }
  for (const f of race.finishers.filter(x => x.pos <= 3 && x.status === 'finished')) {
    highlights.push({ text: `P${f.pos} ${driverName(f.driverId)} · ${f.points} pt · pit ${f.pitstops}`, tone: 'podium' });
  }
  const pole = race.quali?.find(q => q.gridPos === 1);
  if (pole) highlights.unshift({ text: `Pole: ${driverName(pole.driverId)} (${pole.bestLap.toFixed(3)}s)`, tone: 'info' });

  return {
    title: circuit?.name ?? `GP #${race.round}`,
    subtitle: `${race.date} · meteo ${race.weather}`,
    scoreline: winner ? driverName(winner.driverId) : '—',
    resultTone: 'ok',
    highlights,
    ratings: race.finishers.slice(0, 10).map(f => ({
      name: driverName(f.driverId),
      rating: f.points,
    })),
    stats: [
      { label: 'Giri', home: circuit?.laps ?? '—', away: '—' },
      { label: 'Finishers', home: race.finishers.filter(f => f.status === 'finished').length, away: race.finishers.filter(f => f.status === 'dnf').length },
    ],
  };
}

export function recentFootballReports(save: Save, limit = 8): { match: FootMatchResult; report: MatchReport }[] {
  if (!save.football) return [];
  const mine = save.clubId;
  const matches = save.football.competitions
    .flatMap(c => c.schedule)
    .filter(m => m.played && (!mine || m.homeId === mine || m.awayId === mine))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, limit);
  return matches.map(m => ({ match: m, report: footballMatchReport(save, m) }));
}
