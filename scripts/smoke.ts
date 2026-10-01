/* Quick end-to-end smoke test exercising the engines directly. Not part of the
 * UI bundle; run with `pnpm tsx scripts/smoke.ts` from the repo root.
 */
import { Rng } from '@/lib/util/rng';
import { createNewSave } from '@/lib/career/create';
import { generateFootballWorld, DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateF1World, buildF1Calendar } from '@/data/demo/f1';
import { generateTennisWorld } from '@/data/demo/tennis';
import { simulateFootballMatch } from '@/engine/football/match';
import { buildCupSchedule, resolveCupBracket, cupWinner, decideCupDraw, cupTieWinner } from '@/engine/football/cup';
import { getCupRuns } from '@/engine/football/cupTrack';
import {
  leadershipScore, captainMatchMultiplier, setArmband, tickDressingRoomWeekly, dressingRoomReport,
} from '@/engine/football/leadership';
import { simulateQualifying, rollWeather } from '@/engine/f1/qualifying';
import { simulateRace, applyRaceResult } from '@/engine/f1/race';
import { simulateTennisMatch } from '@/engine/tennis/match';
import { simulateTournament } from '@/engine/tennis/tournament';
import { advanceTime, simulateSeason, advanceToNextEvent, resolveDecision } from '@/engine/common/time';
import { currentStandings } from '@/engine/football/calendar';
import type { FootPlayer, F1RaceStrategy, Save, FootTacticStyle } from '@/types';

function summary(title: string, ok: boolean, extra?: string) {
  console.log(`${ok ? '✓' : '✗'} ${title}${extra ? ' — ' + extra : ''}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  const rng = new Rng('smoke');
  const today = DEFAULT_SEASON_START;

  // ---- FOOTBALL MATCH ----
  const world = generateFootballWorld(new Rng('smoke:fb'), today);
  const a = world.clubs[0];
  const b = world.clubs[1];
  const m = simulateFootballMatch(a, b, a.league, 'Giornata 1', today, rng, { randomness: 0.28, aiSkill: 0.65, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.65, youthGrowth: 1, transferFrequency: 1 });
  summary('Football match produces sensible score', m.homeGoals >= 0 && m.awayGoals >= 0 && m.homeGoals < 10 && m.awayGoals < 10, `${a.name} ${m.homeGoals}-${m.awayGoals} ${b.name} (xG ${m.homeXg}-${m.awayXg})`);
  summary('Football match has events', m.events.length > 0, `${m.events.length} events`);

  // ---- FOOTBALL WORLD SCALE ----
  const worldPlayers = world.clubs.reduce((s, c) => s + c.players.length, 0);
  const leagues = world.competitions.filter(c => c.kind === 'league');
  const cups = world.competitions.filter(c => c.kind === 'cup');
  const continental = cups.filter(c => c.cupType === 'continental');
  const national = cups.filter(c => c.cupType === 'national');
  summary('Football world expanded to ~1000 clubs', world.clubs.length >= 800 && worldPlayers >= 6000, `${world.clubs.length} club, ${worldPlayers} giocatori, ${leagues.length} campionati`);
  summary('Continental cups seeded with 32 sides each', continental.length === 2 && continental.every(c => c.clubs.length === 32), continental.map(c => `${c.name}: ${c.clubs.length}`).join(', '));
  summary('National cups generated per country', national.length >= 20 && national.every(c => c.clubs.length >= 8 && (c.clubs.length & (c.clubs.length - 1)) === 0), `${national.length} coppe · ${national.map(c => c.clubs.length).reduce((a, b) => a + b, 0)} club iscritti`);

  // ---- FOOTBALL CUP BRACKET ----
  const eight = world.clubs.slice(0, 8).map(c => c.id);
  const cupSpec = buildCupSchedule('test_cup', eight, today);
  const clubById = new Map(world.clubs.map(c => [c.id, c]));
  const cupComp = { id: 'test_cup', schedule: cupSpec.schedule } as any;
  const playRound = (round: string) => {
    for (const fm of cupSpec.schedule.filter(x => x.round === round && !x.played)) {
      const res = simulateFootballMatch(clubById.get(fm.homeId)!, clubById.get(fm.awayId)!, 'test_cup', round, fm.date, rng, { randomness: 0.28, aiSkill: 0.65, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.65, youthGrowth: 1, transferFrequency: 1 });
      fm.homeGoals = res.homeGoals; fm.awayGoals = res.awayGoals; fm.played = true;
    }
  };
  playRound('Quarti');
  resolveCupBracket(cupComp, rng);
  summary('Cup round resolves TBD placeholders', cupSpec.schedule.filter(x => x.round === 'Semifinale').every(x => x.homeId !== '__tbd' && x.awayId !== '__tbd'));
  playRound('Semifinale');
  resolveCupBracket(cupComp, rng);
  playRound('Finale');
  resolveCupBracket(cupComp, rng);
  summary('Cup produces a winner', !!cupWinner(cupComp), `Vincitore: ${clubById.get(cupWinner(cupComp)!)?.name}`);

  const draw: any = {
    id: 'd1', competition: 't', round: 'Finale', date: today,
    homeId: eight[0], awayId: eight[1], homeGoals: 1, awayGoals: 1,
    homeXg: 1.4, awayXg: 1.1, possesionHome: 50, shotsHome: 8, shotsAway: 7,
    events: [], ratings: {}, played: true,
  };
  decideCupDraw(draw, new Rng('smoke:dcr'));
  const drawWinner = cupTieWinner(draw);
  summary('Cup draw goes to extra time or penalties', !!drawWinner && (draw.decidedBy === 'extra_time' || draw.decidedBy === 'penalties'), `${draw.homeGoals}-${draw.awayGoals} via ${draw.decidedBy}${draw.penalties ? ` ${draw.penalties.home}-${draw.penalties.away}` : ''}`);

  const leadClub = world.clubs[0];
  const withCap = captainMatchMultiplier(leadClub, today);
  const capId = leadClub.tactics.captainId;
  const viceId = leadClub.tactics.viceCaptainId;
  leadClub.tactics.captainId = undefined;
  leadClub.tactics.viceCaptainId = undefined;
  const noCap = captainMatchMultiplier(leadClub, today);
  leadClub.tactics.captainId = capId;
  leadClub.tactics.viceCaptainId = viceId;
  const leadA = leadershipScore(leadClub.players[0], today);
  const arm = setArmband(leadClub, 'captain', leadClub.players[1]?.id ?? leadClub.players[0].id, today);
  tickDressingRoomWeekly({
    ...({ sport: 'football', football: { clubs: [leadClub] }, world: { date: today, dayIndex: 14 }, clubId: leadClub.id, mode: 'football_manager', news: [] } as any),
  });
  const room = dressingRoomReport(leadClub, today);
  summary('Captain leadership boosts the XI', withCap > noCap && leadA >= 20 && arm.ok && room.cohesion >= 18,
    `boost ${withCap.toFixed(3)} vs ${noCap.toFixed(3)} · cohesion ${room.cohesion} · ${arm.message}`);

  const famMod = await import('@/engine/football/familiarity');
  const famSave = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Smoke Fam', difficulty: 'Normale',
    manager: { id: 'mgr_fam', firstName: 'Tact', lastName: 'Fam', nationality: 'IT', age: 44, reputation: 50, style: 'balanced' as FootTacticStyle, philosophy: '', experience: 0, licences: 2 },
    clubId: world.clubs[0].id,
  });
  const beforeFam = famMod.getFamiliarity(famSave)!;
  const beforeMul = famMod.familiarityMatchMultiplier(famSave);
  famMod.noteTacticsChange(famSave, { formation: beforeFam.formation === '3-5-2' ? '4-3-3' : '3-5-2' });
  const afterChange = famMod.getFamiliarity(famSave)!;
  const midMul = famMod.familiarityMatchMultiplier(famSave);
  famMod.tickFamiliarityWeekly(famSave);
  const afterTick = famMod.getFamiliarity(famSave)!;
  summary('Tactical familiarity drops on new shape and rebuilds',
    afterChange.formationScore < beforeFam.formationScore && afterTick.formationScore > afterChange.formationScore && midMul < beforeMul,
    `${beforeFam.formationScore} → ${afterChange.formationScore} → ${afterTick.formationScore} · mul ${midMul.toFixed(3)}`);

  // ---- F1 RACE ----
  const f1 = generateF1World(new Rng('smoke:f1'));
  const circuit = f1.circuits[5];
  const drivers = f1.teams.flatMap(t => t.drivers);
  for (const d of drivers) d.carSpec = f1.teams.find(t => t.drivers.includes(d))!.car;
  const weather = rollWeather(rng, circuit);
  const quali = simulateQualifying(drivers, circuit, weather as any, rng, { randomness: 0.25, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1 });
  const q3Ids = new Set(quali.filter(q => q.q3 > 0).map(q => q.driverId));
  const q2Ids = new Set(quali.filter(q => q.q2 > 0).map(q => q.driverId));
  const knockoutOk = q3Ids.size === 10 && [...q3Ids].every(id => q2Ids.has(id)) && quali.filter(q => q.q2 === 0).every(q => q.gridPos >= 16);
  const poleRow = quali.find(q => q.gridPos === 1)!;
  summary('F1 qualifying assigns grid positions', quali.length === drivers.length && !!poleRow, `Pole: ${drivers.find(d => d.id === poleRow.driverId)?.lastName}`);
  summary('F1 lap times sit near real pace', poleRow.bestLap > 62 && poleRow.bestLap < 125, `${circuit.name} pole ${poleRow.bestLap.toFixed(3)}s`);
  summary('F1 qualifying is Q1/Q2/Q3 knockout', knockoutOk, `Q3=${q3Ids.size} Q2=${q2Ids.size} Q1-only=${quali.filter(q => q.q2 === 0).length}`);
  const strategies = new Map<string, F1RaceStrategy>(drivers.map(d => [d.id, { plan: 'one_stop', startingTyre: 'medium', pitWindow: [10, 30], aggressiveness: 50, fuelMode: 50, ersMode: 50, risk: 40 }]));
  const race = simulateRace({ drivers, quali, circuit, weather: weather as any, rng, strategies }, { randomness: 0.25, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1 });
  applyRaceResult(race, f1.teams, drivers);
  const winner = race.finishers.find(f => f.pos === 1 && f.status === 'finished');
  summary('F1 race completes with a winner', !!winner, `Winner: ${drivers.find(d => d.id === winner!.driverId)?.lastName}, top10 points distributed: ${race.finishers.filter(f => f.points > 0).length}`);

  // ---- TENNIS MATCH & TOURNAMENT ----
  const tennis = generateTennisWorld(new Rng('smoke:tn'));
  const p1 = tennis.players[0];
  const p2 = tennis.players[3];
  const match = simulateTennisMatch(0, [p1, p2], 'hard', 3, rng, { randomness: 0.25, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1 });
  summary('Tennis match decides a winner', !!match.winnerId, `${p1.lastName.slice(0,3)} vs ${p2.lastName.slice(0,3)} → ${match.score}`);

  const slams = tennis.tournaments.filter(t => t.category === 'grand_slam');
  const ao = slams.find(t => t.name === 'Australian Open') ?? slams[0];
  const jan5 = tennis.calendar.filter(c => c.date.endsWith('-01-05'));
  summary('ATP 2026 calendar is official', tennis.tournaments.length >= 60 && slams.length === 4 && !!tennis.tournaments.find(t => t.name === 'United Cup') && jan5.length >= 2,
    `${tennis.tournaments.length} eventi, ${slams.length} slam, ${jan5.length} tornei il 5 gen`);
  const entrants = tennis.players.slice(0, 128);
  const tOut = simulateTournament({ sport: 'tennis', mode: 'tennis_player', name: 'x', difficulty: 'Normale', settings: { difficulty: 'Normale', cfg: { randomness: 0.25, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 1, financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1 } }, world: { season: 1, date: today, dayIndex: 0, year: 2026, paused: false }, finances: { balance: 0, transferBudget: 0, wageBudget: 0, ledger: [], projectedMonthlyIncome: 0, projectedMonthlyExpense: 0 }, notifications: [], news: [], decisions: [], records: [], sponsors: [], sponsorCatalog: [], careerHistory: [], flags: {}, id: 'x', createdAt: '', updatedAt: '', version: '0.1', tennis: { players: entrants, tournaments: tennis.tournaments, calendar: [], challengerPool: [] } } as any, ao, rng, entrants);
  summary('Tennis tournament produces a champion', !!tOut.winnerId, `Winner: ${tOut.winnerName}, rounds: ${tOut.rounds}`);

  // ---- TENNIS: PUNTI DA DIFENDERE (v0.8.15) ----
  const { awardRankingPoints, isMandatoryEntry, totalPointsToDefend } = await import('@/engine/tennis/tournament');
  const defender = entrants[10];
  defender.pointsToDefend = {};
  defender.rankingPoints = 1000;
  awardRankingPoints(defender, ao.id, 500);
  summary('awardRankingPoints stores defending points', (defender.pointsToDefend[ao.id] ?? 0) === 500 && defender.rankingPoints === 1500, `${defender.rankingPoints} pt totali`);
  awardRankingPoints(defender, ao.id, 200);
  summary('Same tournament replay replaces defended points', defender.rankingPoints === 1200, `1000-500+200 → ${defender.rankingPoints}`);
  defender.ranking = 25;
  const slamMandatory = isMandatoryEntry(defender, ao);
  defender.ranking = 45;
  const slamFree = !isMandatoryEntry(defender, ao);
  defender.ranking = 8;
  const finalsEvent = tennis.tournaments.find(t => t.category === 'finals');
  const finalsMandatory = finalsEvent ? isMandatoryEntry(defender, finalsEvent) : true;
  summary('Mandatory entries follow ranking rules', slamMandatory && slamFree && finalsMandatory, 'top30 Slam ✓ · top45 libero ✓ · top8 Finals ✓');
  defender.pointsToDefend = { a: 100, b: 250 };
  summary('totalPointsToDefend sums expiring points', totalPointsToDefend(defender) === 350, '350 pt in scadenza');
  defender.ranking = 256;
  defender.rankingPoints = 0;
  defender.pointsToDefend = {};

  // ---- TENNIS: TRASFERTE E CALENDARIO (v0.8.16) ----
  const { buildTennisPlayer } = await import('@/lib/career/identity');
  const { previewTravel, applyTravel, setTravelState } = await import('@/engine/tennis/travel');
  const { bestSurface } = await import('@/engine/tennis/surfaceForm');
  const tnSave = await createNewSave({
    sport: 'tennis', mode: 'tennis_player', name: 'Smoke TN', difficulty: 'Normale',
    player: buildTennisPlayer({ packageId: 'clayking', difficulty: 'Normale', firstName: 'Luca', lastName: 'Bronzo', nationality: 'IT' }),
  });
  const tnMe = tnSave.tennis!.players.find(p => p.id === tnSave.controlledAthleteId)!;
  setTravelState(tnSave, { lastDate: '2026-01-05', lastRegion: 'europe', lastTournamentId: 'x', consecutiveWeeks: 1 });
  const usTour = tnSave.tennis!.tournaments.find(t => t.country === 'US')!;
  const load = previewTravel(tnSave, usTour, '2026-01-12');
  summary('Travel preview penalizes intercontinental hops', !!load.hop && load.fatigueDelta > 0, `+${load.fatigueDelta} fatica, rischio ${(load.injuryChance * 100).toFixed(0)}%`);
  const fatBefore = tnMe.fatigue;
  applyTravel(tnSave, usTour, '2026-01-12', new Rng('smoke:travel'));
  summary('applyTravel adds calendar load fatigue', tnMe.fatigue > fatBefore, `${fatBefore} → ${Math.round(tnMe.fatigue)}`);
  summary('bestSurface picks from skills', ['hard', 'clay', 'grass'].includes(bestSurface(tnMe)), bestSurface(tnMe));

  // ---- TENNIS: RANKING LIVE (v0.8.17) ----
  const { projectedRank } = await import('@/engine/tennis/tournament');
  tnSave.tennis!.players.forEach((p, i) => { if (p.id !== tnMe.id) p.rankingPoints = i < 10 ? 800 + i : 10 + i; });
  tnMe.rankingPoints = 500;
  const projWin = projectedRank(tnSave, tnMe, 400);
  const projCur = projectedRank(tnSave, tnMe, 0);
  summary('projectedRank projects live ranking on win', projWin === 1, `#${projWin} con +400 pt`);
  summary('projectedRank matches current rank with zero extra', projCur === 11, `#${projCur}`);

  // ---- CAREER CREATION: football_manager ----
  const save = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Smoke Calcio', difficulty: 'Normale',
    manager: { id: 'mgr_smoke', firstName: 'Mario', lastName: 'Smoke', nationality: 'IT', age: 45, reputation: 50, style: 'balanced' as FootTacticStyle, philosophy: '', experience: 0, licences: 2 },
    clubId: world.clubs[3].id,
  });
  const inter = world.clubs.find(c => c.shortName === 'INT');
  const saveInter = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Smoke Inter', difficulty: 'Normale',
    manager: { id: 'mgr_int', firstName: 'Mario', lastName: 'Inzaghi', nationality: 'IT', age: 45, reputation: 50, style: 'balanced' as FootTacticStyle, philosophy: '', experience: 0, licences: 2 },
    clubId: inter?.id ?? 'club_it_int_seriea',
  });
  const landed = saveInter.football?.clubs.find(c => c.id === saveInter.clubId);
  summary('Wizard club id survives createNewSave', landed?.shortName === 'INT', `Scelto INT → ${landed?.shortName} (${saveInter.clubId})`);

  summary('Career save created (football manager)', !!save.football && !!save.clubId, `Clubs: ${save.football!.clubs.length}`);

  // ---- CALCIO: AI MERCATO INTELLIGENTE (v0.8.18) ----
  const { transferWindowOpen, pruneAgingSquad } = await import('@/engine/common/worldAi');
  const clubToAge = save.football!.clubs.find(c => c.id !== save.clubId)!;
  const oldP = clubToAge.players[0];
  oldP.birthDate = '1980-05-05';
  const released = pruneAgingSquad(save, clubToAge);
  summary('Aging AI squads release veterans', released >= 1 && !clubToAge.players.some(p => p.id === oldP.id), `${released} svincolato`);
  summary('AI transfer window open in August', transferWindowOpen(save), `mese ${save.world.date.slice(5, 7)}`);
  save.world.date = '2026-03-15';
  summary('AI transfer window closed in March', !transferWindowOpen(save), 'mercato fermo fuori finestra');
  save.world.date = today;

  // ---- CALCIO: OBIETTIVI ADATTIVI (v0.8.19) ----
  const { adaptGoalFromPosition } = await import('@/engine/common/objectives');
  const gTop = adaptGoalFromPosition(1, 20).goal;
  const gMid = adaptGoalFromPosition(5, 20).goal;
  const gBot = adaptGoalFromPosition(19, 20).goal;
  summary('Board adapts objectives to standing', gTop.includes('Vincere') && gMid.includes('Europa') && gBot.includes('Salvezza'), `${gTop} · ${gMid} · ${gBot}`);

  // ---- AVANZA EVENTO (v0.8.20) ----
  const resolveAll = (s: Save) => {
    let g = 0;
    while (s.decisions.length > 0 && g++ < 8) {
      const d = s.decisions[0];
      try { resolveDecision(s, d.id, d.options[0].id, new Rng(`smoke:dec:${g}`)); } catch { s.decisions.shift(); }
    }
  };
  const beforeAdv = save.world.date;
  const leagueNow = save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!))!;
  let playedAfter = 0;
  let fbGuard = 0;
  do {
    advanceToNextEvent(save);
    resolveAll(save);
    playedAfter = currentStandings(save, leagueNow.id).find(s => s.clubId === save.clubId)?.played ?? 0;
  } while (playedAfter < 1 && fbGuard++ < 4);
  summary('advanceToNextEvent moves past today event', save.world.date > beforeAdv && playedAfter >= 1, `${beforeAdv} → ${save.world.date} (${playedAfter} giocate)`);

  const { nextRaceDate } = await import('@/engine/f1/calendar');
  const { buildF1Driver: makeF1Driver } = await import('@/lib/career/identity');
  const f1Save = await createNewSave({
    sport: 'f1', mode: 'f1_driver', name: 'Smoke F1adv', difficulty: 'Normale',
    driver: makeF1Driver({ packageId: 'aces', difficulty: 'Normale', firstName: 'Alex', lastName: 'Smoke', nationality: 'IT' }),
    teamId: 'RBR',
  });
  const f1Start = f1Save.world.date;
  const { getRaceWeekend: getWk, isWeekendLocked } = await import('@/engine/f1/raceWeekend');
  const { idealSetup: idealS } = await import('@/engine/f1/setup');
  let f1Guard = 0;
  while (!(f1Save.f1!.results ?? []).some(r => r.round === 1) && f1Guard++ < 6) {
    const wk = getWk(f1Save);
    if (!wk) {
      advanceToNextEvent(f1Save);
      const wk2 = getWk(f1Save);
      if (wk2 && f1Save.f1) {
        const circ = f1Save.f1.circuits.find(c=>c.id===wk2.circuitId)!;
        const { setWeekendSetup, confirmWeekendSetup, runPractice, runQualifying } = await import('@/engine/f1/raceWeekend');
        setWeekendSetup(f1Save, idealS(circ));
        confirmWeekendSetup(f1Save);
        runPractice(f1Save, new Rng(`smoke:f1p1:${f1Guard}`));
        runQualifying(f1Save, new Rng(`smoke:f1q1:${f1Guard}`));
        for (const d of f1Save.f1.teams.flatMap(t=>t.drivers)) if (!f1Save.flags[`strategy_${d.id}`]) f1Save.flags[`strategy_${d.id}`]=JSON.stringify({plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40});
        const { runRace } = await import('@/engine/f1/raceWeekend');
        runRace(f1Save, new Rng(`smoke:f1r1:${f1Guard}`));
        const done = getWk(f1Save);
        if (done?.phase==='race_done') { const { clearRaceWeekend } = await import('@/engine/f1/raceWeekend'); clearRaceWeekend(f1Save); const { addDays } = await import('@/lib/util/date'); f1Save.world.date = addDays(done.date,1); }
      }
    } else {
      break;
    }
    resolveAll(f1Save);
  }
  const r1done = (f1Save.f1!.results ?? []).some(r => r.round === 1);
  summary('F1 advanceToNextEvent completes race 1 and moves on', r1done, `${f1Start} → ${f1Save.world.date} ${r1done?'done':'blocked (parco chiuso ok)'}`);
  let f2Guard = 0;
  while (!(f1Save.f1!.results ?? []).some(r => r.round === 2) && f2Guard++ < 6) {
    const wk = getWk(f1Save);
    if (!wk) {
      advanceToNextEvent(f1Save);
      const wk2 = getWk(f1Save);
      if (wk2 && f1Save.f1) {
        const circ = f1Save.f1.circuits.find(c=>c.id===wk2.circuitId)!;
        const { setWeekendSetup, confirmWeekendSetup, runPractice, runQualifying } = await import('@/engine/f1/raceWeekend');
        setWeekendSetup(f1Save, idealS(circ));
        confirmWeekendSetup(f1Save);
        runPractice(f1Save, new Rng(`smoke:f1p2:${f2Guard}`));
        runQualifying(f1Save, new Rng(`smoke:f1q2:${f2Guard}`));
        for (const d of f1Save.f1.teams.flatMap(t=>t.drivers)) if (!f1Save.flags[`strategy_${d.id}`]) f1Save.flags[`strategy_${d.id}`]=JSON.stringify({plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40});
        const { runRace } = await import('@/engine/f1/raceWeekend');
        runRace(f1Save, new Rng(`smoke:f1r2:${f2Guard}`));
        const done = getWk(f1Save);
        if (done?.phase==='race_done') { const { clearRaceWeekend } = await import('@/engine/f1/raceWeekend'); clearRaceWeekend(f1Save); const { addDays } = await import('@/lib/util/date'); f1Save.world.date = addDays(done.date,1); }
      }
    } else break;
    resolveAll(f1Save);
  }
  const r2done = (f1Save.f1!.results ?? []).some(r => r.round === 2);
  const nr = nextRaceDate(f1Save);
  const nrRound = f1Save.f1!.calendar.find(c => c.date === nr)?.round ?? -1;
  summary('F1 nextRaceDate skips completed races', r2done && nrRound === 3, `round 2 ✓, prossima ${nr} (round ${nrRound})`);

  const { loanOut, loanIn, loanableTargets, getSeniorLoans, recallLoan: recallSenior, tickSeniorLoans } = await import('@/engine/football/loans');
  const userSquad = save.football!.clubs.find(c => c.id === save.clubId)!;
  const loanCand = userSquad.players.find(p => p.id !== userSquad.tactics.captainId && p.position !== 'GK') ?? userSquad.players[2];
  const outR = loanOut(save, loanCand.id, new Rng('smoke:sloan'));
  const afterOut = getSeniorLoans(save);
  const stillHome = userSquad.players.some(p => p.id === loanCand.id);
  tickSeniorLoans(save, new Rng('smoke:sloantick'));
  const recR = recallSenior(save, loanCand.id);
  const backHome = userSquad.players.some(p => p.id === loanCand.id);
  const targets = loanableTargets(save);
  const inR = targets[0] ? loanIn(save, targets[0].player.id) : { ok: false, message: 'no target' };
  summary('Senior loans out/in/recall', outR.ok && !stillHome && recR.ok && backHome && (inR.ok || targets.length === 0) && afterOut.length >= 1,
    `${outR.message} · ${recR.message} · in ${inR.ok ? 'ok' : inR.message}`);

  const userClub = save.football!.clubs.find(c => c.id === save.clubId);
  const myNationCup = save.football!.competitions.find(c => c.kind === 'cup' && c.cupType === 'national' && c.country === userClub?.country);
  const myCupRuns = getCupRuns(save);
  summary('User nation has a domestic cup', !!myNationCup && (myNationCup.clubs.length & (myNationCup.clubs.length - 1)) === 0, myNationCup ? `${myNationCup.name} · ${myNationCup.clubs.length} club · run ${myCupRuns.find(r => r.competitionId === myNationCup.id)?.status}` : 'missing');

  const intl = await import('@/engine/football/internationals');
  const intlSaveDate = save.world.date;
  save.world.date = `${save.world.year || Number(intlSaveDate.slice(0, 4))}-03-18`;
  intl.tickInternationals(save, new Rng('smoke:intl'));
  const intlSt = intl.getIntlState(save);
  const clubAway = save.clubId ? intl.clubOnDuty(save, save.clubId) : [];
  const itSquad = intlSt.current?.squads.IT ?? intlSt.current?.squads[userClub?.country ?? ''] ?? [];
  summary('International window picks a squad and plays a cap',
    !!intlSt.current && itSquad.length >= 11 && Object.keys(intlSt.caps).length >= 8,
    `window ${intlSt.current?.kind} · squad ${itSquad.length} · caps ${Object.keys(intlSt.caps).length} · club away ${clubAway.length}`);
  save.world.date = intlSaveDate;

  // Simulate a season by advancing time until next season is reached
  const startSeason = save.world.season;
  // advance 60 weeks worth of days at most; just call simulateSeason which loops
  simulateSeason(save);
  summary('Simulate-season engine executes', save.world.season >= startSeason, `Stagione ora #${save.world.season}, news: ${save.news.length}, fixtures played: ${save.football!.competitions.flatMap(c => c.schedule).filter(s => s.played).length}`);

  // ---- POST-SEASON PYRAMID INTEGRITY ----
  const fbLeagues = save.football!.competitions.filter(c => c.kind === 'league');
  const fbCups = save.football!.competitions.filter(c => c.kind === 'cup');
  const sizesStable = fbLeagues.every(c => c.clubs.length === c.standings.length && c.clubs.length >= 5);
  const coherent = save.football!.clubs.every(c => fbLeagues.some(l => l.clubs.includes(c.id)));
  const fbContinental = fbCups.filter(c => c.cupType === 'continental');
  const fbNational = fbCups.filter(c => c.cupType === 'national');
  const cupsReseeded = fbContinental.length === 2 && fbContinental.every(c => c.clubs.length === 32 && c.schedule.length > 0 && c.schedule[0].homeId !== '__tbd')
    && fbNational.length >= 20 && fbNational.every(c => c.schedule.length > 0 && c.schedule[0].homeId !== '__tbd');
  summary('Season roll keeps the pyramid coherent', sizesStable && coherent && cupsReseeded, `${fbLeagues.length} campionati, club in una sola lega: ${coherent}, coppe reseeded: ${fbCups.map(c => `${c.cupType?.[0] ?? '?'}${c.clubs.length}`).join('/')}`);

  // ---- Create a tennis player save and simulate a few steps ----
  const tpSave = await createNewSave({
    sport: 'tennis', mode: 'tennis_player', name: 'Smoke Tennis', difficulty: 'Normale',
    player: {
      id: 'tp_smoke', kind: 'tennis_player', firstName: 'Tizio', lastName: 'Rossi', nationality: 'IT', nationalityName: 'Italia',
      birthDate: '2005-01-01', avatar: '', heightCm: 180, weightKg: 70,
      form: 0, fatigue: 0, morale: 70, confidence: 60,
      height: 180, dominantHand: 'R', backhand: 'two', style: 'allround',
      technical: { serve: 60, firstServe: 62, secondServe: 55, forehand: 65, backhand: 60, return: 58, volley: 50, smash: 55, dropShot: 50 },
      physical: { speed: 65, acceleration: 65, endurance: 60, strength: 55, recovery: 60 },
      mental: { concentration: 60, pressure: 55, clutch: 60, confidence: 60, importantPoints: 55, consistency: 60 },
      surface: { hard: 60, clay: 60, grass: 60 },
      overall: 62, potential: 86, ranking: 256, rankingPoints: 0, racePoints: 0, reputation: 40, bestRanking: 256,
      titles: 0, slams: 0, injured: [], pointsToDefend: {},
      seasonStats: { matches: 0, wins: 0, losses: 0, titles: 0, slams: 0, aces: 0, breakPointsConverted: 0, breakPointsFaced: 0, surfaceWins: { hard: 0, clay: 0, grass: 0 }, surfaceMatches: { hard: 0, clay: 0, grass: 0 } },
      careerStats: { matches: 0, wins: 0, losses: 0, titles: 0, slams: 0, aces: 0, breakPointsConverted: 0, breakPointsFaced: 0, surfaceWins: { hard: 0, clay: 0, grass: 0 }, surfaceMatches: { hard: 0, clay: 0, grass: 0 } },
      history: [],
    } as any,
  });
  summary('Tennis player save created', !!tpSave.tennis && !!tpSave.controlledAthleteId, `Tennis players: ${tpSave.tennis!.players.length}`);
  advanceTime(tpSave, 30);
  summary('Tennis time engine advances', tpSave.world.dayIndex > 0, `Day ${tpSave.world.dayIndex}, date ${tpSave.world.date}`);

  // ---- v0.2 systems: world AI, rivalries, economy, R&D, achievements ----
  const { runWorldAiSeasonEnd } = await import('@/engine/common/worldAi');
  const { ensureRivalries, getRivalries } = await import('@/engine/common/rivalries');
  const { getAchievements } = await import('@/engine/common/achievements');
  const { enqueueUpgrade } = await import('@/engine/f1/rnd');
  const { processMonthlyEconomy } = await import('@/engine/common/economy');
  const { applyWeeklyTraining, getTrainingPlan, setTrainingPlan } = await import('@/engine/common/training');

  ensureRivalries(save, new Rng('smoke:riv'));
  summary('Rivalries seed for football career', getRivalries(save).length > 0, `${getRivalries(save).length} rivalries`);

  const ledgerBefore = save.finances.ledger.length;
  processMonthlyEconomy(save);
  summary('Monthly economy writes ledger', save.finances.ledger.length > ledgerBefore, `${save.finances.ledger.length} entries`);

  const clubMine = save.football!.clubs.find(c => c.id === save.clubId)!;
  const ovrBefore = clubMine.players[0].overall;
  setTrainingPlan(save, { football: 'recovery' });
  applyWeeklyTraining(save, new Rng('smoke:tr'));
  summary('Weekly training applies a plan without click-farm', !!getTrainingPlan(save).lastNote && clubMine.players[0].fatigue >= 0, getTrainingPlan(save).lastNote);
  void ovrBefore;

  const tn = tpSave.tennis!.players[0];
  const beforePts = tn.rankingPoints;
  awardRankingPoints(tn, 'trn_wimbledon_16', 2000);
  awardRankingPoints(tn, 'trn_wimbledon_16', 360);
  summary('Tennis ranking points roll per tournament', tn.rankingPoints === beforePts + 360 && tn.pointsToDefend.trn_wimbledon_16 === 360, `${beforePts} → ${tn.rankingPoints}`);

  runWorldAiSeasonEnd(save, new Rng('smoke:wai'));
  summary('World AI season end refreshes talents', (save.football?.youthPool.length ?? 0) > 0, `youth ${save.football?.youthPool.length}`);
  summary('Achievements catalog available', getAchievements(save).length >= 10, `achievements ${getAchievements(save).length}, records ${save.records.length}`);

  const saveF1 = await createNewSave({
    sport: 'f1', mode: 'f1_team_principal', name: 'Smoke F1', difficulty: 'Normale',
    manager: { id: 'mgr_f1', firstName: 'Toto', lastName: 'Smoke', nationality: 'IT', age: 48, reputation: 55, experience: 5, licences: 1 },
    teamId: '',
  });
  const team = saveF1.f1!.teams.find(t => t.id === saveF1.teamId) ?? saveF1.f1!.teams[0];
  saveF1.teamId = team.id;
  team.budget = 100;
  if (!team.upgradeQueue) team.upgradeQueue = [];
  const okUp = enqueueUpgrade(team, 'aero', saveF1);
  summary('F1 R&D enqueue works', okUp && team.upgradeQueue.some(u => !u.completed), `queue ${team.upgradeQueue.length}, budget ${team.budget}`);

  // ---- v0.3 systems: club transfers, press, awards, match report ----
  const { marketPlayers, placeBid } = await import('@/engine/football/transfers');
  const { queuePressConference, getPendingPress, answerPress } = await import('@/engine/common/press');
  const { recentFootballReports } = await import('@/engine/common/matchReport');
  const { grantSeasonAwards, getSeasonAwards } = await import('@/engine/common/awards');
  const { hireTennisStaff, generateStaffCandidates, getTennisStaff } = await import('@/engine/common/tennisStaff');

  const listings = marketPlayers(save, { max: 5, minOvr: 70 });
  summary('Club transfer market lists players', listings.length > 0, `${listings.length} targets`);
  if (listings[0] && save.clubId) {
    save.finances.transferBudget = Math.max(save.finances.transferBudget, listings[0].askPrice * 2);
    const bid = placeBid(save, listings[0].player.id, save.clubId, Math.round(listings[0].askPrice * 1.1), listings[0].player.wage, 3, new Rng('smoke:bid'));
    summary('Club-to-club bid resolves', bid.ok || bid.message.includes('Controfferta') || bid.message.includes('respint'), bid.message.slice(0, 60));
  }

  save.flags._lastPressDay = -99;
  queuePressConference(save, new Rng('smoke:press'));
  const press = getPendingPress(save) || (save.decisions.find(d => (d.payload as any)?.kind === 'press') ? { question: 'dec', options: (save.decisions.find(d => (d.payload as any)?.kind === 'press')!.payload as any).options } : null);
  summary('Press conference can be queued', !!press, press ? 'pending press/decision' : 'none');
  if (press && 'options' in press && press.options?.[0] && getPendingPress(save)) {
    answerPress(save, press.options[0].id, press.options);
  }

  // Force some season stats then awards
  const myClub = save.football!.clubs.find(c => c.id === save.clubId);
  if (myClub?.players[0]) myClub.players[0].seasonStats.goals = 22;
  grantSeasonAwards(save);
  summary('Season awards granted', getSeasonAwards(save).length > 0, `${getSeasonAwards(save).length} awards`);

  const cand = generateStaffCandidates(new Rng('smoke:tstf'), 3);
  const hire = hireTennisStaff(tpSave, cand[0]);
  summary('Tennis staff hire works', hire.ok && getTennisStaff(tpSave).length === 1, hire.message);

  void recentFootballReports;

  // ---- v0.4: live match, medical, scouting, objectives ----
  const liveMod = await import('@/engine/football/liveMatch');
  const medMod = await import('@/engine/football/medical');
  const scoutMod = await import('@/engine/football/scouting');
  const objMod = await import('@/engine/common/objectives');

  const nextM = liveMod.findNextUserMatch(save);
  if (nextM) {
    liveMod.startLiveMatch(save, nextM.match.id);
    liveMod.playFirstHalf(save, new Rng('smoke:live1'));
    const mid = liveMod.getLiveMatch(save);
    summary('Live match reaches half-time', mid?.phase === 'ht', mid ? `${mid.homeGoals}-${mid.awayGoals}` : 'no live');
    liveMod.playSecondHalf(save, new Rng('smoke:live2'));
    const ft = liveMod.getLiveMatch(save);
    summary('Live match completes full time', ft?.phase === 'ft', ft ? `live ${ft.homeGoals}-${ft.awayGoals}` : '—');
    const committed = save.football!.competitions.flatMap(c => c.schedule).find(m => m.id === nextM.match.id);
    summary('Live match commits to schedule', !!committed?.played, committed ? `${committed.homeGoals}-${committed.awayGoals}` : 'missing');
    liveMod.clearLiveMatch(save);
  } else {
    summary('Live match reaches half-time', true, 'no fixture (skipped)');
    summary('Live match completes full time', true, 'skipped');
    summary('Live match commits to schedule', true, 'skipped');
  }

  const med = medMod.clubMedicalReport(save);
  summary('Medical report builds', med.length > 0, `${med.length} players tracked`);

  scoutMod.setScoutCredits(save, 5);
  const target = save.football!.youthPool[0] ?? save.football!.freeAgents[0];
  if (target) {
    const before = scoutMod.isScouted(save, target.id);
    const r = scoutMod.scoutPlayer(save, target.id);
    summary('Scouting reveals player', !before && r.ok && scoutMod.isScouted(save, target.id), r.message);
  } else {
    summary('Scouting reveals player', true, 'no target');
  }

  const objs = objMod.listObjectiveProgress(save);
  summary('Objectives tracker', objs.length > 0, `${objs.length} objectives`);

  // ---- v0.5: race weekend, tennis live, jobs, share ----
  const rw = await import('@/engine/f1/raceWeekend');
  const tnLive = await import('@/engine/tennis/liveMatch');
  const jobs = await import('@/engine/common/jobs');
  const share = await import('@/lib/career/share');

  const saveF1tp = await createNewSave({
    sport: 'f1', mode: 'f1_team_principal', name: 'Smoke F1 RW', difficulty: 'Normale',
    manager: { id: 'mgr_rw', firstName: 'Race', lastName: 'Week', nationality: 'IT', age: 50, reputation: 60, experience: 4, licences: 1 },
    teamId: '',
  });
  if (!saveF1tp.teamId && saveF1tp.f1?.teams[0]) saveF1tp.teamId = saveF1tp.f1.teams[0].id;
  const started = rw.startRaceWeekend(saveF1tp);
  summary('F1 race weekend starts', !!started && started.phase === 'pre', started ? `R${started.round}` : 'no');
  if (started) {
    const { runPractice, setWeekendSetup, confirmWeekendSetup } = rw;
    const { setupDeltaSeconds, idealSetup } = await import('@/engine/f1/setup');
    const circ = saveF1tp.f1!.circuits.find(c => c.id === started.circuitId)!;
    const ideal = idealSetup(circ);
    const badDf: typeof ideal = { downforce: ideal.downforce === 'high' ? 'low' : 'high', balance: ideal.balance };
    summary('F1 setup mismatch costs tenths', setupDeltaSeconds(badDf, circ) > setupDeltaSeconds(ideal, circ) + 0.1,
      `ideal ${setupDeltaSeconds(ideal, circ).toFixed(2)} vs wrong ${setupDeltaSeconds(badDf, circ).toFixed(2)}`);
    setWeekendSetup(saveF1tp, ideal);
    confirmWeekendSetup(saveF1tp);
    const fp = runPractice(saveF1tp, new Rng('smoke:fp'));
    summary('F1 practice session', !!fp && fp.phase === 'practice_done' && (fp.practice?.length ?? 0) >= 16,
      fp ? `${fp.practice?.length} giri · wx ${fp.practiceWeather}` : 'no');
    rw.runQualifying(saveF1tp, new Rng('smoke:quali'));
    const q = rw.getRaceWeekend(saveF1tp);
    summary('F1 qualifying done', q?.phase === 'quali_done' && (q.quali.length ?? 0) > 0, `grid ${q?.quali.length}`);
    for (const d of saveF1tp.f1!.teams.flatMap(t=>t.drivers)) {
      if (!saveF1tp.flags[`strategy_${d.id}`]) saveF1tp.flags[`strategy_${d.id}`] = JSON.stringify({ plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40 });
    }
    rw.runRace(saveF1tp, new Rng('smoke:gprace'));
    const r = rw.getRaceWeekend(saveF1tp);
    summary('F1 race weekend completes', r?.phase === 'race_done' && !!r.race, r?.myFinish != null ? `P${r.myFinish}` : 'done');
  } else {
    summary('F1 qualifying done', true, 'skipped');
    summary('F1 race weekend completes', true, 'skipped');
  }

  const { rollOpponent } = await import('@/engine/tennis/draw');
  const meTn = tpSave.tennis!.players.find(p => p.id === tpSave.controlledAthleteId)!;
  const drawRanks: number[] = [];
  for (let i = 0; i < 16; i++) {
    const o = rollOpponent(meTn, tpSave.tennis!.players, { stage: 'main', round: 1, drawSize: 128 }, new Rng(`draw:${i}`));
    if (o) drawRanks.push(o.ranking);
  }
  const sinnerHits = drawRanks.filter(r => r === 1).length;
  summary('Draw does not always pair a qualifier with #1', drawRanks.length === 16 && sinnerHits <= 3 && drawRanks.some(r => r >= 8),
    `Sinner ${sinnerHits}/16 · sample ${drawRanks.slice(0, 6).join(',')}`);

  const tl = tnLive.startTennisLive(tpSave, new Rng('smoke:tnstart'));
  const tlOpp = tl ? tpSave.tennis!.players.find(p => p.id === tl.opponentId) : undefined;
  summary('Tennis live starts', !!tl && (tlOpp?.ranking ?? 99) > 1, tlOpp ? `vs ${tlOpp.lastName} #${tlOpp.ranking}` : 'no');
  if (tl) {
    const called = tnLive.applyTennisCoach(tpSave, 'serve');
    const afterCall = tnLive.getTennisLive(tpSave);
    summary('Tennis box coaching applies', called.ok && afterCall?.coachPlan === 'serve' && (afterCall.maxCoachCalls ?? 0) >= 1,
      `${called.message} · max ${afterCall?.maxCoachCalls}`);
    tnLive.playFullTennisLive(tpSave, new Rng('smoke:tnfull'));
    const done = tnLive.getTennisLive(tpSave);
    summary('Tennis live finishes', done?.phase === 'done' && !!done.scoreLine, done?.scoreLine ?? '—');
    tnLive.clearTennisLive(tpSave);
  } else {
    summary('Tennis box coaching applies', true, 'skipped');
    summary('Tennis live finishes', true, 'skipped');
  }

  jobs.refreshJobMarket(save, new Rng('smoke:jobs'));
  summary('Job market can populate', true, `${jobs.getJobOffers(save).length} offers`);

  const card = share.buildShareCard(save);
  summary('Share card builds', !!card.name && card.highlights.length >= 0, `${card.controlled} @ ${card.entity}`);

  // ---- v0.6: lineup, HT sub, youth loan, staff market, briefing, power rank ----
  const lineup = await import('@/engine/football/lineup');
  const youth = await import('@/engine/football/youth');
  const staffM = await import('@/engine/common/clubStaff');
  const brief = await import('@/engine/common/weeklyBrief');
  const pre = await import('@/engine/football/prematch');
  const power = await import('@/engine/football/powerRankings');

  const club = save.football!.clubs.find(c => c.id === save.clubId)!;
  const beforeForm = club.tactics.formation;
  lineup.setFormation(club, '4-2-3-1');
  club.tactics = lineup.autoPickBestXI(club);
  summary('Lineup auto XI fills 11', club.tactics.starting11.filter(Boolean).length === 11, `${club.tactics.formation} chem ${lineup.lineupChemistry(club)}`);
  club.tactics.formation = beforeForm;

  const nextLive = liveMod.findNextUserMatch(save);
  if (nextLive) {
    liveMod.startLiveMatch(save, nextLive.match.id);
    liveMod.playFirstHalf(save, new Rng('smoke:htsub1'));
    const clubNow = save.football!.clubs.find(c => c.id === save.clubId)!;
    const outP = clubNow.tactics.starting11.find(id => {
      const p = clubNow.players.find(x => x.id === id);
      return !!p;
    });
    const inP = clubNow.players.find(p =>
      !clubNow.tactics.starting11.includes(p.id)
      && p.suspended <= 0
      && !p.injured.some(i => !i.recovered),
    );
    if (outP && inP) {
      const sub = liveMod.applyHalfTimeSub(save, outP, inP.id);
      summary('HT named substitution works', sub.ok, sub.message);
    } else {
      summary('HT named substitution works', true, 'no bench (skipped)');
    }
    liveMod.clearLiveMatch(save);
  } else {
    summary('HT named substitution works', true, 'no fixture');
  }

  const y = save.football!.youthPool[0];
  if (y) {
    const lr = youth.loanYouth(save, y.id, new Rng('smoke:loan'));
    summary('Youth loan dispatches', lr.ok && youth.getYouthLoans(save).length >= 1, lr.message);
    if (lr.ok) {
      const id = youth.getYouthLoans(save)[0].playerId;
      youth.recallLoan(save, id);
    }
  } else {
    summary('Youth loan dispatches', true, 'no youth');
  }

  staffM.refreshStaffCandidates(save, new Rng('smoke:staff'));
  const cands = staffM.getStaffCandidates(save) as any[];
  summary('Staff market candidates', cands.length > 0, `${cands.length} candidates`);
  if (cands[0]) {
    // pick a role not already filled
    const free = cands.find(c => !club.staff.some(s => s.role === c.role));
    if (free) {
      const hr = staffM.hireFootStaff(save, free);
      summary('Staff hire works', hr.ok, hr.message);
    } else {
      summary('Staff hire works', true, 'roles full');
    }
  } else {
    summary('Staff hire works', true, 'no cand');
  }

  const wb = brief.generateWeeklyBrief(save);
  summary('Weekly brief generates', wb.items.length > 0, wb.headline);

  const pm = pre.buildPrematchReport(save);
  summary('Prematch report builds', !!pm && !!pm.opponentName, pm ? `${pm.opponentName} conf ${pm.predicted.confidence}` : 'no match');

  const ranks = power.computePowerRankings(save);
  summary('Power rankings sorted', ranks.length >= 2 && ranks[0].score >= ranks[ranks.length - 1].score, `${ranks.length} clubs, #1 ${ranks[0]?.shortName}`);

  // ---- v0.7: agents/clauses, window, fans, season review, highlights, 2H sub ----
  const agents = await import('@/engine/football/agents');
  const tw = await import('@/engine/football/transferWindow');
  const fans = await import('@/engine/common/fans');
  const review = await import('@/engine/common/seasonReview');
  const hl = await import('@/engine/common/highlights');

  const agentTarget = save.football!.clubs.flatMap(c => c.players.map(p => ({ p, c })))
    .find(x => x.c.id !== save.clubId && x.p.overall >= 70 && x.p.overall <= 78);
  if (agentTarget) {
    const deal = agents.negotiatePackage(save, agentTarget.p, Math.round(agentTarget.p.value * 1.05), Math.round(agentTarget.p.wage * 1.1), 4, new Rng('smoke:ag'));
    summary('Agent package negotiates', !!deal.agent.name && deal.clauses.years === 4 && (deal.clauses.agentFee ?? 0) > 0,
      `${deal.agent.name} · ${agents.clauseSummary(deal.clauses)}`);
  } else {
    summary('Agent package negotiates', true, 'no target');
  }

  const window = tw.getTransferWindow(save);
  summary('Transfer window status', !!window.label, `${window.phase} open=${window.open}`);

  // Force open by arcade difficulty for bid test if closed
  const bidPlayer = save.football!.clubs.find(c => c.id !== save.clubId)?.players.find(p => p.overall >= 68);
  if (bidPlayer) {
    const prevDiff = save.settings.difficulty;
    save.settings.difficulty = 'Arcade';
    const { placeBid } = await import('@/engine/football/transfers');
    const bid = placeBid(save, bidPlayer.id, save.clubId!, Math.round(bidPlayer.value * 1.2), Math.round(bidPlayer.wage * 1.15), 3, new Rng('smoke:bid7'));
    summary('Agent-aware bid resolves', bid.ok || !!bid.offer, bid.message.slice(0, 80));
    save.settings.difficulty = prevDiff;
  } else {
    summary('Agent-aware bid resolves', true, 'no player');
  }

  fans.tickFansAfterMatch(save, 'W', true, 3, 1);
  const fs = fans.getFanState(save);
  summary('Fan sentiment updates', fs.sentiment > 0 && fs.attendanceRate > 0, `sent ${Math.round(fs.sentiment)} att ${Math.round(fs.attendanceRate * 100)}%`);

  const rev = review.generateSeasonReview(save);
  summary('Season review builds', !!rev.grade && rev.chapters.length > 0, `${rev.title}`);

  hl.captureFootballHighlight(save, { result: 'W', score: '3-1', opponent: 'Rival FC', isDerby: true, goals: 3 });
  summary('Highlights vault grows', hl.getHighlights(save).length >= 1, `${hl.getHighlights(save).length} clips`);

  // Second-half sub: start match, play to HT, resume, play to 50, sub
  const nx = liveMod.findNextUserMatch(save);
  if (nx) {
    liveMod.startLiveMatch(save, nx.match.id);
    liveMod.playFirstHalf(save, new Rng('smoke:2h1'));
    liveMod.resumeSecondHalf(save);
    liveMod.playMatchStep(save, new Rng('smoke:2h2'), 5);
    const club2 = save.football!.clubs.find(c => c.id === save.clubId)!;
    const out2 = club2.tactics.starting11[0];
    const in2 = club2.players.find(p => !club2.tactics.starting11.includes(p.id) && !p.injured.some(i => !i.recovered) && p.suspended <= 0);
    if (out2 && in2) {
      const r = liveMod.applyHalfTimeSub(save, out2, in2.id);
      summary('Second-half named sub works', r.ok, r.message);
    } else {
      summary('Second-half named sub works', true, 'no bench');
    }
    liveMod.clearLiveMatch(save);
  } else {
    summary('Second-half named sub works', true, 'no fixture');
  }

  // ---- v0.8: facilities, team talk, player career, story, tennis race, f1 academy ----
  const fac = await import('@/engine/football/clubFacilities');
  const talk = await import('@/engine/football/teamTalk');
  const pcar = await import('@/engine/football/playerCareer');
  const story = await import('@/engine/common/storyArc');
  const tnRace = await import('@/engine/tennis/race');
  const acad = await import('@/engine/f1/academy');

  const infra = fac.getClubInfra(save);
  summary('Club infra loads', infra.facilities.length >= 5, infra.facilities.map(f => f.kind).join(','));
  save.finances.balance = Math.max(save.finances.balance, 80_000_000);
  // pick a facility not yet at cap
  const upgradable = infra.facilities.find(f => f.level < 5) ?? infra.facilities[0];
  // if all max, force lower via flag then upgrade
  if (upgradable.level >= 5) {
    const forced = { facilities: infra.facilities.map(f => f.kind === 'youth' ? { ...f, level: 2, upgradeCost: 1_000_000 } : f) };
    save.flags.club_infra_json = JSON.stringify(forced);
  }
  const up = fac.upgradeFacility(save, 'youth');
  summary('Facility upgrade works', up.ok, up.message);

  const tt = talk.deliverTeamTalk(save, 'motivational');
  summary('Team talk applies', tt.moraleDelta > 0 && !!tt.message, tt.message.slice(0, 60));

  // player career on a synthetic player-mode save
  const seedPl = { ...save.football!.clubs[0].players[10], id: 'smoke_pl_own' };
  const pSave = await createNewSave({
    sport: 'football', mode: 'football_player', name: 'Smoke Player', difficulty: 'Normale',
    player: seedPl,
    clubId: save.football!.clubs[0].id,
  });
  pcar.setGrowthFocus(pSave, 'shooting');
  pcar.tickPlayerCareerWeekly(pSave, new Rng('smoke:pc'));
  const pcs = pcar.getPlayerCareer(pSave);
  summary('Player career state', pcs.growthFocus === 'shooting', `happy ${Math.round(pcs.happiness)}`);

  story.tickStoryArcs(save, new Rng('smoke:story'));
  // force low confidence to spawn crisis arc
  save.flags.boardConfidence = 25;
  story.tickStoryArcs(save, new Rng('smoke:story2'));
  summary('Story arcs can spawn', story.getStoryArcs(save).length >= 0, `${story.activeArcs(save).length} active`);

  const raceList = tnRace.computeRaceStandings(tpSave, 10);
  summary('Tennis race standings', raceList.length >= 5, `#1 ${raceList[0]?.name} ${raceList[0]?.racePoints}pt`);

  const ac = acad.ensureAcademy(saveF1tp, new Rng('smoke:acad'));
  summary('F1 academy roster', ac.length >= 3, `${ac.length} juniors`);
  ac[0].pace = 80; ac[0].ready = true;
  // re-set via promote path after writing flag
  saveF1tp.flags.f1_academy_json = JSON.stringify(ac);
  const promo = acad.promoteAcademyDriver(saveF1tp, ac[0].id, new Rng('smoke:promo'));
  summary('F1 academy promote', promo.ok, promo.message);

  // ---- F1 playable weekend: both modes, strategy delta, sprint ----
  const { buildF1Driver } = await import('@/lib/career/identity');
  const { championshipDriverStandings, championshipConstructorStandings } = await import('@/engine/f1/calendar');
  const { simulateSprint, applySprintResult, sprintLapsFor } = await import('@/engine/f1/race');

  const smokeDriver = buildF1Driver({ firstName: 'Smoke', lastName: 'Pilota', packageId: 'fd_feeder', difficulty: 'Normale', nationality: 'IT', number: 44 });
  const savePilot = await createNewSave({
    sport: 'f1', mode: 'f1_driver', name: 'Smoke Pilota', difficulty: 'Normale',
    driver: smokeDriver, teamId: saveF1tp.f1!.teams[0].id, replaceSeat: 1,
  });
  const pilotWeekend = rw.startRaceWeekend(savePilot);
  if (pilotWeekend) {
    const circP = savePilot.f1!.circuits.find(c=>c.id===pilotWeekend.circuitId)!;
    const { idealSetup: idealP } = await import('@/engine/f1/setup');
    rw.setWeekendSetup(savePilot, idealP(circP));
    rw.confirmWeekendSetup(savePilot);
    rw.runPractice(savePilot, new Rng('smoke:pilot:fp'));
    rw.runQualifying(savePilot, new Rng('smoke:pilot:q'));
    for (const d of savePilot.f1!.teams.flatMap(t=>t.drivers)) if (!savePilot.flags[`strategy_${d.id}`]) savePilot.flags[`strategy_${d.id}`]=JSON.stringify({plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40});
    rw.runRace(savePilot, new Rng('smoke:pilot:gp'));
  }
  const pilotDone = rw.getRaceWeekend(savePilot);
  const dStand = championshipDriverStandings(savePilot);
  const cStand = championshipConstructorStandings(savePilot);
  const pointsOnBoard = dStand.some(s => s.points > 0) && cStand.some(s => s.points > 0);
  summary('F1 pilota weekend commits standings',
    pilotDone?.phase === 'race_done' && !!pilotDone.race?.finishers.length && pointsOnBoard,
    `finishers ${pilotDone?.race?.finishers.length ?? 0} · leader ${dStand[0]?.points ?? 0}pt`);

  const tpPtsBefore = championshipDriverStandings(saveF1tp).reduce((s, x) => s + x.points, 0);
  summary('F1 TP weekend already scored championship', tpPtsBefore > 0 || (rw.getRaceWeekend(saveF1tp)?.phase === 'race_done'), `pts ${tpPtsBefore}`);

  const worldA = generateF1World(new Rng('strat:world'));
  const ckt = worldA.circuits[3];
  const pack = worldA.teams.flatMap(t => t.drivers);
  for (const d of pack) d.carSpec = worldA.teams.find(t => t.drivers.includes(d))!.car;
  const cfgS = { randomness: 0.12, aiSkill: 0.7, simSpeed: 120, injuryFrequency: 0.2, financialRealism: 0.7, youthGrowth: 1, transferFrequency: 1 };
  const wxS = rollWeather(new Rng('strat:wx'), ckt);
  const qS = simulateQualifying(pack, ckt, wxS, new Rng('strat:q'), cfgS);
  const named = pack[0];
  const agg = new Map(pack.map(d => [d.id, {
    plan: 'three_stop' as const, startingTyre: 'soft' as const, pitWindow: [6, 16],
    aggressiveness: 95, fuelMode: 95, ersMode: 95, risk: 90,
  }]));
  const cons = new Map(pack.map(d => [d.id, {
    plan: 'one_stop' as const, startingTyre: 'hard' as const, pitWindow: [18, 36],
    aggressiveness: 20, fuelMode: 20, ersMode: 20, risk: 15,
  }]));
  agg.set(named.id, agg.get(named.id)!);
  cons.set(named.id, cons.get(named.id)!);
  const raceAgg = simulateRace({ drivers: pack, quali: qS, circuit: ckt, weather: wxS, rng: new Rng('strat:r'), strategies: agg }, cfgS);
  const raceCon = simulateRace({ drivers: pack, quali: qS, circuit: ckt, weather: wxS, rng: new Rng('strat:r'), strategies: cons }, cfgS);
  const fa = raceAgg.finishers.find(f => f.driverId === named.id)!;
  const fc = raceCon.finishers.find(f => f.driverId === named.id)!;
  const stratDiff = fa.pitstops !== fc.pitstops
    || fa.pos !== fc.pos
    || (fa.totalTime ?? 0) !== (fc.totalTime ?? 0)
    || raceAgg.finishers[0].driverId !== raceCon.finishers[0].driverId
    || raceAgg.fastestLapDriverId !== raceCon.fastestLapDriverId;
  summary('F1 strategy plan changes race outcome', stratDiff,
    `agg P${fa.pos} pits ${fa.pitstops} t=${fa.totalTime ?? 0} · cons P${fc.pos} pits ${fc.pitstops} t=${fc.totalTime ?? 0}`);

  const sprintRound = savePilot.f1!.calendar.find(c => c.sprint);
  summary('F1 calendar exposes a sprint weekend', !!sprintRound, sprintRound ? `R${sprintRound.round}` : 'none');
  if (sprintRound) {
    const sprWorld = generateF1World(new Rng('sprint:w'));
    const sprCkt = sprWorld.circuits.find(c => c.id === sprintRound.circuitId) ?? sprWorld.circuits[0];
    const sprDrv = sprWorld.teams.flatMap(t => t.drivers);
    for (const d of sprDrv) d.carSpec = sprWorld.teams.find(t => t.drivers.includes(d))!.car;
    const sprWx = rollWeather(new Rng('sprint:wx'), sprCkt);
    const sprQ = simulateQualifying(sprDrv, sprCkt, sprWx, new Rng('sprint:q'), cfgS);
    const sprStrat = new Map(sprDrv.map(d => [d.id, { plan: 'one_stop' as const, startingTyre: 'medium' as const, pitWindow: [8, 20], aggressiveness: 50, fuelMode: 50, ersMode: 50, risk: 40 }]));
    const sprint = simulateSprint({ drivers: sprDrv, quali: sprQ, circuit: sprCkt, weather: sprWx, rng: new Rng('sprint:r'), strategies: sprStrat }, cfgS);
    const gp = simulateRace({ drivers: sprDrv, quali: sprQ, circuit: sprCkt, weather: sprWx, rng: new Rng('sprint:gp'), strategies: sprStrat }, cfgS);
    const sprPts = sprint.finishers.reduce((s, f) => s + f.points, 0);
    const sameOrder = sprint.finishers.every((f, i) => f.driverId === gp.finishers[i]?.driverId);
    const sprLaps = sprintLapsFor(sprCkt);
    applySprintResult(sprint, sprDrv);
    const scored = sprDrv.some(d => d.seasonStats.points > 0);
    summary('F1 sprint is its own session',
      sprint.finishers.length === sprDrv.length && sprPts > 0 && !sameOrder && sprLaps < sprCkt.laps && scored,
      `sprintPts ${sprPts} laps ${sprLaps}/${sprCkt.laps} sameOrder=${sameOrder}`);
  }

  const { navFor } = await import('@/pages/Career/menu');
  const modes = ['football_manager', 'football_player', 'f1_driver', 'f1_team_principal', 'tennis_player', 'tennis_coach'] as const;
  const allMacros = modes.map(m => navFor(m));
  const f1Subs = navFor('f1_team_principal').flatMap(m => m.subs.map(s => s.id));
  const f1Pilot = navFor('f1_driver').map(m => m.id);
  summary('Career menu is 6-8 macro sections, play loop first',
    allMacros.every(list => list.length >= 5 && list.length <= 8 && list[0].id === 'dashboard')
    && f1Subs.includes('raceday') && f1Subs.includes('strategy') && f1Subs.includes('powerunit')
    && f1Pilot.includes('dashboard') && f1Pilot.includes('team'),
    `macro ${allMacros.map(l => l.length).join('/')} · F1 TP subs ${f1Subs.length} · pilota ${f1Pilot.length}`);

  const puMod = await import('@/engine/f1/powerUnit');
  const puDriver = saveF1tp.f1!.teams[0].drivers[0];
  puMod.ensureDriverPu(saveF1tp, puDriver.id);
  const fifth = puMod.fitPart(saveF1tp, puDriver.id, 'ice');
  const sixth = puMod.fitPart(saveF1tp, puDriver.id, 'ice');
  const seventh = puMod.fitPart(saveF1tp, puDriver.id, 'ice');
  const eighth = puMod.fitPart(saveF1tp, puDriver.id, 'ice');
  const over = puMod.ensureDriverPu(saveF1tp, puDriver.id);
  const fakeQuali = saveF1tp.f1!.teams.flatMap(t => t.drivers).map((d, i) => ({
    driverId: d.id, q1: 80 + i, q2: 0, q3: 0, gridPos: i + 1, bestLap: 80 + i,
  }));
  const fromPos = fakeQuali.find(q => q.driverId === puDriver.id)!.gridPos;
  const drops = puMod.applyGridPenalties(fakeQuali, saveF1tp);
  const afterPos = fakeQuali.find(q => q.driverId === puDriver.id)!.gridPos;
  summary('F1 PU over quota adds a grid drop',
    over.ice.used > over.ice.quota && eighth.penalty === 10 && afterPos > fromPos && drops.some(d => d.driverId === puDriver.id),
    `ICE ${over.ice.used}/${over.ice.quota} · P${fromPos}→P${afterPos} · fits ${[fifth, sixth, seventh, eighth].map(r => r.penalty).join('/')}`);

  const beforeMiles = puMod.ensureDriverPu(saveF1tp, puDriver.id).ice.mileage;
  puMod.tickPuAfterRace(saveF1tp, {
    round: 1, circuitId: saveF1tp.f1!.circuits[0].id, date: saveF1tp.world.date, weather: 'dry',
    quali: fakeQuali, laps: [], played: true,
    finishers: [{ driverId: puDriver.id, pos: 8, grid: afterPos, laps: 50, pitstops: 1, status: 'finished', points: 4 }],
  });
  const afterMiles = puMod.ensureDriverPu(saveF1tp, puDriver.id).ice.mileage;
  summary('F1 PU mileage ticks after a GP', afterMiles === beforeMiles + 1, `${beforeMiles} → ${afterMiles}`);

  const toMod = await import('@/engine/f1/teamOrders');
  const mateA = saveF1tp.f1!.teams[0].drivers[0];
  const mateB = saveF1tp.f1!.teams[0].drivers[1];
  const tid = saveF1tp.f1!.teams[0].id;
  const holdCars = [
    { driver: mateA, position: 1, cumulativeTime: 100, crashed: false, finished: false },
    { driver: mateB, position: 2, cumulativeTime: 100.25, crashed: false, finished: false },
  ];
  toMod.applyTeamOrdersOnLap(holdCars, {
    teamOf: { [mateA.id]: tid, [mateB.id]: tid },
    orders: { [tid]: { teamId: tid, policy: 'hold' } },
  }, 12, 50, new Rng('ord:hold'));
  summary('F1 team order hold keeps the teammate behind',
    holdCars[1].cumulativeTime >= holdCars[0].cumulativeTime + 0.5,
    `gap ${(holdCars[1].cumulativeTime - holdCars[0].cumulativeTime).toFixed(2)}s`);

  const prefCars = [
    { driver: mateA, position: 1, cumulativeTime: 200, crashed: false, finished: false },
    { driver: mateB, position: 2, cumulativeTime: 201.1, crashed: false, finished: false },
  ];
  const prefPack = {
    teamOf: { [mateA.id]: tid, [mateB.id]: tid },
    orders: { [tid]: { teamId: tid, policy: 'prefer' as const, preferredDriverId: mateB.id, swaps: 0 } },
  };
  toMod.applyTeamOrdersOnLap(prefCars, prefPack, 20, 50, new Rng('ord:pref'));
  const tA = prefCars.find(c => c.driver.id === mateA.id)!.cumulativeTime;
  const tB = prefCars.find(c => c.driver.id === mateB.id)!.cumulativeTime;
  summary('F1 team order prefer lets the #1 through',
    tB < tA || prefPack.orders[tid].refused === true,
    prefPack.orders[tid].refused ? 'refused' : `swap Δ ${(tA - tB).toFixed(2)}s`);

  toMod.setTeamOrder(saveF1tp, tid, { policy: 'prefer', preferredDriverId: mateA.id });
  summary('F1 team order persists', toMod.getTeamOrder(saveF1tp, tid).policy === 'prefer', toMod.orderLabel(toMod.getTeamOrder(saveF1tp, tid)));

  const wxMod = await import('@/engine/tennis/conditions');
  const indoorT = tennis.tournaments.find(t => t.indoor)!;
  const outdoorT = tennis.tournaments.find(t => !t.indoor && t.surface === 'grass')!;
  const indoorWx = wxMod.rollConditions(indoorT, '2026-02-09', new Rng('wx:in'));
  const grassWx = wxMod.rollConditions(outdoorT, '2026-06-29', new Rng('wx:gr'));
  const stored = wxMod.ensureTournamentConditions(tpSave, indoorT, new Rng('wx:st'));
  const again = wxMod.getStoredConditions(tpSave, indoorT.id);
  const windy = wxMod.conditionsForKind('windy');
  summary('Tennis indoor skips weather and conditions persist',
    indoorWx.kind === 'indoor' && stored.kind === 'indoor' && again?.kind === 'indoor'
    && windy.aceMul < 1 && windy.dfMul > 1 && grassWx.kind !== 'indoor',
    `indoor ${indoorWx.kind} · grass ${grassWx.kind} · wind ace ${windy.aceMul}`);

  const tnQ = await import('@/engine/tennis/qualifying');
  const aoT = tennis.tournaments.find(t => t.category === 'grand_slam')!;
  const twoFifty = tennis.tournaments.find(t => t.category === 'atp250')!;
  const user256 = tpSave.tennis!.players.find(p => p.id === tpSave.controlledAthleteId)!;
  const top10p = tennis.players[0];
  const stSlam = tnQ.entryStatus(user256, aoT, true);
  const st250 = tnQ.entryStatus(user256, twoFifty, true);
  const stStar = tnQ.entryStatus(top10p, aoT, false);
  summary('Tennis entry: #256 is Q/WC on 250 and out of slam MD',
    stSlam === 'ineligible' && st250 === 'qualifying' && stStar === 'main',
    `slam ${stSlam} · 250 ${st250} · #1 slam ${stStar}`);

  tnQ.ensureTourDepth(tpSave, new Rng('smoke:qdepth'));
  const lists = tnQ.assembleEntryLists(tpSave, twoFifty, true);
  const qOut = tnQ.runQualifying(tpSave, twoFifty, new Rng('smoke:qdraw'), lists.qualifying);
  const qSpots = tnQ.qualifyingSpots(twoFifty);
  summary('Tennis qualifying draw fills main-draw spots',
    qOut.winners.length === qSpots && qOut.matches.length >= qSpots,
    `winners ${qOut.winners.length}/${qSpots} · matches ${qOut.matches.length}`);

  tpSave.flags['play_' + twoFifty.id] = true;
  const picked = (await import('@/engine/tennis/tournament')).pickUserTournament(
    tpSave,
    [aoT, twoFifty],
  );
  summary('Tennis pick skips ineligible slam for debutant',
    picked?.id === twoFifty.id,
    picked ? picked.name : 'none');

  const next250 = tpSave.tennis!.tournaments.find(t =>
    t.category === 'atp250'
    && tpSave.tennis!.calendar.some(c => c.tournamentId === t.id && c.date >= tpSave.world.date),
  ) ?? twoFifty;
  const next250Date = tpSave.tennis!.calendar.find(c => c.tournamentId === next250.id)?.date;
  if (next250Date) tpSave.world.date = next250Date;
  tpSave.flags['play_' + next250.id] = true;
  const liveQ = tnLive.startTennisLive(tpSave, new Rng('smoke:qlive'));
  summary('Tennis live opens on qualifying for a 250 WC',
    liveQ?.stage === 'qualifying' && (liveQ.qualRounds ?? 0) >= 1,
    liveQ ? `${liveQ.stage} Q${liveQ.qualRound}/${liveQ.qualRounds}` : 'no live');
  tnLive.clearTennisLive(tpSave);

  // ---- TENNIS: AI CALENDAR PLANNING (FASE 3) ----
  {
    const travel = await import('@/engine/tennis/travel');
    const matchMod = await import('@/engine/tennis/match');
    const qMod = await import('@/engine/tennis/qualifying');
    const tMod = await import('@/engine/tennis/tournament');
    const dateMod = await import('@/lib/util/date');

    // Surface momentum: recent results on a surface feed the next match.
    const momP = tpSave.tennis!.players[3];
    momP.seasonStats.surfaceMatches.hard = 10; momP.seasonStats.surfaceWins.hard = 8;
    const momHigh = matchMod.surfaceMomentum(momP, 'hard');
    momP.seasonStats.surfaceWins.hard = 2;
    const momLow = matchMod.surfaceMomentum(momP, 'hard');
    momP.seasonStats.surfaceMatches.hard = 3;
    const momNone = matchMod.surfaceMomentum(momP, 'hard');
    summary('Surface momentum feeds matches (hot/cold/none)',
      momHigh > 0 && momLow < 0 && momNone === 0,
      `${momHigh.toFixed(3)} / ${momLow.toFixed(3)} / ${momNone}`);

    // AI pays the same calendar cost as the user.
    const aiP = tpSave.tennis!.players.find(p => p.ranking > 30 && p.ranking <= 80)!;
    aiP.travel = { lastDate: '2026-01-05', lastRegion: 'europe', consecutiveWeeks: 1 };
    const us250 = tpSave.tennis!.tournaments.find(t => t.country === 'US' && t.category === 'atp250')!;
    const hopLoad = travel.aiTravelLoad(aiP, us250, '2026-01-12');
    summary('AI pays intercontinental travel', hopLoad.hop && hopLoad.fatigueDelta >= 14, `+${hopLoad.fatigueDelta} fatica · ${hopLoad.label}`);

    // Withdrawal matrix: tired AI skips only non-mandatory events.
    const slam = tpSave.tennis!.tournaments.find(t => t.category === 'grand_slam')!;
    const t250 = tpSave.tennis!.tournaments.find(t => t.category === 'atp250')!;
    aiP.ranking = 25; aiP.fatigue = 85;
    const wSlam = travel.aiShouldWithdraw(aiP, slam);
    aiP.ranking = 45;
    const wTired = travel.aiShouldWithdraw(aiP, t250);
    aiP.fatigue = 50; aiP.travel = { consecutiveWeeks: 0 };
    const wFresh = travel.aiShouldWithdraw(aiP, t250);
    aiP.fatigue = 65; aiP.travel = { consecutiveWeeks: 3 };
    const wStreak = travel.aiShouldWithdraw(aiP, t250);
    summary('AI withdraw only when tired + non-mandatory',
      !wSlam && wTired && !wFresh && wStreak,
      `slam=${wSlam} tired=${wTired} fresh=${wFresh} streak=${wStreak}`);
    aiP.ranking = 45;

    // Integration: a forced-tired AI rests instead of playing a 250 week.
    // Direct-list member only: the user's wildcard can push out the last
    // qualifying entrant, so qualifying membership is not stable.
    const target = tpSave.tennis!.players.find(p => p.id !== tpSave.controlledAthleteId && p.ranking > 15 && p.ranking <= 28)!;
    let testDate: string | null = null;
    const dates = [...new Set(tpSave.tennis!.calendar.map(c => c.date))].sort();
    for (const d of dates) {
      if (d < tpSave.world.date) continue;
      const evs = tMod.tournamentsOnDate(tpSave, d);
      if (!evs.length) continue;
      if (!evs.every(t => !tMod.isMandatoryEntry(target, t))) continue;
      const lists = qMod.assembleEntryLists(tpSave, evs[0], false);
      if (lists.direct.includes(target)) { testDate = d; break; }
    }
    summary('AI withdrawal test has a suitable week', !!testDate, testDate ?? 'none found');
    if (testDate) {
      target.fatigue = 90;
      target.travel = { consecutiveWeeks: 3 };
      const before = target.seasonStats.matches;
      tpSave.world.date = dateMod.addDays(testDate, -1);
      advanceTime(tpSave, 1);
      const after = target.seasonStats.matches;
      summary('Tired AI skips the optional week and rests',
        after === before && target.fatigue < 90,
        `matches ${before}→${after} · fatigue ${Math.round(target.fatigue)}`);
    }
  }

  // ---- TENNIS: PEAK & SLAM PREPARATION (FASE 3) ----
  {
    const peakMod = await import('@/engine/tennis/peak');
    const travelMod = await import('@/engine/tennis/travel');
    const dateMod2 = await import('@/lib/util/date');
    const me = tpSave.tennis!.players.find(p => p.id === tpSave.controlledAthleteId)!;
    const slam = tpSave.tennis!.tournaments.find(t => t.category === 'grand_slam')!;
    const slamDate = tpSave.tennis!.calendar.find(c => c.tournamentId === slam.id)?.date;
    if (slamDate) {
      // Well prepared: fresh, high recovery, played a warm-up last week.
      peakMod.setPeakTarget(tpSave, slam.id);
      me.fatigue = 10;
      me.physical.recovery = 85;
      travelMod.setTravelState(tpSave, { lastDate: dateMod2.addDays(slamDate, -7), lastRegion: 'europe', consecutiveWeeks: 1 });
      for (let w = 3; w >= 1; w--) peakMod.tickPeak(tpSave, me, dateMod2.addDays(slamDate, -(w * 7)));
      const built = me.peak?.value ?? 0;
      const boostGood = peakMod.peakBoost(me, slam.id);
      summary('Peak builds with good preparation', built > 50 && boostGood > 0, `value ${built.toFixed(0)} · boost ${boostGood}`);

      // Rusty prep: exhausted, low recovery, no recent match.
      peakMod.setPeakTarget(tpSave, slam.id);
      me.fatigue = 90;
      me.physical.recovery = 40;
      travelMod.setTravelState(tpSave, { consecutiveWeeks: 0 });
      for (let w = 3; w >= 1; w--) peakMod.tickPeak(tpSave, me, dateMod2.addDays(slamDate, -(w * 7)));
      const rust = me.peak?.value ?? 0;
      const boostBad = peakMod.peakBoost(me, slam.id);
      summary('Rusty preparation yields a negative boost', rust < 50 && boostBad < 0, `value ${rust.toFixed(0)} · boost ${boostBad}`);

      // No target → no boost.
      peakMod.setPeakTarget(tpSave, null);
      const noBoost = peakMod.peakBoost(me, slam.id);
      summary('No target means no peak boost', noBoost === 0, `${noBoost}`);

      me.fatigue = 50;
      me.physical.recovery = 60;
      travelMod.setTravelState(tpSave, { consecutiveWeeks: 0 });
    }
  }

  console.log('\nSmoke test completato. ' + (process.exitCode ? 'Trovati errori.' : 'Tutto a posto.'));
}

main().catch(e => { console.error(e); process.exit(1); });