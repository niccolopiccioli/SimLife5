/**
 * Formation slots, auto best-XI, pitch coordinates and lineup helpers.
 */
import type { FootClub, FootPlayer, FootPosition, FootTactics } from '@/types';
import { clamp } from '@/lib/util/math';

export interface FormationSlot {
  index: number;
  role: FootPosition;
  label: string;
  /** 0..100 pitch coords (x left→right, y own-goal→opp) */
  x: number;
  y: number;
}

const F: Record<string, Omit<FormationSlot, 'index'>[]> = {
  '4-3-3': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RB', label: 'TD', x: 82, y: 28 },
    { role: 'CB', label: 'DC', x: 62, y: 24 },
    { role: 'CB', label: 'DC', x: 38, y: 24 },
    { role: 'LB', label: 'TS', x: 18, y: 28 },
    { role: 'CM', label: 'CC', x: 70, y: 48 },
    { role: 'CM', label: 'CC', x: 50, y: 44 },
    { role: 'CM', label: 'CC', x: 30, y: 48 },
    { role: 'RW', label: 'AD', x: 80, y: 72 },
    { role: 'ST', label: 'ATT', x: 50, y: 88 },
    { role: 'LW', label: 'AS', x: 20, y: 72 },
  ],
  '4-4-2': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RB', label: 'TD', x: 82, y: 28 },
    { role: 'CB', label: 'DC', x: 62, y: 24 },
    { role: 'CB', label: 'DC', x: 38, y: 24 },
    { role: 'LB', label: 'TS', x: 18, y: 28 },
    { role: 'RM', label: 'ED', x: 82, y: 52 },
    { role: 'CM', label: 'CC', x: 60, y: 48 },
    { role: 'CM', label: 'CC', x: 40, y: 48 },
    { role: 'LM', label: 'ES', x: 18, y: 52 },
    { role: 'ST', label: 'ATT', x: 60, y: 84 },
    { role: 'ST', label: 'ATT', x: 40, y: 84 },
  ],
  '4-2-3-1': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RB', label: 'TD', x: 82, y: 28 },
    { role: 'CB', label: 'DC', x: 62, y: 24 },
    { role: 'CB', label: 'DC', x: 38, y: 24 },
    { role: 'LB', label: 'TS', x: 18, y: 28 },
    { role: 'CDM', label: 'MED', x: 60, y: 42 },
    { role: 'CDM', label: 'MED', x: 40, y: 42 },
    { role: 'RM', label: 'TRD', x: 80, y: 62 },
    { role: 'CAM', label: 'TRQ', x: 50, y: 64 },
    { role: 'LM', label: 'TRS', x: 20, y: 62 },
    { role: 'ST', label: 'ATT', x: 50, y: 88 },
  ],
  '3-5-2': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'CB', label: 'DC', x: 70, y: 26 },
    { role: 'CB', label: 'DC', x: 50, y: 22 },
    { role: 'CB', label: 'DC', x: 30, y: 26 },
    { role: 'RWB', label: 'ED', x: 88, y: 48 },
    { role: 'CM', label: 'CC', x: 65, y: 50 },
    { role: 'CDM', label: 'MED', x: 50, y: 44 },
    { role: 'CM', label: 'CC', x: 35, y: 50 },
    { role: 'LWB', label: 'ES', x: 12, y: 48 },
    { role: 'ST', label: 'ATT', x: 60, y: 84 },
    { role: 'ST', label: 'ATT', x: 40, y: 84 },
  ],
  '3-4-3': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'CB', label: 'DC', x: 70, y: 26 },
    { role: 'CB', label: 'DC', x: 50, y: 22 },
    { role: 'CB', label: 'DC', x: 30, y: 26 },
    { role: 'RM', label: 'ED', x: 82, y: 50 },
    { role: 'CM', label: 'CC', x: 58, y: 48 },
    { role: 'CM', label: 'CC', x: 42, y: 48 },
    { role: 'LM', label: 'ES', x: 18, y: 50 },
    { role: 'RW', label: 'AD', x: 78, y: 76 },
    { role: 'ST', label: 'ATT', x: 50, y: 88 },
    { role: 'LW', label: 'AS', x: 22, y: 76 },
  ],
  '5-3-2': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RWB', label: 'ED', x: 88, y: 36 },
    { role: 'CB', label: 'DC', x: 68, y: 24 },
    { role: 'CB', label: 'DC', x: 50, y: 22 },
    { role: 'CB', label: 'DC', x: 32, y: 24 },
    { role: 'LWB', label: 'ES', x: 12, y: 36 },
    { role: 'CM', label: 'CC', x: 65, y: 52 },
    { role: 'CDM', label: 'MED', x: 50, y: 48 },
    { role: 'CM', label: 'CC', x: 35, y: 52 },
    { role: 'ST', label: 'ATT', x: 60, y: 84 },
    { role: 'ST', label: 'ATT', x: 40, y: 84 },
  ],
  '4-2-2-2': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RB', label: 'TD', x: 82, y: 28 },
    { role: 'CB', label: 'DC', x: 62, y: 24 },
    { role: 'CB', label: 'DC', x: 38, y: 24 },
    { role: 'LB', label: 'TS', x: 18, y: 28 },
    { role: 'CDM', label: 'MED', x: 60, y: 44 },
    { role: 'CDM', label: 'MED', x: 40, y: 44 },
    { role: 'CAM', label: 'TRD', x: 68, y: 64 },
    { role: 'CAM', label: 'TRS', x: 32, y: 64 },
    { role: 'ST', label: 'ATT', x: 58, y: 86 },
    { role: 'ST', label: 'ATT', x: 42, y: 86 },
  ],
  '4-1-4-1': [
    { role: 'GK', label: 'POR', x: 50, y: 8 },
    { role: 'RB', label: 'TD', x: 82, y: 28 },
    { role: 'CB', label: 'DC', x: 62, y: 24 },
    { role: 'CB', label: 'DC', x: 38, y: 24 },
    { role: 'LB', label: 'TS', x: 18, y: 28 },
    { role: 'CDM', label: 'MED', x: 50, y: 42 },
    { role: 'RM', label: 'ED', x: 82, y: 58 },
    { role: 'CM', label: 'CC', x: 60, y: 56 },
    { role: 'CM', label: 'CC', x: 40, y: 56 },
    { role: 'LM', label: 'ES', x: 18, y: 58 },
    { role: 'ST', label: 'ATT', x: 50, y: 88 },
  ],
};

const ROLE_FAMILY: Record<string, FootPosition[]> = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MID: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  ATT: ['ST', 'CF', 'LW', 'RW'],
};

function familyOf(pos: FootPosition): keyof typeof ROLE_FAMILY {
  if (pos === 'GK') return 'GK';
  if (ROLE_FAMILY.DEF.includes(pos)) return 'DEF';
  if (ROLE_FAMILY.MID.includes(pos)) return 'MID';
  return 'ATT';
}

function fitnessScore(p: FootPlayer): number {
  const inj = p.injured.some(i => !i.recovered) ? -40 : 0;
  const sus = p.suspended > 0 ? -100 : 0;
  return p.overall + p.form * 1.5 + (p.morale - 50) * 0.08 - p.fatigue * 0.12 + inj + sus;
}

function positionFit(p: FootPlayer, slot: FootPosition): number {
  if (p.position === slot) return 8;
  if (p.altPositions?.includes(slot)) return 5;
  if (familyOf(p.position) === familyOf(slot)) return 2;
  if (p.position === 'GK' || slot === 'GK') return -30;
  return -4;
}

export function formationSlots(formation: string): FormationSlot[] {
  const base = F[formation] ?? F['4-3-3'];
  return base.map((s, index) => ({ ...s, index }));
}

export function resolveLineup(club: FootClub): { starters: (FootPlayer | undefined)[]; bench: FootPlayer[] } {
  const slots = formationSlots(club.tactics.formation);
  const starters = slots.map((_, i) => club.players.find(p => p.id === club.tactics.starting11[i]));
  const used = new Set(club.tactics.starting11.filter(Boolean));
  const benchIds = club.tactics.bench.filter(id => !used.has(id));
  const bench = benchIds
    .map(id => club.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p);
  return { starters, bench };
}

export function autoPickBestXI(club: FootClub, excludeIds?: Set<string>): FootTactics {
  const slots = formationSlots(club.tactics.formation);
  const available = club.players
    .filter(p => !p.injured.some(i => !i.recovered) && p.suspended <= 0 && !excludeIds?.has(p.id))
    .slice();
  const used = new Set<string>();
  const starting11: string[] = [];

  for (const slot of slots) {
    let best: FootPlayer | undefined;
    let bestScore = -1e9;
    for (const p of available) {
      if (used.has(p.id)) continue;
      const score = fitnessScore(p) + positionFit(p, slot.role) * 3;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      used.add(best.id);
      starting11.push(best.id);
    } else {
      starting11.push('');
    }
  }

  const remaining = available
    .filter(p => !used.has(p.id))
    .sort((a, b) => fitnessScore(b) - fitnessScore(a));
  const bench = remaining.slice(0, 7).map(p => p.id);

  const xiPlayers = starting11
    .map(id => club.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p)
    .sort((a, b) => b.overall - a.overall);

  return {
    ...club.tactics,
    starting11,
    bench,
    captainId: (() => {
      if (club.tactics.captainId && used.has(club.tactics.captainId)) return club.tactics.captainId;
      return xiPlayers[0]?.id;
    })(),
    viceCaptainId: (() => {
      const cap = club.tactics.captainId && used.has(club.tactics.captainId)
        ? club.tactics.captainId
        : xiPlayers[0]?.id;
      if (club.tactics.viceCaptainId && used.has(club.tactics.viceCaptainId) && club.tactics.viceCaptainId !== cap) {
        return club.tactics.viceCaptainId;
      }
      return xiPlayers.find(p => p.id !== cap)?.id;
    })(),
    penaltyTakers: xiPlayers.slice(0, 5).map(p => p.id),
    freeKickTakers: xiPlayers.slice(0, 3).map(p => p.id),
    cornerTakers: xiPlayers.slice(0, 2).map(p => p.id),
  };
}

export function setFormation(club: FootClub, formation: string): void {
  club.tactics.formation = formation;
  club.tactics = autoPickBestXI(club);
}

export function assignSlot(club: FootClub, slotIndex: number, playerId: string): void {
  const xi = club.tactics.starting11.slice();
  while (xi.length < 11) xi.push('');
  const prevIdx = xi.indexOf(playerId);
  const displaced = xi[slotIndex];
  if (prevIdx >= 0) {
    xi[prevIdx] = displaced || '';
  } else {
    club.tactics.bench = club.tactics.bench.filter(id => id !== playerId);
    if (displaced) {
      if (!club.tactics.bench.includes(displaced)) club.tactics.bench.unshift(displaced);
    }
  }
  xi[slotIndex] = playerId;
  club.tactics.starting11 = xi;
  club.tactics.bench = club.tactics.bench.filter(id => !xi.includes(id)).slice(0, 7);
}

export function lineupChemistry(club: FootClub): number {
  const slots = formationSlots(club.tactics.formation);
  let fit = 0;
  let n = 0;
  for (let i = 0; i < slots.length; i++) {
    const p = club.players.find(x => x.id === club.tactics.starting11[i]);
    if (!p) continue;
    n++;
    fit += positionFit(p, slots[i].role);
  }
  if (!n) return 50;
  const avgFit = fit / n;
  const fatigue = avg(
    club.tactics.starting11
      .map(id => club.players.find(p => p.id === id)?.fatigue ?? 50)
      .filter(v => v != null),
  );
  return clamp(Math.round(55 + avgFit * 3 - fatigue * 0.15), 20, 99);
}

function avg(arr: number[]): number {
  if (!arr.length) return 50;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export function availableForSlot(club: FootClub, slotIndex: number): FootPlayer[] {
  const slot = formationSlots(club.tactics.formation)[slotIndex];
  if (!slot) return club.players;
  return club.players
    .filter(p => !p.injured.some(i => !i.recovered) && p.suspended <= 0)
    .slice()
    .sort((a, b) => {
      const sa = fitnessScore(a) + positionFit(a, slot.role) * 4;
      const sb = fitnessScore(b) + positionFit(b, slot.role) * 4;
      return sb - sa;
    });
}
