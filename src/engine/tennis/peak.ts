/**
 * Peak form: a player targets a marquee event and, in the final weeks before
 * it, builds a 0..100 "peak" meter from recovery, freshness and match rhythm.
 * At the target event the peak converts into a one-off form boost (positive if
 * the preparation went well, negative if the player arrives rusty or overcooked).
 */
import type { Save, TennisPlayer, TennisTournament } from '@/types';
import { clamp, round } from '@/lib/util/math';
import { diffDays } from '@/lib/util/date';
import { controlledTennisPlayer } from '@/engine/tennis/qualifying';
import { getTravelState } from '@/engine/tennis/travel';
import { emitNews } from '@/engine/common/news';

export interface TennisPeak {
  targetId: string;
  value: number; // 0..100
}

const WINDOW_WEEKS = 4;

export function setPeakTarget(save: Save, tournamentId: string | null): void {
  const me = controlledTennisPlayer(save);
  if (!me) return;
  if (!tournamentId) {
    delete me.peak;
    return;
  }
  if (me.peak?.targetId === tournamentId) return;
  me.peak = { targetId: tournamentId, value: 0 };
}

function peakTargetDate(save: Save, targetId: string): string | undefined {
  return save.tennis?.calendar.find(c => c.tournamentId === targetId)?.date;
}

function lastPlayDate(save: Save, p: TennisPlayer): string | undefined {
  const isControlled = p.id === save.controlledAthleteId || p.id === save.coachCareerId;
  return isControlled ? getTravelState(save).lastDate : p.travel?.lastDate;
}

/** Advance the peak meter by one calendar week (called on tournament weeks). */
export function tickPeak(save: Save, p: TennisPlayer, currentDate: string): void {
  const peak = p.peak;
  if (!peak) return;
  const tDate = peakTargetDate(save, peak.targetId);
  if (!tDate) {
    delete p.peak;
    return;
  }
  if (currentDate >= tDate) {
    if (currentDate > tDate) delete p.peak;
    return;
  }
  const weeksUntil = Math.floor(diffDays(currentDate, tDate) / 7);
  if (weeksUntil > WINDOW_WEEKS) return;

  const recovery = p.physical?.recovery ?? 55;
  const rest = (40 - p.fatigue) / 200;        // fresh +0.20 … exhausted −0.30
  const rec = (recovery - 55) / 120;          // −0.21 … +0.29
  const daysSincePlay = lastPlayDate(save, p)
    ? diffDays(lastPlayDate(save, p)!, currentDate)
    : 999;
  const rhythm = daysSincePlay <= 14 ? 0.16 : daysSincePlay <= 28 ? 0.04 : -0.10;
  const urgency = weeksUntil <= 1 ? 1.4 : 1;

  const delta = (rest + rec + rhythm) * 40 * urgency;
  p.peak = { targetId: peak.targetId, value: clamp(peak.value + delta, 0, 100) };
}

/** Form boost the player would get at the target event (0 if it isn't the target). */
export function peakBoost(p: TennisPlayer, tournamentId: string): number {
  if (!p.peak || p.peak.targetId !== tournamentId) return 0;
  return round(((p.peak.value - 50) / 50) * 1.5, 2);
}

/** Convert the built peak into a form boost and spend it (one shot per target). */
export function applyPeakFor(save: Save, t: TennisTournament): number {
  const me = controlledTennisPlayer(save);
  if (!me?.peak || me.peak.targetId !== t.id) return 0;
  const boost = peakBoost(me, t.id);
  me.form = clamp(me.form + boost, -3, 3);
  delete me.peak;
  if (boost >= 0.5) {
    emitNews(save, `${me.lastName} in stato di grazia`, `Picco di forma raggiunto per il ${t.name}: la preparazione paga.`, 'sport');
  } else if (boost <= -0.5) {
    emitNews(save, `${me.lastName} arriva scarico`, `Preparazione insufficiente per il ${t.name}: il picco non è arrivato.`, 'sport');
  }
  return boost;
}
