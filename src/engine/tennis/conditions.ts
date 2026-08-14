/**
 * Court conditions: indoor, wind, heat, humidity, rain.
 * Indoor tournaments skip weather; outdoor rolls from month + surface.
 */
import type { Save, Surface, TennisTournament } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';

export type CourtKind = 'indoor' | 'calm' | 'windy' | 'hot' | 'humid' | 'rain';

export interface MatchConditions {
  kind: CourtKind;
  label: string;
  aceMul: number;
  dfMul: number;
  firstInDelta: number;
  serveBias: number;
  returnBias: number;
  fatigueMul: number;
  hint: string;
}

const FLAG = 'tennis_wx_json';

let active: MatchConditions | undefined;

export function withConditions<T>(wx: MatchConditions | undefined, fn: () => T): T {
  const prev = active;
  active = wx;
  try { return fn(); }
  finally { active = prev; }
}

export function getActiveConditions(): MatchConditions | undefined {
  return active;
}

export function describeConditions(c: MatchConditions): string {
  return `${c.label} — ${c.hint}`;
}

export function conditionsForKind(kind: CourtKind): MatchConditions {
  switch (kind) {
    case 'indoor':
      return {
        kind, label: 'Indoor', aceMul: 1.12, dfMul: 0.88, firstInDelta: 0.02,
        serveBias: 0.012, returnBias: -0.004, fatigueMul: 0.88,
        hint: 'Aria ferma, servizio premiato.',
      };
    case 'windy':
      return {
        kind, label: 'Vento', aceMul: 0.58, dfMul: 1.45, firstInDelta: -0.055,
        serveBias: -0.018, returnBias: 0.01, fatigueMul: 1.05,
        hint: 'Ace rari, tanti doppi falli, scambio lungo.',
      };
    case 'hot':
      return {
        kind, label: 'Caldo', aceMul: 1.04, dfMul: 1.05, firstInDelta: -0.01,
        serveBias: 0.004, returnBias: -0.006, fatigueMul: 1.28,
        hint: 'La resistenza decide gli ultimi set.',
      };
    case 'humid':
      return {
        kind, label: 'Umido', aceMul: 0.9, dfMul: 1.08, firstInDelta: -0.02,
        serveBias: -0.01, returnBias: 0.014, fatigueMul: 1.12,
        hint: 'Palla pesante, vantaggio a chi risponde.',
      };
    case 'rain':
      return {
        kind, label: 'Pioggia', aceMul: 0.72, dfMul: 1.25, firstInDelta: -0.04,
        serveBias: -0.012, returnBias: 0.006, fatigueMul: 1.08,
        hint: 'Campo lento, primo servizio incerto.',
      };
    default:
      return {
        kind: 'calm', label: 'Sereno', aceMul: 1, dfMul: 1, firstInDelta: 0,
        serveBias: 0, returnBias: 0, fatigueMul: 1,
        hint: 'Condizioni neutre.',
      };
  }
}

export function rollConditions(t: TennisTournament, date: string, rng: Rng): MatchConditions {
  if (t.indoor) return conditionsForKind('indoor');
  const month = Number(date.slice(5, 7)) || 6;
  const southern = ['AU', 'NZ', 'AR', 'BR', 'CL', 'ZA'].includes(t.country);
  const summer = southern ? (month <= 3 || month === 12) : (month >= 6 && month <= 9);
  const table: { k: CourtKind; p: number }[] =
    t.surface === 'grass'
      ? [{ k: 'calm', p: 0.38 }, { k: 'rain', p: 0.28 }, { k: 'windy', p: 0.22 }, { k: 'humid', p: 0.12 }]
      : t.surface === 'clay'
        ? [{ k: 'humid', p: 0.34 }, { k: 'calm', p: 0.28 }, { k: 'hot', p: summer ? 0.26 : 0.12 }, { k: 'windy', p: 0.12 }, { k: 'rain', p: 0.08 }]
        : [{ k: 'calm', p: 0.3 }, { k: 'hot', p: summer ? 0.32 : 0.12 }, { k: 'windy', p: 0.22 }, { k: 'humid', p: 0.1 }, { k: 'rain', p: 0.06 }];
  let r = rng.next();
  let kind: CourtKind = 'calm';
  for (const row of table) {
    r -= row.p;
    if (r <= 0) { kind = row.k; break; }
  }
  return conditionsForKind(kind);
}

export function getStoredConditions(save: Save, tournamentId: string): MatchConditions | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw !== 'string') return null;
    const map = JSON.parse(raw) as Record<string, CourtKind>;
    const k = map[tournamentId];
    return k ? conditionsForKind(k) : null;
  } catch { return null; }
}

export function ensureTournamentConditions(save: Save, t: TennisTournament, rng: Rng, date?: string): MatchConditions {
  const existing = getStoredConditions(save, t.id);
  if (existing) return existing;
  const wx = rollConditions(t, date ?? save.world.date, rng);
  try {
    const raw = save.flags[FLAG];
    const map = typeof raw === 'string' ? JSON.parse(raw) as Record<string, CourtKind> : {};
    map[t.id] = wx.kind;
    save.flags[FLAG] = JSON.stringify(map);
  } catch { /* ignore */ }
  return wx;
}

export function enduranceHeatBonus(endurance: number, wx?: MatchConditions): number {
  if (!wx || (wx.kind !== 'hot' && wx.kind !== 'humid')) return 0;
  return clamp((endurance - 60) / 900, -0.02, 0.025);
}
