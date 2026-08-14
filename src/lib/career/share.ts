/**
 * Career share card — compact JSON summary for export / social paste.
 */
import type { Save } from '@/types';
import { VERSION } from '@/config/constants';
import { listObjectiveProgress } from '@/engine/common/objectives';
import { getAchievements } from '@/engine/common/achievements';
import { getSeasonAwards } from '@/engine/common/awards';

export interface CareerShareCard {
  version: string;
  name: string;
  sport: string;
  mode: string;
  season: number;
  date: string;
  controlled: string;
  entity: string;
  difficulty: string;
  highlights: string[];
  stats: Record<string, string | number>;
  achievementsUnlocked: number;
  awards: number;
  generatedAt: string;
}

export function buildShareCard(save: Save): CareerShareCard {
  const controlled = save.controlledManager
    ? `${save.controlledManager.firstName} ${save.controlledManager.lastName}`
    : athleteName(save);
  const entity = entityName(save);
  const objs = listObjectiveProgress(save);
  const ach = getAchievements(save).filter(a => a.unlockedAt).length;
  const awards = getSeasonAwards(save).length;

  const highlights: string[] = [];
  for (const o of objs.slice(0, 3)) {
    highlights.push(`${o.label}: ${o.progress}% (${o.status})`);
  }
  if (save.careerHistory[0]) highlights.push(save.careerHistory[0].text);

  const stats: Record<string, string | number> = {
    season: save.world.season,
    balance: Math.round(save.finances.balance),
    news: save.news.length,
    reputation: save.controlledManager?.reputation ?? '—',
  };

  if (save.sport === 'football' && save.clubId && save.football) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      stats.clubRep = club.reputation;
      stats.squad = club.players.length;
      stats.squadValue = club.squadValue;
    }
  }
  if (save.sport === 'f1' && save.f1) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
    if (d) {
      stats.points = d.seasonStats.points;
      stats.wins = d.seasonStats.wins;
    }
  }
  if (save.sport === 'tennis' && save.tennis) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId);
    if (p) {
      stats.ranking = p.ranking;
      stats.titles = p.titles;
    }
  }

  return {
    version: VERSION,
    name: save.name,
    sport: save.sport,
    mode: save.mode,
    season: save.world.season,
    date: save.world.date,
    controlled,
    entity,
    difficulty: save.settings.difficulty,
    highlights,
    stats,
    achievementsUnlocked: ach,
    awards,
    generatedAt: new Date().toISOString(),
  };
}

export function downloadShareCard(save: Save): void {
  const card = buildShareCard(save);
  const blob = new Blob([JSON.stringify(card, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `share_${save.name.replace(/[^\w\-]+/g, '_')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function shareCardText(save: Save): string {
  const c = buildShareCard(save);
  return [
    `🏆 ${c.name} · ${c.sport.toUpperCase()}`,
    `${c.controlled} @ ${c.entity}`,
    `Stagione ${c.season} · ${c.difficulty} · ${c.date}`,
    `Achievement ${c.achievementsUnlocked} · Premi ${c.awards}`,
    ...c.highlights.map(h => `• ${h}`),
    `— Sports Career Simulator ${c.version}`,
  ].join('\n');
}

function athleteName(save: Save): string {
  if (save.football && save.controlledAthleteId) {
    const p = save.football.clubs.flatMap(c => c.players).find(x => x.id === save.controlledAthleteId);
    if (p) return `${p.firstName} ${p.lastName}`;
  }
  if (save.f1 && save.controlledAthleteId) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
    if (d) return `${d.firstName} ${d.lastName}`;
  }
  if (save.tennis && save.controlledAthleteId) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId);
    if (p) return `${p.firstName} ${p.lastName}`;
  }
  return save.name;
}

function entityName(save: Save): string {
  if (save.football && save.clubId) {
    return save.football.clubs.find(c => c.id === save.clubId)?.name ?? 'Club';
  }
  if (save.f1 && save.teamId) {
    return save.f1.teams.find(t => t.id === save.teamId)?.name ?? 'Team';
  }
  return 'Circuito';
}
