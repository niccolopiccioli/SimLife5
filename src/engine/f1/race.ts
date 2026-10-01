/**
 * Lap-by-lap F1 race simulation with progressive session support.
 * Models cumulative time, positions, pits, tyre wear, weather, DNF.
 */
import type {
  F1Driver, F1QualiResult, F1RaceResult, F1RaceStrategy, F1Circuit, F1LapResult,
  F1Team, TyreCompound, Weather, DifficultyConfig, F1SprintResult,
} from '@/types';
import { Rng } from '@/lib/util/rng';
import { round } from '@/lib/util/math';
import { circuitPace } from '@/engine/f1/pace';
import { pickFailedPart, failedPartReason } from '@/engine/f1/powerUnit';
import { applyTeamOrdersOnLap, type OrderPack } from '@/engine/f1/teamOrders';

const POINTS_TOP10 = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

interface RaceContext {
  drivers: F1Driver[];
  quali: F1QualiResult[];
  circuit: F1Circuit;
  weather: Weather;
  rng: Rng;
  strategies: Map<string, F1RaceStrategy>;
  /** Override session length (sprint). Defaults to circuit.laps. */
  laps?: number;
  orders?: OrderPack;
}

interface DriverRaceState {
  driver: F1Driver;
  gridPos: number;
  position: number;
  lap: number;
  cumulativeTime: number;
  tyre: TyreCompound;
  nextPit: number[];
  stintLap: number;
  pitstops: number;
  crashed: boolean;
  finished: boolean;
  retiredReason?: string;
  lastLapTime: number;
  fastestLap: number;
  settings: F1RaceStrategy;
  pitThisLap: boolean;
  basePaceFrac: number;
}

/** Serializable progressive race session (stored in weekend flags). */
export interface LiveRaceSession {
  circuitId: string;
  weather: Weather;
  totalLaps: number;
  currentLap: number;
  lapTape: F1LapResult[];
  order: string[];
  board: LiveRaceBoardRow[];
  events: LiveRaceEvent[];
  finished: boolean;
  result?: F1RaceResult;
  /** Safety car / virtual SC state for live drama. */
  flag: 'green' | 'yellow' | 'sc' | 'vsc';
  scLapsLeft: number;
  scDeployments: number;
  /** Last lap overtakes for UI flash animations. */
  lastOvertakes: { attackerId: string; victimId: string; fromPos: number; toPos: number }[];
  /** Contact pairs already resolved this race (id|id). */
  contactPairs?: string[];
  _state: SerializedDriverState[];
  _quali: F1QualiResult[];
  _seedNote?: string;
  orders?: OrderPack;
}

export interface LiveRaceBoardRow {
  driverId: string;
  pos: number;
  grid: number;
  gap: number;
  interval: number;
  tyre: TyreCompound;
  tyreAge: number;
  lastLap: number;
  pitstops: number;
  status: 'racing' | 'dnf' | 'finished';
  reason?: string;
  /** Positions gained this lap (positive = overtake). */
  posDelta?: number;
}

export type LiveRaceEventKind =
  | 'start' | 'pit' | 'dnf' | 'overtake' | 'fastest' | 'finish' | 'radio'
  | 'sc_deploy' | 'sc_in' | 'vsc' | 'yellow' | 'green' | 'battle' | 'issue';

export interface LiveRaceEvent {
  lap: number;
  kind: LiveRaceEventKind;
  driverId?: string;
  victimId?: string;
  fromPos?: number;
  toPos?: number;
  text: string;
}

interface SerializedDriverState {
  driverId: string;
  gridPos: number;
  position: number;
  lap: number;
  cumulativeTime: number;
  tyre: TyreCompound;
  nextPit: number[];
  stintLap: number;
  pitstops: number;
  crashed: boolean;
  finished: boolean;
  retiredReason?: string;
  lastLapTime: number;
  fastestLap: number;
  settings: F1RaceStrategy;
  pitThisLap: boolean;
}

/**
 * Full race in one shot (season AI / smoke). Builds complete F1RaceResult.
 */
export function simulateRace(ctx: RaceContext, cfg: DifficultyConfig): F1RaceResult {
  const session = createLiveRaceSession(ctx, cfg);
  const cap = session.totalLaps;
  while (!session.finished) {
    stepLiveRace(session, ctx.drivers, ctx.circuit, ctx.weather, ctx.rng, cfg, cap);
  }
  return session.result!;
}

/** Create a progressive race at lap 0 (formation). */
export function createLiveRaceSession(ctx: RaceContext, _cfg: DifficultyConfig): LiveRaceSession {
  const { drivers, quali, circuit, weather, strategies } = ctx;
  const state = drivers
    .filter(d => d.injured.length === 0)
    .map(d => {
      const grid = quali.find(q => q.driverId === d.id) ?? { gridPos: 20, bestLap: 0, q1: 0, q2: 0, q3: 0, driverId: d.id };
      const strat = strategies.get(d.id) ?? defaultStrategy();
      return {
        driver: d,
        gridPos: grid.gridPos,
        position: grid.gridPos,
        lap: 0,
        cumulativeTime: 0,
        tyre: strat.startingTyre,
        nextPit: pitTarget(strat, circuit),
        stintLap: 0,
        pitstops: 0,
        crashed: false,
        finished: false,
        retiredReason: undefined as string | undefined,
        lastLapTime: 0,
        fastestLap: Infinity,
        settings: strat,
        pitThisLap: false,
        basePaceFrac: driverBasePace(d, circuit),
      } satisfies DriverRaceState;
    });
  recomputePositions(state);
  const board = toBoard(state, undefined);
  return {
    circuitId: circuit.id,
    weather,
    totalLaps: ctx.laps ?? circuit.laps,
    currentLap: 0,
    lapTape: [],
    order: board.map(b => b.driverId),
    board,
    events: [
      { lap: 0, kind: 'start', text: `🚦 Luci spente! ${circuit.laps} giri — ${circuit.gpName ?? circuit.name}.` },
      { lap: 0, kind: 'green', text: `🟢 Bandiera verde — gara libera.` },
    ],
    finished: false,
    flag: 'green',
    scLapsLeft: 0,
    scDeployments: 0,
    lastOvertakes: [],
    _state: serializeState(state),
    _quali: quali,
    orders: ctx.orders,
  };
}

/**
 * Advance `nLaps` (default 1). Mutates session. When race completes, sets session.result
 * (caller must applyRaceResult / stamp).
 */
export function stepLiveRace(
  session: LiveRaceSession,
  drivers: F1Driver[],
  circuit: F1Circuit,
  weather: Weather,
  rng: Rng,
  cfg: DifficultyConfig,
  nLaps = 1,
): LiveRaceSession {
  if (session.finished) return session;
  // Migrate old saves missing SC fields
  if (!session.flag) session.flag = 'green';
  if (session.scLapsLeft == null) session.scLapsLeft = 0;
  if (session.scDeployments == null) session.scDeployments = 0;
  session.lastOvertakes = [];

  const state = hydrateState(session._state, drivers);
  const pitsLoss = 18 + circuit.overtaking / 6;
  const cap = session.totalLaps || circuit.laps;
  const target = Math.min(session.currentLap + Math.max(1, nLaps), cap);
  let prevOrder = session.order.slice();
  let prevPos = new Map(state.map(s => [s.driver.id, s.position]));

  for (let lap = session.currentLap + 1; lap <= target; lap++) {
    prevPos = new Map(state.map(s => [s.driver.id, s.position]));
    const underSC = session.flag === 'sc' || session.flag === 'vsc';
    const scMul = session.flag === 'sc' ? 1.35 : session.flag === 'vsc' ? 1.18 : 1;
    let crashThisLap = false;
    let crashDriverId: string | undefined;

    for (const s of state) {
      s.pitThisLap = false;
      if (s.finished || s.crashed) continue;

      const car = s.driver.carSpec!;
      // Fewer DNF under SC; crashes can trigger SC
      const dnfScale = underSC ? 0.25 : 1;
      const style = s.driver.drivingStyle ?? 'balanced';
      const styleCrash = style === 'aggressive' ? 1.35 : style === 'tyre_saver' ? 0.85 : 1;
      const mechDnfPerLap = (1 - car.reliability / 110) * 0.00045 * cfg.injuryFrequency * dnfScale;
      const crashDnfPerLap =
        ((100 - s.driver.skills.consistency) / 28000) *
        (circuit.overtaking < 40 ? 1.25 : 0.75) *
        (weather === 'heavy_rain' ? 2.1 : weather === 'wet' ? 1.35 : 1) *
        (s.settings.risk / 70) *
        cfg.injuryFrequency *
        styleCrash *
        dnfScale;

      if (rng.bool(mechDnfPerLap)) {
        s.crashed = true;
        const part = pickFailedPart(rng);
        s.retiredReason = failedPartReason(part);
        s.lap = lap;
        session.events.push({
          lap, kind: 'dnf', driverId: s.driver.id,
          text: `💥 G${lap} — ${s.driver.lastName} si ritira: ${s.retiredReason}.`,
        });
        // Rare yellow for debris
        if (!underSC && rng.bool(0.35) && session.scDeployments < 3) {
          session.flag = 'vsc';
          session.scLapsLeft = rng.int(1, 2);
          session.events.push({ lap, kind: 'vsc', text: `🟡 G${lap} — VSC: detriti in pista.` });
        }
        continue;
      }
      if (rng.bool(crashDnfPerLap)) {
        s.crashed = true;
        s.retiredReason = 'Incidente';
        s.lap = lap;
        crashThisLap = true;
        crashDriverId = s.driver.id;
        session.events.push({
          lap, kind: 'dnf', driverId: s.driver.id,
          text: `🚨 G${lap} — Incidente: ${s.driver.lastName} fuori gara!`,
        });
        continue;
      }

      const skillBonus =
        s.driver.skills.race * 0.18 +
        s.driver.skills.pureSpeed * 0.10 +
        s.driver.skills.tyreMgmt * 0.12 +
        s.driver.skills.concentration * 0.10 +
        s.driver.skills.pressureHandling * 0.05 +
        car.aero * 0.20 +
        car.engine * 0.16 +
        car.chassis * 0.16 +
        car.tyre * 0.14 -
        car.weight * 0.08 -
        s.driver.fatigue / 25;
      const baseLap = circuitPace(circuit).race + (52 - skillBonus) * 0.032;
      const weatherMul = weather === 'wet' ? 1.06 : weather === 'heavy_rain' ? 1.16 : weather === 'light_rain' ? 1.03 : 1.0;
      const aggressionRiskPenalty = (s.settings.aggressiveness - 50) / 200;
      const degradation = tyreDegradation(s.tyre, s.stintLap, circuit, weather);
      const stylePace = style === 'aggressive' ? -0.045 : style === 'tyre_saver' ? 0.035 : 0;
      const styleWear = style === 'aggressive' ? s.stintLap * 0.012 : style === 'tyre_saver' ? -degradation * 0.18 : 0;
      const wetSuit = tyreSuitability(s.tyre, weather);
      const mid = Math.round((s.nextPit[0] + s.nextPit[1]) / 2 - s.nextPit[0]);
      // Free pit under SC (more likely)
      const scPitBoost = underSC && s.pitstops < pitStopCount(s.settings) && s.stintLap > 8 && rng.bool(0.18);
      const doPit = scPitBoost
        || ((lap >= s.nextPit[0] && lap <= s.nextPit[1]) && s.stintLap >= mid && s.pitstops < pitStopCount(s.settings));

      const fuelPush = (s.settings.fuelMode - 50) / 100;
      const ersPush = (s.settings.ersMode - 50) / 100;
      const fuelErsDelta = -(fuelPush * 0.22 + ersPush * 0.16);
      const fuelErsWear = Math.max(0, fuelPush) * 0.06 + Math.max(0, ersPush) * 0.04;
      let lapTime = (baseLap + degradation + styleWear + wetSuit + aggressionRiskPenalty + stylePace + fuelErsDelta + fuelErsWear + rng.normal(0, underSC ? 0.05 : 0.16)) * weatherMul * scMul;
      if (ersPush > 0.35 && rng.bool(0.004)) {
        lapTime += 0.35;
        session.events.push({
          lap, kind: 'issue', driverId: s.driver.id,
          text: `⚠ G${lap} — ${s.driver.lastName} gestisce l'ERS dopo un deploy aggressivo`,
        });
      }

      // Under full SC: pack field toward leader (bunching)
      if (session.flag === 'sc') {
        const leader = state.find(x => x.position === 1 && !x.crashed);
        if (leader && s !== leader) {
          const gap = s.cumulativeTime - leader.cumulativeTime;
          // Pull back toward ~1.2s intervals
          const targetGap = s.position * 1.15;
          if (gap > targetGap) {
            lapTime -= Math.min(gap - targetGap, 4.5);
          }
        }
      }

      if (doPit) {
        s.tyre = nextTyreCompound(s.tyre, s.settings, weather);
        s.stintLap = 0;
        s.pitstops++;
        s.pitThisLap = true;
        lapTime += underSC ? pitsLoss * 0.85 : pitsLoss;
        if (s.settings.plan === 'two_stop' || s.settings.plan === 'three_stop') {
          const remain = circuit.laps - lap;
          s.nextPit = [lap + Math.floor(remain * 0.4), lap + Math.floor(remain * 0.55)];
        } else {
          s.nextPit = [circuit.laps + 1, circuit.laps + 1];
        }
        session.events.push({
          lap, kind: 'pit', driverId: s.driver.id,
          text: underSC
            ? `🔧 G${lap} — Pit sotto SC: ${s.driver.lastName} → ${s.tyre}`
            : `🔧 G${lap} — Pit stop ${s.driver.lastName} → ${s.tyre}`,
        });
      }

      s.lap = lap;
      s.lastLapTime = round(Math.max(40, lapTime), 3);
      s.cumulativeTime += s.lastLapTime;
      s.stintLap++;
      if (!underSC && s.lastLapTime < s.fastestLap) {
        const prevFast = Math.min(...state.filter(x => !x.crashed).map(x => x.fastestLap));
        s.fastestLap = s.lastLapTime;
        if (s.lastLapTime < prevFast - 0.001) {
          session.events.push({
            lap, kind: 'fastest', driverId: s.driver.id,
            text: `⚡ G${lap} — Giro veloce: ${s.driver.lastName} ${s.lastLapTime.toFixed(3)}s`,
          });
        }
      }
    }

    // Deploy Safety Car after crash (high chance)
    if (crashThisLap && session.flag === 'green' && session.scDeployments < 3 && lap < circuit.laps - 2) {
      const fullSC = rng.bool(0.72);
      session.flag = fullSC ? 'sc' : 'vsc';
      session.scLapsLeft = fullSC ? rng.int(2, 4) : rng.int(1, 2);
      session.scDeployments++;
      const d = crashDriverId ? drivers.find(x => x.id === crashDriverId) : undefined;
      session.events.push({
        lap,
        kind: fullSC ? 'sc_deploy' : 'vsc',
        driverId: crashDriverId,
        text: fullSC
          ? `🚨 SAFETY CAR — G${lap}${d ? ` dopo l'incidente di ${d.lastName}` : ''}! Gruppo compatto, niente sorpassi.`
          : `🟡 VSC — G${lap}: delta obbligatorio, ritmo ridotto.`,
      });
    }

    // Count down SC / VSC
    if (session.flag === 'sc' || session.flag === 'vsc') {
      session.scLapsLeft--;
      if (session.scLapsLeft <= 0) {
        session.flag = 'green';
        session.events.push({
          lap, kind: 'sc_in',
          text: `🟢 G${lap} — Safety Car in · bandiera verde! Gara libera.`,
        });
      }
    }

    recomputePositions(state);

    if (session.orders && session.flag === 'green') {
      const orderEvents = applyTeamOrdersOnLap(state, session.orders, lap, cap, rng);
      if (orderEvents.length) {
        recomputePositions(state);
        for (const ev of orderEvents) {
          session.events.push({
            lap, kind: 'radio', driverId: ev.driverId, victimId: ev.victimId, text: ev.text,
          });
        }
      }
    }

    // Wheel-to-wheel contact: tiny interval + risk → incidente
    if (session.flag === 'green') {
      const boardNow = toBoard(state, prevPos);
      let contactUsed = false;
      for (let i = 1; i < boardNow.length && !contactUsed; i++) {
        const behind = boardNow[i];
        const ahead = boardNow[i - 1];
        if (behind.status !== 'racing' || ahead.status !== 'racing') continue;
        if (behind.interval <= 0 || behind.interval > 0.09) continue;
        const A = state.find(s => s.driver.id === behind.driverId);
        const B = state.find(s => s.driver.id === ahead.driverId);
        if (!A || !B) continue;
        const risk =
          ((A.settings.risk + B.settings.risk) / 180) *
          ((200 - A.driver.skills.consistency - B.driver.skills.consistency) / 180) *
          (A.driver.drivingStyle === 'aggressive' || B.driver.drivingStyle === 'aggressive' ? 1.2 : 1) *
          (circuit.overtaking < 35 ? 1.2 : 1);
        if (!rng.bool(Math.min(0.022, 0.006 * risk))) continue;
        const worse = A.driver.skills.consistency <= B.driver.skills.consistency ? A : B;
        worse.crashed = true;
        worse.retiredReason = 'Contatto';
        worse.lap = lap;
        crashThisLap = true;
        crashDriverId = worse.driver.id;
        contactUsed = true;
        session.events.push({
          lap, kind: 'dnf', driverId: worse.driver.id, victimId: worse === A ? B.driver.id : A.driver.id,
          text: `💥 G${lap} — Contatto: ${worse.driver.lastName} fuori dopo il duello con ${(worse === A ? B : A).driver.lastName}!`,
        });
      }
      if (contactUsed) recomputePositions(state);
    }

    // Overtakes (blocked under full SC)
    const newOrder = state.slice().sort((a, b) => a.position - b.position).map(s => s.driver.id);
    const lapOvertakes: LiveRaceSession['lastOvertakes'] = [];
    if (prevOrder.length && lap > 1 && session.flag !== 'sc') {
      for (let i = 0; i < newOrder.length; i++) {
        const id = newOrder[i];
        const prevIdx = prevOrder.indexOf(id);
        if (prevIdx > i && prevIdx >= 0) {
          const attacker = state.find(s => s.driver.id === id);
          const victimId = prevOrder[i]; // who was ahead in this slot
          const victim = state.find(s => s.driver.id === victimId);
          if (attacker && !attacker.crashed && victim && !victim.crashed) {
            const fromPos = prevIdx + 1;
            const toPos = i + 1;
            if (fromPos - toPos >= 1) {
              lapOvertakes.push({ attackerId: id, victimId, fromPos, toPos });
              session.events.push({
                lap,
                kind: 'overtake',
                driverId: id,
                victimId,
                fromPos,
                toPos,
                text: toPos === 1
                  ? `🔥 G${lap} — SORPASSO PER LA LEADERSHIP! ${attacker.driver.lastName} passa ${victim.driver.lastName}`
                  : `🏎️ G${lap} — ${attacker.driver.lastName} sorpassa ${victim.driver.lastName} (P${fromPos}→P${toPos})`,
              });
            }
          }
        }
      }
      // Cap event spam: keep max 3 overtake events per lap in feed
      // (lapOvertakes keeps all for UI)
      if (lapOvertakes.length > 3) {
        // already pushed many — fine for drama
      }
      // Close battles (interval < 0.8s) without position change
      if (rng.bool(0.25) && session.flag === 'green') {
        const boardTmp = toBoard(state, prevPos);
        const fight = boardTmp.find((r, idx) => idx > 0 && r.interval > 0 && r.interval < 0.75 && r.status === 'racing');
        if (fight) {
          const ahead = boardTmp[fight.pos - 2];
          const d = state.find(s => s.driver.id === fight.driverId);
          const a = ahead && state.find(s => s.driver.id === ahead.driverId);
          if (d && a) {
            session.events.push({
              lap, kind: 'battle', driverId: fight.driverId, victimId: a.driver.id,
              text: `👀 G${lap} — Duello: ${d.driver.lastName} a ${fight.interval.toFixed(2)}s da ${a.driver.lastName}`,
            });
          }
        }
      }
    }
    session.lastOvertakes = lapOvertakes;
    prevOrder = newOrder;

    for (const s of state) {
      if (s.lap < lap && !s.crashed) continue;
      session.lapTape.push({
        lap,
        pos: s.position,
        driverId: s.driver.id,
        tyre: s.tyre,
        tyreAge: s.stintLap,
        lapTime: s.lastLapTime,
        pitThisLap: s.pitThisLap,
        crashed: s.crashed && s.lap === lap,
      });
    }

    if (rng.bool(session.flag === 'sc' ? 0.28 : 0.1)) {
      const leader = state.find(s => s.position === 1 && !s.crashed);
      if (leader) {
        const lines = session.flag === 'sc'
          ? [
              `📻 G${lap} — Box: "Safety Car, resta attaccato, niente rischi."`,
              `📻 G${lap} — "SC, SC — pit window aperta."`,
            ]
          : [
              `📻 G${lap} — Box: "${leader.driver.lastName} gestisci le gomme."`,
              `📻 G${lap} — "Push push, gap sotto il secondo!"`,
              `📻 G${lap} — "Mode X, attacca ora."`,
            ];
        session.events.push({
          lap, kind: 'radio', driverId: leader.driver.id,
          text: rng.pick(lines),
        });
      }
    }
  }

  session.currentLap = target;
  session.board = toBoard(state, prevPos);
  session.order = session.board.map(b => b.driverId);
  session._state = serializeState(state);

  if (session.currentLap >= cap) {
    for (const s of state) {
      if (!s.crashed) s.finished = true;
    }
    session.flag = 'green';
    session.board = toBoard(state, prevPos);
    session.result = buildResult(state, session._quali, circuit, weather, session.lapTape);
    session.finished = true;
    const w = session.result.finishers.find(f => f.pos === 1 && f.status === 'finished');
    if (w) {
      const d = drivers.find(x => x.id === w.driverId);
      session.events.push({
        lap: circuit.laps, kind: 'finish', driverId: w.driverId,
        text: `🏁 Bandiera a scacchi! Vince ${d ? `${d.firstName} ${d.lastName}` : w.driverId}!`,
      });
    }
  }

  return session;
}

function pitStopCount(strat: F1RaceStrategy): number {
  switch (strat.plan) {
    case 'three_stop': return 3;
    case 'two_stop': return 2;
    case 'aggressive': return 2;
    default: return 1;
  }
}

function toBoard(state: DriverRaceState[], prevPos?: Map<string, number>): LiveRaceBoardRow[] {
  const ordered = state.slice().sort((a, b) => a.position - b.position);
  const leader = ordered.find(s => !s.crashed);
  const leaderT = leader?.cumulativeTime ?? 0;
  return ordered.map((s, i) => {
    const ahead = i > 0 ? ordered[i - 1] : undefined;
    const gap = s.crashed || !leader ? 0 : round(s.cumulativeTime - leaderT, 3);
    const interval = s.crashed || !ahead || ahead.crashed
      ? 0
      : round(s.cumulativeTime - ahead.cumulativeTime, 3);
    const old = prevPos?.get(s.driver.id);
    const posDelta = old != null ? old - s.position : 0;
    return {
      driverId: s.driver.id,
      pos: s.position,
      grid: s.gridPos,
      gap,
      interval,
      tyre: s.tyre,
      tyreAge: s.stintLap,
      lastLap: s.lastLapTime,
      pitstops: s.pitstops,
      status: s.crashed ? 'dnf' as const : s.finished ? 'finished' as const : 'racing' as const,
      reason: s.retiredReason,
      posDelta,
    };
  });
}

function serializeState(state: DriverRaceState[]): SerializedDriverState[] {
  return state.map(s => ({
    driverId: s.driver.id,
    gridPos: s.gridPos,
    position: s.position,
    lap: s.lap,
    cumulativeTime: s.cumulativeTime,
    tyre: s.tyre,
    nextPit: s.nextPit,
    stintLap: s.stintLap,
    pitstops: s.pitstops,
    crashed: s.crashed,
    finished: s.finished,
    retiredReason: s.retiredReason,
    lastLapTime: s.lastLapTime,
    fastestLap: s.fastestLap === Infinity ? 0 : s.fastestLap,
    settings: s.settings,
    pitThisLap: s.pitThisLap,
  }));
}

function hydrateState(ser: SerializedDriverState[], drivers: F1Driver[]): DriverRaceState[] {
  return ser.map(s => {
    const driver = drivers.find(d => d.id === s.driverId)!;
    return {
      driver,
      gridPos: s.gridPos,
      position: s.position,
      lap: s.lap,
      cumulativeTime: s.cumulativeTime,
      tyre: s.tyre,
      nextPit: s.nextPit,
      stintLap: s.stintLap,
      pitstops: s.pitstops,
      crashed: s.crashed,
      finished: s.finished,
      retiredReason: s.retiredReason,
      lastLapTime: s.lastLapTime,
      fastestLap: s.fastestLap || Infinity,
      settings: s.settings,
      pitThisLap: s.pitThisLap,
      basePaceFrac: 0,
    };
  });
}

function buildResult(
  state: DriverRaceState[],
  quali: F1QualiResult[],
  circuit: F1Circuit,
  weather: Weather,
  lapTape: F1LapResult[],
): F1RaceResult {
  const finishers = state
    .map(s => ({
      driverId: s.driver.id,
      pos: s.position,
      grid: s.gridPos,
      laps: s.crashed ? s.lap : s.lap,
      totalTime: s.crashed ? undefined : round(s.cumulativeTime, 3),
      gap: undefined as number | undefined,
      fastestLap: round(s.fastestLap === Infinity ? 0 : s.fastestLap, 3),
      pitstops: s.pitstops,
      status: (s.crashed ? 'dnf' : 'finished') as 'finished' | 'dnf',
      reason: s.retiredReason,
      points: 0,
    }))
    .sort((a, b) => {
      const ra = a.status === 'finished' ? 0 : 1;
      const rb = b.status === 'finished' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      const ta = state.find(s => s.driver.id === a.driverId)?.cumulativeTime ?? 1e9;
      const tb = state.find(s => s.driver.id === b.driverId)?.cumulativeTime ?? 1e9;
      return ta - tb;
    });
  finishers.forEach((f, i) => { f.pos = i + 1; });
  const leader = finishers.find(f => f.status === 'finished' && f.pos === 1);
  if (leader?.totalTime != null) {
    for (const f of finishers) {
      const t = state.find(s => s.driver.id === f.driverId)?.cumulativeTime ?? 0;
      if (f.status === 'finished' && t) f.gap = round(t - leader.totalTime!, 3);
    }
  }
  let fastestDriverId: string | undefined;
  let fastestLap = Infinity;
  for (const s of state) {
    if (s.fastestLap < fastestLap && s.fastestLap > 0) {
      fastestLap = s.fastestLap;
      fastestDriverId = s.driver.id;
    }
  }
  finishers.forEach(f => {
    if (f.status === 'finished' && f.pos <= 10) {
      f.points = POINTS_TOP10[f.pos - 1];
      if (f.driverId === fastestDriverId) f.points += 1;
    }
  });

  // Keep tape size bounded
  const tape = lapTape.filter(l => l.lap <= 60);

  return {
    round: 0,
    circuitId: circuit.id,
    date: '',
    weather,
    quali,
    laps: tape,
    finishers,
    fastestLapDriverId: fastestDriverId,
    played: true,
  };
}

function recomputePositions(state: { position: number; crashed: boolean; finished: boolean; cumulativeTime: number; gridPos: number }[]): void {
  const ordering = state.slice().sort((a, b) => {
    const ra = a.crashed ? 1 : 0;
    const rb = b.crashed ? 1 : 0;
    if (ra !== rb) return ra - rb;
    if (a.cumulativeTime === b.cumulativeTime) return a.gridPos - b.gridPos;
    return a.cumulativeTime - b.cumulativeTime;
  });
  ordering.forEach((s, i) => { s.position = i + 1; });
}

function pitTarget(strat: F1RaceStrategy | undefined, circuit: F1Circuit): number[] {
  switch (strat?.plan ?? 'one_stop') {
    case 'one_stop': return [Math.floor(circuit.laps * 0.4), Math.floor(circuit.laps * 0.5)];
    case 'two_stop': return [Math.floor(circuit.laps * 0.28), Math.floor(circuit.laps * 0.32)];
    case 'three_stop': return [Math.floor(circuit.laps * 0.18), Math.floor(circuit.laps * 0.22)];
    case 'aggressive': return [Math.floor(circuit.laps * 0.30), Math.floor(circuit.laps * 0.36)];
    case 'conservative': return [Math.floor(circuit.laps * 0.45), Math.floor(circuit.laps * 0.55)];
    default: return [Math.floor(circuit.laps * 0.40), Math.floor(circuit.laps * 0.50)];
  }
}

/** Live map reported a wheel-to-wheel touch. Returns true if a DNF was applied. */
export function applyLiveContact(session: LiveRaceSession, aId: string, bId: string): boolean {
  if (session.finished || session.flag === 'sc' || session.flag === 'vsc') return false;
  const alreadyOut = session.board.filter(r => r.status === 'dnf').length;
  if (alreadyOut >= 2) return false;
  if (Math.random() > 0.09) return false;
  const pair = [aId, bId].sort().join('|');
  session.contactPairs = session.contactPairs ?? [];
  if (session.contactPairs.includes(pair)) return false;
  const a = session._state.find(s => s.driverId === aId);
  const b = session._state.find(s => s.driverId === bId);
  if (!a || !b || a.crashed || b.crashed) return false;
  session.contactPairs.push(pair);
  const victim = a.position >= b.position ? a : b;
  victim.crashed = true;
  victim.retiredReason = 'Contatto';
  const otherId = victim.driverId === aId ? bId : aId;
  session.events.push({
    lap: session.currentLap,
    kind: 'dnf',
    driverId: victim.driverId,
    victimId: otherId,
    text: `💥 G${session.currentLap} — Contatto: due vetture si toccano!`,
  });
  const row = session.board.find(r => r.driverId === victim.driverId);
  if (row) {
    row.status = 'dnf';
    row.reason = 'Contatto';
  }
  if (session.flag === 'green' && session.scDeployments < 3) {
    session.flag = 'sc';
    session.scLapsLeft = 2;
    session.scDeployments++;
    session.events.push({
      lap: session.currentLap,
      kind: 'sc_deploy',
      driverId: victim.driverId,
      text: `🚨 SAFETY CAR — contatto in pista, gruppo compatto.`,
    });
  }
  return true;
}

function tyreDegradation(tyre: TyreCompound, stintLap: number, circuit: F1Circuit, weather: Weather): number {
  if (weather === 'wet' || weather === 'heavy_rain' || weather === 'light_rain') {
    return (tyre === 'wet' ? 0.05 : tyre === 'inter' ? 0.05 : 0.4) * stintLap;
  }
  const stress = circuit.tyreStress / 100;
  switch (tyre) {
    case 'soft': return 0.18 * (1 + stress) * stintLap;
    case 'medium': return 0.12 * (1 + stress) * stintLap;
    case 'hard': return 0.07 * (1 + stress) * stintLap;
    default: return 0.10 * stintLap;
  }
}

function tyreSuitability(tyre: TyreCompound, weather: Weather): number {
  if (weather === 'dry' || weather === 'cloudy') {
    if (tyre === 'soft') return -0.4;
    if (tyre === 'medium') return 0;
    if (tyre === 'hard') return 0.6;
    return 1.6;
  }
  if (weather === 'light_rain') {
    return tyre === 'inter' ? -0.3 : tyre === 'wet' ? 0.4 : 1.0;
  }
  if (weather === 'wet' || weather === 'heavy_rain') {
    return tyre === 'wet' ? -0.4 : tyre === 'inter' ? 1.2 : 3.2;
  }
  return 0;
}

function nextTyreCompound(prev: TyreCompound, strat: F1RaceStrategy, weather: Weather): TyreCompound {
  if (weather === 'heavy_rain' || weather === 'wet') return 'wet';
  if (weather === 'light_rain') return 'inter';
  if (strat.plan === 'three_stop') return 'soft';
  if (strat.plan === 'aggressive') return prev === 'soft' ? 'medium' : 'soft';
  if (strat.plan === 'conservative') return prev === 'soft' ? 'hard' : 'medium';
  if (prev === 'soft') return 'medium';
  if (prev === 'medium') return 'hard';
  return 'medium';
}

function driverBasePace(d: F1Driver, circuit: F1Circuit): number {
  return (
    d.skills.pureSpeed * 0.3 +
    d.skills.race * 0.18 +
    d.skills.qualifying * 0.12 +
    (d.carSpec?.aero ?? 0) * (circuit.overtaking > 60 ? 0.14 : 0.22) +
    (d.carSpec?.engine ?? 0) * 0.14
  );
}

const DEFAULT_STRATEGY: F1RaceStrategy = {
  plan: 'one_stop', startingTyre: 'medium', pitWindow: [10, 30], aggressiveness: 50, fuelMode: 50, ersMode: 50, risk: 40,
};

function defaultStrategy(): F1RaceStrategy {
  return { ...DEFAULT_STRATEGY };
}

export function stampRaceResult(res: F1RaceResult, round: number, date: string): F1RaceResult {
  return { ...res, round, date };
}

export function applyRaceResult(res: F1RaceResult, teams: F1Team[], drivers: F1Driver[]): void {
  for (const f of res.finishers) {
    const driver = drivers.find(d => d.id === f.driverId);
    if (!driver) continue;
    driver.seasonStats.races++;
    driver.careerStats.races++;
    driver.seasonStats.points += f.points;
    driver.careerStats.points += f.points;
    if (f.pos === 1) { driver.seasonStats.wins++; driver.careerStats.wins++; }
    if (f.pos <= 3) { driver.seasonStats.podiums++; driver.careerStats.podiums++; }
    if (f.driverId === res.fastestLapDriverId) { driver.seasonStats.fastestLaps++; driver.careerStats.fastestLaps++; }
    if (f.status === 'dnf') { driver.seasonStats.dnfs++; driver.careerStats.dnfs++; }
    if (f.pos > 0) {
      const prev = driver.seasonStats.avgPosition * (driver.seasonStats.races - 1);
      driver.seasonStats.avgPosition = round((prev + f.pos) / driver.seasonStats.races, 2);
      if (!driver.seasonStats.bestFinish || f.pos < driver.seasonStats.bestFinish) driver.seasonStats.bestFinish = f.pos;
    }
  }
  const pole = res.quali.find(q => q.gridPos === 1);
  if (pole) {
    const driver = drivers.find(d => d.id === pole.driverId);
    if (driver) {
      driver.seasonStats.poles++;
      driver.careerStats.poles++;
    }
  }
}

export const SPRINT_POINTS = [8, 7, 6, 5, 4, 3, 2, 1];

export function sprintLapsFor(circuit: F1Circuit): number {
  return Math.max(8, Math.round(circuit.laps / 3));
}

/** Short race from the current grid. Points 8→1, independent of the GP. */
export function simulateSprint(ctx: RaceContext, cfg: DifficultyConfig): F1SprintResult {
  const laps = ctx.laps ?? sprintLapsFor(ctx.circuit);
  const res = simulateRace({ ...ctx, laps }, cfg);
  return {
    finishers: res.finishers.map(f => ({
      driverId: f.driverId,
      pos: f.pos,
      points: f.status === 'finished' ? (SPRINT_POINTS[f.pos - 1] ?? 0) : 0,
    })),
  };
}

export function applySprintResult(sprint: F1SprintResult, drivers: F1Driver[]): void {
  for (const f of sprint.finishers) {
    const driver = drivers.find(d => d.id === f.driverId);
    if (!driver || f.points <= 0) continue;
    driver.seasonStats.points += f.points;
    driver.careerStats.points += f.points;
  }
}
