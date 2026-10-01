import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import type {
  F1Circuit, F1Driver, F1DriverSkills, F1Team, F1CarSpec, F1Facility,
  F1StaffMember, F1SeasonStats, KeyPlayer, BoardExpectations,
} from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { avatarDataUri } from '@/lib/util/placeholder';

const START_YEAR = new Date().getFullYear();
export const F1_SEASON_START = `${START_YEAR}-03-05`;

interface TeamSeed {
  name: string; short: string; country: string; color: string; reputation: number; budget: number;
  car: Omit<F1CarSpec, 'performance'>;
  drivers?: { first: string; last: string; nat: string; number: number }[];
  /** Secondary brand accent from logo (gradients / UI). */
  accent?: string;
  /** Logo needs a light plate to stay readable (dark wordmarks). */
  logoOnLight?: boolean;
}

/** Official-ish F1 brand palette (logo / liveries). */
export const F1_TEAM_BRAND: Record<string, { color: string; accent: string; logoOnLight: boolean }> = {
  RBR: { color: '#3671C6', accent: '#E10600', logoOnLight: false },
  FER: { color: '#E8002D', accent: '#FFF200', logoOnLight: false },
  MCL: { color: '#FF8000', accent: '#111111', logoOnLight: false },
  MER: { color: '#00D2BE', accent: '#C8CCD0', logoOnLight: true },
  AST: { color: '#006F62', accent: '#CEDC00', logoOnLight: true },
  ALP: { color: '#FF87BC', accent: '#0C1C2C', logoOnLight: false },
  VCB: { color: '#1634CB', accent: '#FFFFFF', logoOnLight: false },
  WIL: { color: '#00A0DE', accent: '#041E42', logoOnLight: false },
  SAU: { color: '#00E701', accent: '#111111', logoOnLight: true },
  HAA: { color: '#E6002D', accent: '#B6BABD', logoOnLight: false },
};

const TEAM_SEEDS: TeamSeed[] = [
  { name: 'Oracle Red Bull Racing', short: 'RBR', country: 'AT', color: F1_TEAM_BRAND.RBR.color, accent: F1_TEAM_BRAND.RBR.accent, logoOnLight: false, reputation: 95, budget: 300, car: { engine: 95, aero: 96, chassis: 94, suspension: 92, cooling: 92, reliability: 93, weight: 91, tyre: 92 }, drivers: [{ first: 'Max', last: 'Verstappen', nat: 'NL', number: 1 }, { first: 'Liam', last: 'Lawson', nat: 'NZ', number: 30 }] },
  { name: 'Scuderia Ferrari HP', short: 'FER', country: 'IT', color: F1_TEAM_BRAND.FER.color, accent: F1_TEAM_BRAND.FER.accent, logoOnLight: false, reputation: 92, budget: 280, car: { engine: 92, aero: 90, chassis: 92, suspension: 90, cooling: 88, reliability: 86, weight: 90, tyre: 89 }, drivers: [{ first: 'Charles', last: 'Leclerc', nat: 'MC', number: 16 }, { first: 'Lewis', last: 'Hamilton', nat: 'GB', number: 44 }] },
  { name: 'McLaren F1 Team', short: 'MCL', country: 'GB', color: F1_TEAM_BRAND.MCL.color, accent: F1_TEAM_BRAND.MCL.accent, logoOnLight: false, reputation: 94, budget: 290, car: { engine: 90, aero: 95, chassis: 93, suspension: 94, cooling: 91, reliability: 94, weight: 92, tyre: 93 }, drivers: [{ first: 'Lando', last: 'Norris', nat: 'GB', number: 4 }, { first: 'Oscar', last: 'Piastri', nat: 'AU', number: 81 }] },
  { name: 'Mercedes-AMG Petronas', short: 'MER', country: 'DE', color: F1_TEAM_BRAND.MER.color, accent: F1_TEAM_BRAND.MER.accent, logoOnLight: true, reputation: 90, budget: 270, car: { engine: 93, aero: 88, chassis: 90, suspension: 89, cooling: 90, reliability: 92, weight: 88, tyre: 90 }, drivers: [{ first: 'George', last: 'Russell', nat: 'GB', number: 63 }, { first: 'Kimi', last: 'Antonelli', nat: 'IT', number: 12 }] },
  { name: 'Aston Martin Aramco', short: 'AST', country: 'GB', color: F1_TEAM_BRAND.AST.color, accent: F1_TEAM_BRAND.AST.accent, logoOnLight: true, reputation: 82, budget: 220, car: { engine: 86, aero: 84, chassis: 85, suspension: 84, cooling: 83, reliability: 85, weight: 83, tyre: 84 }, drivers: [{ first: 'Fernando', last: 'Alonso', nat: 'ES', number: 14 }, { first: 'Lance', last: 'Stroll', nat: 'CA', number: 18 }] },
  { name: 'BWT Alpine F1 Team', short: 'ALP', country: 'FR', color: F1_TEAM_BRAND.ALP.color, accent: F1_TEAM_BRAND.ALP.accent, logoOnLight: false, reputation: 78, budget: 200, car: { engine: 84, aero: 82, chassis: 82, suspension: 82, cooling: 82, reliability: 80, weight: 82, tyre: 82 }, drivers: [{ first: 'Pierre', last: 'Gasly', nat: 'FR', number: 10 }, { first: 'Jack', last: 'Doohan', nat: 'AU', number: 7 }] },
  { name: 'Visa Cash App RB', short: 'VCB', country: 'IT', color: F1_TEAM_BRAND.VCB.color, accent: F1_TEAM_BRAND.VCB.accent, logoOnLight: false, reputation: 76, budget: 160, car: { engine: 80, aero: 80, chassis: 80, suspension: 80, cooling: 80, reliability: 82, weight: 80, tyre: 80 }, drivers: [{ first: 'Yuki', last: 'Tsunoda', nat: 'JP', number: 22 }, { first: 'Isack', last: 'Hadjar', nat: 'FR', number: 6 }] },
  { name: 'Williams Racing', short: 'WIL', country: 'GB', color: F1_TEAM_BRAND.WIL.color, accent: F1_TEAM_BRAND.WIL.accent, logoOnLight: false, reputation: 72, budget: 150, car: { engine: 78, aero: 78, chassis: 78, suspension: 78, cooling: 78, reliability: 80, weight: 78, tyre: 78 }, drivers: [{ first: 'Alexander', last: 'Albon', nat: 'TH', number: 23 }, { first: 'Carlos', last: 'Sainz', nat: 'ES', number: 55 }] },
  { name: 'Stake F1 Kick Sauber', short: 'SAU', country: 'CH', color: F1_TEAM_BRAND.SAU.color, accent: F1_TEAM_BRAND.SAU.accent, logoOnLight: true, reputation: 70, budget: 140, car: { engine: 76, aero: 76, chassis: 76, suspension: 76, cooling: 76, reliability: 78, weight: 76, tyre: 76 }, drivers: [{ first: 'Nico', last: 'Hülkenberg', nat: 'DE', number: 27 }, { first: 'Gabriel', last: 'Bortoleto', nat: 'BR', number: 5 }] },
  { name: 'MoneyGram Haas F1 Team', short: 'HAA', country: 'US', color: F1_TEAM_BRAND.HAA.color, accent: F1_TEAM_BRAND.HAA.accent, logoOnLight: false, reputation: 68, budget: 120, car: { engine: 74, aero: 74, chassis: 74, suspension: 74, cooling: 74, reliability: 76, weight: 74, tyre: 74 }, drivers: [{ first: 'Esteban', last: 'Ocon', nat: 'FR', number: 31 }, { first: 'Oliver', last: 'Bearman', nat: 'GB', number: 87 }] },
];

/** Seed circuits (export for track-layout gating / tooling). */
export const CIRCUITS_SEED: Omit<F1Circuit, 'id'>[] = [
  { name: 'Melbourne Park', gpName: 'Australian Grand Prix', country: 'AU', laps: 58, lengthKm: 5.303, type: 'hybrid', overtaking: 55, tyreStress: 50, fuelConsumption: 60 },
  { name: 'Shanghai International', gpName: 'Chinese Grand Prix', country: 'CN', laps: 56, lengthKm: 5.451, type: 'permanent', overtaking: 65, tyreStress: 60, fuelConsumption: 65 },
  { name: 'Suzuka International', gpName: 'Japanese Grand Prix', country: 'JP', laps: 53, lengthKm: 5.807, type: 'permanent', overtaking: 50, tyreStress: 65, fuelConsumption: 70 },
  { name: 'Bahrain International', gpName: 'Bahrain Grand Prix', country: 'BH', laps: 57, lengthKm: 5.412, type: 'permanent', overtaking: 70, tyreStress: 65, fuelConsumption: 60 },
  { name: 'Jeddah Corniche', gpName: 'Saudi Arabian Grand Prix', country: 'SA', laps: 50, lengthKm: 6.174, type: 'street', overtaking: 40, tyreStress: 55, fuelConsumption: 70 },
  { name: 'Miami International Autodrome', gpName: 'Miami Grand Prix', country: 'US', laps: 57, lengthKm: 5.412, type: 'street', overtaking: 55, tyreStress: 60, fuelConsumption: 65 },
  { name: 'Monte Carlo', gpName: 'Monaco Grand Prix', country: 'MC', laps: 78, lengthKm: 3.337, type: 'street', overtaking: 18, tyreStress: 35, fuelConsumption: 50 },
  { name: 'Gilles Villeneuve', gpName: 'Canadian Grand Prix', country: 'CA', laps: 70, lengthKm: 4.361, type: 'permanent', overtaking: 60, tyreStress: 60, fuelConsumption: 65 },
  { name: 'Catalunya', gpName: 'Barcelona-Catalunya Grand Prix', country: 'ES', laps: 66, lengthKm: 4.657, type: 'permanent', overtaking: 45, tyreStress: 65, fuelConsumption: 65 },
  { name: 'Red Bull Ring', gpName: 'Austrian Grand Prix', country: 'AT', laps: 71, lengthKm: 4.318, type: 'permanent', overtaking: 60, tyreStress: 55, fuelConsumption: 60 },
  { name: 'Silverstone', gpName: 'British Grand Prix', country: 'GB', laps: 52, lengthKm: 5.891, type: 'permanent', overtaking: 60, tyreStress: 75, fuelConsumption: 75 },
  { name: 'Spa-Francorchamps', gpName: 'Belgian Grand Prix', country: 'BE', laps: 44, lengthKm: 7.004, type: 'permanent', overtaking: 55, tyreStress: 80, fuelConsumption: 80 },
  { name: 'Hungaroring', gpName: 'Hungarian Grand Prix', country: 'HU', laps: 70, lengthKm: 4.381, type: 'permanent', overtaking: 30, tyreStress: 60, fuelConsumption: 60 },
  { name: 'Zandvoort', gpName: 'Dutch Grand Prix', country: 'NL', laps: 72, lengthKm: 4.259, type: 'hybrid', overtaking: 35, tyreStress: 65, fuelConsumption: 65 },
  { name: 'Monza', gpName: 'Italian Grand Prix', country: 'IT', laps: 53, lengthKm: 5.793, type: 'permanent', overtaking: 70, tyreStress: 75, fuelConsumption: 70 },
  { name: 'IFEMA Madrid', gpName: 'Spanish Grand Prix', country: 'ES', laps: 66, lengthKm: 5.474, type: 'street', overtaking: 40, tyreStress: 55, fuelConsumption: 60 },
  { name: 'Baku City', gpName: 'Azerbaijan Grand Prix', country: 'AZ', laps: 51, lengthKm: 6.003, type: 'street', overtaking: 45, tyreStress: 70, fuelConsumption: 70 },
  { name: 'Marina Bay', gpName: 'Singapore Grand Prix', country: 'SG', laps: 62, lengthKm: 4.940, type: 'street', overtaking: 45, tyreStress: 70, fuelConsumption: 75 },
  { name: 'Circuit of the Americas', gpName: 'United States Grand Prix', country: 'US', laps: 56, lengthKm: 5.513, type: 'permanent', overtaking: 60, tyreStress: 65, fuelConsumption: 70 },
  { name: 'Hermanos Rodríguez', gpName: 'Mexico City Grand Prix', country: 'MX', laps: 71, lengthKm: 4.304, type: 'permanent', overtaking: 50, tyreStress: 60, fuelConsumption: 80 },
  { name: 'Interlagos', gpName: 'São Paulo Grand Prix', country: 'BR', laps: 71, lengthKm: 4.309, type: 'permanent', overtaking: 55, tyreStress: 70, fuelConsumption: 65 },
  { name: 'Las Vegas Strip', gpName: 'Las Vegas Grand Prix', country: 'US', laps: 50, lengthKm: 6.201, type: 'street', overtaking: 65, tyreStress: 55, fuelConsumption: 70 },
  { name: 'Lusail International', gpName: 'Qatar Grand Prix', country: 'QA', laps: 57, lengthKm: 5.419, type: 'permanent', overtaking: 50, tyreStress: 70, fuelConsumption: 75 },
  { name: 'Yas Marina', gpName: 'Abu Dhabi Grand Prix', country: 'AE', laps: 58, lengthKm: 5.281, type: 'permanent', overtaking: 60, tyreStress: 60, fuelConsumption: 65 },
  { name: 'Baku Harbour', country: 'AZ', laps: 0, lengthKm: 0, type: 'street', overtaking: 40, tyreStress: 0, fuelConsumption: 0 },
  { name: 'Suzuka East', country: 'JP', laps: 0, lengthKm: 2.243, type: 'permanent', overtaking: 50, tyreStress: 50, fuelConsumption: 50 },
];

function carPerformance(c: Omit<F1CarSpec, 'performance'>): number {
  // Weighted sum (weights already total 1.0)
  return clamp(Math.round(
    c.engine * 0.2
    + c.aero * 0.26
    + c.chassis * 0.18
    + c.suspension * 0.1
    + c.reliability * 0.1
    + c.tyre * 0.1
    + c.cooling * 0.04
    + c.weight * 0.02,
  ), 1, 99);
}

function baseDriverSkills(rng: Rng, overall: number, age: number): F1DriverSkills {
  const mk = (m: number, sd = 5) => clamp(Math.round(overall + m + rng.normal(0, sd)), 40, 99);
  return {
    pureSpeed: mk(2),
    qualifying: mk(1),
    race: mk(0),
    tyreMgmt: mk(-2),
    overtaking: mk(-1),
    defending: mk(-1),
    consistency: mk(-3),
    concentration: mk(-2),
    pressureHandling: mk(age > 30 ? 3 : -2),
    technicalFeedback: mk(age > 28 ? 4 : -3),
  };
}

function generateNamedDriver(opts: { rng: Rng; teamRepu: number; first: string; last: string; nat: string; number: number }): F1Driver {
  const { rng, teamRepu, first, last, nat, number } = opts;
  const age = rng.int(20, 36);
  const overall = clamp(Math.round(teamRepu + rng.normal(0, 5)), 55, 95);
  const id = uid('dv');
  const skills = baseDriverSkills(rng, overall, age);
  const wage = Math.round(Math.pow(overall / 70, 3.2) * 4_500_000);
  const value = Math.round(Math.pow(overall / 70, 4) * 32_000_000);
  return {
    id, kind: 'f1_driver',
    firstName: first, lastName: last, nationality: nat, nationalityName: nat,
    birthDate: randomBirthdate(rng, age), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: rng.int(168, 186), weightKg: rng.int(64, 78),
    form: rng.int(-2, 2), fatigue: rng.int(0, 30), morale: rng.int(60, 85), confidence: rng.int(55, 85),
    number, helmetColor: '#3b6df5',
    reputation: clamp(overall - 5 + rng.int(-3, 5), 35, 95),
    skills,
    value, wage, contractUntil: START_YEAR + rng.int(1, 4),
    bonusWin: rng.int(50_000, 800_000), bonusPodium: rng.int(20_000, 250_000),
    injured: [],
    seasonStats: emptyStats(),
    careerStats: emptyStats(),
    history: [],
  };
}

function emptyStats(): F1SeasonStats {
  return { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnfs: 0, fastestLaps: 0, avgPosition: 0, bestFinish: 0 };
}

function randomBirthdate(rng: Rng, age: number): string {
  const y = START_YEAR - age;
  const m = rng.int(1, 12);
  const d = rng.int(1, 28);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function generateDriver(opts: { rng: Rng; teamRepu: number; age?: number; nationality?: string; reserve?: boolean }): F1Driver {
  const { rng, teamRepu, reserve = false } = opts;
  const overall = clamp(
    Math.round(teamRepu + rng.normal(0, reserve ? 8 : 5) - (reserve ? 10 : 0)),
    55, 92,
  );
  const age = opts.age ?? rng.int(20, 36);
  const region = opts.nationality ?? rng.pick(['GB','NL','DE','FR','ES','BR','AU','MC','IT','WORLD']);
  const pool = NAME_POOLS[region] ?? NAME_POOLS.WORLD;
  const first = pickFirstName(rng, pool);
  const last = pickLastName(rng, pool);
  const id = uid('dv');
  const skills = baseDriverSkills(rng, overall, age);
  const wage = Math.round(Math.pow(overall / 70, 3.2) * 4_500_000);
  const value = Math.round(Math.pow(overall / 70, 4) * 32_000_000);
  return {
    id, kind: 'f1_driver',
    firstName: first, lastName: last, nationality: region, nationalityName: region,
    birthDate: randomBirthdate(rng, age), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: rng.int(168, 186), weightKg: rng.int(64, 78),
    form: rng.int(-2, 2), fatigue: rng.int(0, 30), morale: rng.int(60, 85), confidence: rng.int(55, 85),
    number: rng.int(1, 99), helmetColor: '#3b6df5',
    reputation: clamp(overall - 5 + rng.int(-3, 5), 35, 92),
    skills,
    value, wage, contractUntil: START_YEAR + rng.int(1, 4),
    bonusWin: rng.int(50_000, 800_000), bonusPodium: rng.int(20_000, 250_000),
    injured: [],
    seasonStats: emptyStats(),
    careerStats: emptyStats(),
    history: [],
  };
}

const FACILITY_KINDS: F1Facility['kind'][] = ['factory','windtunnel','simulator','rnd','lab','engine_div','pitcrew'];

function buildFacilities(rng: Rng, reputation: number): F1Facility[] {
  return FACILITY_KINDS.map((kind, i) => ({
    id: uid('fac'),
    kind,
    name: kind === 'rnd' ? 'Centro R&D' : kind === 'windtunnel' ? 'Galleria del vento' : kind === 'engine_div' ? 'Reparto motori' : kind === 'pitcrew' ? 'Team Pit' : kind === 'simulator' ? 'Simulatore' : kind === 'lab' ? 'Laboratorio materiali' : 'Fabbrica',
    level: clamp(Math.round((reputation - 60) / 6 + rng.int(1, 3)), 1, 5),
    upgradeCost: 8 + i * 3,
  }));
}

function buildStaff(rng: Rng, country: string): F1StaffMember[] {
  const pool = NAME_POOLS[country] ?? NAME_POOLS.WORLD;
  const roles: F1StaffMember['role'][] = ['chief_engineer','aero_head','race_engineer','strategist','mechanic_lead','pitcrew_lead'];
  return roles.map(role => {
    const id = uid('stf');
    const first = pickFirstName(rng, pool);
    const last = pickLastName(rng, pool);
    const age = rng.int(36, 62);
    return {
      id, firstName: first, lastName: last, nationality: country,
      birthDate: randomBirthdate(rng, age), avatar: avatarDataUri(id, first[0] + last[0]),
      role, level: rng.int(2, 5), wage: rng.int(180_000, 700_000),
    };
  });
}

export function generateF1World(rng: Rng): { teams: F1Team[]; circuits: F1Circuit[]; freeAgentDrivers: F1Driver[]; rookiePool: F1Driver[] } {
  const circuits: F1Circuit[] = CIRCUITS_SEED.filter(c => c.laps > 0).map((c) => ({
    id: uid('cir'), ...c,
  }));
  const teams: F1Team[] = TEAM_SEEDS.map(seed => {
    const car: F1CarSpec = { ...seed.car, performance: carPerformance(seed.car) };
    const reputations = [seed.reputation, seed.reputation - 8];
    const drivers = reputations.map((rep, i) => {
      const driverSeed = seed.drivers?.[i];
      if (driverSeed) {
        return generateNamedDriver({ rng, teamRepu: Math.max(60, rep), first: driverSeed.first, last: driverSeed.last, nat: driverSeed.nat, number: driverSeed.number });
      }
      return generateDriver({ rng, teamRepu: Math.max(60, rep), nationality: rng.pick([seed.country, 'GB', 'NL', 'FR', 'BR', 'AU', 'WORLD']) });
    });
    const topDrivers: KeyPlayer[] = [...drivers]
      .sort((a, b) => b.skills.pureSpeed + b.skills.qualifying + b.skills.race - (a.skills.pureSpeed + a.skills.qualifying + a.skills.race))
      .slice(0, 2)
      .map(d => ({ id: d.id, name: `${d.firstName} ${d.lastName}`, position: `#${d.number}`, overall: Math.round((d.skills.pureSpeed + d.skills.qualifying + d.skills.race) / 3), nationality: d.nationality }));
    const teamOverall = Math.round((car.performance * 2 + (topDrivers.reduce((s, d) => s + d.overall, 0) / Math.max(1, topDrivers.length))) / 3);
    const brand = F1_TEAM_BRAND[seed.short] ?? { color: seed.color, accent: seed.accent ?? seed.color, logoOnLight: !!seed.logoOnLight };
    return {
      id: `team_${seed.short.toLowerCase()}`,
      name: seed.name, shortName: seed.short, country: seed.country,
      color: brand.color,
      accent: brand.accent,
      logoOnLight: brand.logoOnLight,
      logo_url: `/f1/logos/${seed.short.toLowerCase()}.png`,
      reputation: seed.reputation, budget: seed.budget,
      car,
      facilities: buildFacilities(rng, seed.reputation),
      driverIds: drivers.map(d => d.id),
      drivers,
      staff: buildStaff(rng, seed.country),
      upgrades: [],
      upgradeQueue: [],
      morale: rng.int(60, 80),
      ratings: { performance: car.performance, reliability: car.reliability, team: teamOverall, overall: Math.round((car.performance + teamOverall) / 2) },
      topDrivers,
      boardExpectations: seed.reputation >= 85 ? { national: { goal: 'Vincere il mondiale costruttori', priority: 'CRITICAL' }, financial: { goal: 'Aumentare il budget del 10%', priority: 'HIGH' }, youth: { goal: 'Scouting accademie', priority: 'LOW' } }
        : seed.reputation >= 70 ? { national: { goal: 'Top 3 costruttori', priority: 'HIGH' }, financial: { goal: 'Attrarre sponsor', priority: 'HIGH' }, youth: { goal: 'Accademia piloti', priority: 'MEDIUM' } }
        : { national: { goal: 'Piazzamento top 6', priority: 'HIGH' }, financial: { goal: 'Pareggio di bilancio', priority: 'MEDIUM' }, youth: { goal: 'Sviluppo junior', priority: 'MEDIUM' } },
      history: [],
    } satisfies F1Team;
  });
  // Reserves & rookies
  const freeAgentDrivers: F1Driver[] = [];
  for (let i = 0; i < 8; i++) freeAgentDrivers.push(generateDriver({ rng, teamRepu: 65, reserve: true, nationality: rng.pick(['WORLD','GB','FR','BR','IT']) }));
  const rookiePool: F1Driver[] = [];
  for (let i = 0; i < 12; i++) {
    const d = generateDriver({ rng, teamRepu: 58 + rng.int(0, 8), age: rng.int(17, 19) });
    rookiePool.push(d);
  }
  return { teams, circuits, freeAgentDrivers, rookiePool };
}

export function buildF1Calendar(circuitIds: string[], start = F1_SEASON_START) {
  const schedule: { round: number; circuitId: string; date: string; sprint: boolean }[] = [];
  const baseDate = new Date(start + 'T00:00:00Z');
  // 22 rounds, ~14 days apart
  for (let i = 0; i < circuitIds.length; i++) {
    const d = new Date(baseDate);
    d.setUTCDate(d.getUTCDate() + i * 14);
    schedule.push({ round: i + 1, circuitId: circuitIds[i], date: d.toISOString().slice(0, 10), sprint: i % 6 === 2 });
  }
  return schedule;
}