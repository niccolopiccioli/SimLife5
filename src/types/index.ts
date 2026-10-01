import type { DifficultyConfig } from '@/config/constants';

/**
 * Central domain model for Sports Career Simulator.
 * Sport-specific entities live alongside shared entities (saves, news, finances…)
 * so that cross-cutting engines (economy, world AI, news) can act uniformly.
 */

export type Sport = 'football' | 'f1' | 'tennis';
export type DifficultyPreset = 'Arcade' | 'Normale' | 'Realistico' | 'Hardcore';
export type Foot = 'R' | 'L';
export type Surface = 'hard' | 'clay' | 'grass';
export type Weather = 'dry' | 'cloudy' | 'wet' | 'light_rain' | 'heavy_rain';
export type Vec2 = { x: number; y: number };

/* =========================================================================
 *  PERSON IDENTITY + SHARED ATTRIBUTES
 *  ========================================================================= */

export interface Identity {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string; // ISO-2 / OH
  birthDate: string;   // ISO date string
  avatar?: string;     // logo_url to local asset; falls back to placeholder
  nationalityName?: string;
}

export interface Physicality {
  heightCm: number;
  weightKg: number;
}

export interface FormState {
  form: number;       // -3..+3 modifier
  fatigue: number;    // 0..100, higher = more tired
  morale: number;     // 0..100
  confidence: number; // 0..100 (tennis/mental)
}

export interface Injury {
  id: string;
  type: string;
  severity: 'mild' | 'moderate' | 'severe';
  startDate: string;
  expectedDays: number;
  elapsedDays: number;
  riskRelapse: number; // 0..1
  recovered: boolean;
}

export type CareerPhase = 'youth' | 'rising' | 'prime' | 'late' | 'veteran';

/* =========================================================================
 *  SAVE / CAREER
 *  ========================================================================= */

export type CareerMode =
  | 'football_manager'
  | 'football_player'
  | 'f1_driver'
  | 'f1_team_principal'
  | 'tennis_player'
  | 'tennis_coach';

export interface WorldState {
  season: number;
  date: string;               // ISO date — the "current day"
  dayIndex: number;           // monotonic day counter from save start
  year: number;
  nextEventDate?: string;
  paused: boolean;
  activeDecisionId?: string;   // blocks simulation when a decision is pending
}

export interface SaveSettings {
  difficulty: DifficultyPreset;
  cfg: DifficultyConfig;
}

export interface SaveIndexEntry {
  id: string;
  name: string;
  sport: Sport;
  mode: CareerMode;
  createdAt: string;
  updatedAt: string;
  season: number;
  dateLabel: string;
  controlledName: string;
  controlledEntityName: string;
  thumbnailColor: string;
  version: string;
}

export interface FinanceLedgerEntry {
  id: string;
  date: string;
  category: string; // 'transfer_in' | 'wages' | …
  label: string;
  amount: number;   // signed euros
}

export interface FinanceState {
  balance: number;
  transferBudget: number;
  wageBudget: number;
  ledger: FinanceLedgerEntry[];
  projectedMonthlyIncome: number;
  projectedMonthlyExpense: number;
}

export interface NotificationItem {
  id: string;
  date: string;
  category:
    | 'important' | 'info' | 'contract' | 'market' | 'sport'
    | 'finance' | 'injury' | 'rivalry' | 'decision';
  title: string;
  body: string;
  read: boolean;
  actionLabel?: string;
  payload?: unknown;
}

export interface NewsItem {
  id: string;
  date: string;
  sport: Sport | 'all';
  headline: string;
  body: string;
  category: string;
  scope: 'world' | 'career';
  involved?: string[];
}

export interface RecordEntry {
  id: string;
  title: string;
  holder: string;
  value: number;
  unit: string;
  season: number;
  date: string;
}

export interface PendingDecision {
  id: string;
  kind: 'contract_offer' | 'transfer_offer' | 'tournament_invite' | 'injury' | 'board' | 'sacking';
  title: string;
  body: string;
  options: DecisionOption[];
  expiresOn?: string;
  payload?: unknown;
}

export interface DecisionOption {
  id: string;
  label: string;
  hint?: string;
}

/* =========================================================================
 *  FOOTBALL
 *  ========================================================================= */

export type FootPosition =
  | 'GK' | 'RB' | 'CB' | 'LB' | 'LWB' | 'RWB'
  | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM' | 'RW' | 'LW'
  | 'ST' | 'CF';

export type FootTacticStyle =
  | 'possession' | 'pressing' | 'counter' | 'defensive' | 'balanced' | 'attacking';

export interface FootSkills {
  pace: number;             // 0-99
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
}

export interface FootAdvancedStats {
  goals: number;
  assists: number;
  appearances: number;
  minutes: number;
  avgRating: number;
  yellows: number;
  reds: number;
  injuries: number;
  cleanSheets: number;
}

export interface FootPlayer extends Identity, Physicality, FormState {
  kind: 'football_player';
  position: FootPosition;
  altPositions: FootPosition[];
  preferredFoot: Foot;
  /** Piede debole 1..5 — scala la finalizzazione in match.ts */
  weakFoot?: number;
  /** Nome sulla maglia scelto in creazione carriera */
  shirtName?: string;
  overall: number;
  potential: number;
  skills: FootSkills;
  advanced: FootAdvancedStats;
  value: number;          // euros
  wage: number;           // euros / year
  contractUntil: number;  // season end year
  releaseClause?: number;
  injured: Injury[];
  suspended: number;      // matches suspended remaining
  seasonStats: FootAdvancedStats;
  careerStats: FootAdvancedStats;
  history: { season: number; overall: number; clubId?: string; apps: number; goals: number }[];
}

export interface FootTactics {
  formation: string;            // "4-3-3"
  starting11: string[];         // player ids ordered by formation slot
  bench: string[];
  captainId?: string;
  viceCaptainId?: string;
  penaltyTakers: string[];
  freeKickTakers: string[];
  cornerTakers: string[];
  style: FootTacticStyle;
  pressing: number;             // 0..100 intensity
  defensiveLine: number;        // 0..100 (low..high)
  width: number;                 // 0..100 (narrow..wide)
  tempo: number;                 // 0..100 (slow..fast)
  aggression: number;            // 0..100
  riskVsResult: number;          // -1..+1, defensive..attacking adjustment when ahead/behind
}

export interface FootStaffMember extends Identity {
  kind: 'staff';
  role: 'assistant' | 'fitness' | 'gk_coach' | 'scout' | 'analyst' | 'physio' | 'youth_head';
  level: number;     // 1..5
  wage: number;
  contractUntil: number;
  specialization: string;
}

export interface FootTrainingPlan {
  focus: 'recovery' | 'intensity' | 'tactics' | 'technical' | 'physical' | 'defense' | 'attack' | 'possession';
  intensity: number; // 0..100
  days: number;
}

export interface BoardExpectations {
  national: { goal: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' };
  financial: { goal: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' };
  youth: { goal: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' };
}

export interface KeyPlayer {
  id: string;
  name: string;
  position: string;
  overall: number;
  nationality?: string;
  age?: number;
}

export interface ClubRatings {
  attack: number;
  midfield: number;
  defense: number;
  overall: number;
}

export interface FootClub {
  id: string;
  name: string;
  shortName: string;
  city?: string;
  country: string;
  league: string;
  tier: number;        // 1 top … 4 lower
  reputation: number;  // 0..100
  budget: number;      // transfer
  wageBudget: number;
  squadValue: number;
  stadium: string;
  stadiumCapacity: number;
  facilities: number;   // 1..5
  foundedYear?: number;
  rivals?: string[];       // club ids — derby/geographic rivals
  logo_url?: string;
  color: string;
  players: FootPlayer[];     // owned players
  staff: FootStaffMember[];
  tactics: FootTactics;
  objectives: string[];       // board expectations e.g. "Top 4"
  ratings?: ClubRatings;
  topPlayers?: KeyPlayer[];
  boardExpectations?: BoardExpectations;
  history: { season: number; leaguePos: number; trophies: string[] }[];
}

export interface FootLeagueStanding {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
  form: ('W' | 'D' | 'L')[];
}

export interface FootMatchEvent {
  minute: number;
  type: 'goal' | 'assist' | 'yellow' | 'red' | 'sub' | 'injury' | 'chance' | 'save';
  clubId: string;
  playerId?: string;
  detail?: string;
}

export interface FootMatchResult {
  id: string;
  competition: string;
  round: string;
  date: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  homeXg: number;
  awayXg: number;
  possesionHome: number;
  shotsHome: number;
  shotsAway: number;
  events: FootMatchEvent[];
  ratings: Record<string, number>; // playerId -> rating
  played: boolean;
  decidedBy?: 'regular' | 'extra_time' | 'penalties';
  penalties?: { home: number; away: number };
}

export type FootCompetition = {
  id: string;
  name: string;
  kind: 'league' | 'cup';
  country?: string;         // domestic domain (leagues and national cups)
  tier?: number;            // division index within the country (leagues)
  cupType?: 'national' | 'continental';
  logo_url?: string;
  clubs: string[];
  schedule: FootMatchResult[];
  standings: FootLeagueStanding[];
  roundsRemaining: number;
};

/* =========================================================================
 *  FORMULA 1
 *  ========================================================================= */

export interface F1DriverSkills {
  pureSpeed: number;
  qualifying: number;
  race: number;
  tyreMgmt: number;
  overtaking: number;
  defending: number;
  consistency: number;
  concentration: number;
  pressureHandling: number;
  technicalFeedback: number;
}

export interface F1CarSpec {
  engine: number;
  aero: number;
  chassis: number;
  suspension: number;
  cooling: number;
  reliability: number;
  weight: number;
  tyre: number;
  // derived overall
  performance: number; // weighted
}

export type TyreCompound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet';
export type PitStrategyPlan = 'one_stop' | 'two_stop' | 'three_stop' | 'aggressive' | 'conservative';

export interface F1RaceStrategy {
  plan: PitStrategyPlan;
  startingTyre: TyreCompound;
  pitWindow: number[]; // lap range
  aggressiveness: number; // 0..100
  fuelMode: number;       // 0..100 lean..rich
  ersMode: number;        // 0..100 deploy bias
  risk: number;           // 0..100
}

export interface F1Upgrade {
  id: string;
  area: keyof F1CarSpec;
  name: string;
  costMillions: number;
  weeks: number;
  gain: number;
  risk: number; // 0..1 chance of failure
  startedOn?: string;
  completed?: boolean;
}

export interface F1Facility {
  id: string;
  kind: 'factory' | 'windtunnel' | 'simulator' | 'rnd' | 'lab' | 'engine_div' | 'pitcrew';
  name: string;
  level: number;  // 1..5
  upgradeCost: number;
}

export type F1DrivingStyle = 'aggressive' | 'balanced' | 'tyre_saver';

export interface F1Driver extends Identity, Physicality, FormState {
  kind: 'f1_driver';
  number: number;
  /** Sigla 3 lettere scelta in creazione (default: prime 3 del cognome) */
  code?: string;
  /** Stile di guida scelto in creazione — degrado gomme e rischio in race.ts */
  drivingStyle?: F1DrivingStyle;
  helmetColor: string;
  reputation: number;
  skills: F1DriverSkills;
  carSpec?: F1CarSpec;     // owned by team, attached for convenience when simulating
  value: number;
  wage: number;
  contractUntil: number;
  bonusWin: number;
  bonusPodium: number;
  injured: Injury[];
  seasonStats: F1SeasonStats;
  careerStats: F1SeasonStats;
  history: { season: number; teamId?: string; points: number; wins: number }[];
  retired?: boolean;
}

export interface F1SeasonStats {
  races: number;
  wins: number;
  podiums: number;
  poles: number;
  points: number;
  dnfs: number;
  fastestLaps: number;
  avgPosition: number;
  bestFinish: number;
}

export interface F1Team {
  id: string;
  name: string;
  shortName: string;
  country: string;
  principalName?: string;
  color: string;
  /** Secondary brand color from logo (highlights / gradients). */
  accent?: string;
  /** Dark wordmarks need a light plate under the logo. */
  logoOnLight?: boolean;
  logo_url?: string;
  reputation: number;
  budget: number;        // millions
  car: F1CarSpec;
  facilities: F1Facility[];
  driverIds: string[];   // 2 entries
  drivers: F1Driver[];
  staff: F1StaffMember[];
  upgrades: F1Upgrade[];
  upgradeQueue: F1Upgrade[];
  morale: number;
  ratings?: { performance: number; reliability: number; team: number; overall: number };
  topDrivers?: KeyPlayer[];
  boardExpectations?: BoardExpectations;
  history: { season: number; constructorsPts: number; champion: string | null }[];
}

export interface F1StaffMember extends Identity {
  role: 'chief_engineer' | 'aero_head' | 'race_engineer' | 'strategist' | 'mechanic_lead' | 'pitcrew_lead';
  level: number;
  wage: number;
}

export interface F1Circuit {
  id: string;
  name: string;
  /** Official championship title, e.g. Australian Grand Prix. */
  gpName?: string;
  country: string;
  laps: number;
  lengthKm: number;
  type: 'street' | 'permanent' | 'hybrid';
  overtaking: number;  // 0..100 ease
  tyreStress: number;  // 0..100
  fuelConsumption: number;
  logo_url?: string;
}

export interface F1LapResult {
  lap: number;
  pos: number;          // race position
  driverId: string;
  tyre: TyreCompound;
  tyreAge: number;
  lapTime: number;      // seconds
  pitThisLap: boolean;
  crashed: boolean;
}

export interface F1QualiResult {
  driverId: string;
  q1: number;
  q2: number;
  q3: number;
  gridPos: number;
  bestLap: number;
}

export interface F1RaceResult {
  round: number;
  circuitId: string;
  date: string;
  weather: Weather;
  quali: F1QualiResult[];
  laps: F1LapResult[];
  finishers: { driverId: string; pos: number; grid: number; laps: number; totalTime?: number; gap?: number; fastestLap?: number; pitstops: number; status: 'finished' | 'dnf' | 'dns'; reason?: string; points: number }[];
  fastestLapDriverId?: string;
  sprint?: F1SprintResult;
  played: boolean;
}

export interface F1SprintResult {
  finishers: { driverId: string; pos: number; points: number }[];
}

/* =========================================================================
 *  TENNIS
 *  ========================================================================= */

export type TennisStyle =
  | 'aggressive_baseline' | 'defensive' | 'serve_volley' | 'allround'
  | 'big_server' | 'counterpuncher';

export interface TennisTechnical {
  serve: number;       // 0..99
  firstServe: number;
  secondServe: number;
  forehand: number;
  backhand: number;
  return: number;
  volley: number;
  smash: number;
  dropShot: number;
}

export interface TennisPhysical {
  speed: number;
  acceleration: number;
  endurance: number;
  strength: number;
  recovery: number;
}

export interface TennisMental {
  concentration: number;
  pressure: number;
  clutch: number;
  confidence: number;
  importantPoints: number;
  consistency: number;
}

export interface SurfaceSkills {
  hard: number;
  clay: number;
  grass: number;
}

export interface TennisPlayer extends Identity, Physicality, FormState {
  kind: 'tennis_player';
  height: number; // cm
  dominantHand: Foot;
  backhand: 'one' | 'two';
  /** Soprannome scelto in creazione carriera */
  nickname?: string;
  style: TennisStyle;
  technical: TennisTechnical;
  physical: TennisPhysical;
  mental: TennisMental;
  surface: SurfaceSkills;
  overall: number;
  potential: number;
  ranking: number;
  rankingPoints: number;
  racePoints: number;
  reputation: number;
  bestRanking: number;
  titles: number;
  slams: number;
  injured: Injury[];
  pointsToDefend: Record<string, number>; // tournamentId -> pts expiring within 52 weeks
  /** Calendar load state for AI scheduling (user state lives in flags.tennis_travel_json). */
  travel?: {
    lastDate?: string;
    lastRegion?: string;
    consecutiveWeeks?: number;
    restedWeeks?: number;
  };
  peak?: {
    targetId: string;
    value: number; // 0..100 form peak toward the target event
  };
  seasonStats: TennisSeasonStats;
  careerStats: TennisSeasonStats;
  history: { season: number; titles: number; slams: number; yearEndRank: number }[];
  retired?: boolean;
  prizeMoney?: number;
  profileTags?: string[];
}

export interface TennisSeasonStats {
  matches: number;
  wins: number;
  losses: number;
  titles: number;
  slams: number;
  aces: number;
  breakPointsConverted: number;
  breakPointsFaced: number;
  surfaceWins: Record<Surface, number>;
  surfaceMatches: Record<Surface, number>;
}

export type TournamentCategory =
  | 'grand_slam' | 'atp1000' | 'atp500' | 'atp250'
  | 'finals' | 'challenger' | 'itf' | 'team_cup';

export interface TennisTournament {
  id: string;
  name: string;
  city: string;
  country: string;
  surface: Surface;
  indoor: boolean;
  category: TournamentCategory;
  prizeMoney: number;
  points: number;             // winner points
  drawSize: number;            // 32, 64, 128
  bestOf: 3 | 5;
  weeks: number; // index within calendar
  startMd?: string;            // MM-DD official start (ATP)
  logo_url?: string;
}

export interface TennisDrawMatch {
  id: string;
  round: number;
  player1Id?: string;
  player2Id?: string;
  winnerId?: string;
  score: string;            // "6-4 6-3"
  sets: { p1games: number; p2games: number; tiebreak?: string }[];
  stats?: TennisMatchStats;
}

export interface TennisMatchStats {
  aces: [number, number];
  doubleFaults: [number, number];
  firstServePct: [number, number];
  firstServeWon: [number, number];
  secondServeWon: [number, number];
  breakPoints: [number, number];        // converted
  breakPointsFaced: [number, number];
  winners: [number, number];
  unforcedErrors: [number, number];
  netPoints: [number, number];
}

/* =========================================================================
 *  CROSS-CUTTING: SPONSORS, COACHES
 *  ========================================================================= */

export interface Sponsor {
  id: string;
  name: string;
  sector: 'tech' | 'automotive' | 'apparel' | 'energy' | 'banking' | 'insurance' | 'food' | 'telecom' | 'aviation' | 'beverage';
  logo_url?: string;
  baseValuePerYear: number;
  durationYears: number;
  objectives: string[];
  bonusTargets: { label: string; reward: number }[];
}

export interface SponsorDeal {
  id: string;
  sponsorId: string;
  startedSeason: number;
  durationYears: number;
  annualValue: number;
  role: 'title' | 'principal' | 'secondary';
}

export interface Coach extends Identity {
  kind: 'coach';
  sport: Sport;
  level: number;
  specialty: string;
  wage: number;
  contractUntil: number;
}

/* =========================================================================
 *  CONTROLLED ENTITY AGGREGATE
 *  ========================================================================= */

export interface ControlledManager {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string;
  age: number;
  reputation: number;
  avatar?: string;
  style?: FootTacticStyle;
  philosophy?: string;
  experience: number;
  licences: number;
  traits?: string[];
  attributes?: Record<string, number>;
}

export interface ControlledAthlete {
  id: string; // matches player/driver entity id
}

/* =========================================================
 *  CAREER CREATION SETUP
 *  ========================================================= */

export interface FootballManagerSetup {
  sport: 'football';
  mode: 'football_manager';
  name: string;
  difficulty: DifficultyPreset;
  manager: ControlledManager;
  clubId: string; // when empty, auto-pick a club by user choice
}

export interface FootballPlayerSetup {
  sport: 'football';
  mode: 'football_player';
  name: string;
  difficulty: DifficultyPreset;
  player: FootPlayer;
  clubId: string;
}

export interface F1DriverSetup {
  sport: 'f1';
  mode: 'f1_driver';
  name: string;
  difficulty: DifficultyPreset;
  driver: F1Driver;
  teamId: string;
  /** Seat to take over (0 = first driver, 1 = second). The replaced driver becomes a free agent. */
  replaceSeat: 0 | 1;
}

export interface F1TeamPrincipalSetup {
  sport: 'f1';
  mode: 'f1_team_principal';
  name: string;
  difficulty: DifficultyPreset;
  manager: ControlledManager;
  teamId: string;
}

export interface TennisPlayerSetup {
  sport: 'tennis';
  mode: 'tennis_player';
  name: string;
  difficulty: DifficultyPreset;
  player: TennisPlayer;
}

export interface TennisCoachSetup {
  sport: 'tennis';
  mode: 'tennis_coach';
  name: string;
  difficulty: DifficultyPreset;
  manager: ControlledManager;
  playerToCoachId: string;
}

export type CareerSetup =
  | FootballManagerSetup | FootballPlayerSetup
  | F1DriverSetup | F1TeamPrincipalSetup
  | TennisPlayerSetup | TennisCoachSetup;

export interface Save {
  id: string;
  name: string;
  sport: Sport;
  mode: CareerMode;
  createdAt: string;
  updatedAt: string;
  version: string;
  settings: { difficulty: DifficultyPreset; cfg: DifficultyConfig };
  world: WorldState;

  controlledManager?: ControlledManager;   // football_manager / f1_team_principal / tennis_coach
  controlledAthleteId?: string;            // football_player / f1_driver / tennis_player

  clubId?: string;          // football_manager / f1_team_principal-control equivalent
  teamId?: string;          // f1
  coachCareerId?: string;   // tennis_coach -> player coachedId + coach entity

  // football banks
  football?: {
    clubs: FootClub[];
    competitions: FootCompetition[];
    freeAgents: FootPlayer[];
    transfers: { id: string; date: string; from: string; to: string; playerId: string; fee: number; loan: boolean }[];
    youthPool: FootPlayer[];
  };

  // f1 banks
  f1?: {
    teams: F1Team[];
    circuits: F1Circuit[];
    calendar: { round: number; circuitId: string; date: string; sprint: boolean }[];
    results: F1RaceResult[];
    freeAgentDrivers: F1Driver[];
    rookiePool: F1Driver[];
  };

  // tennis banks
  tennis?: {
    players: TennisPlayer[];
    tournaments: TennisTournament[];
    calendar: { week: number; tournamentId: string; date: string }[];
    challengerPool: TennisPlayer[];
    worldEvents: string[];
  };

  finances: FinanceState;
  notifications: NotificationItem[];
  news: NewsItem[];
  decisions: PendingDecision[];
  records: RecordEntry[];
  sponsors: SponsorDeal[];
  sponsorCatalog: Sponsor[];
  careerHistory: { season: number; text: string }[];
  flags: Record<string, boolean | number | string>;
}

export type { DifficultyConfig };