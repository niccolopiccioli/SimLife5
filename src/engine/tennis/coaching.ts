/**
 * On-court coaching: limited box visits that tilt the next few games.
 * Coach careers get more calls; hired staff adds one more.
 */
import type { Save, TennisPlayer } from '@/types';
import { clamp } from '@/lib/util/math';
import { getTennisStaff } from '@/engine/common/tennisStaff';

export type CoachPlan = 'aggressive' | 'defend' | 'serve' | 'return' | 'mental';

export const COACH_PLANS: CoachPlan[] = ['aggressive', 'defend', 'serve', 'return', 'mental'];

export function planLabel(p: CoachPlan): string {
  return ({
    aggressive: 'Aggressivo',
    defend: 'Difendi',
    serve: 'Servizio',
    return: 'Risposta',
    mental: 'Testa',
  } as const)[p];
}

export function maxCoachCalls(save: Save): number {
  const staff = getTennisStaff(save);
  const bonus = (staff.some(s => s.role === 'head_coach') ? 1 : 0)
    + (staff.some(s => s.role === 'mental') ? 1 : 0);
  const base = save.mode === 'tennis_coach' ? 2 : 1;
  return Math.min(4, base + bonus);
}

interface Snap {
  serve: number; firstServe: number; secondServe: number;
  forehand: number; backhand: number; return: number;
  clutch: number; pressure: number; consistency: number; confidence: number;
  fatigue: number;
}

function snap(p: TennisPlayer): Snap {
  return {
    serve: p.technical.serve, firstServe: p.technical.firstServe, secondServe: p.technical.secondServe,
    forehand: p.technical.forehand, backhand: p.technical.backhand, return: p.technical.return,
    clutch: p.mental.clutch, pressure: p.mental.pressure, consistency: p.mental.consistency,
    confidence: p.mental.confidence, fatigue: p.fatigue,
  };
}

function restore(p: TennisPlayer, s: Snap): void {
  p.technical.serve = s.serve;
  p.technical.firstServe = s.firstServe;
  p.technical.secondServe = s.secondServe;
  p.technical.forehand = s.forehand;
  p.technical.backhand = s.backhand;
  p.technical.return = s.return;
  p.mental.clutch = s.clutch;
  p.mental.pressure = s.pressure;
  p.mental.consistency = s.consistency;
  p.mental.confidence = s.confidence;
  p.fatigue = s.fatigue;
}

function bump(v: number, d: number): number {
  return clamp(v + d, 20, 99);
}

function applyPlan(p: TennisPlayer, plan: CoachPlan): void {
  const t = p.technical;
  const m = p.mental;
  if (plan === 'aggressive') {
    t.serve = bump(t.serve, 4); t.firstServe = bump(t.firstServe, 4); t.forehand = bump(t.forehand, 3);
    m.consistency = bump(m.consistency, -4); p.fatigue = clamp(p.fatigue + 3, 0, 100);
  } else if (plan === 'defend') {
    t.return = bump(t.return, 5); m.consistency = bump(m.consistency, 4); t.firstServe = bump(t.firstServe, -3);
  } else if (plan === 'serve') {
    t.serve = bump(t.serve, 6); t.firstServe = bump(t.firstServe, 5); t.secondServe = bump(t.secondServe, 3);
  } else if (plan === 'return') {
    t.return = bump(t.return, 6); t.backhand = bump(t.backhand, 3);
  } else {
    m.clutch = bump(m.clutch, 6); m.pressure = bump(m.pressure, 5);
    p.confidence = clamp(p.confidence + 4, 0, 100);
    p.fatigue = clamp(p.fatigue - 3, 0, 100);
  }
}

export function withCoachPlan<T>(player: TennisPlayer, plan: CoachPlan | undefined, fn: () => T): T {
  if (!plan) return fn();
  const s = snap(player);
  applyPlan(player, plan);
  try { return fn(); }
  finally { restore(player, s); }
}

export interface CoachCallResult { ok: boolean; message: string }

export function callCoach(
  save: Save,
  plan: CoachPlan,
  live: { coachPlan?: CoachPlan; coachGamesLeft?: number; coachCalls?: number; maxCoachCalls?: number; feed?: { kind: string; text: string; setIndex: number; gameInSet: number }[]; commentary?: string[] },
): CoachCallResult {
  const max = live.maxCoachCalls ?? maxCoachCalls(save);
  const used = live.coachCalls ?? 0;
  if (used >= max && live.coachPlan !== plan) {
    return { ok: false, message: `Niente più visite al box (${used}/${max})` };
  }
  if (live.coachPlan !== plan) live.coachCalls = used + 1;
  live.coachPlan = plan;
  live.coachGamesLeft = 4;
  const line = `🎙️ Box: piano ${planLabel(plan)} per i prossimi game.`;
  live.commentary?.push(line);
  live.feed?.push({ kind: 'info', setIndex: 0, gameInSet: 0, text: line });
  return { ok: true, message: `${planLabel(plan)} · ${live.coachCalls}/${max}` };
}
