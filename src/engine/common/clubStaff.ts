/**
 * Football / F1 staff marketplace: hire, fire, upgrade and weekly effects.
 */
import type { Save, FootStaffMember, F1StaffMember } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';

const FOOT_ROLES: FootStaffMember['role'][] = [
  'assistant', 'fitness', 'gk_coach', 'scout', 'analyst', 'physio', 'youth_head',
];

const F1_ROLES: F1StaffMember['role'][] = [
  'chief_engineer', 'aero_head', 'race_engineer', 'strategist', 'mechanic_lead', 'pitcrew_lead',
];

const CAND_FLAG = 'staff_candidates_json';

export function footRoleLabel(r: FootStaffMember['role']): string {
  return ({
    assistant: 'Vice allenatore',
    fitness: 'Preparatore atletico',
    gk_coach: 'Prep. portieri',
    scout: 'Capo scout',
    analyst: 'Analista video',
    physio: 'Fisioterapista',
    youth_head: 'Resp. giovanili',
  })[r] ?? r;
}

export function f1RoleLabel(r: F1StaffMember['role']): string {
  return ({
    chief_engineer: 'Chief engineer',
    aero_head: 'Capo aero',
    race_engineer: 'Race engineer',
    strategist: 'Stratega',
    mechanic_lead: 'Capo meccanici',
    pitcrew_lead: 'Capo pit-stop',
  })[r] ?? r;
}

export function getStaffCandidates(save: Save): FootStaffMember[] | F1StaffMember[] {
  try {
    const raw = save.flags[CAND_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setCandidates(save: Save, list: unknown[]): void {
  save.flags[CAND_FLAG] = JSON.stringify(list);
}

export function refreshStaffCandidates(save: Save, rng: Rng): void {
  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    const country = club?.country ?? 'IT';
    const pool = NAME_POOLS[country] ?? NAME_POOLS.WORLD;
    const list: FootStaffMember[] = Array.from({ length: 6 }, () => {
      const role = rng.pick(FOOT_ROLES);
      const level = rng.int(1, 5);
      return {
        id: uid('stf'),
        kind: 'staff',
        firstName: pickFirstName(rng, pool),
        lastName: pickLastName(rng, pool),
        nationality: country,
        birthDate: `${rng.int(1968, 1992)}-01-01`,
        role,
        level,
        wage: 60_000 + level * 55_000 + rng.int(0, 40_000),
        contractUntil: save.world.year + rng.int(1, 3),
        specialization: role,
      };
    });
    setCandidates(save, list);
    return;
  }
  if (save.sport === 'f1' && save.f1) {
    const list: F1StaffMember[] = Array.from({ length: 5 }, () => {
      const role = rng.pick(F1_ROLES);
      const level = rng.int(1, 5);
      const nat = rng.pick(['IT', 'GB', 'DE', 'FR', 'US', 'JP']);
      const pool = NAME_POOLS[nat] ?? NAME_POOLS.WORLD;
      return {
        id: uid('f1stf'),
        firstName: pickFirstName(rng, pool),
        lastName: pickLastName(rng, pool),
        nationality: nat,
        birthDate: `${rng.int(1970, 1995)}-01-01`,
        role,
        level,
        wage: 120_000 + level * 90_000 + rng.int(0, 50_000),
      };
    });
    setCandidates(save, list);
  }
}

export function hireFootStaff(save: Save, member: FootStaffMember): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'Club non trovato' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return { ok: false, message: 'Club non trovato' };
  if (club.staff.some(s => s.role === member.role)) {
    return { ok: false, message: `Ruolo già coperto: ${footRoleLabel(member.role)}` };
  }
  const signing = Math.round(member.wage / 10);
  if (save.finances.balance < signing) return { ok: false, message: 'Liquidità insufficiente' };
  club.staff.push(member);
  save.finances.balance -= signing;
  save.finances.projectedMonthlyExpense += Math.round(member.wage / 12);
  save.finances.ledger.unshift({
    id: uid('led'), date: save.world.date, category: 'wages',
    label: `Assunzione ${member.firstName} ${member.lastName}`, amount: -signing,
  });
  // prune candidate
  const cands = getStaffCandidates(save) as FootStaffMember[];
  setCandidates(save, cands.filter(c => c.id !== member.id));
  emitNews(save, `Nuovo staff: ${member.firstName} ${member.lastName}`,
    `${footRoleLabel(member.role)} · liv.${member.level}`, 'general');
  applyFootStaffOnHire(club, member);
  return { ok: true, message: 'Assunto in organico!' };
}

export function fireFootStaff(save: Save, staffId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return { ok: false, message: 'N/A' };
  const idx = club.staff.findIndex(s => s.id === staffId);
  if (idx < 0) return { ok: false, message: 'Non trovato' };
  const m = club.staff[idx];
  const severance = Math.round(m.wage / 8);
  club.staff.splice(idx, 1);
  save.finances.balance -= severance;
  save.finances.projectedMonthlyExpense = Math.max(0, save.finances.projectedMonthlyExpense - Math.round(m.wage / 12));
  emitNews(save, `Rescissione: ${m.firstName} ${m.lastName}`, footRoleLabel(m.role), 'general');
  return { ok: true, message: `Licenziato (buonuscita ${severance.toLocaleString('it-IT')} €)` };
}

export function hireF1Staff(save: Save, member: F1StaffMember): { ok: boolean; message: string } {
  if (!save.f1 || !save.teamId) return { ok: false, message: 'Scuderia non trovata' };
  const team = save.f1.teams.find(t => t.id === save.teamId);
  if (!team) return { ok: false, message: 'Scuderia non trovata' };
  if (team.staff.some(s => s.role === member.role)) {
    return { ok: false, message: `Ruolo già coperto: ${f1RoleLabel(member.role)}` };
  }
  const cost = Math.round(member.wage / 8);
  if (team.budget * 1_000_000 < cost && save.finances.balance < cost) {
    return { ok: false, message: 'Budget insufficiente' };
  }
  team.staff.push(member);
  if (team.budget * 1_000_000 >= cost) team.budget -= cost / 1_000_000;
  else save.finances.balance -= cost;
  const cands = getStaffCandidates(save) as F1StaffMember[];
  setCandidates(save, cands.filter(c => c.id !== member.id));
  emitNews(save, `Staff F1: ${member.firstName} ${member.lastName}`, f1RoleLabel(member.role), 'general');
  if (member.role === 'aero_head') team.car.aero = clamp(team.car.aero + member.level * 0.4, 1, 99);
  if (member.role === 'pitcrew_lead') team.morale = clamp(team.morale + 2, 0, 100);
  return { ok: true, message: 'In squadra tecnica!' };
}

export function fireF1Staff(save: Save, staffId: string): void {
  if (!save.f1 || !save.teamId) return;
  const team = save.f1.teams.find(t => t.id === save.teamId);
  if (!team) return;
  team.staff = team.staff.filter(s => s.id !== staffId);
}

function applyFootStaffOnHire(club: { players: { morale: number; fatigue: number }[] }, m: FootStaffMember): void {
  if (m.role === 'fitness') {
    for (const p of club.players) p.fatigue = clamp(p.fatigue - 2, 0, 100);
  } else if (m.role === 'physio') {
    for (const p of club.players) p.morale = clamp(p.morale + 1, 0, 100);
  } else if (m.role === 'assistant') {
    for (const p of club.players.slice(0, 11)) p.morale = clamp(p.morale + 2, 0, 100);
  }
}

/** Weekly passive benefits from high-level staff. */
export function tickClubStaffWeekly(save: Save, rng: Rng): void {
  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (!club) return;
    for (const s of club.staff) {
      if (s.role === 'fitness' && s.level >= 3) {
        for (const p of club.players) p.fatigue = clamp(p.fatigue - 1 - (s.level - 3), 0, 100);
      }
      if (s.role === 'youth_head' && s.level >= 4 && save.football.youthPool.length && rng.bool(0.15)) {
        const y = rng.pick(save.football.youthPool);
        y.potential = clamp(y.potential + 1, y.overall, 94);
      }
      if (s.role === 'scout' && s.level >= 3) {
        const credits = Number(save.flags.scoutCredits ?? 3);
        if (rng.bool(0.2)) save.flags.scoutCredits = credits + 1;
      }
      if (s.role === 'physio') {
        for (const p of club.players) {
          for (const inj of p.injured) {
            if (!inj.recovered && s.level >= 3 && rng.bool(0.08 * s.level)) {
              inj.elapsedDays += 1;
            }
          }
        }
      }
    }
  }
  if (save.sport === 'f1' && save.f1 && save.teamId) {
    const team = save.f1.teams.find(t => t.id === save.teamId);
    if (!team) return;
    for (const s of team.staff) {
      if (s.role === 'chief_engineer' && s.level >= 4 && rng.bool(0.1)) {
        team.car.reliability = clamp(team.car.reliability + 0.3, 1, 99);
      }
      if (s.role === 'strategist') {
        team.morale = clamp(team.morale + 0.5, 0, 100);
      }
    }
  }
}
