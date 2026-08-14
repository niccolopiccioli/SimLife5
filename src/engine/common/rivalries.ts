/**
 * Explicit rivalries: derby clubs, ranking battles, head-to-head streaks.
 */
import type { Save } from '@/types';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';
import { Rng } from '@/lib/util/rng';

export interface RivalryState {
  id: string;
  name: string;
  targetId: string;
  targetName: string;
  intensity: number; // 0..100
  wins: number;
  losses: number;
  draws: number;
  lastResult?: 'W' | 'D' | 'L';
  kind: 'derby' | 'ranking' | 'championship' | 'personal';
}

const FLAG_KEY = 'rivalries_json';

export function getRivalries(save: Save): RivalryState[] {
  try {
    const raw = save.flags[FLAG_KEY];
    if (typeof raw === 'string') return JSON.parse(raw) as RivalryState[];
  } catch { /* ignore */ }
  return [];
}

export function setRivalries(save: Save, list: RivalryState[]): void {
  save.flags[FLAG_KEY] = JSON.stringify(list);
}

/** Seed rivalries at career start or when empty. */
export function ensureRivalries(save: Save, rng: Rng): void {
  if (getRivalries(save).length > 0) return;
  const list: RivalryState[] = [];

  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      const rivalIds = club.rivals ?? [];
      for (const rid of rivalIds.slice(0, 3)) {
        const r = save.football.clubs.find(c => c.id === rid);
        if (!r) continue;
        list.push({
          id: `riv_${club.id}_${r.id}`,
          name: `Derby vs ${r.shortName}`,
          targetId: r.id,
          targetName: r.name,
          intensity: 70 + rng.int(0, 20),
          wins: 0, losses: 0, draws: 0,
          kind: 'derby',
        });
      }
      // League rival: nearest reputation club
      const leagueMates = save.football.clubs
        .filter(c => c.league === club.league && c.id !== club.id)
        .sort((a, b) => Math.abs(a.reputation - club.reputation) - Math.abs(b.reputation - club.reputation));
      const near = leagueMates[0];
      if (near && !list.some(x => x.targetId === near.id)) {
        list.push({
          id: `riv_${club.id}_${near.id}`,
          name: `Sfida vs ${near.shortName}`,
          targetId: near.id,
          targetName: near.name,
          intensity: 55,
          wins: 0, losses: 0, draws: 0,
          kind: 'championship',
        });
      }
    }
  }

  if (save.sport === 'f1' && save.f1 && save.controlledAthleteId) {
    const all = save.f1.teams.flatMap(t => t.drivers);
    const me = all.find(d => d.id === save.controlledAthleteId);
    if (me) {
      const rivals = all
        .filter(d => d.id !== me.id)
        .sort((a, b) => Math.abs(a.reputation - me.reputation) - Math.abs(b.reputation - me.reputation))
        .slice(0, 2);
      for (const r of rivals) {
        list.push({
          id: `riv_${me.id}_${r.id}`,
          name: `Duello vs ${r.lastName}`,
          targetId: r.id,
          targetName: `${r.firstName} ${r.lastName}`,
          intensity: 60 + rng.int(0, 25),
          wins: 0, losses: 0, draws: 0,
          kind: 'personal',
        });
      }
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const me = save.tennis.players.find(p => p.id === save.controlledAthleteId || p.id === save.coachCareerId);
    if (me) {
      const rivals = save.tennis.players
        .filter(p => p.id !== me.id)
        .sort((a, b) => Math.abs(a.ranking - me.ranking) - Math.abs(b.ranking - me.ranking))
        .slice(0, 3);
      for (const r of rivals) {
        list.push({
          id: `riv_${me.id}_${r.id}`,
          name: `Rivalità vs ${r.lastName}`,
          targetId: r.id,
          targetName: `${r.firstName} ${r.lastName}`,
          intensity: 50 + rng.int(0, 30),
          wins: 0, losses: 0, draws: 0,
          kind: r.ranking <= 10 && me.ranking <= 15 ? 'ranking' : 'personal',
        });
      }
    }
  }

  setRivalries(save, list);
}

/** Update rivalries from football match results on the controlled club. */
export function updateRivalriesFromFootball(save: Save): void {
  if (!save.football || !save.clubId) return;
  const list = getRivalries(save);
  if (!list.length) return;
  const recent = save.football.competitions
    .flatMap(c => c.schedule)
    .filter(m => m.played && (m.homeId === save.clubId || m.awayId === save.clubId))
    .slice(-8);

  for (const m of recent) {
    const oppId = m.homeId === save.clubId ? m.awayId : m.homeId;
    const riv = list.find(r => r.targetId === oppId);
    if (!riv) continue;
    const myGoals = m.homeId === save.clubId ? m.homeGoals : m.awayGoals;
    const theirGoals = m.homeId === save.clubId ? m.awayGoals : m.homeGoals;
    const result: 'W' | 'D' | 'L' = myGoals > theirGoals ? 'W' : myGoals < theirGoals ? 'L' : 'D';
    if (riv.lastResult === result && result !== 'D') continue; // already counted roughly
    if (result === 'W') { riv.wins++; riv.intensity = clamp(riv.intensity + 4, 0, 100); }
    else if (result === 'L') { riv.losses++; riv.intensity = clamp(riv.intensity + 6, 0, 100); }
    else { riv.draws++; }
    riv.lastResult = result;
  }
  setRivalries(save, list);
}

/** Morale boost/penalty before facing a rival. */
export function applyRivalryMorale(save: Save, opponentId: string): number {
  const riv = getRivalries(save).find(r => r.targetId === opponentId);
  if (!riv) return 0;
  return riv.intensity >= 70 ? 0.15 : riv.intensity >= 50 ? 0.08 : 0.03;
}

/** Refresh ranking-based rivalries each season. */
export function refreshSeasonRivalries(save: Save, rng: Rng): void {
  ensureRivalries(save, rng);
  const list = getRivalries(save);

  if (save.sport === 'f1' && save.f1) {
    const standings = save.f1.teams.flatMap(t => t.drivers)
      .sort((a, b) => b.seasonStats.points - a.seasonStats.points);
    const meIdx = standings.findIndex(d => d.id === save.controlledAthleteId);
    if (meIdx >= 0) {
      const neighbor = standings[meIdx === 0 ? 1 : meIdx - 1];
      if (neighbor && !list.some(r => r.targetId === neighbor.id)) {
        list.push({
          id: `riv_rank_${neighbor.id}`,
          name: `Battaglia ranking vs ${neighbor.lastName}`,
          targetId: neighbor.id,
          targetName: `${neighbor.firstName} ${neighbor.lastName}`,
          intensity: 75,
          wins: 0, losses: 0, draws: 0,
          kind: 'ranking',
        });
        emitNews(save, `Rivalità accesa con ${neighbor.lastName}`,
          'La lotta in classifica infiamma il paddock.', 'rivalry');
      }
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const me = save.tennis.players.find(p => p.id === save.controlledAthleteId);
    if (me && me.ranking <= 20) {
      const above = save.tennis.players.find(p => p.ranking === me.ranking - 1);
      if (above && !list.some(r => r.targetId === above.id)) {
        list.push({
          id: `riv_tn_${above.id}`,
          name: `Caccia al n.${above.ranking}`,
          targetId: above.id,
          targetName: `${above.firstName} ${above.lastName}`,
          intensity: 80,
          wins: 0, losses: 0, draws: 0,
          kind: 'ranking',
        });
        emitNews(save, `Nuova rivalità: ${above.lastName}`,
          'Un posto in classifica li separa.', 'rivalry');
      }
    }
  }

  setRivalries(save, list.slice(0, 8));
}
