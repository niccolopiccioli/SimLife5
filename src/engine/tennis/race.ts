/**
 * ATP Race-style tracker toward season finals.
 */
import type { Save, TennisPlayer } from '@/types';

export interface RaceEntry {
  rank: number;
  playerId: string;
  name: string;
  racePoints: number;
  ranking: number;
  titles: number;
  isUser: boolean;
}

export function computeRaceStandings(save: Save, limit = 20): RaceEntry[] {
  if (!save.tennis) return [];
  const userId = save.controlledAthleteId ?? save.coachCareerId;
  const sorted = save.tennis.players
    .slice()
    .sort((a, b) => (b.racePoints || b.seasonStats?.wins * 50 || 0) - (a.racePoints || a.seasonStats?.wins * 50 || 0)
      || a.ranking - b.ranking);

  return sorted.slice(0, limit).map((p, i) => ({
    rank: i + 1,
    playerId: p.id,
    name: `${p.firstName} ${p.lastName}`,
    racePoints: p.racePoints || estimateRace(p),
    ranking: p.ranking,
    titles: p.seasonStats.titles,
    isUser: p.id === userId,
  }));
}

function estimateRace(p: TennisPlayer): number {
  return p.seasonStats.titles * 500
    + p.seasonStats.slams * 1000
    + p.seasonStats.wins * 40
    + Math.max(0, 100 - p.ranking) * 5;
}

export function raceCutLine(entries: RaceEntry[]): number {
  // Top 8 make "finals"
  return entries[7]?.racePoints ?? 0;
}

export function userRaceStatus(save: Save): { rank: number; points: number; gapToFinals: number; inFinals: boolean } | null {
  const list = computeRaceStandings(save, 64);
  const user = list.find(e => e.isUser);
  if (!user) return null;
  const cut = raceCutLine(list);
  return {
    rank: user.rank,
    points: user.racePoints,
    gapToFinals: Math.max(0, cut - user.racePoints),
    inFinals: user.rank <= 8,
  };
}
