/**
 * Football club infrastructure: stadium, training ground, youth academy, medical.
 * Levels drive matchday income, youth growth and injury recovery.
 */
import type { Save } from '@/types';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { uid } from '@/lib/util/id';

export type FacilityKind = 'stadium' | 'training' | 'youth' | 'medical' | 'scouting';

export interface ClubFacility {
  kind: FacilityKind;
  name: string;
  level: number; // 1..5
  upgradeCost: number;
}

export interface ClubInfra {
  facilities: ClubFacility[];
}

const FLAG = 'club_infra_json';

const DEFAULTS: Omit<ClubFacility, 'level' | 'upgradeCost'>[] = [
  { kind: 'stadium', name: 'Stadio' },
  { kind: 'training', name: 'Centro sportivo' },
  { kind: 'youth', name: 'Settore giovanile' },
  { kind: 'medical', name: 'Centro medico' },
  { kind: 'scouting', name: 'Rete scouting' },
];

export function getClubInfra(save: Save): ClubInfra {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  const base = save.football?.clubs.find(c => c.id === save.clubId)?.facilities ?? 2;
  return {
    facilities: DEFAULTS.map(d => ({
      ...d,
      level: clamp(base + (d.kind === 'stadium' ? 0 : d.kind === 'youth' ? -1 : 0), 1, 5),
      upgradeCost: Math.round(2_000_000 * Math.pow(1.7, Math.max(0, base - 1)) * (d.kind === 'stadium' ? 2.2 : 1)),
    })),
  };
}

function setInfra(save: Save, infra: ClubInfra): void {
  save.flags[FLAG] = JSON.stringify(infra);
  // Mirror stadium level into club.facilities average
  if (save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      const avg = Math.round(infra.facilities.reduce((s, f) => s + f.level, 0) / infra.facilities.length);
      club.facilities = clamp(avg, 1, 5);
    }
  }
}

export function upgradeFacility(save: Save, kind: FacilityKind): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'Solo calcio allenatore' };
  const infra = getClubInfra(save);
  const f = infra.facilities.find(x => x.kind === kind);
  if (!f) return { ok: false, message: 'Struttura non trovata' };
  if (f.level >= 5) return { ok: false, message: 'Livello massimo' };
  if (save.finances.balance < f.upgradeCost) return { ok: false, message: 'Fondi insufficienti' };

  save.finances.balance -= f.upgradeCost;
  save.finances.ledger.unshift({
    id: uid('led'), date: save.world.date, category: 'facilities',
    label: `Upgrade ${f.name} → liv.${f.level + 1}`, amount: -f.upgradeCost,
  });
  f.level += 1;
  f.upgradeCost = Math.round(f.upgradeCost * 1.75);

  if (kind === 'stadium') {
    const club = save.football.clubs.find(c => c.id === save.clubId)!;
    club.stadiumCapacity = Math.round(club.stadiumCapacity * 1.08);
  }
  if (kind === 'scouting') {
    const credits = Number(save.flags.scoutCredits ?? 3);
    save.flags.scoutCredits = credits + 2;
  }

  setInfra(save, infra);
  emitNews(save, `${f.name} potenziato (liv.${f.level})`, `Investimento in infrastrutture.`, 'finance');
  return { ok: true, message: `${f.name} → livello ${f.level}` };
}

export function facilityBonus(save: Save, kind: FacilityKind): number {
  const f = getClubInfra(save).facilities.find(x => x.kind === kind);
  return f ? f.level : 1;
}

/** Weekly passive from training/medical/youth. */
export function tickClubFacilitiesWeekly(save: Save): void {
  if (save.sport !== 'football' || !save.clubId || !save.football) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return;
  const train = facilityBonus(save, 'training');
  const med = facilityBonus(save, 'medical');
  const youth = facilityBonus(save, 'youth');

  if (train >= 3) {
    for (const p of club.players) {
      p.fatigue = clamp(p.fatigue - (train - 2), 0, 100);
      if (train >= 4 && p.form < 2) p.form = clamp(p.form + 0.05, -3, 3);
    }
  }
  if (med >= 3) {
    for (const p of club.players) {
      for (const inj of p.injured) {
        if (!inj.recovered) inj.elapsedDays += med >= 5 ? 2 : 1;
      }
    }
  }
  if (youth >= 4 && save.football.youthPool.length) {
    for (const y of save.football.youthPool.slice(0, 5)) {
      if (y.potential < 92 && Math.random() < 0.08) y.potential = clamp(y.potential + 1, y.overall, 94);
    }
  }
}

export function facilityLabel(k: FacilityKind): string {
  return ({
    stadium: 'Stadio',
    training: 'Centro sportivo',
    youth: 'Giovanili',
    medical: 'Medico',
    scouting: 'Scouting',
  })[k];
}
