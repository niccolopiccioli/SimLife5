/**
 * F1 junior academy: develop rookies and promote to free agency / seat.
 */
import type { Save, F1Driver } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';

export interface AcademyDriver {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string;
  age: number;
  potential: number;
  pace: number;
  weeksInAcademy: number;
  ready: boolean;
}

const FLAG = 'f1_academy_json';

export function getAcademy(save: Save): AcademyDriver[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setAcademy(save: Save, list: AcademyDriver[]): void {
  save.flags[FLAG] = JSON.stringify(list.slice(0, 8));
}

export function ensureAcademy(save: Save, rng: Rng): AcademyDriver[] {
  let list = getAcademy(save);
  if (list.length >= 3) return list;
  while (list.length < 3) {
    const nat = rng.pick(['IT', 'GB', 'DE', 'FR', 'JP', 'BR', 'US', 'NL']);
    const pool = NAME_POOLS[nat] ?? NAME_POOLS.WORLD;
    list.push({
      id: uid('acd'),
      firstName: pickFirstName(rng, pool),
      lastName: pickLastName(rng, pool),
      nationality: nat,
      age: rng.int(17, 22),
      potential: rng.int(72, 92),
      pace: rng.int(55, 78),
      weeksInAcademy: 0,
      ready: false,
    });
  }
  setAcademy(save, list);
  return list;
}

export function tickAcademyWeekly(save: Save, rng: Rng): void {
  if (save.sport !== 'f1' || !save.teamId) return;
  const list = ensureAcademy(save, rng);
  for (const d of list) {
    d.weeksInAcademy += 1;
    if (rng.bool(0.4)) d.pace = clamp(d.pace + rng.float(0.2, 0.8), 50, d.potential);
    if (d.weeksInAcademy >= 12 && d.pace >= 70) d.ready = true;
  }
  setAcademy(save, list);
}

export function promoteAcademyDriver(save: Save, academyId: string, rng: Rng): { ok: boolean; message: string } {
  if (!save.f1 || !save.teamId) return { ok: false, message: 'Solo Team Principal' };
  const list = getAcademy(save);
  const idx = list.findIndex(d => d.id === academyId);
  if (idx < 0) return { ok: false, message: 'Pilota non trovato' };
  const a = list[idx];
  if (!a.ready && a.pace < 72) return { ok: false, message: 'Non ancora pronto (serve pace 72+ o flag ready)' };

  const team = save.f1.teams.find(t => t.id === save.teamId);
  if (!team) return { ok: false, message: 'Team non trovato' };

  const driver: F1Driver = {
    id: uid('drv'),
    kind: 'f1_driver',
    firstName: a.firstName,
    lastName: a.lastName,
    nationality: a.nationality,
    birthDate: `${save.world.year - a.age}-03-15`,
    heightCm: rng.int(168, 185),
    weightKg: rng.int(62, 78),
    form: 0,
    fatigue: 10,
    morale: 70,
    confidence: 60,
    number: rng.int(2, 99),
    helmetColor: '#' + Math.floor(rng.float(0, 1) * 0xffffff).toString(16).padStart(6, '0'),
    reputation: Math.round(a.pace * 0.7),
    skills: {
      pureSpeed: a.pace,
      qualifying: a.pace - 2,
      race: a.pace - 1,
      tyreMgmt: clamp(a.pace - 5, 40, 95),
      overtaking: clamp(a.pace - 4, 40, 95),
      defending: clamp(a.pace - 3, 40, 95),
      consistency: clamp(a.pace - 6, 40, 95),
      concentration: clamp(a.pace - 2, 40, 95),
      pressureHandling: clamp(a.pace - 8, 40, 95),
      technicalFeedback: clamp(a.pace - 3, 40, 95),
    },
    value: Math.round(a.potential * 80_000),
    wage: Math.round(200_000 + a.pace * 8_000),
    contractUntil: save.world.year + 2,
    bonusWin: 50_000,
    bonusPodium: 20_000,
    injured: [],
    seasonStats: { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnfs: 0, fastestLaps: 0, avgPosition: 0, bestFinish: 99 },
    careerStats: { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnfs: 0, fastestLaps: 0, avgPosition: 0, bestFinish: 99 },
    history: [],
  };

  // Seat 2 swap → free agent
  if (team.drivers.length >= 2) {
    const dropped = team.drivers[1];
    save.f1.freeAgentDrivers.unshift(dropped);
    team.drivers[1] = driver;
    team.driverIds[1] = driver.id;
  } else {
    team.drivers.push(driver);
    team.driverIds.push(driver.id);
  }

  list.splice(idx, 1);
  setAcademy(save, list);
  emitNews(save, `Promosso dall'Academy: ${driver.firstName} ${driver.lastName}`,
    `Entra nel sedile ${team.shortName}.`, 'sport');
  return { ok: true, message: `${driver.lastName} in Formula 1!` };
}
