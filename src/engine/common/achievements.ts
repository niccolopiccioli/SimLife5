/**
 * Career achievements / trophies unlocked inside a save.
 */
import type { Save } from '@/types';
import { emitNews } from '@/engine/common/news';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt?: string;
  season?: number;
}

const DEFS: Omit<Achievement, 'unlockedAt' | 'season'>[] = [
  { id: 'first_win', title: 'Prima vittoria', description: 'Ottieni il primo successo competitivo', icon: '🏆' },
  { id: 'champion', title: 'Campione', description: 'Vinci un titolo nazionale / mondiale', icon: '👑' },
  { id: 'hat_trick', title: 'Tripletta', description: 'Tre gol in una partita (calcio)', icon: '⚽' },
  { id: 'podium', title: 'Podio', description: 'Sali sul podio in Formula 1', icon: '🥇' },
  { id: 'slam', title: 'Slam', description: 'Vinci un torneo del Grande Slam', icon: '🎾' },
  { id: 'top10', title: 'Top 10', description: 'Entra nella top 10 del ranking', icon: '🔟' },
  { id: 'rich', title: 'Tesoreria piena', description: 'Raggiungi 50M€ di saldo', icon: '💰' },
  { id: 'loyal', title: 'Veterano', description: 'Completa 3 stagioni', icon: '⏳' },
  { id: 'youth_star', title: 'Vivaio d\'oro', description: 'Promuovi un giovane con POT 85+', icon: '✦' },
  { id: 'sponsor_king', title: 'Re degli sponsor', description: 'Avere 3 sponsor attivi', icon: '⋊' },
  { id: 'undefeated', title: 'Imbattuto', description: '5 vittorie consecutive', icon: '🔥' },
  { id: 'comeback', title: 'Rinascita', description: 'Fiducia dirigenza da sotto 30 a sopra 70', icon: '📈' },
];

const FLAG = 'achievements_json';

export function getAchievements(save: Save): Achievement[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as Achievement[];
  } catch { /* ignore */ }
  return DEFS.map(d => ({ ...d }));
}

function saveAchievements(save: Save, list: Achievement[]): void {
  save.flags[FLAG] = JSON.stringify(list);
}

function unlock(save: Save, list: Achievement[], id: string): void {
  const a = list.find(x => x.id === id);
  if (!a || a.unlockedAt) return;
  a.unlockedAt = save.world.date;
  a.season = save.world.season;
  emitNews(save, `Achievement sbloccato: ${a.title}`, a.description, 'info');
}

export function checkAchievements(save: Save): void {
  const list = getAchievements(save);

  if (save.world.season >= 3) unlock(save, list, 'loyal');
  if (save.finances.balance >= 50_000_000) unlock(save, list, 'rich');
  if (save.sponsors.length >= 3) unlock(save, list, 'sponsor_king');
  if (save.flags._promotedStar) unlock(save, list, 'youth_star');

  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    const recent = save.football.competitions.flatMap(c => c.schedule)
      .filter(m => m.played && (m.homeId === save.clubId || m.awayId === save.clubId))
      .slice(-5);
    let streak = 0;
    for (const m of recent) {
      const hg = m.homeGoals, ag = m.awayGoals;
      const win = m.homeId === save.clubId ? hg > ag : ag > hg;
      if (win) streak++; else break;
    }
    if (streak >= 5) unlock(save, list, 'undefeated');
    if (recent.some(m => {
      const mine = m.homeId === save.clubId ? m.homeGoals : m.awayGoals;
      return mine > 0;
    })) unlock(save, list, 'first_win');

    const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
    if (league) {
      const top = league.standings.slice().sort((a, b) => b.pts - a.pts)[0];
      if (top?.clubId === save.clubId) unlock(save, list, 'champion');
    }
    if (club?.players.some(p => p.seasonStats.goals >= 3)) unlock(save, list, 'hat_trick');
  }

  if (save.sport === 'f1' && save.f1) {
    const me = save.f1.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId)
      ?? save.f1.teams.find(t => t.id === save.teamId)?.drivers[0];
    if (me) {
      if (me.careerStats.wins + me.seasonStats.wins > 0) unlock(save, list, 'first_win');
      if (me.seasonStats.podiums > 0 || me.careerStats.podiums > 0) unlock(save, list, 'podium');
      const standings = save.f1.teams.flatMap(t => t.drivers).sort((a, b) => b.seasonStats.points - a.seasonStats.points);
      if (standings[0]?.id === me.id && me.seasonStats.races > 10) unlock(save, list, 'champion');
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
    if (p) {
      if (p.seasonStats.wins > 0 || p.careerStats.wins > 0) unlock(save, list, 'first_win');
      if (p.slams > 0 || p.seasonStats.slams > 0) unlock(save, list, 'slam');
      if (p.ranking > 0 && p.ranking <= 10) unlock(save, list, 'top10');
      if (p.titles > 0) unlock(save, list, 'champion');
    }
  }

  const conf = Number(save.flags.boardConfidence ?? 50);
  if (conf >= 70 && Number(save.flags.boardConfidenceMin ?? 50) < 30) {
    unlock(save, list, 'comeback');
  }
  save.flags.boardConfidenceMin = Math.min(Number(save.flags.boardConfidenceMin ?? 100), conf);

  saveAchievements(save, list);
}

export function listAchievementDefs(): typeof DEFS {
  return DEFS;
}
