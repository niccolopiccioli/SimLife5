/**
 * Tactical familiarity: a new shape or style is not instantly absorbed.
 * Training (focus tattico) rebuilds it; low scores tax match ratings.
 */
import type { Save, FootClub, FootTacticStyle } from '@/types';
import { clamp } from '@/lib/util/math';
import { getTrainingPlan } from '@/engine/common/training';

export interface TacticalFamiliarity {
  formation: string;
  style: string;
  formationScore: number;
  styleScore: number;
  weeksOnPlan: number;
}

const FLAG = 'tactical_fam_json';

const FAMILIES: string[][] = [
  ['4-3-3', '4-2-3-1', '4-1-4-1', '4-2-2-2'],
  ['4-4-2', '4-2-3-1', '4-3-3'],
  ['3-5-2', '3-4-3', '5-3-2'],
];

function related(a: string, b: string): boolean {
  if (a === b) return true;
  return FAMILIES.some(f => f.includes(a) && f.includes(b));
}

function defaultFam(club: FootClub): TacticalFamiliarity {
  return {
    formation: club.tactics.formation,
    style: club.tactics.style,
    formationScore: 78,
    styleScore: 78,
    weeksOnPlan: 6,
  };
}

export function getFamiliarity(save: Save): TacticalFamiliarity | null {
  if (!save.football || !save.clubId) return null;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return null;
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') {
      const parsed = JSON.parse(raw) as TacticalFamiliarity;
      if (parsed && typeof parsed.formationScore === 'number') return parsed;
    }
  } catch { /* ignore */ }
  return defaultFam(club);
}

function persist(save: Save, fam: TacticalFamiliarity): void {
  save.flags[FLAG] = JSON.stringify(fam);
}

export function noteTacticsChange(save: Save, next?: { formation?: string; style?: FootTacticStyle }): TacticalFamiliarity | null {
  const fam = getFamiliarity(save);
  if (!fam) return null;
  if (next?.formation && next.formation !== fam.formation) {
    fam.formationScore = related(fam.formation, next.formation) ? 48 : 32;
    fam.formation = next.formation;
    fam.weeksOnPlan = 0;
  }
  if (next?.style && next.style !== fam.style) {
    fam.styleScore = 42;
    fam.style = next.style;
  }
  persist(save, fam);
  return fam;
}

export function tickFamiliarityWeekly(save: Save): void {
  const fam = getFamiliarity(save);
  if (!fam || !save.football || !save.clubId) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return;
  if (club.tactics.formation !== fam.formation) {
    noteTacticsChange(save, { formation: club.tactics.formation });
  }
  if (club.tactics.style !== fam.style) {
    noteTacticsChange(save, { style: club.tactics.style });
  }
  const cur = getFamiliarity(save)!;
  const tacticsWeek = getTrainingPlan(save).football === 'tactics';
  cur.formationScore = clamp(cur.formationScore + (tacticsWeek ? 10 : 6), 20, 99);
  cur.styleScore = clamp(cur.styleScore + (tacticsWeek ? 8 : 5), 20, 99);
  cur.weeksOnPlan += 1;
  persist(save, cur);
}

export function familiarityMatchMultiplier(save: Save, clubId?: string): number {
  if (!save.clubId || (clubId && clubId !== save.clubId)) return 1;
  const fam = getFamiliarity(save);
  if (!fam) return 1;
  const avg = (fam.formationScore + fam.styleScore) / 2;
  return clamp(0.935 + avg / 1000 * 1.05, 0.93, 1.04);
}

export function familiarityBlend(save: Save): number {
  const fam = getFamiliarity(save);
  if (!fam) return 75;
  return Math.round((fam.formationScore + fam.styleScore) / 2);
}

export function familiarityHint(fam: TacticalFamiliarity): string {
  const avg = (fam.formationScore + fam.styleScore) / 2;
  if (avg >= 80) return 'Il gruppo gira a memoria su questo piano.';
  if (avg >= 60) return 'Modulo in assimilazione: ancora qualche incertezza.';
  if (avg >= 45) return 'Cambio recente: le distanze non sono automatiche.';
  return 'Sistema nuovo: l\'XI perde compattezza finché non lo digerisce.';
}
