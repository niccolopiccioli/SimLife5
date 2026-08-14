/**
 * Gating test: progressive live simulation APIs for football, F1, tennis.
 * Drives real engine entry points with fixed RNG; asserts multi-step events/stats
 * and final commit into save schedule/results.
 *
 * Run: pnpm tsx --tsconfig tsconfig.app.json scripts/live-sim.ts
 */
import { Rng } from '@/lib/util/rng';
import { createNewSave } from '@/lib/career/create';
import { generateFootballWorld, DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateF1World, buildF1Calendar, F1_SEASON_START } from '@/data/demo/f1';
import { generateTennisWorld, TENNIS_SEASON_START } from '@/data/demo/tennis';
import {
  startLiveMatch, playMatchStep, resumeSecondHalf, getLiveMatch, playFullLive,
} from '@/engine/football/liveMatch';
import {
  startRaceWeekend, runQualifying, startLiveRace, advanceRaceLaps, getRaceWeekend, runRace,
} from '@/engine/f1/raceWeekend';
import {
  startTennisLive, playNextGame, getTennisLive, playFullTennisLive, clearTennisLive,
} from '@/engine/tennis/liveMatch';
import type { FootTacticStyle, Save, F1Driver, TennisPlayer, ControlledManager } from '@/types';

function ok(title: string, pass: boolean, extra?: string) {
  console.log(`${pass ? '✓' : '✗'} ${title}${extra ? ' — ' + extra : ''}`);
  if (!pass) process.exitCode = 1;
}

const CFG = {
  randomness: 0.25, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 1,
  financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1,
};

function baseSave(partial: Partial<Save> & Pick<Save, 'sport' | 'mode' | 'name'>): Save {
  return {
    id: `live_${partial.sport}`,
    createdAt: '',
    updatedAt: '',
    version: '0.1',
    difficulty: 'Normale',
    settings: { difficulty: 'Normale', cfg: CFG },
    world: { season: 1, date: DEFAULT_SEASON_START, dayIndex: 0, year: 2026, paused: false },
    finances: { balance: 0, transferBudget: 0, wageBudget: 0, ledger: [], projectedMonthlyIncome: 0, projectedMonthlyExpense: 0 },
    notifications: [], news: [], decisions: [], records: [], sponsors: [], sponsorCatalog: [], careerHistory: [],
    flags: {},
    ...partial,
  } as Save;
}

async function footballLive() {
  const world = generateFootballWorld(new Rng('live:fb:world'), DEFAULT_SEASON_START);
  const club = world.clubs.find(c => c.tier === 1) ?? world.clubs[0];
  const save = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Live FB', difficulty: 'Normale',
    manager: {
      id: 'mgr_live', firstName: 'Live', lastName: 'Test', nationality: 'IT', age: 40,
      reputation: 50, style: 'balanced' as FootTacticStyle, philosophy: '', experience: 0, licences: 1,
    },
    clubId: club.id,
  });

  const live0 = startLiveMatch(save);
  ok('Football: startLiveMatch', !!live0, live0 ? `match ${live0.matchId}` : 'no fixture');
  if (!live0) return;

  const beforePlayed = save.football!.competitions
    .flatMap(c => c.schedule).filter(m => m.played).length;

  const rng = new Rng('live:fb:step');
  let steps = 0;
  let sawEventGrowth = false;
  while (steps < 30) {
    const before = getLiveMatch(save)!;
    const feedLen = before.liveFeed?.length ?? before.commentary.length;
    playMatchStep(save, rng, 5);
    const after = getLiveMatch(save)!;
    steps++;
    if ((after.liveFeed?.length ?? after.commentary.length) > feedLen) sawEventGrowth = true;
    if (after.phase === 'ht') {
      ok('Football: HT reached with intermediate minute', after.minute === 45, `min=${after.minute} score=${after.homeGoals}-${after.awayGoals}`);
      resumeSecondHalf(save);
      continue;
    }
    if (after.phase === 'ft') break;
  }
  const fin = getLiveMatch(save)!;
  ok('Football: multi-step produced feed growth', sawEventGrowth, `feed=${fin.liveFeed?.length ?? fin.commentary.length}`);
  ok('Football: FT phase', fin.phase === 'ft', `phase=${fin.phase} ${fin.homeGoals}-${fin.awayGoals}`);
  ok('Football: live stats present', fin.shotsHome + fin.shotsAway >= 0 && fin.homeXg >= 0, `shots ${fin.shotsHome}-${fin.shotsAway} xG ${fin.homeXg}-${fin.awayXg}`);

  const afterPlayed = save.football!.competitions
    .flatMap(c => c.schedule).filter(m => m.played).length;
  ok('Football: result committed to schedule', afterPlayed > beforePlayed, `played ${beforePlayed}→${afterPlayed}`);

  const save2 = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Live FB2', difficulty: 'Normale',
    manager: {
      id: 'mgr_live2', firstName: 'Full', lastName: 'Sim', nationality: 'IT', age: 40,
      reputation: 50, style: 'balanced' as FootTacticStyle, philosophy: '', experience: 0, licences: 1,
    },
    clubId: club.id,
  });
  startLiveMatch(save2);
  playFullLive(save2, new Rng('live:fb:full'));
  ok('Football: playFullLive finishes', getLiveMatch(save2)?.phase === 'ft');
}

function f1Live() {
  const f1 = generateF1World(new Rng('live:f1:world'));
  const circuitIds = f1.circuits.map(c => c.id);
  const calendar = buildF1Calendar(circuitIds, F1_SEASON_START);
  const team = f1.teams[0];
  const s = baseSave({
    sport: 'f1',
    mode: 'f1_team_principal',
    name: 'Live F1',
    world: { season: 1, date: calendar[0].date, dayIndex: 0, year: 2026, paused: false },
    f1: {
      teams: f1.teams,
      circuits: f1.circuits,
      calendar,
      results: [],
      freeAgentDrivers: f1.freeAgentDrivers,
      rookiePool: f1.rookiePool,
    },
    teamId: team.id,
    controlledAthleteId: team.drivers[0]?.id,
  });

  const resultsBefore = s.f1!.results.length;
  startRaceWeekend(s);
  runQualifying(s, new Rng('live:f1:quali'));
  let w = getRaceWeekend(s)!;
  ok('F1: quali done', w.phase === 'quali_done' && w.quali.length > 0, `grid ${w.quali.length}`);

  startLiveRace(s, new Rng('live:f1:start'));
  w = getRaceWeekend(s)!;
  ok('F1: racing phase', w.phase === 'racing' && !!w.liveRace, `lap ${w.liveRace?.currentLap}`);

  const rng = new Rng('live:f1:laps');
  let prevLap = w.liveRace!.currentLap;
  let boardChanged = false;
  let eventGrowth = false;
  let guard = 0;
  while (guard++ < 40) {
    const cur = getRaceWeekend(s)!;
    const beforeEv = cur.liveRace!.events.length;
    const beforeBoard = JSON.stringify(cur.liveRace!.board.map(b => `${b.driverId}:${b.pos}`));
    advanceRaceLaps(s, rng, 5);
    w = getRaceWeekend(s)!;
    if (!w.liveRace) break;
    if (w.liveRace.events.length > beforeEv) eventGrowth = true;
    const afterBoard = JSON.stringify(w.liveRace.board.map(b => `${b.driverId}:${b.pos}`));
    if (afterBoard !== beforeBoard || w.liveRace.currentLap > prevLap) boardChanged = true;
    prevLap = w.liveRace.currentLap;
    if (w.phase === 'race_done' || w.liveRace.finished) break;
  }
  w = getRaceWeekend(s)!;
  ok('F1: lap steps advance', boardChanged, `lap ${w.liveRace?.currentLap}/${w.liveRace?.totalLaps}`);
  ok('F1: random events during race', eventGrowth, `events=${w.liveRace?.events.length ?? 0}`);
  ok('F1: race finished & committed', w.phase === 'race_done' && !!w.race, `finishers=${w.race?.finishers.length}`);
  ok('F1: results array grew', s.f1!.results.length > resultsBefore, `results ${resultsBefore}→${s.f1!.results.length}`);

  // Instant full race path on next calendar entry
  const s2 = baseSave({
    sport: 'f1',
    mode: 'f1_team_principal',
    name: 'Live F1 full',
    world: { season: 1, date: calendar[1]?.date ?? calendar[0].date, dayIndex: 1, year: 2026, paused: false },
    f1: {
      teams: generateF1World(new Rng('live:f1:w2')).teams.map((t, i) => {
        // reuse fresh world drivers with cars
        const w2 = generateF1World(new Rng('live:f1:w2'));
        return w2.teams[i] ?? t;
      }),
      circuits: f1.circuits,
      calendar,
      results: [],
      freeAgentDrivers: [],
      rookiePool: [],
    },
    teamId: team.id,
  });
  // simpler: rebuild clean world for full path
  const w2 = generateF1World(new Rng('live:f1:fullworld'));
  s2.f1 = {
    teams: w2.teams,
    circuits: w2.circuits,
    calendar: buildF1Calendar(w2.circuits.map(c => c.id), F1_SEASON_START),
    results: [],
    freeAgentDrivers: w2.freeAgentDrivers,
    rookiePool: w2.rookiePool,
  };
  s2.world.date = s2.f1.calendar[0].date;
  s2.teamId = w2.teams[0].id;
  startRaceWeekend(s2);
  runQualifying(s2, new Rng('live:f1:q2'));
  runRace(s2, new Rng('live:f1:full'));
  ok('F1: runRace full path', getRaceWeekend(s2)?.phase === 'race_done');
}

function tennisLive() {
  const tn = generateTennisWorld(new Rng('live:tn:world'));
  const p = tn.players[0] as TennisPlayer;
  const s = baseSave({
    sport: 'tennis',
    mode: 'tennis_player',
    name: 'Live TN',
    world: { season: 1, date: TENNIS_SEASON_START, dayIndex: 0, year: 2026, paused: false },
    tennis: {
      players: tn.players,
      tournaments: tn.tournaments,
      calendar: tn.calendar ?? [],
      challengerPool: [],
      worldEvents: [],
    },
    controlledAthleteId: p.id,
  });

  const me = s.tennis!.players.find(x => x.id === s.controlledAthleteId)!;
  const matchesBefore = me.seasonStats.matches;

  startTennisLive(s, new Rng('live:tn:start'));
  let live = getTennisLive(s)!;
  ok('Tennis: started', !!live && live.phase === 'pre', `${live?.playerId}`);

  const rng = new Rng('live:tn:games');
  let feedGrowth = false;
  let statsMoved = false;
  let guard = 0;
  while (guard++ < 80) {
    const beforeFeed = getTennisLive(s)!.feed.length;
    playNextGame(s, rng);
    live = getTennisLive(s)!;
    if (live.feed.length > beforeFeed) feedGrowth = true;
    if (
      (live.stats?.aces?.[0] ?? 0) + (live.stats?.aces?.[1] ?? 0) > 0
      || (live.stats?.winners?.[0] ?? 0) > 0
      || live.games.p1 + live.games.p2 > 0
      || live.sets.length > 0
    ) statsMoved = true;
    if (live.phase === 'done') break;
  }
  ok('Tennis: multi-game feed growth', feedGrowth, `feed=${live.feed.length}`);
  ok('Tennis: stats/score progress', statsMoved, `score=${live.scoreLine}`);
  ok('Tennis: match done', live.phase === 'done' && !!live.winnerId, live.scoreLine);
  ok('Tennis: season stats updated', me.seasonStats.matches > matchesBefore, `matches ${matchesBefore}→${me.seasonStats.matches}`);

  clearTennisLive(s);
  startTennisLive(s, new Rng('live:tn:full'));
  playFullTennisLive(s, new Rng('live:tn:fullplay'));
  ok('Tennis: playFullTennisLive', getTennisLive(s)?.phase === 'done');
}

async function main() {
  console.log('=== LIVE SIM GATING ===');
  await footballLive();
  f1Live();
  tennisLive();
  console.log(process.exitCode ? 'FAILED' : 'ALL LIVE SIM CHECKS PASSED');
}

main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
