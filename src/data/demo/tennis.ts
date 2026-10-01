import { NAME_POOLS, pickFirstName, pickLastName } from '@/data/names';
import type {
  TennisPlayer, TennisStyle, TennisTechnical, TennisPhysical, TennisMental,
  SurfaceSkills, Surface, TennisTournament, TournamentCategory, TennisSeasonStats,
} from '@/types';
import { stableId } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { avatarDataUri } from '@/lib/util/placeholder';
import { countryName } from '@/lib/util/format';

const START_YEAR = new Date().getFullYear();
export const TENNIS_SEASON_START = `${START_YEAR}-01-02`;

const POINTS_DEFS = {
  grand_slam: 2000, finals: 1500, atp1000: 1000, atp500: 500, atp250: 250, challenger: 110, itf: 35, team_cup: 0,
} as const;

const PRIZE_DEFS = {
  grand_slam: 2_500_000, finals: 4_500_000, atp1000: 1_100_000, atp500: 850_000, atp250: 480_000, challenger: 80_000, itf: 35_000, team_cup: 0,
} as const;

const STYLES: TennisStyle[] = ['aggressive_baseline','defensive','serve_volley','allround','big_server','counterpuncher'];

/** Official ATP Tour 2026 start dates (MM-DD). Multiple events share a week. */
type AtpSeed = {
  name: string;
  city: string;
  country: string;
  surface: Surface;
  indoor?: boolean;
  category: TournamentCategory;
  startMd: string;
  drawSize?: number;
  bestOf?: 3 | 5;
};

const ATP_2026: AtpSeed[] = [
  { name: 'United Cup', city: 'Perth', country: 'AU', surface: 'hard', category: 'team_cup', startMd: '01-02', drawSize: 8 },
  { name: 'Brisbane International', city: 'Brisbane', country: 'AU', surface: 'hard', category: 'atp250', startMd: '01-05' },
  { name: 'Hong Kong Tennis Open', city: 'Hong Kong', country: 'HK', surface: 'hard', category: 'atp250', startMd: '01-05' },
  { name: 'Adelaide International', city: 'Adelaide', country: 'AU', surface: 'hard', category: 'atp250', startMd: '01-12' },
  { name: 'ASB Classic', city: 'Auckland', country: 'NZ', surface: 'hard', category: 'atp250', startMd: '01-12' },
  { name: 'Australian Open', city: 'Melbourne', country: 'AU', surface: 'hard', category: 'grand_slam', startMd: '01-18', drawSize: 128, bestOf: 5 },

  { name: 'Open Occitanie', city: 'Montpellier', country: 'FR', surface: 'hard', indoor: true, category: 'atp250', startMd: '02-02' },
  { name: 'Dallas Open', city: 'Dallas', country: 'US', surface: 'hard', indoor: true, category: 'atp500', startMd: '02-09' },
  { name: 'ABN AMRO Open', city: 'Rotterdam', country: 'NL', surface: 'hard', indoor: true, category: 'atp500', startMd: '02-09' },
  { name: 'IEB+ Argentina Open', city: 'Buenos Aires', country: 'AR', surface: 'clay', category: 'atp250', startMd: '02-09' },
  { name: 'Qatar ExxonMobil Open', city: 'Doha', country: 'QA', surface: 'hard', category: 'atp500', startMd: '02-16' },
  { name: 'Rio Open', city: 'Rio de Janeiro', country: 'BR', surface: 'clay', category: 'atp500', startMd: '02-16' },
  { name: 'Delray Beach Open', city: 'Delray Beach', country: 'US', surface: 'hard', category: 'atp250', startMd: '02-16' },
  { name: 'Abierto Mexicano Telcel', city: 'Acapulco', country: 'MX', surface: 'hard', category: 'atp500', startMd: '02-23' },
  { name: 'Dubai Tennis Championships', city: 'Dubai', country: 'AE', surface: 'hard', category: 'atp500', startMd: '02-23' },
  { name: 'Chile Open', city: 'Santiago', country: 'CL', surface: 'clay', category: 'atp250', startMd: '02-23' },

  { name: 'BNP Paribas Open', city: 'Indian Wells', country: 'US', surface: 'hard', category: 'atp1000', startMd: '03-04', drawSize: 96 },
  { name: 'Miami Open', city: 'Miami', country: 'US', surface: 'hard', category: 'atp1000', startMd: '03-18', drawSize: 96 },
  { name: 'Tiriac Open', city: 'Bucarest', country: 'RO', surface: 'clay', category: 'atp250', startMd: '03-30' },
  { name: 'U.S. Men\'s Clay Court Championship', city: 'Houston', country: 'US', surface: 'clay', category: 'atp250', startMd: '03-30' },
  { name: 'Grand Prix Hassan II', city: 'Marrakech', country: 'MA', surface: 'clay', category: 'atp250', startMd: '03-30' },

  { name: 'Rolex Monte-Carlo Masters', city: 'Monte-Carlo', country: 'MC', surface: 'clay', category: 'atp1000', startMd: '04-05', drawSize: 56 },
  { name: 'Barcelona Open Banc Sabadell', city: 'Barcellona', country: 'ES', surface: 'clay', category: 'atp500', startMd: '04-13' },
  { name: 'BMW Open', city: 'Monaco di Baviera', country: 'DE', surface: 'clay', category: 'atp500', startMd: '04-13' },
  { name: 'Mutua Madrid Open', city: 'Madrid', country: 'ES', surface: 'clay', category: 'atp1000', startMd: '04-22', drawSize: 96 },

  { name: 'Internazionali BNL d\'Italia', city: 'Roma', country: 'IT', surface: 'clay', category: 'atp1000', startMd: '05-06', drawSize: 96 },
  { name: 'Bitpanda Hamburg Open', city: 'Amburgo', country: 'DE', surface: 'clay', category: 'atp500', startMd: '05-17' },
  { name: 'Gonet Geneva Open', city: 'Ginevra', country: 'CH', surface: 'clay', category: 'atp250', startMd: '05-17' },
  { name: 'Roland Garros', city: 'Parigi', country: 'FR', surface: 'clay', category: 'grand_slam', startMd: '05-24', drawSize: 128, bestOf: 5 },

  { name: 'BOSS Open', city: 'Stoccarda', country: 'DE', surface: 'grass', category: 'atp250', startMd: '06-08' },
  { name: 'Libema Open', city: '\'s-Hertogenbosch', country: 'NL', surface: 'grass', category: 'atp250', startMd: '06-08' },
  { name: 'Terra Wortmann Open', city: 'Halle', country: 'DE', surface: 'grass', category: 'atp500', startMd: '06-15' },
  { name: 'HSBC Championships', city: 'Londra', country: 'GB', surface: 'grass', category: 'atp500', startMd: '06-15' },
  { name: 'Mallorca Championships', city: 'Maiorca', country: 'ES', surface: 'grass', category: 'atp250', startMd: '06-21' },
  { name: 'Lexus Eastbourne Open', city: 'Eastbourne', country: 'GB', surface: 'grass', category: 'atp250', startMd: '06-22' },
  { name: 'Wimbledon', city: 'Londra', country: 'GB', surface: 'grass', category: 'grand_slam', startMd: '06-29', drawSize: 128, bestOf: 5 },

  { name: 'Nordea Open', city: 'Båstad', country: 'SE', surface: 'clay', category: 'atp250', startMd: '07-13' },
  { name: 'EFG Swiss Open Gstaad', city: 'Gstaad', country: 'CH', surface: 'clay', category: 'atp250', startMd: '07-13' },
  { name: 'Croatia Open Umag', city: 'Umag', country: 'HR', surface: 'clay', category: 'atp250', startMd: '07-13' },
  { name: 'Generali Open', city: 'Kitzbühel', country: 'AT', surface: 'clay', category: 'atp250', startMd: '07-20' },
  { name: 'Millennium Estoril Open', city: 'Estoril', country: 'PT', surface: 'clay', category: 'atp250', startMd: '07-20' },
  { name: 'Mubadala Citi DC Open', city: 'Washington', country: 'US', surface: 'hard', category: 'atp500', startMd: '07-27' },
  { name: 'Mifel Tennis Open', city: 'Los Cabos', country: 'MX', surface: 'hard', category: 'atp250', startMd: '07-27' },

  { name: 'National Bank Open', city: 'Montréal', country: 'CA', surface: 'hard', category: 'atp1000', startMd: '08-02', drawSize: 96 },
  { name: 'Cincinnati Open', city: 'Cincinnati', country: 'US', surface: 'hard', category: 'atp1000', startMd: '08-13', drawSize: 96 },
  { name: 'Winston-Salem Open', city: 'Winston-Salem', country: 'US', surface: 'hard', category: 'atp250', startMd: '08-23' },
  { name: 'US Open', city: 'New York', country: 'US', surface: 'hard', category: 'grand_slam', startMd: '08-31', drawSize: 128, bestOf: 5 },

  { name: 'Davis Cup Qualifiers', city: 'Varie', country: 'XX', surface: 'hard', category: 'team_cup', startMd: '09-18', drawSize: 8 },
  { name: 'Chengdu Open', city: 'Chengdu', country: 'CN', surface: 'hard', category: 'atp250', startMd: '09-23' },
  { name: 'Hangzhou Open', city: 'Hangzhou', country: 'CN', surface: 'hard', category: 'atp250', startMd: '09-23' },
  { name: 'Laver Cup', city: 'Londra', country: 'GB', surface: 'hard', indoor: true, category: 'team_cup', startMd: '09-25', drawSize: 8 },
  { name: 'Japan Open', city: 'Tokyo', country: 'JP', surface: 'hard', category: 'atp500', startMd: '09-30' },
  { name: 'China Open', city: 'Pechino', country: 'CN', surface: 'hard', category: 'atp500', startMd: '09-30' },

  { name: 'Rolex Shanghai Masters', city: 'Shanghai', country: 'CN', surface: 'hard', category: 'atp1000', startMd: '10-07', drawSize: 96 },
  { name: 'Almaty Open', city: 'Almaty', country: 'KZ', surface: 'hard', indoor: true, category: 'atp250', startMd: '10-19' },
  { name: 'European Open', city: 'Bruxelles', country: 'BE', surface: 'hard', indoor: true, category: 'atp250', startMd: '10-19' },
  { name: 'Grand Prix Auvergne-Rhône-Alpes', city: 'Lione', country: 'FR', surface: 'hard', indoor: true, category: 'atp250', startMd: '10-19' },
  { name: 'Swiss Indoors Basel', city: 'Basilea', country: 'CH', surface: 'hard', indoor: true, category: 'atp500', startMd: '10-26' },
  { name: 'Erste Bank Open', city: 'Vienna', country: 'AT', surface: 'hard', indoor: true, category: 'atp500', startMd: '10-26' },

  { name: 'Rolex Paris Masters', city: 'Parigi', country: 'FR', surface: 'hard', indoor: true, category: 'atp1000', startMd: '11-02', drawSize: 56 },
  { name: 'Stockholm Open', city: 'Stoccolma', country: 'SE', surface: 'hard', indoor: true, category: 'atp250', startMd: '11-08' },
  { name: 'ATP 250 Indoor', city: 'TBD', country: 'EU', surface: 'hard', indoor: true, category: 'atp250', startMd: '11-08' },
  { name: 'Nitto ATP Finals', city: 'Torino', country: 'IT', surface: 'hard', indoor: true, category: 'finals', startMd: '11-15', drawSize: 8 },
  { name: 'Davis Cup Finals', city: 'Bologna', country: 'IT', surface: 'hard', indoor: true, category: 'team_cup', startMd: '11-24', drawSize: 8 },

  { name: 'Next Gen ATP Finals', city: 'TBD', country: 'XX', surface: 'hard', indoor: true, category: 'finals', startMd: '12-15', drawSize: 8 },
];

function weekFromMd(md: string): number {
  const [m, d] = md.split('-').map(Number);
  const jan1 = Date.UTC(2026, 0, 1);
  const dt = Date.UTC(2026, m - 1, d);
  return Math.max(0, Math.floor((dt - jan1) / (7 * 86_400_000)));
}

function defaultDraw(cat: TournamentCategory): number {
  if (cat === 'grand_slam') return 128;
  if (cat === 'atp1000') return 96;
  if (cat === 'finals' || cat === 'team_cup') return 8;
  return 32;
}

function hydrateSeed(row: AtpSeed): Omit<TennisTournament, 'id'> {
  const cat = row.category;
  return {
    name: row.name,
    city: row.city,
    country: row.country,
    surface: row.surface,
    indoor: !!row.indoor,
    category: cat,
    prizeMoney: PRIZE_DEFS[cat],
    points: POINTS_DEFS[cat],
    drawSize: row.drawSize ?? defaultDraw(cat),
    bestOf: row.bestOf ?? 3,
    weeks: weekFromMd(row.startMd),
    startMd: row.startMd,
  };
}

export const TOURNAMENTS_SEED: Omit<TennisTournament, 'id'>[] = ATP_2026.map(hydrateSeed);

export function categoryLabel(cat: TournamentCategory): string {
  switch (cat) {
    case 'grand_slam': return 'Grand Slam';
    case 'atp1000': return 'Masters 1000';
    case 'atp500': return 'ATP 500';
    case 'atp250': return 'ATP 250';
    case 'finals': return 'ATP Finals';
    case 'team_cup': return 'Team';
    case 'challenger': return 'Challenger';
    case 'itf': return 'ITF';
  }
}

export function categoryRank(cat: TournamentCategory): number {
  switch (cat) {
    case 'grand_slam': return 100;
    case 'finals': return 90;
    case 'atp1000': return 80;
    case 'atp500': return 60;
    case 'team_cup': return 55;
    case 'atp250': return 40;
    case 'challenger': return 20;
    default: return 10;
  }
}

export function officialTournaments(): TennisTournament[] {
  return TOURNAMENTS_SEED.map(t => ({
    id: stableId('trn', t.name, t.startMd ?? String(t.weeks)),
    ...t,
  }));
}

export function buildTennisCalendar(
  tournaments: TennisTournament[],
  year: number,
): { week: number; tournamentId: string; date: string }[] {
  return tournaments
    .map(t => ({
      week: t.weeks,
      tournamentId: t.id,
      date: t.startMd ? `${year}-${t.startMd}` : isoFromWeek(year, t.weeks),
    }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

function isoFromWeek(year: number, week: number): string {
  const d = new Date(Date.UTC(year, 0, 2 + week * 7));
  return d.toISOString().slice(0, 10);
}

/** Upgrade older tennis saves that still carry the stub 15-event + fake challenger calendar. */
export function ensureAtpCalendar(save: import('@/types').Save): boolean {
  if (!save.tennis) return false;
  const hasUnited = save.tennis.tournaments.some(t => t.name === 'United Cup');
  if (hasUnited && save.tennis.tournaments.length >= 60 && save.tennis.calendar.length >= 60) return false;
  const tournaments = officialTournaments();
  const year = save.world.year || Number((save.world.date ?? TENNIS_SEASON_START).slice(0, 4));
  save.tennis.tournaments = tournaments;
  save.tennis.calendar = buildTennisCalendar(tournaments, year);
  return true;
}

function emptyStats(): TennisSeasonStats {
  return {
    matches: 0, wins: 0, losses: 0, titles: 0, slams: 0, aces: 0,
    breakPointsConverted: 0, breakPointsFaced: 0,
    surfaceWins: { hard: 0, clay: 0, grass: 0 },
    surfaceMatches: { hard: 0, clay: 0, grass: 0 },
  };
}

function randomBirthdate(rng: Rng, age: number): string {
  const y = START_YEAR - age;
  const m = rng.int(1, 12);
  const d = rng.int(1, 28);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function rollAttributes(rng: Rng, overall: number, style: TennisStyle, age: number): {
  technical: TennisTechnical; physical: TennisPhysical; mental: TennisMental; surfaceSkills: SurfaceSkills;
} {
  const mk = (m: number, sd = 4) => clamp(Math.round(overall + m + rng.normal(0, sd)), 30, 99);

  // Style predispositions (technology only — physical and mental handled separately)
  const styleBias: Record<TennisStyle, Partial<Record<keyof TennisTechnical, number>>> = {
    aggressive_baseline: { forehand: 4, return: 2, smash: 3, volley: -2 },
    defensive: { return: 3, forehand: -1, serve: -3, volley: -3, dropShot: 1 },
    serve_volley: { serve: 5, volley: 7, firstServe: 4, dropShot: -2, forehand: -1 },
    allround: {},
    big_server: { serve: 8, firstServe: 7, secondServe: 2, volley: 2, dropShot: -3, return: -6 },
    counterpuncher: { return: 5, forehand: 2, dropShot: 2, smash: -2 },
  };
  const techBias = styleBias[style];

  const technical: TennisTechnical = {
    serve: mk(techBias.serve ?? 0),
    firstServe: mk(techBias.firstServe ?? 0),
    secondServe: mk(-2 + (techBias.secondServe ?? 0)),
    forehand: mk(1 + (techBias.forehand ?? 0)),
    backhand: mk(0),
    return: mk(-1 + (techBias.return ?? 0)),
    volley: mk(-3 + (techBias.volley ?? 0)),
    smash: mk(-1 + (techBias.smash ?? 0)),
    dropShot: mk(-2 + (techBias.dropShot ?? 0)),
  };

  const physical: TennisPhysical = {
    speed: mk(-1),
    acceleration: mk(-1),
    endurance: mk(age <= 24 ? 4 : age <= 30 ? 0 : -2),
    strength: mk(style === 'big_server' ? 3 : style === 'serve_volley' ? -1 : 0),
    recovery: mk(age <= 25 ? 4 : age <= 30 ? 1 : -3),
  };

  const mental: TennisMental = {
    concentration: mk(2),
    pressure: mk(0),
    clutch: mk(2),
    confidence: mk(0),
    importantPoints: mk(2),
    consistency: mk(1),
  };

  // surface preference skewed by random number; some specialists
  const specialist = rng.pick(['hard' as Surface, 'clay' as Surface, 'grass' as Surface]);
  const surfaceSkills: SurfaceSkills = {
    hard: mk(0 + (specialist === 'hard' ? 6 : -2)),
    clay: mk(0 + (specialist === 'clay' ? 6 : -2)),
    grass: mk(0 + (specialist === 'grass' ? 6 : -2)),
  };

  return { technical, physical, mental, surfaceSkills };
}

/** Top-30 ATP reali (27 ago 2026, post-US Open: Zverev campione) + nomi 31-50.
 *  points/slams/titles/age verificati dove presenti, resto stimato dal motore. */
const REAL_TOP: { first: string; last: string; nat: string; style: TennisStyle; points?: number; age?: number; slams?: number; titles?: number }[] = [
  { first: 'Jannik', last: 'Sinner', nat: 'IT', style: 'aggressive_baseline', points: 12800, age: 25, slams: 5, titles: 30 },
  { first: 'Alexander', last: 'Zverev', nat: 'DE', style: 'big_server', points: 7790, age: 29, slams: 2 },
  { first: 'Carlos', last: 'Alcaraz', nat: 'ES', style: 'aggressive_baseline', points: 7160, age: 23, slams: 7, titles: 26 },
  { first: 'Felix', last: 'Auger-Aliassime', nat: 'CA', style: 'aggressive_baseline', points: 4640, age: 26, slams: 0, titles: 9 },
  { first: 'Novak', last: 'Djokovic', nat: 'RS', style: 'allround', points: 3770, age: 39, slams: 24, titles: 101 },
  { first: 'Flavio', last: 'Cobolli', nat: 'IT', style: 'aggressive_baseline', points: 3720, age: 24, slams: 0 },
  { first: 'Alex', last: 'de Minaur', nat: 'AU', style: 'counterpuncher', points: 3650, age: 27, slams: 0 },
  { first: 'Daniil', last: 'Medvedev', nat: 'RU', style: 'counterpuncher', points: 3580, age: 30, slams: 1 },
  { first: 'Ben', last: 'Shelton', nat: 'US', style: 'big_server', points: 3480, age: 23, slams: 0 },
  { first: 'Taylor', last: 'Fritz', nat: 'US', style: 'big_server', points: 3475, age: 28, slams: 0 },
  { first: 'Arthur', last: 'Fils', nat: 'FR', style: 'aggressive_baseline', points: 3140, age: 22, slams: 0 },
  { first: 'Frances', last: 'Tiafoe', nat: 'US', style: 'aggressive_baseline', points: 2680, age: 28, slams: 0 },
  { first: 'Rafael', last: 'Jodar', nat: 'ES', style: 'aggressive_baseline', points: 2671, age: 19, slams: 0 },
  { first: 'Lorenzo', last: 'Musetti', nat: 'IT', style: 'allround', points: 2605, age: 24, slams: 0 },
  { first: 'Learner', last: 'Tien', nat: 'US', style: 'counterpuncher', points: 2565, age: 20, slams: 0 },
  { first: 'Alexander', last: 'Bublik', nat: 'KZ', style: 'big_server', points: 2525, age: 29, slams: 0 },
  { first: 'Brandon', last: 'Nakashima', nat: 'US', style: 'aggressive_baseline', points: 2485, age: 25, slams: 0 },
  { first: 'Jakub', last: 'Mensik', nat: 'CZ', style: 'big_server', points: 2445, age: 21, slams: 0 },
  { first: 'Jiri', last: 'Lehecka', nat: 'CZ', style: 'aggressive_baseline', points: 2420, age: 24, slams: 0 },
  { first: 'Casper', last: 'Ruud', nat: 'NO', style: 'aggressive_baseline', points: 2385, age: 27, slams: 0 },
  { first: 'Tommy', last: 'Paul', nat: 'US', style: 'aggressive_baseline', points: 2225, age: 29, slams: 0 },
  { first: 'Luciano', last: 'Darderi', nat: 'IT', style: 'counterpuncher', points: 2175, age: 24, slams: 0 },
  { first: 'Valentin', last: 'Vacherot', nat: 'MC', style: 'aggressive_baseline', points: 2168, age: 27, slams: 0 },
  { first: 'Andrey', last: 'Rublev', nat: 'RU', style: 'aggressive_baseline', points: 2080, age: 28, slams: 0 },
  { first: 'Francisco', last: 'Cerundolo', nat: 'AR', style: 'aggressive_baseline', points: 1980, age: 28, slams: 0 },
  { first: 'Joao', last: 'Fonseca', nat: 'BR', style: 'aggressive_baseline', points: 1800, age: 20, slams: 0 },
  { first: 'Alejandro', last: 'Davidovich Fokina', nat: 'ES', style: 'aggressive_baseline', points: 1730, age: 27, slams: 0 },
  { first: 'Alejandro', last: 'Tabilo', nat: 'CL', style: 'aggressive_baseline', points: 1688, age: 29, slams: 0 },
  { first: 'Arthur', last: 'Rinderknech', nat: 'FR', style: 'big_server', points: 1683, age: 31, slams: 0 },
  { first: 'Ignacio', last: 'Buse', nat: 'PE', style: 'aggressive_baseline', points: 1550, age: 22, slams: 0 },
  { first: 'Holger', last: 'Rune', nat: 'DK', style: 'aggressive_baseline', slams: 0 },
  { first: 'Hubert', last: 'Hurkacz', nat: 'PL', style: 'big_server', slams: 0 },
  { first: 'Jack', last: 'Draper', nat: 'GB', style: 'aggressive_baseline', slams: 0 },
  { first: 'Grigor', last: 'Dimitrov', nat: 'BG', style: 'allround', slams: 0 },
  { first: 'Ugo', last: 'Humbert', nat: 'FR', style: 'aggressive_baseline', slams: 0 },
  { first: 'Sebastian', last: 'Korda', nat: 'US', style: 'aggressive_baseline', slams: 0 },
  { first: 'Matteo', last: 'Arnaldi', nat: 'IT', style: 'aggressive_baseline', slams: 0 },
  { first: 'Tomas', last: 'Machac', nat: 'CZ', style: 'aggressive_baseline', slams: 0 },
  { first: 'Giovanni', last: 'Mpetshi Perricard', nat: 'FR', style: 'big_server', slams: 0 },
  { first: 'Matteo', last: 'Berrettini', nat: 'IT', style: 'big_server', slams: 0 },
  { first: 'Tallon', last: 'Griekspoor', nat: 'NL', style: 'aggressive_baseline', slams: 0 },
  { first: 'Jordan', last: 'Thompson', nat: 'AU', style: 'counterpuncher', slams: 0 },
  { first: 'Lorenzo', last: 'Sonego', nat: 'IT', style: 'aggressive_baseline', slams: 0 },
  { first: 'Sebastian', last: 'Baez', nat: 'AR', style: 'counterpuncher', slams: 0 },
  { first: 'Nicolas', last: 'Jarry', nat: 'CL', style: 'big_server', slams: 0 },
  { first: 'Fabian', last: 'Marozsan', nat: 'HU', style: 'aggressive_baseline', slams: 0 },
  { first: 'Alexei', last: 'Popyrin', nat: 'AU', style: 'aggressive_baseline', slams: 0 },
  { first: 'Marcos', last: 'Giron', nat: 'US', style: 'aggressive_baseline', slams: 0 },
  { first: 'Nuno', last: 'Borges', nat: 'PT', style: 'aggressive_baseline', slams: 0 },
  { first: 'Jan-Lennard', last: 'Struff', nat: 'DE', style: 'big_server', slams: 0 },
];

export function generateTennisPlayer(opts: { rng: Rng; ranking: number; top?: boolean; nationality?: string }): TennisPlayer {
  const { rng, ranking, top = ranking <= 50 } = opts;
  const overall = clamp(
    Math.round(95 - Math.log10(ranking + 1) * 22 + rng.normal(0, 4)),
    35, 95,
  );
  const drawnAge = rng.int(17, 36);
  const region = opts.nationality ?? (top ? rng.pick(['ES','IT','RS','US','FR','DE','AR','RU','AU','GR','PT','UA','GB','WORLD']) : rng.pick(['WORLD','ES','IT','FR','BR','AR','US','JP','KR','AU','DE','CZ','AR']));
  const pool = NAME_POOLS[region] ?? NAME_POOLS.WORLD;

  const realEntry = ranking <= REAL_TOP.length ? REAL_TOP[ranking - 1] : undefined;
  const useReal = !!realEntry;
  const age = realEntry?.age ?? drawnAge;
  let first: string, last: string;
  if (realEntry) {
    first = realEntry.first;
    last = realEntry.last;
  } else {
    first = pickFirstName(rng, pool);
    last = pickLastName(rng, pool);
  }

  const id = stableId('tp', last, first, useReal ? 'atp' : String(ranking));
  const style = realEntry ? realEntry.style : rng.pick(STYLES);
  const { technical, physical, mental, surfaceSkills } = rollAttributes(rng, overall, style, age);
  const potential = age <= 21 ? clamp(overall + rng.int(3, 12), 45, 98) : age <= 25 ? clamp(overall + rng.int(0, 4), 45, 95) : overall;

  const profileTags: string[] = [];
  if (ranking <= 10) profileTags.push('Top 10');
  else if (ranking <= 50) profileTags.push('Top 50');
  if (age <= 21) profileTags.push('Next Gen');
  else if (age <= 25) profileTags.push('Rising Star');
  else if (age >= 33) profileTags.push('Veteran');
  if (surfaceSkills.hard >= 75) profileTags.push('Hard Court Expert');
  if (surfaceSkills.clay >= 75) profileTags.push('Clay Specialist');
  if (surfaceSkills.grass >= 75) profileTags.push('Grass Court Master');
  if (style === 'big_server') profileTags.push('Big Server');
  if (style === 'counterpuncher') profileTags.push('Counter Puncher');

  const drawnTitles = top ? rng.int(0, 25) : rng.int(0, 3);
  const drawnSlams = top ? rng.int(0, 8) : 0;
  const careerTitles = realEntry?.titles ?? drawnTitles;
  const careerSlams = realEntry?.slams ?? drawnSlams;
  const prizeMoney = careerSlams * rng.int(2_500_000, 3_800_000) + careerTitles * rng.int(300_000, 1_200_000) + rankingPointsFor(ranking) * 80;

  return {
    id, kind: 'tennis_player',
    firstName: first, lastName: last, nationality: realEntry ? realEntry.nat : region, nationalityName: countryName(realEntry ? realEntry.nat : region),
    birthDate: randomBirthdate(rng, age), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: rng.int(170, 200), weightKg: rng.int(64, 92),
    form: rng.int(-2, 2), fatigue: rng.int(0, 25), morale: rng.int(60, 85), confidence: rng.int(55, 85),
    height: 0, dominantHand: rng.bool(0.86) ? 'R' : 'L', backhand: rng.bool(0.7) ? 'two' : 'one',
    style,
    technical, physical, mental,
    surface: surfaceSkills,
    overall, potential,
    ranking, rankingPoints: realEntry?.points ?? rankingPointsFor(ranking), racePoints: 0,
    reputation: clamp(overall - 5 + rng.int(-3, 5), 30, 90),
    bestRanking: ranking,
    titles: careerTitles,
    slams: careerSlams,
    injured: [],
    pointsToDefend: {},
    seasonStats: emptyStats(),
    careerStats: { ...emptyStats(), titles: careerTitles },
    history: [],
    prizeMoney,
    profileTags,
  };
}

/** Calibrated points-to-ranking mapping (top-heavy like real ATP). */
export function rankingPointsFor(rank: number): number {
  if (rank <= 1) return 11000;
  if (rank <= 10) return 8800 - (rank - 2) * 320;
  if (rank <= 50) return 4700 - (rank - 10) * 95;
  if (rank <= 100) return 1200 - (rank - 50) * 18;
  if (rank <= 200) return 320 - (rank - 100) * 2.4;
  return Math.max(20, 80 - (rank - 200) * 1.2);
}

export function generateTennisWorld(rng: Rng): {
  players: TennisPlayer[];
  tournaments: TennisTournament[];
  calendar: { week: number; tournamentId: string; date: string }[];
} {
  const tournaments = officialTournaments();
  const players: TennisPlayer[] = [];
  for (let r = 1; r <= 200; r++) {
    players.push(generateTennisPlayer({ rng, ranking: r }));
  }
  const year = Number(TENNIS_SEASON_START.slice(0, 4));
  const calendar = buildTennisCalendar(tournaments, year);
  return { players, tournaments, calendar };
}

export function championDrawSize(tournament: TournamentCategory): number {
  return tournament === 'grand_slam' ? 128 : tournament === 'atp1000' ? 96 : tournament === 'atp500' ? 32 : 32;
}

export function pointsForRound(category: TournamentCategory, round: number, drawSize: number): number {
  // crude approximation; winner=full points; final loser=full*0.6, semi=0.4, qf=0.25, r16=0.15, …
  const total = POINTS_DEFS[category];
  if (round >= Math.log2(drawSize)) return total;
  const factors = [0, 0.1, 0.15, 0.22, 0.35, 0.55, 0.72, 1];
  const idx = Math.min(Math.max(0, round), factors.length - 1);
  return Math.round(total * factors[idx]);
}

export function prizeForRound(category: TournamentCategory, round: number, drawSize: number): number {
  const total = PRIZE_DEFS[category];
  if (round >= Math.log2(drawSize)) return total;
  const factors = [0, 0.02, 0.04, 0.07, 0.12, 0.2, 0.4, 1];
  const idx = Math.min(Math.max(0, round), factors.length - 1);
  return Math.round(total * factors[idx]);
}