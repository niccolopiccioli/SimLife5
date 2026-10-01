/**
 * Hireable tennis support staff (coach, physio, mental, analyst).
 */
import type { Save } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';

export interface TennisStaffMember {
  id: string;
  firstName: string;
  lastName: string;
  role: 'head_coach' | 'physio' | 'mental' | 'analyst' | 'fitness';
  level: number;
  wage: number;
  nationality: string;
}

const FLAG = 'tennis_staff_json';

export function getTennisStaff(save: Save): TennisStaffMember[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function setTennisStaff(save: Save, staff: TennisStaffMember[]): void {
  save.flags[FLAG] = JSON.stringify(staff);
}

export function generateStaffCandidates(rng: Rng, n = 6): TennisStaffMember[] {
  const roles: TennisStaffMember['role'][] = ['head_coach', 'physio', 'mental', 'analyst', 'fitness'];
  return Array.from({ length: n }, () => {
    const role = rng.pick(roles);
    const nat = rng.pick(['IT', 'ES', 'FR', 'GB', 'US', 'AR', 'DE']);
    const pool = NAME_POOLS[nat] ?? NAME_POOLS.WORLD;
    const level = rng.int(1, 5);
    return {
      id: uid('tstf'),
      firstName: pickFirstName(rng, pool),
      lastName: pickLastName(rng, pool),
      role,
      level,
      wage: 40_000 + level * 35_000 + rng.int(0, 20_000),
      nationality: nat,
    };
  });
}

export function hireTennisStaff(save: Save, member: TennisStaffMember): { ok: boolean; message: string } {
  const staff = getTennisStaff(save);
  if (staff.some(s => s.role === member.role)) {
    return { ok: false, message: `Hai già un ${roleLabel(member.role)}` };
  }
  if (save.finances.balance < member.wage / 4) {
    return { ok: false, message: 'Liquidità insufficiente' };
  }
  staff.push(member);
  setTennisStaff(save, staff);
  save.finances.balance -= Math.round(member.wage / 12);
  save.finances.projectedMonthlyExpense += Math.round(member.wage / 12);
  emitNews(save, `Nuovo staff: ${member.firstName} ${member.lastName}`,
    `${roleLabel(member.role)} · liv.${member.level}`, 'general');
  applyStaffBoost(save, member, true);
  return { ok: true, message: 'Assunto!' };
}

export function fireTennisStaff(save: Save, id: string): void {
  const staff = getTennisStaff(save);
  const m = staff.find(s => s.id === id);
  if (!m) return;
  setTennisStaff(save, staff.filter(s => s.id !== id));
  save.finances.projectedMonthlyExpense = Math.max(0, save.finances.projectedMonthlyExpense - Math.round(m.wage / 12));
  emitNews(save, `Rescisso: ${m.firstName} ${m.lastName}`, roleLabel(m.role), 'general');
}

function applyStaffBoost(save: Save, m: TennisStaffMember, onHire: boolean): void {
  if (!save.tennis) return;
  const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
  if (!p) return;
  const boost = (onHire ? 0.3 : 0.1) * m.level;
  if (m.role === 'head_coach') {
    p.technical.forehand = clamp(p.technical.forehand + boost, 25, 99);
    p.technical.backhand = clamp(p.technical.backhand + boost, 25, 99);
  } else if (m.role === 'mental') {
    p.mental.pressure = clamp(p.mental.pressure + boost, 25, 99);
    p.confidence = clamp(p.confidence + 3, 0, 100);
  } else if (m.role === 'fitness' || m.role === 'physio') {
    p.physical.endurance = clamp(p.physical.endurance + boost, 25, 99);
    p.physical.recovery = clamp(p.physical.recovery + boost, 25, 99);
  } else if (m.role === 'analyst') {
    p.mental.concentration = clamp(p.mental.concentration + boost, 25, 99);
  }
}

export function roleLabel(r: TennisStaffMember['role']): string {
  return ({
    head_coach: 'Coach principale',
    physio: 'Fisio',
    mental: 'Mental coach',
    analyst: 'Analista',
    fitness: 'Preparatore',
  })[r];
}

/** Weekly passive benefit from tennis staff. */
export function tickTennisStaff(save: Save): void {
  const staff = getTennisStaff(save);
  if (!staff.length || !save.tennis) return;
  const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
  if (!p) return;
  const physio = staff.find(s => s.role === 'physio' || s.role === 'fitness');
  if (physio) p.fatigue = Math.max(0, p.fatigue - physio.level);
  const mental = staff.find(s => s.role === 'mental');
  if (mental) p.confidence = clamp(p.confidence + mental.level * 0.3, 0, 100);
}
