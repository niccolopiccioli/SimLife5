/**
 * Career-creation identity packages + pure builders.
 * Difficulty scales starting power (attr budgets) and packages apply measurable deltas.
 * Used by the new-career wizard and createNewSave — keep free of React.
 */
import type {
  CareerMode, ControlledManager, DifficultyPreset, F1Driver, F1DriverSkills, F1DrivingStyle,
  FootPlayer, FootPosition, FootTacticStyle, TennisPlayer,
} from '@/types';
import { DIFFICULTY_PRESETS } from '@/config/constants';
import { avatarDataUri } from '@/lib/util/placeholder';
import { clamp } from '@/lib/util/math';
import { uid } from '@/lib/util/id';
import { countryName } from '@/lib/util/format';

export type IdentityKind =
  | 'football_manager'
  | 'football_player'
  | 'f1_driver'
  | 'f1_team_principal'
  | 'tennis_player'
  | 'tennis_coach';

export interface IdentityPackage {
  id: string;
  mode: IdentityKind;
  label: string;
  tagline: string;
  /** Short mechanical pitch shown under the card */
  effect: string;
  /** Base reputation before attr scaling */
  reputation: number;
  /** Starting overall / skill baseline offset */
  skillBias: number;
  /** Age default for athletes / managers */
  age?: number;
  /** Football manager tactic style */
  style?: FootTacticStyle;
  /** Foot player preferred position */
  position?: FootPosition;
  /** Extra wage / value multiplier (athletes) */
  marketMult?: number;
  /** Manager starting experience years */
  experience?: number;
  /** Manager licence level 1..3 */
  licences?: number;
  /** F1 skill emphasis keys (applied as +bias on those skills) */
  f1Focus?: Array<keyof F1DriverSkills>;
  /** Tennis surface bias */
  tennisSurface?: 'hard' | 'clay' | 'grass';
  /** Board / reputation patience hint for managers (stored on flags later) */
  boardPatience?: number;
}

/** Attribute point budget spent in the identity builder — harder = fewer points. */
export function attrBudgetFor(difficulty: DifficultyPreset): number {
  switch (difficulty) {
    case 'Arcade': return 36;
    case 'Normale': return 26;
    case 'Realistico': return 18;
    case 'Hardcore': return 12;
  }
}

/** Live mechanical summary for difficulty UI (mirrors DIFFICULTY_PRESETS). */
export function difficultyMechanics(difficulty: DifficultyPreset) {
  const cfg = DIFFICULTY_PRESETS[difficulty];
  return {
    cfg,
    attrPoints: attrBudgetFor(difficulty),
    bullets: [
      { label: 'IA avversaria', value: Math.round(cfg.aiSkill * 100), unit: '%' },
      { label: 'Infortuni', value: Math.round(cfg.injuryFrequency * 100), unit: '%' },
      { label: 'Realismo economico', value: Math.round(cfg.financialRealism * 100), unit: '%' },
      { label: 'Crescita giovani', value: Math.round(cfg.youthGrowth * 100), unit: '%' },
      { label: 'Casualità', value: Math.round(cfg.randomness * 100), unit: '%' },
      { label: 'Punti attributo', value: attrBudgetFor(difficulty), unit: 'pt' },
    ],
  };
}

export const IDENTITY_PACKAGES: IdentityPackage[] = [
  // —— Football manager ——
  { id: 'fm_academy', mode: 'football_manager', label: 'Promessa giovanile', tagline: 'Uscito dall’academy', effect: 'Rep bassa, bonus youth, pazienza board media', reputation: 28, skillBias: -4, age: 34, style: 'possession', experience: 1, licences: 1, boardPatience: 70 },
  { id: 'fm_analyst', mode: 'football_manager', label: 'Analista tattica', tagline: 'Dati e pressing', effect: 'Rep media, forte su tactics, style pressing', reputation: 42, skillBias: 0, age: 40, style: 'pressing', experience: 4, licences: 2, boardPatience: 60 },
  { id: 'fm_veteran', mode: 'football_manager', label: 'Ex giocatore pro', tagline: 'Spogliatoio e carisma', effect: 'Rep alta, management+, pazienza board più bassa', reputation: 58, skillBias: 4, age: 48, style: 'balanced', experience: 8, licences: 2, boardPatience: 50 },
  { id: 'fm_tycoon', mode: 'football_manager', label: 'Mercato & bilanci', tagline: 'Director of football', effect: 'Rep media-alta, transfers+, finanze più tolleranti', reputation: 50, skillBias: 2, age: 45, style: 'counter', experience: 6, licences: 2, boardPatience: 65 },
  { id: 'fm_legend', mode: 'football_manager', label: 'Leggenda in panchina', tagline: 'Nome che apre porte', effect: 'Rep altissima, board esigente, esperienza max', reputation: 78, skillBias: 8, age: 55, style: 'attacking', experience: 15, licences: 3, boardPatience: 40 },

  // —— Football player ——
  { id: 'fp_pace', mode: 'football_player', label: 'Velocista', tagline: 'Corsie e contropiede', effect: 'Pace/dribbling alti, tiro medio', reputation: 35, skillBias: 2, age: 18, position: 'RW', marketMult: 1.0 },
  { id: 'fp_finisher', mode: 'football_player', label: 'Finalizzatore', tagline: 'Fox in the box', effect: 'Shooting/physical, posizione ST', reputation: 38, skillBias: 3, age: 19, position: 'ST', marketMult: 1.1 },
  { id: 'fp_creator', mode: 'football_player', label: 'Regista', tagline: 'Visione e passaggio', effect: 'Passing/dribbling, CAM', reputation: 36, skillBias: 2, age: 18, position: 'CAM', marketMult: 1.05 },
  { id: 'fp_destroyer', mode: 'football_player', label: 'Stopper', tagline: 'Muro difensivo', effect: 'Defending/physical, CB', reputation: 34, skillBias: 1, age: 19, position: 'CB', marketMult: 0.95 },
  { id: 'fp_wonderkid', mode: 'football_player', label: 'Wonderkid', tagline: 'Potenziale esplosivo', effect: 'Overall più basso, potential altissimo', reputation: 30, skillBias: -2, age: 17, position: 'CM', marketMult: 1.2 },

  // —— F1 driver ——
  { id: 'fd_academy', mode: 'f1_driver', label: 'Academy factory', tagline: 'Junior del programma', effect: 'Speed/qualifying+, rep junior, wage basso', reputation: 42, skillBias: 0, age: 21, f1Focus: ['pureSpeed', 'qualifying'], marketMult: 0.85 },
  { id: 'fd_feeder', mode: 'f1_driver', label: 'Campione feeder', tagline: 'F2/Indy crown', effect: 'Race/consistency+, rep media', reputation: 52, skillBias: 3, age: 23, f1Focus: ['race', 'consistency'], marketMult: 1.0 },
  { id: 'fd_rainmaster', mode: 'f1_driver', label: 'Rainmaster', tagline: 'Bagnato e pressione', effect: 'Pressure/concentration+, tyre+', reputation: 48, skillBias: 2, age: 24, f1Focus: ['pressureHandling', 'concentration', 'tyreMgmt'], marketMult: 1.05 },
  { id: 'fd_overtaker', mode: 'f1_driver', label: 'Assassino in gara', tagline: 'Sorpassi e risk', effect: 'Overtaking/defending+, consistency−', reputation: 50, skillBias: 2, age: 25, f1Focus: ['overtaking', 'defending'], marketMult: 1.0 },
  { id: 'fd_veteran', mode: 'f1_driver', label: 'Ritorno veterano', tagline: 'Esperienza a pagamento', effect: 'Rep alta, technicalFeedback+, speed base più bassa', reputation: 68, skillBias: -1, age: 33, f1Focus: ['technicalFeedback', 'race', 'consistency'], marketMult: 1.35 },

  // —— F1 team principal ——
  { id: 'ftp_engineer', mode: 'f1_team_principal', label: 'Ingegnere capo', tagline: 'R&D e telemetria', effect: 'Rep media, engineering+, experience tech', reputation: 48, skillBias: 2, age: 46, experience: 6, licences: 1, boardPatience: 55 },
  { id: 'ftp_sponsor', mode: 'f1_team_principal', label: 'Deal-maker', tagline: 'Sponsor e budget', effect: 'Rep alta, finance+, board patience+', reputation: 55, skillBias: 1, age: 50, experience: 8, licences: 1, boardPatience: 70 },
  { id: 'ftp_exdriver', mode: 'f1_team_principal', label: 'Ex pilota', tagline: 'Rispetto in box', effect: 'Rep alta, leadership+, strategy', reputation: 62, skillBias: 3, age: 42, experience: 5, licences: 1, boardPatience: 50 },
  { id: 'ftp_rookie_tp', mode: 'f1_team_principal', label: 'Outsider', tagline: 'Primo incarico F1', effect: 'Rep bassa, board paziente, skill room', reputation: 32, skillBias: -3, age: 38, experience: 2, licences: 1, boardPatience: 75 },

  // —— Tennis player ——
  { id: 'tp_baseliner', mode: 'tennis_player', label: 'Baseline aggressivo', tagline: 'Fondocampo e potenza', effect: 'Forehand/speed+, hard court', reputation: 38, skillBias: 2, age: 18, tennisSurface: 'hard', marketMult: 1.0 },
  { id: 'tp_servevolley', mode: 'tennis_player', label: 'Serve & volley', tagline: 'Rete e prima palla', effect: 'Serve/volley+, grass bias', reputation: 36, skillBias: 1, age: 19, tennisSurface: 'grass', marketMult: 0.95 },
  { id: 'tp_clay', mode: 'tennis_player', label: 'Re del rosso', tagline: 'Terra battuta', effect: 'Endurance/backhand+, clay bias', reputation: 40, skillBias: 2, age: 20, tennisSurface: 'clay', marketMult: 1.0 },
  { id: 'tp_allcourt', mode: 'tennis_player', label: 'All-court', tagline: 'Versatile', effect: 'Profilo bilanciato, potential alto', reputation: 35, skillBias: 0, age: 18, tennisSurface: 'hard', marketMult: 1.05 },
  { id: 'tp_prodigy', mode: 'tennis_player', label: 'Prodigio', tagline: 'Ranking boom', effect: 'Overall più basso, potential max, età 17', reputation: 28, skillBias: -3, age: 17, tennisSurface: 'hard', marketMult: 1.15 },

  // —— Tennis coach ——
  { id: 'tc_mental', mode: 'tennis_coach', label: 'Coach mentale', tagline: 'Clutch e focus', effect: 'Rep media, mental attributes+', reputation: 45, skillBias: 2, age: 44, experience: 7, licences: 1, boardPatience: 60 },
  { id: 'tc_physical', mode: 'tennis_coach', label: 'Preparatore', tagline: 'Atletismo', effect: 'Rep media, physical/training+', reputation: 42, skillBias: 1, age: 40, experience: 5, licences: 1, boardPatience: 65 },
  { id: 'tc_tactical', mode: 'tennis_coach', label: 'Tattico di tour', tagline: 'Match plan', effect: 'Rep alta, strategy+', reputation: 55, skillBias: 3, age: 48, experience: 10, licences: 2, boardPatience: 50 },
  { id: 'tc_rising', mode: 'tennis_coach', label: 'Coach emergente', tagline: 'Prima big chance', effect: 'Rep bassa, board paziente', reputation: 30, skillBias: -2, age: 35, experience: 2, licences: 1, boardPatience: 75 },
];

export function packagesForMode(mode: CareerMode): IdentityPackage[] {
  return IDENTITY_PACKAGES.filter(p => p.mode === mode);
}

export function packageById(id: string | undefined): IdentityPackage | undefined {
  if (!id) return undefined;
  return IDENTITY_PACKAGES.find(p => p.id === id);
}

export function sumAttrs(attrs: Record<string, number> | undefined): number {
  if (!attrs) return 0;
  return Object.values(attrs).reduce((a, b) => a + (Number(b) || 0), 0);
}

/** Evenly distribute remaining budget into keys if empty. */
export function defaultAttrs(keys: string[], budget: number): Record<string, number> {
  const base = Math.floor(budget / keys.length);
  let rem = budget - base * keys.length;
  const out: Record<string, number> = {};
  for (const k of keys) {
    out[k] = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
  }
  return out;
}

function birthFromAge(age: number, month = 6, day = 12): string {
  const y = new Date().getFullYear() - age;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const STARTER_ADVANCED = { goals: 0, assists: 0, appearances: 0, minutes: 0, avgRating: 0, yellows: 0, reds: 0, injuries: 0, cleanSheets: 0 };

export interface ManagerBuildInput {
  packageId: string;
  difficulty: DifficultyPreset;
  firstName: string;
  lastName: string;
  nationality?: string;
  age?: number;
  attrs?: Record<string, number>;
}

export function buildControlledManager(input: ManagerBuildInput): ControlledManager {
  const pkg = packageById(input.packageId) ?? packagesForMode(
    input.packageId.startsWith('ftp') ? 'f1_team_principal'
      : input.packageId.startsWith('tc') ? 'tennis_coach'
        : 'football_manager',
  )[0];
  const budget = attrBudgetFor(input.difficulty);
  const keys = Object.keys(input.attrs ?? {}).length
    ? Object.keys(input.attrs!)
    : (pkg.mode === 'f1_team_principal'
      ? ['leadership', 'engineering', 'finance', 'strategy', 'scouting']
      : pkg.mode === 'tennis_coach'
        ? ['mental', 'tactical', 'physical', 'scouting', 'media']
        : ['tactics', 'management', 'youth', 'transfers', 'fitness']);
  const attrs = { ...defaultAttrs(keys, Math.min(budget, sumAttrs(input.attrs) || budget)), ...input.attrs };
  // Normalize spend to budget (clamp excess by scaling down proportionally if over)
  let spent = sumAttrs(attrs);
  if (spent > budget && spent > 0) {
    const scale = budget / spent;
    for (const k of Object.keys(attrs)) attrs[k] = Math.max(0, Math.round(attrs[k] * scale));
    spent = sumAttrs(attrs);
  }
  const avgAttr = spent / Math.max(1, keys.length);
  const rep = clamp(Math.round((pkg?.reputation ?? 40) + (avgAttr - 4) * 1.2 + (pkg?.skillBias ?? 0)), 15, 95);
  const first = input.firstName.trim() || 'Alex';
  const last = input.lastName.trim() || 'Manager';
  const id = uid('mgr');
  return {
    id,
    firstName: first,
    lastName: last,
    nationality: input.nationality ?? 'IT',
    age: input.age ?? pkg?.age ?? 45,
    reputation: rep,
    avatar: avatarDataUri(id, first[0] + last[0]),
    style: pkg?.style ?? 'balanced',
    philosophy: pkg?.id ?? 'custom',
    experience: pkg?.experience ?? 3,
    licences: pkg?.licences ?? 1,
    traits: [pkg?.label ?? 'Custom'],
    attributes: attrs,
  };
}

export interface FootPlayerBuildInput {
  packageId: string;
  difficulty: DifficultyPreset;
  firstName: string;
  lastName: string;
  nationality?: string;
  age?: number;
  position?: FootPosition;
  secondaryPos?: FootPosition;
  foot?: 'L' | 'R';
  weakFoot?: number;
  shirtName?: string;
  attrs?: Record<string, number>; // pac sho pas dri def phy 0..20
}

export function buildFootPlayer(input: FootPlayerBuildInput): FootPlayer {
  const pkg = packageById(input.packageId) ?? packagesForMode('football_player')[0];
  const budget = attrBudgetFor(input.difficulty);
  const keys = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
  const raw = { ...defaultAttrs(keys, Math.min(budget, sumAttrs(input.attrs) || budget)), ...input.attrs };
  let spent = sumAttrs(raw);
  if (spent > budget && spent > 0) {
    const scale = budget / spent;
    for (const k of keys) raw[k] = Math.max(0, Math.round((raw[k] || 0) * scale));
  }
  const bias = pkg?.skillBias ?? 0;
  const skills = {
    pace: clamp(Math.round(48 + (raw.pac || 0) * 2.2 + bias + (pkg?.id === 'fp_pace' ? 6 : 0)), 35, 95),
    shooting: clamp(Math.round(48 + (raw.sho || 0) * 2.2 + bias + (pkg?.id === 'fp_finisher' ? 6 : 0)), 35, 95),
    passing: clamp(Math.round(48 + (raw.pas || 0) * 2.2 + bias + (pkg?.id === 'fp_creator' ? 6 : 0)), 35, 95),
    dribbling: clamp(Math.round(48 + (raw.dri || 0) * 2.2 + bias + (pkg?.id === 'fp_pace' || pkg?.id === 'fp_creator' ? 3 : 0)), 35, 95),
    defending: clamp(Math.round(48 + (raw.def || 0) * 2.2 + bias + (pkg?.id === 'fp_destroyer' ? 7 : 0)), 35, 95),
    physical: clamp(Math.round(48 + (raw.phy || 0) * 2.2 + bias + (pkg?.id === 'fp_finisher' || pkg?.id === 'fp_destroyer' ? 3 : 0)), 35, 95),
  };
  const overall = clamp(Math.round((skills.pace + skills.shooting + skills.passing + skills.dribbling + skills.defending + skills.physical) / 6), 40, 92);
  const potential = clamp(overall + (pkg?.id === 'fp_wonderkid' ? 28 : 18) - Math.floor(attrBudgetFor(input.difficulty) / 20), overall + 5, 97);
  const age = input.age ?? pkg?.age ?? 18;
  const position = input.position ?? pkg?.position ?? 'ST';
  const altPositions = input.secondaryPos && input.secondaryPos !== position ? [input.secondaryPos] : [];
  const weakFoot = clamp(Math.round(input.weakFoot ?? 3), 1, 5);
  const id = uid('fp');
  const first = input.firstName.trim() || 'Marco';
  const last = input.lastName.trim() || 'Rossi';
  const shirt = (input.shirtName ?? '').trim() || last;
  const mult = pkg?.marketMult ?? 1;
  return {
    id, kind: 'football_player', firstName: first, lastName: last,
    nationality: input.nationality ?? 'IT', nationalityName: countryName(input.nationality ?? 'IT'),
    birthDate: birthFromAge(age), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: 180, weightKg: 75, form: 0, fatigue: 0, morale: 70, confidence: 60,
    position, altPositions, preferredFoot: input.foot ?? 'R', weakFoot, shirtName: shirt.toUpperCase().slice(0, 12), overall, potential, skills,
    advanced: { ...STARTER_ADVANCED },
    value: Math.round((600_000 + overall * 50_000) * mult),
    wage: Math.round((80_000 + overall * 4_000) * mult),
    contractUntil: new Date().getFullYear() + 3,
    injured: [], suspended: 0,
    seasonStats: { ...STARTER_ADVANCED }, careerStats: { ...STARTER_ADVANCED }, history: [],
  };
}

export interface F1DriverBuildInput {
  packageId: string;
  difficulty: DifficultyPreset;
  firstName: string;
  lastName: string;
  nationality?: string;
  number?: number;
  code?: string;
  drivingStyle?: F1DrivingStyle;
  attrs?: Record<string, number>; // exp rac awa pac 0..20
}

export function buildF1Driver(input: F1DriverBuildInput): F1Driver {
  const pkg = packageById(input.packageId) ?? packagesForMode('f1_driver')[0];
  const budget = attrBudgetFor(input.difficulty);
  const keys = ['exp', 'rac', 'awa', 'pac'];
  const raw = { ...defaultAttrs(keys, Math.min(budget, sumAttrs(input.attrs) || budget)), ...input.attrs };
  let spent = sumAttrs(raw);
  if (spent > budget && spent > 0) {
    const scale = budget / spent;
    for (const k of keys) raw[k] = Math.max(0, Math.round((raw[k] || 0) * scale));
  }
  const bias = pkg?.skillBias ?? 0;
  // Map attr spend → skill family
  const base = 62 + bias;
  const skills: F1DriverSkills = {
    pureSpeed: clamp(Math.round(base + (raw.pac || 0) * 1.8 + (raw.exp || 0) * 0.3), 45, 95),
    qualifying: clamp(Math.round(base + (raw.pac || 0) * 1.4 + (raw.exp || 0) * 0.5), 45, 95),
    race: clamp(Math.round(base + (raw.rac || 0) * 1.8 + (raw.exp || 0) * 0.4), 45, 95),
    tyreMgmt: clamp(Math.round(base - 2 + (raw.awa || 0) * 1.5 + (raw.exp || 0) * 0.6), 45, 95),
    overtaking: clamp(Math.round(base + (raw.rac || 0) * 1.2 + (raw.pac || 0) * 0.5), 45, 95),
    defending: clamp(Math.round(base + (raw.rac || 0) * 1.1 + (raw.awa || 0) * 0.6), 45, 95),
    consistency: clamp(Math.round(base - 1 + (raw.exp || 0) * 1.4 + (raw.awa || 0) * 0.5), 45, 95),
    concentration: clamp(Math.round(base + (raw.awa || 0) * 1.6), 45, 95),
    pressureHandling: clamp(Math.round(base + (raw.awa || 0) * 1.3 + (raw.exp || 0) * 0.5), 45, 95),
    technicalFeedback: clamp(Math.round(base - 3 + (raw.exp || 0) * 1.8), 45, 95),
  };
  for (const k of pkg?.f1Focus ?? []) {
    skills[k] = clamp(skills[k] + 4, 45, 96);
  }
  if (pkg?.id === 'fd_veteran') {
    skills.pureSpeed = clamp(skills.pureSpeed - 3, 45, 96);
  }
  const overall = Math.round(
    (skills.pureSpeed + skills.qualifying + skills.race + skills.consistency) / 4,
  );
  const rep = clamp(Math.round((pkg?.reputation ?? 45) + (overall - 68) * 0.8), 20, 90);
  const mult = pkg?.marketMult ?? 1;
  const id = uid('dv');
  const first = input.firstName.trim() || 'Marco';
  const last = input.lastName.trim() || 'Rossi';
  const clean = last.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '');
  const code = ((input.code ?? '').replace(/[^A-Za-z]/g, '').slice(0, 3) || clean.slice(0, 3) || '???').toUpperCase();
  const drivingStyle: F1DrivingStyle = input.drivingStyle ?? 'balanced';
  const age = pkg?.age ?? 22;
  const empty = { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnfs: 0, fastestLaps: 0, avgPosition: 0, bestFinish: 0 };
  return {
    id, kind: 'f1_driver', firstName: first, lastName: last,
    nationality: input.nationality ?? 'IT', nationalityName: countryName(input.nationality ?? 'IT'),
    birthDate: birthFromAge(age, 4, 9), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: 178, weightKg: 70, form: 0, fatigue: 0, morale: 75, confidence: 70 + Math.min(10, Math.round(rep / 10)),
    number: input.number ?? 16, helmetColor: '#3b6df5', reputation: rep,
    code, drivingStyle,
    skills,
    value: Math.round((800_000 + overall * 40_000) * mult),
    wage: Math.round((400_000 + overall * 12_000) * mult),
    contractUntil: new Date().getFullYear() + 2,
    bonusWin: Math.round(80_000 * mult), bonusPodium: Math.round(25_000 * mult),
    injured: [], seasonStats: { ...empty }, careerStats: { ...empty }, history: [],
  };
}

export interface TennisPlayerBuildInput {
  packageId: string;
  difficulty: DifficultyPreset;
  firstName: string;
  lastName: string;
  nationality?: string;
  age?: number;
  hand?: 'L' | 'R';
  backhand?: 'one' | 'two';
  nickname?: string;
  attrs?: Record<string, number>; // for bh srv vol spd stam
}

export function buildTennisPlayer(input: TennisPlayerBuildInput): TennisPlayer {
  const pkg = packageById(input.packageId) ?? packagesForMode('tennis_player')[0];
  const budget = attrBudgetFor(input.difficulty);
  const keys = ['for', 'bh', 'srv', 'vol', 'spd', 'stam'];
  const raw = { ...defaultAttrs(keys, Math.min(budget, sumAttrs(input.attrs) || budget)), ...input.attrs };
  let spent = sumAttrs(raw);
  if (spent > budget && spent > 0) {
    const scale = budget / spent;
    for (const k of keys) raw[k] = Math.max(0, Math.round((raw[k] || 0) * scale));
  }
  const bias = pkg?.skillBias ?? 0;
  const t = (k: string, extra = 0) => clamp(Math.round(50 + (raw[k] || 0) * 2.0 + bias + extra), 35, 92);
  const technical = {
    serve: t('srv', pkg?.id === 'tp_servevolley' ? 5 : 0),
    firstServe: t('srv', 2),
    secondServe: t('srv', -2),
    forehand: t('for', pkg?.id === 'tp_baseliner' ? 5 : 0),
    backhand: t('bh', pkg?.id === 'tp_clay' ? 4 : 0),
    return: t('for', 0),
    volley: t('vol', pkg?.id === 'tp_servevolley' ? 6 : 0),
    smash: t('vol', 1),
    dropShot: t('bh', -1),
  };
  const physical = {
    speed: t('spd', pkg?.id === 'tp_baseliner' ? 3 : 0),
    acceleration: t('spd', 1),
    endurance: t('stam', pkg?.id === 'tp_clay' ? 5 : 0),
    strength: t('for', -1),
    recovery: t('stam', 0),
  };
  const mental = {
    concentration: t('stam', 0),
    pressure: t('vol', 0),
    clutch: t('for', 0),
    confidence: t('spd', 0),
    importantPoints: t('srv', 0),
    consistency: t('bh', 0),
  };
  const surf = pkg?.tennisSurface ?? 'hard';
  const surface = {
    hard: clamp(58 + (surf === 'hard' ? 10 : 0) + bias, 40, 90),
    clay: clamp(58 + (surf === 'clay' ? 12 : 0) + bias, 40, 90),
    grass: clamp(58 + (surf === 'grass' ? 12 : 0) + bias, 40, 90),
  };
  const overall = clamp(Math.round(
    (technical.forehand + technical.backhand + technical.serve + physical.speed + physical.endurance + mental.clutch) / 6,
  ), 40, 88);
  const potential = clamp(overall + (pkg?.id === 'tp_prodigy' ? 30 : 20), overall + 6, 96);
  const age = input.age ?? pkg?.age ?? 18;
  const id = uid('tp');
  const first = input.firstName.trim() || 'Marco';
  const last = input.lastName.trim() || 'Rossi';
  const empty = {
    matches: 0, wins: 0, losses: 0, titles: 0, slams: 0, aces: 0,
    breakPointsConverted: 0, breakPointsFaced: 0,
    surfaceWins: { hard: 0, clay: 0, grass: 0 },
    surfaceMatches: { hard: 0, clay: 0, grass: 0 },
  };
  return {
    id, kind: 'tennis_player', firstName: first, lastName: last,
    nationality: input.nationality ?? 'IT', nationalityName: countryName(input.nationality ?? 'IT'),
    birthDate: birthFromAge(age, 7, 12), avatar: avatarDataUri(id, first[0] + last[0]),
    heightCm: 180, weightKg: 70, form: 0, fatigue: 0, morale: 70, confidence: 65,
    height: 180, dominantHand: input.hand ?? 'R', backhand: input.backhand ?? 'two', style: 'allround',
    nickname: (input.nickname ?? '').trim() || undefined,
    technical, physical, mental, surface,
    overall, potential, ranking: 256, rankingPoints: 0, racePoints: 0,
    reputation: clamp(Math.round((pkg?.reputation ?? 35) + (overall - 60) * 0.6), 15, 80),
    bestRanking: 256, titles: 0, slams: 0, injured: [], pointsToDefend: {},
    seasonStats: { ...empty }, careerStats: { ...empty }, history: [],
  };
}

/** Preview numbers for the wizard without allocating ids. */
export function previewIdentityStats(mode: CareerMode, packageId: string, difficulty: DifficultyPreset, attrs?: Record<string, number>): {
  overall: number;
  reputation: number;
  potential?: number;
  attrPoints: number;
  spent: number;
  packageLabel: string;
} {
  const budget = attrBudgetFor(difficulty);
  const spent = sumAttrs(attrs);
  const pkg = packageById(packageId);
  if (mode === 'f1_driver') {
    const d = buildF1Driver({ packageId, difficulty, firstName: 'Preview', lastName: 'Driver', attrs });
    const ovr = Math.round((d.skills.pureSpeed + d.skills.qualifying + d.skills.race) / 3);
    return { overall: ovr, reputation: d.reputation, attrPoints: budget, spent, packageLabel: pkg?.label ?? '—' };
  }
  if (mode === 'football_player') {
    const p = buildFootPlayer({ packageId, difficulty, firstName: 'Preview', lastName: 'Player', attrs });
    return { overall: p.overall, reputation: pkg?.reputation ?? 35, potential: p.potential, attrPoints: budget, spent, packageLabel: pkg?.label ?? '—' };
  }
  if (mode === 'tennis_player') {
    const p = buildTennisPlayer({ packageId, difficulty, firstName: 'Preview', lastName: 'Player', attrs });
    return { overall: p.overall, reputation: p.reputation, potential: p.potential, attrPoints: budget, spent, packageLabel: pkg?.label ?? '—' };
  }
  // managers
  const m = buildControlledManager({ packageId, difficulty, firstName: 'Preview', lastName: 'Boss', attrs });
  return { overall: m.reputation, reputation: m.reputation, attrPoints: budget, spent, packageLabel: pkg?.label ?? '—' };
}

export function defaultPackageId(mode: CareerMode): string {
  return packagesForMode(mode)[0]?.id ?? '';
}
