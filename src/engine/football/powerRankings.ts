/**
 * Media power rankings for football clubs — form + squad quality + momentum.
 */
import type { Save, FootClub } from '@/types';
import { clamp } from '@/lib/util/math';

export interface PowerEntry {
  rank: number;
  prevRank?: number;
  clubId: string;
  name: string;
  shortName: string;
  score: number;
  formPts: number;
  squad: number;
  momentum: number;
  tier: number;
  trend: 'up' | 'down' | 'same';
}

function formPoints(clubId: string, save: Save): number {
  const recent = save.football!.competitions
    .flatMap(c => c.schedule)
    .filter(m => m.played && (m.homeId === clubId || m.awayId === clubId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  let pts = 0;
  recent.forEach((m, i) => {
    const mine = m.homeId === clubId ? m.homeGoals : m.awayGoals;
    const th = m.homeId === clubId ? m.awayGoals : m.homeGoals;
    const w = i < 3 ? 1.4 : 1;
    if (mine > th) pts += 3 * w;
    else if (mine === th) pts += 1 * w;
  });
  return pts;
}

function squadQuality(club: FootClub): number {
  const top = club.players.slice().sort((a, b) => b.overall - a.overall).slice(0, 14);
  if (!top.length) return 50;
  return top.reduce((s, p) => s + p.overall, 0) / top.length;
}

export function computePowerRankings(save: Save, leagueId?: string, opts?: { persist?: boolean }): PowerEntry[] {
  if (!save.football) return [];
  let clubs = save.football.clubs;
  if (leagueId) {
    const comp = save.football.competitions.find(c => c.id === leagueId);
    if (comp) clubs = clubs.filter(c => comp.clubs.includes(c.id));
  } else if (save.clubId) {
    const me = clubs.find(c => c.id === save.clubId);
    if (me) {
      const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(me.id));
      if (league) clubs = clubs.filter(c => league.clubs.includes(c.id));
    }
  }

  const prevRaw = save.flags.power_rank_prev;
  let prevMap: Record<string, number> = {};
  if (typeof prevRaw === 'string') {
    try { prevMap = JSON.parse(prevRaw); } catch { /* */ }
  }

  const scored = clubs.map(club => {
    const formPts = formPoints(club.id, save);
    const squad = squadQuality(club);
    const momentum = formPts * 2.2 + (club.reputation - 50) * 0.15;
    const score = clamp(round1(squad * 0.55 + formPts * 3.2 + club.reputation * 0.12), 0, 100);
    return { club, formPts, squad, momentum, score };
  }).sort((a, b) => b.score - a.score || b.squad - a.squad);

  const entries: PowerEntry[] = scored.map((s, i) => {
    const rank = i + 1;
    const prev = prevMap[s.club.id];
    const trend: PowerEntry['trend'] =
      prev == null ? 'same' : rank < prev ? 'up' : rank > prev ? 'down' : 'same';
    return {
      rank,
      prevRank: prev,
      clubId: s.club.id,
      name: s.club.name,
      shortName: s.club.shortName,
      score: s.score,
      formPts: round1(s.formPts),
      squad: Math.round(s.squad),
      momentum: round1(s.momentum),
      tier: s.club.tier,
      trend,
    };
  });

  if (opts?.persist) {
    const snap: Record<string, number> = {};
    for (const e of entries) snap[e.clubId] = e.rank;
    save.flags.power_rank_prev = JSON.stringify(snap);
  }

  return entries;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
