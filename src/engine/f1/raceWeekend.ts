/**
 * Interactive F1 race weekend: Qualifying → strategy → progressive live race.
 */
import type { Save, F1RaceResult, F1QualiResult, F1RaceStrategy, Weather, F1Driver, F1SprintResult, F1Circuit } from '@/types';
import { Rng } from '@/lib/util/rng';
import { rollWeather, simulateQualifying, estimateQualiLap } from '@/engine/f1/qualifying';
import {
  type F1CarSetup, idealSetup, setupDeltaSeconds, getPersistedSetup, persistSetup,
  defaultSetup, aiSetup, userTeamId,
} from '@/engine/f1/setup';
import {
  simulateRace, applyRaceResult, stampRaceResult,
  createLiveRaceSession, stepLiveRace, type LiveRaceSession,
  simulateSprint, applySprintResult,
} from '@/engine/f1/race';
import { emitNews, newsTemplates } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { clamp } from '@/lib/util/math';
import { nextRaceDate } from '@/engine/f1/calendar';
import { officialGpName } from '@/engine/f1/gpNames';
import {
  applyGridPenalties, applyPuToField, aiPrepareComponents, tickPuAfterRace,
} from '@/engine/f1/powerUnit';
import { applyTeamOrderAftermath, ensureAiOrders, getTeamOrder, orderLabel, packTeamOrders } from '@/engine/f1/teamOrders';

export interface F1PracticeRow {
  driverId: string;
  bestLap: number;
  laps: number;
}

export interface RaceWeekendState {
  phase: 'pre' | 'practice_done' | 'quali_done' | 'sprint_done' | 'racing' | 'race_done';
  round: number;
  circuitId: string;
  date: string;
  weather: Weather;
  quali: F1QualiResult[];
  race?: F1RaceResult;
  sprint?: F1SprintResult;
  isSprintWeekend?: boolean;
  practice?: F1PracticeRow[];
  setup?: F1CarSetup;
  recommendedSetup?: F1CarSetup;
  practiceWeather?: Weather;
  aiSetups?: Record<string, F1CarSetup>;
  /** Progressive lap session while phase === 'racing' */
  liveRace?: LiveRaceSession;
  commentary: string[];
  myGrid?: number;
  myFinish?: number;
  /** True once the player has explicitly confirmed setup for this weekend (parco chiuso). */
  setupConfirmed?: boolean;
}

const FLAG = 'f1_weekend_json';

export function getRaceWeekend(save: Save): RaceWeekendState | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function isWeekendActive(save: Save): boolean {
  return getRaceWeekend(save) !== null;
}

export function isWeekendLocked(save: Save): boolean {
  return isWeekendActive(save);
}

export function isRacingLocked(save: Save): boolean {
  const w = getRaceWeekend(save);
  return !!w && w.phase === 'racing';
}

function managedDriverIds(save: Save): string[] {
  if (!save.f1) return [];
  if (save.mode === 'f1_team_principal' && save.teamId) {
    return save.f1.teams.find(t => t.id === save.teamId)?.drivers.map(d => d.id) ?? [];
  }
  if (save.controlledAthleteId) return [save.controlledAthleteId];
  return [];
}

export function hasRaceStrategy(save: Save): boolean {
  const ids = managedDriverIds(save);
  if (ids.length === 0) return false;
  return ids.every(id => {
    const raw = save.flags[`strategy_${id}`] ?? save.flags.strategy;
    if (typeof raw !== 'string') return false;
    try {
      const o = JSON.parse(raw) as Partial<F1RaceStrategy>;
      return !!o.plan && !!o.startingTyre;
    } catch {
      return false;
    }
  });
}

export function setRaceWeekend(save: Save, s: RaceWeekendState | null): void {
  if (!s) {
    delete save.flags[FLAG];
    return;
  }
  // Bound JSON size for autoplay (lapTape + commentary grow every tick)
  if (s.liveRace) {
    const keepFrom = Math.max(0, s.liveRace.currentLap - 3);
    if (s.liveRace.lapTape.length > 80) {
      s.liveRace.lapTape = s.liveRace.lapTape.filter(l => l.lap >= keepFrom);
    }
    if (s.liveRace.events.length > 80) {
      s.liveRace.events = s.liveRace.events.slice(-80);
    }
  }
  if (s.commentary.length > 60) s.commentary = s.commentary.slice(-60);
  save.flags[FLAG] = JSON.stringify(s);
}

export function findNextRace(save: Save): { round: number; circuitId: string; date: string; sprint: boolean } | null {
  if (!save.f1) return null;
  const date = nextRaceDate(save);
  if (!date) return null;
  const row = save.f1.calendar.find(c => c.date === date);
  if (!row) return null;
  return { round: row.round, circuitId: row.circuitId, date: row.date, sprint: !!row.sprint };
}

function resolveTeamSetup(save: Save, live: RaceWeekendState, teamId: string, circuit: F1Circuit): F1CarSetup {
  const mine = userTeamId(save);
  if (teamId === mine) return live.setup ?? getPersistedSetup(save) ?? defaultSetup();
  const cached = live.aiSetups?.[teamId];
  if (cached) return cached;
  const rng = new Rng(`${save.id}:setup:${live.round}:${teamId}`);
  const picked = aiSetup(circuit, rng, save.settings.cfg.aiSkill);
  live.aiSetups = { ...(live.aiSetups ?? {}), [teamId]: picked };
  return picked;
}

function attachCars(save: Save, live?: RaceWeekendState | null): void {
  if (!save.f1) return;
  const w = live ?? getRaceWeekend(save);
  const circuit = w ? save.f1.circuits.find(c => c.id === w.circuitId) : undefined;
  const weather = w?.weather;
  for (const t of save.f1.teams) {
    let aero = t.car.aero;
    let chassis = t.car.chassis;
    if (w && circuit) {
      const setup = resolveTeamSetup(save, w, t.id, circuit);
      const delta = setupDeltaSeconds(setup, circuit, weather);
      aero = clamp(t.car.aero - delta * 18, 25, 99);
      chassis = clamp(t.car.chassis - (setup.balance === 'oversteer' ? 2 : 0), 25, 99);
    }
    for (const d of t.drivers) d.carSpec = { ...t.car, aero, chassis };
  }
  applyPuToField(save);
}

function loadStrategies(save: Save, drivers: F1Driver[]): Map<string, F1RaceStrategy> {
  const map = new Map<string, F1RaceStrategy>();
  for (const d of drivers) {
    const raw = save.flags[`strategy_${d.id}`] ?? save.flags.strategy;
    let strat: F1RaceStrategy = {
      plan: 'one_stop', startingTyre: 'medium', pitWindow: [10, 30],
      aggressiveness: 50, fuelMode: 50, ersMode: 50, risk: 40,
    };
    if (typeof raw === 'string') {
      try { strat = { ...strat, ...JSON.parse(raw) }; } catch { /* ignore */ }
    }
    map.set(d.id, strat);
  }
  return map;
}

export function startRaceWeekend(save: Save): RaceWeekendState | null {
  if (!save.f1) return null;
  const next = findNextRace(save);
  if (!next) return null;
  const circuit = save.f1.circuits.find(c => c.id === next.circuitId);
  if (!circuit) return null;
  if (save.world.date < next.date) save.world.date = next.date;

  const state: RaceWeekendState = {
    phase: 'pre',
    round: next.round,
    circuitId: next.circuitId,
    date: next.date,
    weather: 'dry',
    quali: [],
    isSprintWeekend: !!next.sprint,
    setup: getPersistedSetup(save) ?? defaultSetup(),
    recommendedSetup: idealSetup(circuit),
    setupConfirmed: false,
    commentary: [
      next.sprint
        ? `Weekend Sprint a ${circuit.name}. Prove, qualifiche, Sprint, poi il GP.`
        : `Weekend del ${circuit.name}. Le scuderie scendono in pista per le prove.`,
    ],
  };
  const userTeamId = save.teamId
    ?? save.f1.teams.find(t => t.drivers.some(d => d.id === save.controlledAthleteId))?.id;
  if (userTeamId) {
    const ord = getTeamOrder(save, userTeamId);
    if (ord.policy !== 'free') {
      state.commentary.push(`Ordine di scuderia: ${orderLabel(ord)}.`);
    }
  };
  setRaceWeekend(save, state);
  return state;
}

export function setWeekendSetup(save: Save, setup: F1CarSetup): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || (live.phase !== 'pre' && live.phase !== 'practice_done')) return null;
  live.setup = setup;
  live.setupConfirmed = true;
  persistSetup(save, setup);
  live.commentary.push(`Setup confermato: carico ${setup.downforce}, bilanciamento ${setup.balance}.`);
  setRaceWeekend(save, live);
  return live;
}

export function confirmWeekendSetup(save: Save): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || live.phase !== 'pre') return null;
  if (!live.setup) live.setup = getPersistedSetup(save) ?? defaultSetup();
  live.setupConfirmed = true;
  live.commentary.push(`Setup confermato per le prove.`);
  setRaceWeekend(save, live);
  return live;
}

export function runPractice(save: Save, rng: Rng): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || live.phase !== 'pre' || !save.f1) return null;
  if (!live.setupConfirmed) return null;
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId);
  if (!circuit) return null;
  const wx = rollWeather(rng, circuit);
  live.practiceWeather = wx;
  live.weather = wx;
  live.recommendedSetup = idealSetup(circuit);
  if (!live.setup) live.setup = getPersistedSetup(save) ?? defaultSetup();
  attachCars(save, live);
  const drivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
  const sheet = drivers.map(d => {
    const laps = rng.int(8, 14);
    let best = Infinity;
    for (let i = 0; i < laps; i++) {
      const t = estimateQualiLap(d, circuit, wx, rng) + rng.float(0.15, 0.85);
      if (t < best) best = t;
    }
    d.fatigue = clamp(d.fatigue + rng.int(2, 6), 0, 100);
    return { driverId: d.id, bestLap: best, laps };
  }).sort((a, b) => a.bestLap - b.bestLap);
  live.practice = sheet;
  const mineTeam = userTeamId(save);
  if (mineTeam) {
    const mine = save.f1.teams.find(t => t.id === mineTeam)?.drivers ?? [];
    for (const d of mine) {
      const rank = sheet.findIndex(r => r.driverId === d.id);
      if (rank >= 0 && rank < 8) {
        d.form = clamp(d.form + 0.4, -3, 3);
        d.morale = clamp(d.morale + 2, 0, 100);
      }
    }
  }
  const leader = drivers.find(d => d.id === sheet[0]?.driverId);
  live.phase = 'practice_done';
  const rec = live.recommendedSetup ?? idealSetup(circuit);
  live.commentary.push(
    `Prove libere (${wx}): ${leader && sheet[0] ? `${leader.lastName} ${sheet[0].bestLap.toFixed(3)}s` : 'sessione chiusa'}.`,
    `Pacchetto consigliato: carico ${rec.downforce}, ${rec.balance}.`,
  );
  setRaceWeekend(save, live);
  return live;
}

export function runQualifying(save: Save, rng: Rng): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || (live.phase !== 'pre' && live.phase !== 'practice_done') || !save.f1) return null;
  attachCars(save, live);
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId)!;
  const drivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
  aiPrepareComponents(save, rng, circuit);
  attachCars(save, live);
  const weather = rollWeather(rng, circuit);
  const quali = simulateQualifying(drivers, circuit, weather, rng, save.settings.cfg);
  const drops = applyGridPenalties(quali, save);
  live.weather = weather;
  live.quali = quali;
  live.phase = 'quali_done';
  const pole = quali.find(q => q.gridPos === 1);
  if (pole) {
    const d = drivers.find(x => x.id === pole.driverId);
    live.commentary.push(`Pole position: ${d ? `${d.firstName} ${d.lastName}` : pole.driverId} (${pole.bestLap.toFixed(3)}s).`);
  }
  if (drops.length) {
    const names = drops.slice(0, 4).map(drop => {
      const d = drivers.find(x => x.id === drop.driverId);
      return `${d?.lastName ?? drop.driverId} P${drop.from}→P${drop.to} (+${drop.places})`;
    });
    live.commentary.push(`Penalità in griglia: ${names.join(', ')}.`);
  }
  if (save.controlledAthleteId) {
    const mine = quali.find(q => q.driverId === save.controlledAthleteId);
    if (mine) {
      live.myGrid = mine.gridPos;
      live.commentary.push(`Il tuo pilota partirà dalla griglia P${mine.gridPos}.`);
    }
  }
  live.commentary.push(live.isSprintWeekend
    ? 'Sprint in programma prima del GP. Puoi ancora ritoccare la strategia.'
    : 'Ora puoi ritoccare la strategia prima del GP.');
  setRaceWeekend(save, live);
  return live;
}

export function runSprint(save: Save, rng: Rng): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || live.phase !== 'quali_done' || !live.isSprintWeekend || !save.f1) return null;
  attachCars(save, live);
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId)!;
  const drivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
  const strategies = loadStrategies(save, drivers);
  const sprint = simulateSprint({
    drivers, quali: live.quali, circuit, weather: live.weather, rng, strategies,
  }, save.settings.cfg);
  applySprintResult(sprint, save.f1.teams.flatMap(t => t.drivers));
  live.sprint = sprint;
  live.phase = 'sprint_done';
  const winner = sprint.finishers.find(f => f.pos === 1);
  if (winner) {
    const d = drivers.find(x => x.id === winner.driverId);
    live.commentary.push(`Sprint: vince ${d ? `${d.firstName} ${d.lastName}` : winner.driverId} (${winner.points} pt).`);
  }
  if (save.controlledAthleteId) {
    const mine = sprint.finishers.find(f => f.driverId === save.controlledAthleteId);
    if (mine) live.commentary.push(`Sprint: arrivi P${mine.pos} · ${mine.points} punti.`);
  }
  setRaceWeekend(save, live);
  return live;
}

/** Begin progressive race (formation lap → step by lap). Requires race strategy confirmed. */
export function startLiveRace(save: Save, rng: Rng): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  const ready = live && (live.phase === 'quali_done' || live.phase === 'sprint_done');
  if (!live || !ready || !save.f1) return null;
  if (!hasRaceStrategy(save)) return null;
  if (live.isSprintWeekend && live.phase === 'quali_done') {
    runSprint(save, rng);
    return startLiveRace(save, rng);
  }
  attachCars(save, live);
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId)!;
  const drivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
  const strategies = loadStrategies(save, drivers);
  ensureAiOrders(save);
  const session = createLiveRaceSession({
    drivers, quali: live.quali, circuit, weather: live.weather, rng, strategies,
    orders: packTeamOrders(save),
  }, save.settings.cfg);
  live.liveRace = session;
  live.phase = 'racing';
  live.commentary.push(...session.events.map(e => e.text));
  setRaceWeekend(save, live);
  return live;
}

/**
 * Advance live race by n laps (default 5 for UX pace).
 * On finish, commits result to save (championship + calendar).
 */
export function advanceRaceLaps(save: Save, rng: Rng, nLaps = 5): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || live.phase !== 'racing' || !live.liveRace || !save.f1) return null;
  attachCars(save, live);
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId)!;
  const drivers = save.f1.teams.flatMap(t => t.drivers).filter(d => d.injured.length === 0);
  const before = live.liveRace.events.length;
  stepLiveRace(live.liveRace, drivers, circuit, live.weather, rng, save.settings.cfg, nLaps);
  const newEvents = live.liveRace.events.slice(before);
  // Keep commentary lean: only notable events + sparse lap markers
  for (const e of newEvents) {
    if (e.kind === 'radio' && live.liveRace.currentLap % 5 !== 0) continue;
    live.commentary.push(e.text);
  }
  if (live.liveRace.currentLap % 3 === 0 || live.liveRace.finished) {
    live.commentary.push(`— Giro ${live.liveRace.currentLap}/${live.liveRace.totalLaps}`);
  }

  if (live.liveRace.finished && live.liveRace.result) {
    commitRaceResult(save, live, live.liveRace.result, drivers);
  }
  setRaceWeekend(save, live);
  return live;
}

/** Instant full race (skip progressive). Works from quali_done or mid-racing. */
export function runRace(save: Save, rng: Rng): RaceWeekendState | null {
  const live = getRaceWeekend(save);
  if (!live || !save.f1) return null;
  if (live.phase === 'quali_done' || live.phase === 'sprint_done') {
    startLiveRace(save, rng);
  }
  const cur = getRaceWeekend(save);
  if (!cur || (cur.phase !== 'racing' && cur.phase !== 'race_done')) return cur;
  if (cur.phase === 'race_done') return cur;
  // Drain remaining laps
  let guard = 0;
  while (true) {
    const w = getRaceWeekend(save);
    if (!w?.liveRace || w.liveRace.finished || guard++ > 80) break;
    const remain = w.liveRace.totalLaps - w.liveRace.currentLap;
    advanceRaceLaps(save, rng, Math.max(1, remain));
  }
  return getRaceWeekend(save);
}

function commitRaceResult(save: Save, live: RaceWeekendState, res: F1RaceResult, drivers: F1Driver[]): void {
  if (!save.f1) return;
  stampRaceResult(res, live.round, live.date);
  res.round = live.round;
  res.date = live.date;
  if (live.sprint) res.sprint = live.sprint;
  applyRaceResult(res, save.f1.teams, save.f1.teams.flatMap(t => t.drivers));
  tickPuAfterRace(save, res);
  applyTeamOrderAftermath(save, res);
  save.f1.results.unshift(res);
  if (save.f1.results.length > 200) save.f1.results.length = 200;

  live.race = res;
  live.phase = 'race_done';
  const circuit = save.f1.circuits.find(c => c.id === live.circuitId)!;
  const winner = res.finishers.find(f => f.pos === 1 && f.status === 'finished');
  if (winner) {
    const d = drivers.find(x => x.id === winner.driverId);
    if (d) {
      live.commentary.push(`Vince ${d.firstName} ${d.lastName}!`);
      emitNews(save, newsTemplates.driverWins(`${d.firstName} ${d.lastName}`, circuit.name),
        `GP #${live.round} · ${circuit.name}`, 'sport');
    }
  }
  if (save.controlledAthleteId) {
    const mine = res.finishers.find(f => f.driverId === save.controlledAthleteId);
    if (mine) {
      live.myFinish = mine.pos;
      live.commentary.push(
        mine.status === 'dnf'
          ? `Ritiro (P${mine.pos}) — ${mine.reason ?? 'DNF'}`
          : `Arrivo in P${mine.pos} · ${mine.points} punti`,
      );
      const d = drivers.find(x => x.id === save.controlledAthleteId);
      if (d) {
        if (mine.pos === 1) d.reputation = adjustReputation(d.reputation, 1.4);
        else if (mine.pos <= 3) d.reputation = adjustReputation(d.reputation, 0.5);
        else if (mine.status === 'dnf') d.reputation = adjustReputation(d.reputation, -1);
        d.fatigue = clamp(d.fatigue + 20, 0, 100);
      }
    }
  }
  if (save.world.date <= live.date) {
    const d = new Date(live.date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    save.world.date = d.toISOString().slice(0, 10);
    save.world.dayIndex++;
  }
}

export function clearRaceWeekend(save: Save): void {
  setRaceWeekend(save, null);
}

export interface F1WeekendRecap {
  circuitName: string;
  country: string;
  round: number;
  date: string;
  weather: Weather;
  laps: number;
  pole?: { name: string; code: string; time: number; color: string };
  podium: { pos: number; name: string; code: string; color: string; points: number; team: string }[];
  fastest?: { name: string; time: number };
  my?: { pos: number; name: string; grid?: number; points: number; status: string };
  dnfs: string[];
  sprintWinner?: string;
}

export function completeRaceWeekend(save: Save, rng: Rng): RaceWeekendState | null {
  let w = getRaceWeekend(save);
  if (!w) {
    startRaceWeekend(save);
    w = getRaceWeekend(save);
  }
  if (!w) return null;
  if (w.phase === 'pre') runPractice(save, rng);
  w = getRaceWeekend(save);
  if (w?.phase === 'pre' || w?.phase === 'practice_done') runQualifying(save, rng);
  w = getRaceWeekend(save);
  if (w?.phase === 'quali_done' && w.isSprintWeekend) runSprint(save, rng);
  w = getRaceWeekend(save);
  if (w && w.phase !== 'race_done') runRace(save, rng);
  return getRaceWeekend(save);
}

export function buildWeekendRecap(save: Save, w: RaceWeekendState): F1WeekendRecap | null {
  if (!save.f1) return null;
  const circuit = save.f1.circuits.find(c => c.id === w.circuitId);
  if (!circuit) return null;
  const drivers = save.f1.teams.flatMap(t => t.drivers.map(d => ({ d, team: t })));
  const code = (d: { code?: string; lastName: string }) => d.code ?? (d.lastName.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '???');
  const find = (id: string) => drivers.find(x => x.d.id === id);
  const poleQ = w.quali.find(q => q.gridPos === 1);
  const poleD = poleQ ? find(poleQ.driverId) : undefined;
  const finishers = w.race?.finishers ?? [];
  const podium = finishers.filter(f => f.pos <= 3 && f.status !== 'dnf').map(f => {
    const hit = find(f.driverId);
    return {
      pos: f.pos,
      name: hit ? `${hit.d.firstName} ${hit.d.lastName}` : '?',
      code: hit ? code(hit.d) : '???',
      color: hit?.team.color ?? '#888',
      points: f.points,
      team: hit?.team.shortName ?? '',
    };
  });
  const flId = w.race?.fastestLapDriverId;
  const flD = flId ? find(flId) : undefined;
  const flRow = flId ? finishers.find(f => f.driverId === flId) : undefined;
  const mineId = save.controlledAthleteId;
  const mine = mineId ? finishers.find(f => f.driverId === mineId) : undefined;
  const mineD = mineId ? find(mineId) : undefined;
  const sprintW = w.sprint?.finishers.find(f => f.pos === 1);
  const sprintD = sprintW ? find(sprintW.driverId) : undefined;
  return {
    circuitName: officialGpName(circuit),
    country: circuit.country,
    round: w.round,
    date: w.date,
    weather: w.weather,
    laps: circuit.laps,
    pole: poleD && poleQ ? {
      name: `${poleD.d.firstName} ${poleD.d.lastName}`,
      code: code(poleD.d),
      time: poleQ.bestLap,
      color: poleD.team.color,
    } : undefined,
    podium,
    fastest: flD && flRow?.fastestLap ? { name: `${flD.d.firstName} ${flD.d.lastName}`, time: flRow.fastestLap } : undefined,
    my: mine && mineD ? {
      pos: mine.pos,
      name: `${mineD.d.firstName} ${mineD.d.lastName}`,
      grid: w.myGrid,
      points: mine.points,
      status: mine.status,
    } : undefined,
    dnfs: finishers.filter(f => f.status === 'dnf').map(f => find(f.driverId)?.d.lastName ?? '?'),
    sprintWinner: sprintD ? `${sprintD.d.firstName} ${sprintD.d.lastName}` : undefined,
  };
}
