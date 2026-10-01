import type {
  TennisPlayer, TennisMatchStats, Surface, DifficultyConfig, TennisStyle,
} from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp, round } from '@/lib/util/math';
import { enduranceHeatBonus, getActiveConditions } from '@/engine/tennis/conditions';

export interface TennisPointOutcome {
  serverWon: boolean;
  ace: boolean;
  doubleFault: boolean;
}

export interface TennisSetResult {
  p1games: number;
  p2games: number;
  tiebreak?: string;
}

export interface TennisMatchResult {
  winnerId: string;
  loserId: string;
  sets: TennisSetResult[];
  score: string;
  bestOf: 3 | 5;
  durationMinutes: number;
  stats: TennisMatchStats;
  totalPoints: number;
}

export interface PointContext { isBreakPoint: boolean; isSetPoint: boolean; }

/**
 * Probability the *server* wins a point. Lower bound 0.20 (otherwise returners
 * become superhuman); upper bound 0.92 (aces still beat anyone sometimes).
 */
function pointWinProbability(server: TennisPlayer, returner: TennisPlayer, surface: Surface, ctx: PointContext, rng: Rng, cfg: DifficultyConfig): number {
  const sT = server.technical;
  const rT = returner.technical;
  const sSurf = server.surface[surface] ?? server.surface.hard;
  const rSurf = returner.surface[surface] ?? returner.surface.hard;

  // Server's expected performance on this point
  const styleSrv = styleServeBias(server.style, surface);
  const styleRet = styleReturnBias(returner.style, surface);
  const srv =
    sT.serve * 0.30 +
    sT.firstServe * 0.30 +
    sT.secondServe * 0.15 +
    sT.forehand * 0.10 +
    sT.smash * 0.07 +
    sT.volley * 0.05 +
    sSurf * 0.20 +
    styleSrv +
    leftyServeEdge(server, returner);

  // Returner's defensive performance
  const ret =
    rT.return * 0.40 +
    rT.backhand * 0.18 +
    rT.forehand * 0.12 +
    rT.volley * 0.08 +
    rSurf * 0.18 +
    returner.physical.speed * 0.10 +
    styleRet +
    leftyReturnEdge(returner, server) +
    backhandSurfaceEdge(returner, surface);

  const serverFormAdj = (server.form * 1.0 + (server.morale - 60) * 0.07 - server.fatigue * 0.05) / 50;
  const returnerFormAdj = (returner.form * 1.0 + (returner.morale - 60) * 0.07 - returner.fatigue * 0.05) / 50;

  const skillGap = (srv - ret) * 0.5;
  const clutchServer =
    (server.mental.clutch * 0.20 + server.mental.pressure * 0.10 + server.mental.concentration * 0.10) *
    (ctx.isBreakPoint ? 1.4 : 1) *
    (ctx.isSetPoint ? 1.15 : 1) /
    220 * 0.10;
  const clutchReturner =
    (returner.mental.importantPoints * 0.20 + returner.mental.consistency * 0.10) *
    (ctx.isBreakPoint ? 1.4 : 1) /
    200 * 0.10;

  const noise = rng.normal(0, cfg.randomness * 0.04);
  const wx = getActiveConditions();
  const wxBias = wx ? wx.serveBias - wx.returnBias + enduranceHeatBonus(server.physical.endurance, wx) : 0;

  const p =
    0.50 +
    (skillGap / 220) +
    (serverFormAdj - returnerFormAdj) * 0.10 +
    (clutchServer - clutchReturner) +
    (surfaceMomentum(server, surface) - surfaceMomentum(returner, surface)) +
    wxBias +
    noise;
  return clamp(p, 0.20, 0.92);
}

function styleServeBias(style: TennisStyle, surface: Surface): number {
  if (style === 'big_server') return surface === 'grass' ? 7 : surface === 'hard' ? 4 : 1;
  if (style === 'serve_volley') return surface === 'grass' ? 6 : 2;
  if (style === 'aggressive_baseline') return surface === 'hard' ? 3 : 1;
  if (style === 'counterpuncher' || style === 'defensive') return surface === 'clay' ? -1 : -2;
  return 0;
}

function styleReturnBias(style: TennisStyle, surface: Surface): number {
  if (style === 'counterpuncher') return surface === 'clay' ? 6 : 3;
  if (style === 'defensive') return surface === 'clay' ? 5 : 2;
  if (style === 'aggressive_baseline') return 2;
  if (style === 'serve_volley' || style === 'big_server') return -2;
  return 0;
}

function leftyServeEdge(server: TennisPlayer, returner: TennisPlayer): number {
  if (server.dominantHand === 'L' && returner.dominantHand !== 'L') return 1.2;
  return 0;
}

function leftyReturnEdge(returner: TennisPlayer, server: TennisPlayer): number {
  if (returner.dominantHand === 'L' && server.dominantHand !== 'L') return 0.8;
  return 0;
}

function backhandSurfaceEdge(p: TennisPlayer, surface: Surface): number {
  if (p.backhand === 'one') {
    if (surface === 'grass') return 1.0;
    if (surface === 'clay') return 0.6;
    return -1.2;
  }
  return surface === 'hard' ? 0.8 : 0;
}

/**
 * Surface momentum: recent results on this surface feed the next match.
 * A player running hot on clay gets a real edge; a slump costs points.
 * Needs a small sample (5+ matches) before it counts.
 */
export function surfaceMomentum(p: TennisPlayer, surface: Surface): number {
  const m = p.seasonStats?.surfaceMatches?.[surface] ?? 0;
  if (m < 5) return 0;
  const w = p.seasonStats?.surfaceWins?.[surface] ?? 0;
  const pct = clamp((w / m - 0.5) * 2, -1, 1);
  return pct * 0.035;
}

export function emptyMatchStats(): TennisMatchStats {
  return {
    aces: [0, 0],
    doubleFaults: [0, 0],
    firstServePct: [62, 62],
    firstServeWon: [0, 0],
    secondServeWon: [0, 0],
    breakPoints: [0, 0],
    breakPointsFaced: [0, 0],
    winners: [0, 0],
    unforcedErrors: [0, 0],
    netPoints: [0, 0],
  };
}

export function simulatePoint(server: TennisPlayer, returner: TennisPlayer, surface: Surface, ctx: PointContext, rng: Rng, cfg: DifficultyConfig, stats: TennisMatchStats, serverIdx: 0 | 1): TennisPointOutcome {
  const wx = getActiveConditions();
  const aceP = (server.technical.firstServe / 100) * (server.surface[surface] / 100) * 0.10 * (wx?.aceMul ?? 1);
  const doubleFaultP = clamp((1 - server.technical.secondServe / 120) * 0.08 * (wx?.dfMul ?? 1), 0.005, 0.16);
  const firstIn = rng.bool(0.58 + server.technical.firstServe / 400 + (wx?.firstInDelta ?? 0));
  if (rng.bool(aceP)) {
    stats.aces[serverIdx]++;
    stats.firstServeWon[serverIdx]++;
    return { serverWon: true, ace: true, doubleFault: false };
  }
  if (!firstIn && rng.bool(doubleFaultP)) {
    stats.doubleFaults[serverIdx]++;
    return { serverWon: false, ace: false, doubleFault: true };
  }
  const p = pointWinProbability(server, returner, surface, ctx, rng, cfg);
  if (rng.bool(0.45)) stats.winners[rng.bool(p) ? serverIdx : (1 - serverIdx)]++;
  else stats.unforcedErrors[rng.bool(p) ? (1 - serverIdx) : serverIdx]++;
  const serverWon = rng.bool(p);
  if (firstIn && serverWon) stats.firstServeWon[serverIdx]++;
  else if (!firstIn && serverWon) stats.secondServeWon[serverIdx]++;
  const netty = server.style === 'serve_volley' ? 0.38 : 0.2;
  if (serverWon && server.technical.volley > 62 && rng.bool(netty)) stats.netPoints[serverIdx]++;
  if (!serverWon && returner.technical.volley > 70 && rng.bool(0.2)) stats.netPoints[(1 - serverIdx) as 0 | 1]++;
  return { serverWon, ace: false, doubleFault: false };
}

export function simulateGame(serverIdx: 0 | 1, players: [TennisPlayer, TennisPlayer], surface: Surface, rng: Rng, cfg: DifficultyConfig, stats: TennisMatchStats): {
  wonBy: 0 | 1;
  breakPointFaced: boolean;
  converted: boolean;
  /** Point-by-point log for live feed */
  points: { serverWon: boolean; ace: boolean; doubleFault: boolean; pServer: number; pReturner: number }[];
} {
  const server = players[serverIdx];
  const returner = players[(1 - serverIdx) as 0 | 1];
  let srvScore = 0;
  let retScore = 0;
  let breakPointFaced = false;
  let converted = false;
  const points: { serverWon: boolean; ace: boolean; doubleFault: boolean; pServer: number; pReturner: number }[] = [];
  if (rng.bool(0.62 + server.technical.firstServe / 600)) stats.firstServePct[serverIdx] = (stats.firstServePct[serverIdx] + 4) / 2;

  while (true) {
    const isBreakPoint = retScore >= 3 && retScore - srvScore === 1 && srvScore <= 3;
    if (isBreakPoint) breakPointFaced = true;
    const ctx: PointContext = { isBreakPoint, isSetPoint: false };
    const r = simulatePoint(server, returner, surface, ctx, rng, cfg, stats, serverIdx);
    if (r.serverWon) srvScore++; else retScore++;
    points.push({ serverWon: r.serverWon, ace: r.ace, doubleFault: r.doubleFault, pServer: srvScore, pReturner: retScore });
    if (srvScore >= 4 && srvScore - retScore >= 2) {
      if (breakPointFaced) converted = false;
      return { wonBy: serverIdx, breakPointFaced, converted: false, points };
    }
    if (retScore >= 4 && retScore - srvScore >= 2) {
      if (breakPointFaced) converted = true;
      return { wonBy: (1 - serverIdx) as 0 | 1, breakPointFaced, converted: true, points };
    }
  }
}

function simulateTiebreak(startServer: 0 | 1, players: [TennisPlayer, TennisPlayer], surface: Surface, rng: Rng, cfg: DifficultyConfig, stats: TennisMatchStats): { p1: number; p2: number; tiebreak: string } {
  let p1 = 0, p2 = 0;
  let server = startServer;
  let pointsPlayed = 0;
  while (true) {
    const serverIdx = server;
    const serverPlayer = players[serverIdx];
    const returner = players[(1 - serverIdx) as 0 | 1];
    const ctx: PointContext = { isBreakPoint: false, isSetPoint: p1 >= 6 || p2 >= 6 };
    const r = simulatePoint(serverPlayer, returner, surface, ctx, rng, cfg, stats, serverIdx);
    if (serverIdx === 0) { if (r.serverWon) p1++; else p2++; }
    else { if (r.serverWon) p2++; else p1++; }
    pointsPlayed++;
    if (p1 >= 7 && p1 - p2 >= 2) return { p1, p2, tiebreak: `${p1}-${p2}` };
    if (p2 >= 7 && p2 - p1 >= 2) return { p1, p2, tiebreak: `${p1}-${p2}` };
    // Standard tie-break serving sequence: A, BB, AA, BB, ... → swap after first point, then every 2
    if (pointsPlayed === 1 || pointsPlayed % 2 === 1) server = (1 - server) as 0 | 1;
  }
}

function simulateSet(startServer: 0 | 1, players: [TennisPlayer, TennisPlayer], surface: Surface, rng: Rng, cfg: DifficultyConfig, stats: TennisMatchStats): TennisSetResult {
  let p1games = 0, p2games = 0;
  let nextServer: 0 | 1 = startServer;
  while (true) {
    const g = simulateGame(nextServer, players, surface, rng, cfg, stats);
    if (g.wonBy === 0) p1games++; else p2games++;
    // break point bookkeeping (for stats)
    if (g.breakPointFaced) {
      const serverIdx = nextServer;
      stats.breakPointsFaced[serverIdx]++;
      if (g.converted) stats.breakPoints[(1 - serverIdx) as 0 | 1]++;
      else stats.breakPoints[serverIdx]++; // held under pressure
    }
    if (p1games >= 6 && p1games - p2games >= 2) return { p1games, p2games };
    if (p2games >= 6 && p2games - p1games >= 2) return { p1games, p2games };
    if (p1games === 6 && p2games === 6) {
      const tb = simulateTiebreak(nextServer, players, surface, rng, cfg, stats);
      return { p1games: tb.p1, p2games: tb.p2, tiebreak: tb.tiebreak };
    }
    nextServer = (1 - nextServer) as 0 | 1;
  }
}

export function simulateTennisMatch(serverIndex: 0 | 1, players: [TennisPlayer, TennisPlayer], surface: Surface, bestOf: 3 | 5, rng: Rng, cfg: DifficultyConfig): TennisMatchResult {
  const stats: TennisMatchStats = {
    aces: [0, 0],
    doubleFaults: [0, 0],
    firstServePct: [62, 62],
    firstServeWon: [0, 0],
    secondServeWon: [0, 0],
    breakPoints: [0, 0],
    breakPointsFaced: [0, 0],
    winners: [0, 0],
    unforcedErrors: [0, 0],
    netPoints: [0, 0],
  };
  const sets: TennisSetResult[] = [];
  let p1sets = 0, p2sets = 0;
  let nextServer = serverIndex;
  const setsToWin = (bestOf + 1) / 2;

  while (p1sets < setsToWin && p2sets < setsToWin) {
    const s = simulateSet(nextServer, players, surface, rng, cfg, stats);
    if (s.p1games > s.p2games) p1sets++; else p2sets++;
    sets.push(s);
    nextServer = (1 - nextServer) as 0 | 1;
  }
  const score = sets.map(s => s.tiebreak ? `${s.p1games}-${s.p2games}(${s.tiebreak})` : `${s.p1games}-${s.p2games}`).join(' ');
  const winnerIdx = p1sets > p2sets ? 0 : 1;
  const loserIdx = (1 - winnerIdx) as 0 | 1;

  for (const p of players) {
    const won = p === players[winnerIdx];
    const wx = getActiveConditions();
    p.fatigue = clamp(p.fatigue + (sets.length * 8 + 18) * (wx?.fatigueMul ?? 1), 0, 100);
    p.form = clamp(p.form + (won ? 1 : -1), -3, 3);
    p.morale = clamp(p.morale + (won ? 4 : -3), 0, 100);
  }
  const durationMinutes = round(70 + sets.length * 18 + rng.int(-10, 22), 0);
  return {
    winnerId: players[winnerIdx].id, loserId: players[loserIdx].id,
    sets, score, bestOf, durationMinutes, stats,
    totalPoints: sets.reduce((s, x) => s + (x.p1games + x.p2games) * 4 + 6, 0),
  };
}