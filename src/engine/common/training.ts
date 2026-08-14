/**
 * Weekly training plans. The UI only sets a focus; the weekly tick applies
 * growth, fatigue and injury risk. Clicks never mutate attributes directly.
 */
import type { Save, FootPlayer, F1Driver, TennisPlayer } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { ageFromBirth } from '@/engine/common/development';
import { rollInjury } from '@/engine/common/injuries';

export type FootFocus = 'recovery' | 'intensity' | 'tactics' | 'technical' | 'physical' | 'defense' | 'attack' | 'possession';
export type F1Focus = 'simulator' | 'fitness' | 'tyre_mgmt' | 'starts' | 'recovery';
export type TennisFocus = 'serve' | 'return' | 'endurance' | 'mental' | 'recovery';

const FLAG = 'training_plan_json';

export interface TrainingPlanState {
  football?: FootFocus;
  f1?: F1Focus;
  tennis?: TennisFocus;
  appliedWeek?: number;
  lastNote?: string;
}

export function getTrainingPlan(save: Save): TrainingPlanState {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as TrainingPlanState;
  } catch { /* ignore */ }
  return {};
}

export function setTrainingPlan(save: Save, patch: Partial<TrainingPlanState>): void {
  const prev = getTrainingPlan(save);
  save.flags[FLAG] = JSON.stringify({ ...prev, ...patch });
}

export function applyWeeklyTraining(save: Save, rng: Rng): void {
  const plan = getTrainingPlan(save);
  const notes: string[] = [];

  if (save.sport === 'football' && save.football) {
    const focus = plan.football ?? (typeof save.flags.trainingFocus === 'string' ? save.flags.trainingFocus as FootFocus : 'recovery');
    const club = save.clubId ? save.football.clubs.find(c => c.id === save.clubId) : undefined;
    if (save.mode === 'football_manager' && club) {
      let grew = 0;
      for (const p of club.players) {
        if (applyFootSession(p, focus, save, rng)) grew++;
      }
      notes.push(`Allenamento ${footLabel(focus)}: ${grew} giocatori toccati.`);
    } else if (save.controlledAthleteId) {
      const p = save.football.clubs.flatMap(c => c.players).find(x => x.id === save.controlledAthleteId);
      if (p) {
        applyFootSession(p, mapAthleteFocus(focus), save, rng);
        notes.push(`Sessione individuale: ${footLabel(mapAthleteFocus(focus))}.`);
      }
    }
  }

  if (save.sport === 'f1' && save.f1 && save.controlledAthleteId) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
    if (d) {
      applyF1Session(d, plan.f1 ?? 'recovery', save, rng);
      notes.push(`Sessione pilota: ${f1Label(plan.f1 ?? 'recovery')}.`);
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const id = save.controlledAthleteId ?? save.coachCareerId;
    const p = id ? save.tennis.players.find(x => x.id === id) : undefined;
    if (p) {
      applyTennisSession(p, plan.tennis ?? 'recovery', save, rng);
      notes.push(`Sessione tennis: ${tennisLabel(plan.tennis ?? 'recovery')}.`);
    }
  }

  plan.appliedWeek = save.world.dayIndex;
  plan.lastNote = notes[0] ?? 'Nessuna sessione applicata.';
  save.flags[FLAG] = JSON.stringify(plan);
}

function youthMul(age: number, potential: number, overall: number): number {
  if (overall >= potential) return 0.15;
  if (age <= 21) return 1.35;
  if (age <= 25) return 1.05;
  if (age <= 30) return 0.65;
  return 0.25;
}

function applyFootSession(p: FootPlayer, focus: FootFocus, save: Save, rng: Rng): boolean {
  if (p.injured.some(i => !i.recovered)) {
    p.fatigue = Math.max(0, p.fatigue - 8);
    return false;
  }
  const age = ageFromBirth(p.birthDate, save.world.date);
  const mul = youthMul(age, p.potential, p.overall) * save.settings.cfg.youthGrowth;
  const bump = (v: number, d: number) => clamp(v + d * mul, 1, Math.max(p.potential, v));

  if (focus === 'recovery') {
    p.fatigue = Math.max(0, p.fatigue - 14);
    p.morale = clamp(p.morale + 1, 0, 100);
    return true;
  }
  if (focus === 'intensity') {
    p.fatigue = clamp(p.fatigue + 10, 0, 100);
    p.form = clamp(p.form + 0.35, -3, 3);
  } else if (focus === 'technical' || focus === 'possession') {
    p.skills.dribbling = bump(p.skills.dribbling, 0.22);
    p.skills.passing = bump(p.skills.passing, 0.22);
    p.fatigue = clamp(p.fatigue + 5, 0, 100);
  } else if (focus === 'physical') {
    p.skills.pace = bump(p.skills.pace, 0.18);
    p.skills.physical = bump(p.skills.physical, 0.2);
    p.fatigue = clamp(p.fatigue + 8, 0, 100);
  } else if (focus === 'defense') {
    p.skills.defending = bump(p.skills.defending, 0.25);
    p.fatigue = clamp(p.fatigue + 5, 0, 100);
  } else if (focus === 'attack') {
    p.skills.shooting = bump(p.skills.shooting, 0.25);
    p.fatigue = clamp(p.fatigue + 5, 0, 100);
  } else {
    p.form = clamp(p.form + 0.2, -3, 3);
    p.fatigue = clamp(p.fatigue + 4, 0, 100);
  }
  p.overall = Math.round((p.skills.pace + p.skills.shooting + p.skills.passing + p.skills.dribbling + p.skills.defending + p.skills.physical) / 6);
  if (rng.bool(0.012 * save.settings.cfg.injuryFrequency * (p.fatigue / 80))) {
    const inj = rollInjury(rng, save.settings.cfg, p.fatigue, 'football', save.world.date, false);
    if (inj) p.injured.push(inj);
  }
  return true;
}

function mapAthleteFocus(f: FootFocus): FootFocus {
  if (f === 'intensity' || f === 'tactics' || f === 'possession') return 'technical';
  return f;
}

function applyF1Session(d: F1Driver, focus: F1Focus, save: Save, rng: Rng): void {
  if (focus === 'recovery') {
    d.fatigue = Math.max(0, d.fatigue - 12);
    d.morale = clamp(d.morale + 2, 0, 100);
    return;
  }
  const cap = (v: number, dlt: number) => clamp(v + dlt, 40, 99);
  if (focus === 'fitness') {
    d.fatigue = clamp(d.fatigue + 5, 0, 100);
    d.skills.concentration = cap(d.skills.concentration, 0.25);
  } else if (focus === 'simulator') {
    d.skills.qualifying = cap(d.skills.qualifying, 0.3);
    d.fatigue = clamp(d.fatigue + 3, 0, 100);
  } else if (focus === 'tyre_mgmt') {
    d.skills.tyreMgmt = cap(d.skills.tyreMgmt, 0.35);
  } else {
    d.skills.pureSpeed = cap(d.skills.pureSpeed, 0.22);
  }
  d.form = clamp(d.form + 0.2, -3, 3);
  void rng;
  void save;
}

function applyTennisSession(p: TennisPlayer, focus: TennisFocus, save: Save, rng: Rng): void {
  if (focus === 'recovery') {
    p.fatigue = Math.max(0, p.fatigue - 16);
    return;
  }
  const cap = (v: number, dlt: number) => clamp(v + dlt, 25, Math.max(p.potential, v));
  if (focus === 'serve') p.technical.serve = cap(p.technical.serve, 0.35);
  else if (focus === 'return') p.technical.return = cap(p.technical.return, 0.35);
  else if (focus === 'endurance') p.physical.endurance = cap(p.physical.endurance, 0.35);
  else {
    p.mental.concentration = cap(p.mental.concentration, 0.3);
    p.confidence = clamp(p.confidence + 2, 0, 100);
  }
  p.fatigue = clamp(p.fatigue + (focus === 'endurance' ? 9 : 6), 0, 100);
  p.form = clamp(p.form + 0.2, -3, 3);
  void rng;
  void save;
}

export function footLabel(f: string): string {
  return ({
    recovery: 'Recupero', intensity: 'Intensità', tactics: 'Tattica', technical: 'Tecnica',
    physical: 'Fisico', defense: 'Difesa', attack: 'Attacco', possession: 'Possesso',
  } as Record<string, string>)[f] ?? f;
}

export function f1Label(f: string): string {
  return ({ simulator: 'Simulatore', fitness: 'Fitness', tyre_mgmt: 'Gomme', starts: 'Partenze', recovery: 'Recupero' } as Record<string, string>)[f] ?? f;
}

export function tennisLabel(f: string): string {
  return ({ serve: 'Servizio', return: 'Risposta', endurance: 'Resistenza', mental: 'Mentale', recovery: 'Recupero' } as Record<string, string>)[f] ?? f;
}
