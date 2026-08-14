/**
 * Surface form tracker for tennis players (hard / clay / grass).
 */
import type { Save, Surface, TennisPlayer } from '@/types';

export interface SurfaceFormRow {
  surface: Surface;
  wins: number;
  matches: number;
  winPct: number;
  label: string;
}

export function surfaceFormFor(player: TennisPlayer): SurfaceFormRow[] {
  const surfaces: Surface[] = ['hard', 'clay', 'grass'];
  return surfaces.map(s => {
    const matches = player.seasonStats.surfaceMatches?.[s] ?? 0;
    const wins = player.seasonStats.surfaceWins?.[s] ?? 0;
    return {
      surface: s,
      wins,
      matches,
      winPct: matches ? Math.round((wins / matches) * 100) : 0,
      label: s === 'hard' ? 'Cemento' : s === 'clay' ? 'Terra' : 'Erba',
    };
  });
}

export function bestSurface(player: TennisPlayer): Surface {
  const rows = surfaceFormFor(player);
  const withMatches = rows.filter(r => r.matches > 0);
  if (!withMatches.length) {
    // fallback to skill
    const s = player.surface;
    if (s.clay >= s.hard && s.clay >= s.grass) return 'clay';
    if (s.grass >= s.hard) return 'grass';
    return 'hard';
  }
  return withMatches.sort((a, b) => b.winPct - a.winPct || b.wins - a.wins)[0].surface;
}

export function surfaceSkillBar(player: TennisPlayer): { surface: Surface; skill: number; label: string }[] {
  return [
    { surface: 'hard', skill: player.surface.hard, label: 'Cemento' },
    { surface: 'clay', skill: player.surface.clay, label: 'Terra' },
    { surface: 'grass', skill: player.surface.grass, label: 'Erba' },
  ];
}

export function userSurfaceReport(save: Save): {
  player?: TennisPlayer;
  form: SurfaceFormRow[];
  skills: { surface: Surface; skill: number; label: string }[];
  best: Surface;
} | null {
  if (!save.tennis) return null;
  const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
  if (!p) return null;
  return {
    player: p,
    form: surfaceFormFor(p),
    skills: surfaceSkillBar(p),
    best: bestSurface(p),
  };
}
