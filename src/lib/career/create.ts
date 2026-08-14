import type {
  CareerSetup, DifficultyConfig, DifficultyPreset, NotificationItem,
  PendingDecision, SponsorDeal, Save, WorldState, FootClub, FootPlayer, F1Driver, F1Team,
  TennisPlayer,
} from '@/types';
import { Rng } from '@/lib/util/rng';
import { uid } from '@/lib/util/id';
import { VERSION } from '@/config/constants';
import { defaultPreset } from '@/config/presets';
import { generateFootballWorld, DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateF1World, buildF1Calendar, F1_SEASON_START } from '@/data/demo/f1';
import { generateTennisWorld, TENNIS_SEASON_START } from '@/data/demo/tennis';
import { generateSponsorCatalog } from '@/data/demo/sponsors';

function emptyWorld(date: string): WorldState {
  return { season: 1, date, dayIndex: 0, year: Number(date.slice(0, 4)), paused: false };
}

function emptyFinance(balance = 0): Save['finances'] {
  return {
    balance, transferBudget: 0, wageBudget: 0,
    ledger: [], projectedMonthlyIncome: 0, projectedMonthlyExpense: 0,
  };
}

function welcomeNotifications(setup: CareerSetup): NotificationItem[] {
  return [{
    id: uid('n'),
    date: new Date().toISOString(),
    category: 'info',
    title: 'Benvenuto nella tua nuova carriera!',
    body: `Carriera "${setup.name}" avviata in modalità ${setup.mode.replace(/_/g, ' ')}.`,
    read: false,
  }];
}

/**
 * Build a complete save from a career setup. Only the sport-specific banks are
 * generated; the sponsor catalog is shared.
 */
export async function createNewSave(setup: CareerSetup): Promise<Save> {
  const seed = `${setup.sport}:${setup.name}:${Math.random().toString(36).slice(2)}`;
  const rng = new Rng(seed);
  const cfg: DifficultyConfig = defaultPreset(setup.difficulty);
  const nowIso = new Date().toISOString();

  const base: Save = {
    id: uid('save'),
    name: setup.name,
    sport: setup.sport,
    mode: setup.mode,
    createdAt: nowIso,
    updatedAt: nowIso,
    version: VERSION,
    settings: { difficulty: setup.difficulty, cfg },
    world: emptyWorld(''),
    finances: emptyFinance(),
    notifications: welcomeNotifications(setup),
    news: [],
    decisions: [],
    records: [],
    sponsors: [],
    sponsorCatalog: generateSponsorCatalog(),
    careerHistory: [{ season: 1, text: `Inizio carriera: ${setup.mode.replace(/_/g, ' ')}` }],
    flags: setup.sport === 'football' ? { ncup_ensured: 1 } : {},
  };

  if (setup.sport === 'football') {
    const world = generateFootballWorld(rng, DEFAULT_SEASON_START);
    base.football = {
      clubs: world.clubs, competitions: world.competitions,
      freeAgents: world.freeAgents, transfers: [], youthPool: world.youthPool,
    };
    base.world = emptyWorld(DEFAULT_SEASON_START);

    if (setup.mode === 'football_manager') {
      base.controlledManager = setup.manager;
      const club = resolveFootballClub(world.clubs, setup.clubId);
      base.clubId = club.id;
      base.finances = emptyFinance(club.budget);
      base.finances.transferBudget = club.budget;
      base.finances.wageBudget = club.wageBudget;
      pushInitialNews(base, `Il tecnico ${setup.manager.firstName} ${setup.manager.lastName} diventa il nuovo allenatore di ${club.name}.`);
    } else if (setup.mode === 'football_player') {
      const club = resolveFootballClub(world.clubs, setup.clubId);
      club.players.unshift(setup.player);
      base.controlledAthleteId = setup.player.id;
      base.clubId = club.id;
      base.finances = emptyFinance(0);
      base.finances.balance = Math.round(setup.player.wage / 12);
      pushInitialNews(base, `${setup.player.firstName} ${setup.player.lastName} si unisce al ${club.name}.`);
    }
  } else if (setup.sport === 'f1') {
    const world = generateF1World(rng);
    base.f1 = {
      teams: world.teams, circuits: world.circuits,
      calendar: buildF1Calendar(world.circuits.map(c => c.id), F1_SEASON_START),
      results: [], freeAgentDrivers: world.freeAgentDrivers, rookiePool: world.rookiePool,
    };
    base.world = emptyWorld(F1_SEASON_START);

    if (setup.mode === 'f1_driver') {
      const team = resolveF1Team(world.teams, setup.teamId);
      const seat = setup.replaceSeat === 0 || setup.replaceSeat === 1 ? setup.replaceSeat : 1;
      if (team.drivers.length > seat) {
        const dropped = team.drivers[seat];
        team.drivers[seat] = setup.driver;
        team.driverIds[seat] = setup.driver.id;
        base.f1!.freeAgentDrivers.unshift(dropped);
        team.topDrivers = team.drivers.slice(0, 2).map(d => ({
          id: d.id,
          name: `${d.firstName} ${d.lastName}`,
          position: `#${d.number}`,
          overall: Math.round((d.skills.pureSpeed + d.skills.qualifying + d.skills.race) / 3),
          nationality: d.nationality,
        }));
      } else {
        team.drivers.push(setup.driver);
        team.driverIds.push(setup.driver.id);
      }
      base.controlledAthleteId = setup.driver.id;
      base.teamId = team.id;
      base.finances = emptyFinance(0);
      base.finances.balance = Math.round(setup.driver.wage / 4);
      pushInitialNews(base, `${setup.driver.firstName} ${setup.driver.lastName} ottiene il volante #${seat + 1} della ${team.name}.`);
    } else if (setup.mode === 'f1_team_principal') {
      base.controlledManager = setup.manager;
      const team = resolveF1Team(world.teams, setup.teamId);
      team.principalName = `${setup.manager.firstName} ${setup.manager.lastName}`;
      base.teamId = team.id;
      base.finances = emptyFinance(team.budget);
      base.finances.balance = team.budget * 1_000_000;
      pushInitialNews(base, `${setup.manager.firstName} ${setup.manager.lastName} è il nuovo Team Principal della ${team.name}.`);
    }
  } else if (setup.sport === 'tennis') {
    const world = generateTennisWorld(rng);
    base.tennis = {
      players: world.players, tournaments: world.tournaments,
      calendar: world.calendar, challengerPool: [], worldEvents: [],
    };
    base.world = emptyWorld(TENNIS_SEASON_START);

    if (setup.mode === 'tennis_player') {
      setup.player.ranking = 256;
      setup.player.rankingPoints = 0;
      base.tennis.players.push(setup.player);
      base.controlledAthleteId = setup.player.id;
      base.finances = emptyFinance(0);
      base.finances.balance = 200_000;
      pushInitialNews(base, `${setup.player.firstName} ${setup.player.lastName} debutta nel circuito.`);
    } else if (setup.mode === 'tennis_coach') {
      base.controlledManager = setup.manager;
      base.coachCareerId = setup.playerToCoachId;
      const tp = resolveTennisPlayer(world.players, setup.playerToCoachId);
      base.controlledAthleteId = tp.id;
      base.finances = emptyFinance(0);
      base.finances.balance = 500_000;
      pushInitialNews(base, `${setup.manager.firstName} ${setup.manager.lastName} diventa coach di ${tp.firstName} ${tp.lastName}.`);
    }
  }

  base.records = [];
  base.flags.boardConfidence = 65;
  base.flags.boardConfidenceMin = 65;
  // Identity package + board patience from career creation (if manager carried philosophy = package id)
  const mgr = base.controlledManager;
  if (mgr?.philosophy) {
    base.flags.identityPackageId = mgr.philosophy;
  } else if (setup.mode === 'football_player' || setup.mode === 'f1_driver' || setup.mode === 'tennis_player') {
    // athletes: package may be reflected only in stats; keep optional trail via flags if present on setup later
  }
  // Seed default rivalries lazily on first advance; mark version for migrations
  base.flags.appVersion = VERSION;
  return base;
}

function resolveFootballClub(clubs: FootClub[], clubId: string): FootClub {
  const key = clubId.toLowerCase();
  return clubs.find(c => c.id === clubId)
    ?? clubs.find(c => c.id.toLowerCase() === key)
    ?? clubs.find(c => c.shortName.toLowerCase() === key)
    ?? clubs.find(c => c.name.toLowerCase() === key)
    ?? clubs.find(c => c.name.toLowerCase().includes(key) || key.includes(c.shortName.toLowerCase()))
    ?? clubs[0];
}

function resolveTennisPlayer(players: TennisPlayer[], playerId: string): TennisPlayer {
  const key = playerId.toLowerCase();
  return players.find(p => p.id === playerId)
    ?? players.find(p => p.id.toLowerCase() === key)
    ?? players.find(p => `${p.firstName} ${p.lastName}`.toLowerCase() === key)
    ?? players.find(p => p.lastName.toLowerCase() === key)
    ?? players[0];
}

function resolveF1Team(teams: F1Team[], teamId: string): F1Team {
  return teams.find(t => t.id === teamId)
    ?? teams.find(t => t.shortName.toLowerCase() === teamId.toLowerCase())
    ?? teams.find(t => t.name === teamId)
    ?? teams[0];
}

function pushInitialNews(save: Save, headline: string): void {
  save.news.unshift({
    id: uid('news'), date: save.world.date, sport: save.sport,
    headline, body: '', category: 'career', scope: 'career',
  });
}

export function logToCareerHistory(save: Save, season: number, text: string): void {
  save.careerHistory.unshift({ season, text });
  if (save.careerHistory.length > 200) save.careerHistory.length = 200;
}

export { DEFAULT_SEASON_START, F1_SEASON_START, TENNIS_SEASON_START };