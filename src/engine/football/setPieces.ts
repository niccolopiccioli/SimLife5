/**
 * Set-piece routines: designated takers boost corner/FK chance quality.
 */
import type { Save, FootClub, FootPlayer } from '@/types';
import { clamp } from '@/lib/util/math';

export type SetPieceRoutine = 'near_post' | 'far_post' | 'edge_box' | 'short' | 'direct';

export interface SetPiecePlan {
  cornerRoutine: SetPieceRoutine;
  freeKickRoutine: SetPieceRoutine;
  /** 0..100 emphasis on set pieces in attack */
  emphasis: number;
}

const FLAG = 'set_pieces_json';

const DEFAULT: SetPiecePlan = {
  cornerRoutine: 'far_post',
  freeKickRoutine: 'direct',
  emphasis: 55,
};

export function getSetPiecePlan(save: Save): SetPiecePlan {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return { ...DEFAULT, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...DEFAULT };
}

export function setSetPiecePlan(save: Save, plan: Partial<SetPiecePlan>): void {
  const prev = getSetPiecePlan(save);
  save.flags[FLAG] = JSON.stringify({ ...prev, ...plan });
}

export function setPieceBoost(club: FootClub, plan?: SetPiecePlan): number {
  const p = plan ?? DEFAULT;
  const takers = [
    ...club.tactics.cornerTakers,
    ...club.tactics.freeKickTakers,
    ...club.tactics.penaltyTakers,
  ].filter(Boolean);
  const uniq = [...new Set(takers)];
  let skill = 0;
  let n = 0;
  for (const id of uniq.slice(0, 5)) {
    const pl = club.players.find(x => x.id === id);
    if (!pl) continue;
    skill += (pl.skills.passing + pl.skills.shooting) / 2;
    n++;
  }
  const avg = n ? skill / n : 65;
  const routineBonus =
    p.cornerRoutine === 'near_post' ? 1.02
      : p.cornerRoutine === 'short' ? 0.98
        : p.cornerRoutine === 'edge_box' ? 1.04
          : 1.03;
  return clamp((avg / 75) * (0.9 + p.emphasis / 200) * routineBonus, 0.85, 1.2);
}

export function bestSetPieceTakers(club: FootClub): FootPlayer[] {
  return club.players
    .slice()
    .sort((a, b) => (b.skills.passing + b.skills.shooting) - (a.skills.passing + a.skills.shooting))
    .slice(0, 8);
}

export function routineLabel(r: SetPieceRoutine): string {
  return ({
    near_post: 'Primo palo',
    far_post: 'Secondo palo',
    edge_box: 'Limite area',
    short: 'Corto',
    direct: 'Tiro diretto',
  })[r];
}

/** Auto-assign best takers if empty. */
export function ensureTakers(club: FootClub): void {
  const best = bestSetPieceTakers(club);
  if (!club.tactics.penaltyTakers.length) {
    club.tactics.penaltyTakers = best.slice(0, 3).map(p => p.id);
  }
  if (!club.tactics.freeKickTakers.length) {
    club.tactics.freeKickTakers = best.slice(0, 2).map(p => p.id);
  }
  if (!club.tactics.cornerTakers.length) {
    club.tactics.cornerTakers = best.slice(0, 2).map(p => p.id);
  }
}
