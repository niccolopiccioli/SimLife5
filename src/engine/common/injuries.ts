import type { Injury, FormState, FootPlayer, F1Driver, TennisPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { BASE_TRAINING_INJURY, BASE_INJURY_CHANCE } from '@/config/constants';

const FOOT_INJURIES = [
  ['Strappo muscolare', 'moderate'],
  ['Crampi', 'mild'],
  ['Stiramento', 'mild'],
  ['Distorsione caviglia', 'moderate'],
  ['Distorsione ginocchio', 'severe'],
  ['Frattura metatarso', 'severe'],
  ['Lesione al menisco', 'severe'],
  ['Contusione', 'mild'],
  ['Tendinite', 'moderate'],
  ['Lesione muscolare', 'moderate'],
] as const;

const F1_INJURIES = [
  ['Affaticamento muscolare', 'mild'],
  ['Vertebre cervicali', 'moderate'],
  ['Lesione gomito', 'moderate'],
  ['Concussione', 'severe'],
  ['Bruciore muscolare', 'mild'],
] as const;

const TENNIS_INJURIES = [
  ['Infiammazione polso', 'moderate'],
  ['Gomito del tennista', 'moderate'],
  ['Infiammazione spalla', 'moderate'],
  ['Strappo dorsale', 'severe'],
  ['Patellofemorale', 'moderate'],
  ['Stiramento adduttori', 'mild'],
  ['Crampi plantari', 'mild'],
  ['Lesione caviglia', 'moderate'],
] as const;

const DAYS_BY_SEVERITY: Record<Injury['severity'], [number, number]> = {
  mild: [3, 14],
  moderate: [14, 35],
  severe: [40, 120],
};

/** Returns a non-fatal injury for the given sport context. */
export function generateInjury(rng: Rng, sport: 'football' | 'f1' | 'tennis', startDate: string, fatigue: number): Injury {
  const source =
    sport === 'football' ? FOOT_INJURIES :
    sport === 'f1' ? F1_INJURIES :
    TENNIS_INJURIES;
  const [typeRaw, severityRaw] = rng.pick(source as unknown as [string, Injury['severity']][]);
  const severity = severityRaw as Injury['severity'];
  const [min, max] = DAYS_BY_SEVERITY[severity];
  const expectedDays = rng.int(min + Math.floor(fatigue / 25), max + Math.floor(fatigue / 15));
  return {
    id: uid('inj'),
    type: typeRaw,
    severity,
    startDate,
    expectedDays,
    elapsedDays: 0,
    riskRelapse: clamp(0.1 + (severity === 'severe' ? 0.3 : 0) + fatigue / 200, 0, 0.8),
    recovered: false,
  };
}

/**
 * Roll for injury during a session. Higher fatigue increases the chance; this
 * is the single source of truth called by per-sport engines.
 */
export function rollInjury(rng: Rng, cfg: { injuryFrequency: number }, fatigue: number, sport: 'football' | 'f1' | 'tennis', date: string, matchContext = false): Injury | null {
  const base = matchContext ? BASE_INJURY_CHANCE : BASE_TRAINING_INJURY;
  const chance = base * cfg.injuryFrequency * (1 + fatigue / 60);
  if (!rng.bool(chance)) return null;
  return generateInjury(rng, sport, date, fatigue);
}

export function tickInjuries(arr: Injury[], days: number): Injury[] {
  return arr
    .map(i => ({ ...i, elapsedDays: i.elapsedDays + days, recovered: i.elapsedDays + days >= i.expectedDays }))
    .filter(i => !i.recovered || i.elapsedDays < i.expectedDays + 7); // keep a short tail for narrative
}

export function isAvailable(entity: { injured: Injury[]; }): boolean {
  return entity.injured.length === 0 && !('suspended' in entity && ((entity as { suspended: number }).suspended > 0));
}

/** Apply injury recovery to a player/driver/music player object's form. */
export function applyInjuryTick(form: FormState, injury: Injury | null): void {
  if (!injury) return;
  form.fatigue = clamp(form.fatigue + 2, 0, 100);
  form.morale = clamp(form.morale - 1, 0, 100);
}