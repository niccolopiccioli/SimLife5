import type { Save, F1RaceResult, F1Team, F1Driver, F1RaceStrategy } from '@/types';
import { Rng } from '@/lib/util/rng';
import { addDays } from '@/lib/util/date';
import { rollWeather, simulateQualifying } from './qualifying';
import { simulateRace, applyRaceResult, stampRaceResult, simulateSprint, applySprintResult } from './race';
import { emitNews, newsTemplates } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { clamp } from '@/lib/util/math';
import {
  aiPrepareComponents, applyGridPenalties, applyPuToField, resetPuSeason, tickPuAfterRace,
} from '@/engine/f1/powerUnit';
import { applyTeamOrderAftermath, ensureAiOrders, packTeamOrders } from '@/engine/f1/teamOrders';

export interface F1DayOutcome {
  races: F1RaceResult[];
}

const TEAM_STRATEGIES = new WeakMap<F1Driver, F1RaceStrategy>();

export function setRaceStrategy(driver: F1Driver, strat: F1RaceStrategy): void {
  TEAM_STRATEGIES.set(driver, strat);
}

/** Inject the supplied car spec onto each driver for sim convenience. */
function attachCarSpecs(save: Save): void {
  if (!save.f1) return;
  for (const team of save.f1.teams) {
    for (const driver of team.drivers) {
      driver.carSpec = team.car;
    }
  }
  applyPuToField(save);
}

export function stepF1Days(save: Save, days: number, rng: Rng, userStrategyDriver?: F1Driver, userStrategy?: F1RaceStrategy): F1DayOutcome {
  const out: F1DayOutcome = { races: [] };
  if (!save.f1) return out;
  attachCarSpecs(save);

  let currentDate = save.world.date;
  const end = addDays(currentDate, days);
  let guard = 0;
  while (currentDate < end && guard < 800) {
    const race = save.f1.calendar.find(c => c.date === currentDate);
    const alreadyPlayed = !!race && save.f1.results.some(r => r.round === race.round);
    if (race && !alreadyPlayed) {
      const circuit = save.f1.circuits.find(c => c.id === race.circuitId);
      if (circuit) {
        const allDrivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
        if (userStrategyDriver && userStrategy) setRaceStrategy(userStrategyDriver, userStrategy);
        // Apply any per-driver strategies stored in save.flags
        for (const d of allDrivers) {
          const raw = save.flags[`strategy_${d.id}`];
          if (typeof raw === 'string') {
            try {
              const o = JSON.parse(raw);
              setRaceStrategy(d, {
                plan: o.plan ?? 'one_stop',
                startingTyre: o.startingTyre ?? 'medium',
                pitWindow: o.pitWindow ?? [10, 30],
                aggressiveness: Number(o.aggressiveness ?? 50),
                fuelMode: Number(o.fuelMode ?? 50),
                ersMode: Number(o.ersMode ?? 50),
                risk: Number(o.risk ?? 40),
              });
            } catch { /* ignore */ }
          }
        }
        aiPrepareComponents(save, rng, circuit);
        attachCarSpecs(save);
        const weather = rollWeather(rng, circuit);
        const quali = simulateQualifying(allDrivers, circuit, weather, rng, save.settings.cfg);
        applyGridPenalties(quali, save);
        const strategies = new Map<string, F1RaceStrategy>();
        for (const d of allDrivers) {
          strategies.set(d.id, TEAM_STRATEGIES.get(d) ?? defaultStrat(d));
        }
        ensureAiOrders(save);
        const orders = packTeamOrders(save);
        let sprint = undefined;
        if (race.sprint) {
          sprint = simulateSprint({ drivers: allDrivers, quali, circuit, weather, rng, strategies, orders }, save.settings.cfg);
          applySprintResult(sprint, save.f1.teams.flatMap(t => t.drivers));
        }
        const res = simulateRace({ drivers: allDrivers, quali, circuit, weather, rng, strategies, orders }, save.settings.cfg);
        if (sprint) res.sprint = sprint;
        stampRaceResult(res, race.round, race.date);
        applyRaceResult(res, save.f1.teams, save.f1.teams.flatMap(t => t.drivers));
        tickPuAfterRace(save, res);
        applyTeamOrderAftermath(save, res);
        // Add prepended copy to save results
        save.f1.results.unshift(res);
        if (save.f1.results.length > 200) save.f1.results.length = 200;
        out.races.push(res);

        // news for pole/winner/dnf press
        const winner = res.finishers.find(f => f.pos === 1 && f.status === 'finished');
        if (winner) {
          const d = allDrivers.find(x => x.id === winner.driverId);
          if (d) emitNews(save, newsTemplates.driverWins(`${d.firstName} ${d.lastName}`, circuit.name), `${d.firstName} ${d.lastName} vince il ${circuit.name} (Giro ${race.round}).`, 'sport');
        }
        // if the user's driver retired, mention
        if (save.controlledAthleteId) {
          const mine = res.finishers.find(f => f.driverId === save.controlledAthleteId);
          if (mine?.status === 'dnf') {
            const d = allDrivers.find(x => x.id === save.controlledAthleteId);
            if (d) emitNews(save, newsTemplates.driverDnf(`${d.firstName} ${d.lastName}`, circuit.name), mine.reason ?? 'ritiro', 'injury');
          }
        }
        // updates for reputation
        for (const f of res.finishers) {
          const d = allDrivers.find(x => x.id === f.driverId);
          if (!d) continue;
          if (f.pos === 1) d.reputation = adjustReputation(d.reputation, 1.4);
          else if (f.pos <= 3) d.reputation = adjustReputation(d.reputation, 0.5);
          else if (f.status === 'dnf') d.reputation = adjustReputation(d.reputation, -1);
          d.fatigue = clamp(d.fatigue + 20, 0, 100);
          d.form = clamp(d.form + (f.pos === 1 ? 2 : f.pos <= 5 ? 1 : f.status === 'dnf' ? -2 : 0), -3, 3);
        }
        // championship leader change handled via ranking UI; team budget update for prize money
        for (const team of save.f1.teams) {
          for (const dr of team.drivers) {
            tickInjuryTick(dr, 1);
          }
          // prize money / sponsor bonuses applied via finance engine elsewhere
        }
      }
    }
    // rest days
    for (const t of save.f1.teams) for (const d of t.drivers) d.fatigue = Math.max(0, d.fatigue - 4);
    currentDate = addDays(currentDate, 1);
    save.world.date = currentDate;
    save.world.dayIndex++;
    guard++;
    if (save.decisions.length > 0) break;
  }
  return out;
}

function tickInjuryTick(d: F1Driver, days: number): void {
  if (!d.injured.length) return;
  d.injured = d.injured.map(i => ({ ...i, elapsedDays: i.elapsedDays + days, recovered: i.elapsedDays + days >= i.expectedDays })).filter(i => i.elapsedDays < i.expectedDays + 7);
}

function defaultStrat(d: F1Driver): F1RaceStrategy {
  const tyre = d.skills.tyreMgmt;
  const plan: F1RaceStrategy['plan'] =
    d.skills.overtaking > 82 ? 'aggressive'
      : tyre > 86 ? 'conservative'
        : d.skills.pureSpeed > 84 ? 'two_stop'
          : 'one_stop';
  return {
    plan,
    startingTyre: plan === 'aggressive' ? 'soft' : plan === 'conservative' ? 'hard' : 'medium',
    pitWindow: plan === 'two_stop' || plan === 'aggressive' ? [8, 22] : [12, 32],
    aggressiveness: clamp(40 + Math.round((d.skills.overtaking - 70) * 0.8), 25, 90),
    fuelMode: clamp(45 + Math.round((d.skills.pureSpeed - 72) * 0.6), 30, 85),
    ersMode: clamp(45 + Math.round((d.skills.race - 72) * 0.5), 30, 85),
    risk: clamp(30 + Math.round((d.skills.overtaking - d.skills.consistency) * 0.7), 15, 85),
  };
}

export function championshipDriverStandings(save: Save): { driver: F1Driver; points: number; wins: number }[] {
  if (!save.f1) return [];
  const all = save.f1.teams.flatMap(t => t.drivers);
  return all
    .map(d => ({ driver: d, points: d.seasonStats.points, wins: d.seasonStats.wins }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins);
}

export function championshipConstructorStandings(save: Save): { team: F1Team; points: number; wins: number }[] {
  if (!save.f1) return [];
  return save.f1.teams
    .map(t => ({ team: t, points: t.drivers.reduce((s, d) => s + d.seasonStats.points, 0), wins: t.drivers.reduce((s, d) => s + d.seasonStats.wins, 0) }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins);
}

/** Next GP date in the calendar after the current date. */
export function nextRaceDate(save: Save, after?: string): string | null {
  if (!save.f1) return null;
  const from = after ?? save.world.date;
  const doneRounds = new Set((save.f1.results ?? []).map(r => r.round));
  return save.f1.calendar.filter(c => c.date >= from && !doneRounds.has(c.round)).slice().sort((a, b) => (a.date < b.date ? -1 : 1))[0]?.date ?? null;
}

export function isF1SeasonEnd(save: Save): boolean {
  if (!save.f1) return false;
  const last = save.f1.calendar.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last != null && save.world.date > last.date;
}

export function endF1Season(save: Save, rng: Rng): void {
  if (!save.f1) return;
  attachCarSpecs(save);
  // reset stats; advance to next year
  const standings = championshipDriverStandings(save).filter(s => s.driver);
  if (standings.length) {
    const champ = standings[0].driver;
    emitNews(save, newsTemplates.wonTitle(`${champ.firstName} ${champ.lastName}`), `${champ.firstName} ${champ.lastName} è campione del mondo stagione ${save.world.season}!`, 'sport');
    champ.reputation = adjustReputation(champ.reputation, 8);
  }
  for (const t of save.f1.teams) for (const d of t.drivers) {
    d.history.push({ season: save.world.season, teamId: t.id, points: d.seasonStats.points, wins: d.seasonStats.wins });
    d.seasonStats = { races: 0, wins: 0, podiums: 0, poles: 0, points: 0, dnfs: 0, fastestLaps: 0, avgPosition: 0, bestFinish: 0 };
  }
  save.world.season++;
  save.world.year++;
  const newStart = `${save.world.year}-03-05`;
  save.world.date = newStart;
  save.f1.calendar = save.f1.circuits.slice(0, 22).map((c, i) => {
    const d = new Date(newStart + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + i * 14);
    return { round: i + 1, circuitId: c.id, date: d.toISOString().slice(0, 10), sprint: i % 6 === 2 };
  });
  save.f1.results = [];
  resetPuSeason(save);
  void rng;
}