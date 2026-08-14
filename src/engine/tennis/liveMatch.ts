/**
 * Interactive tennis live: game-by-game (with point events) against ranking neighbor.
 * Stats + scoreboard update every step; final apply light form/morale.
 */
import type { Save, TennisPlayer, Surface, TennisMatchStats } from '@/types';
import { Rng } from '@/lib/util/rng';
import { simulateGame, simulatePoint, emptyMatchStats, simulateTennisMatch } from '@/engine/tennis/match';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';
import { currentOrNextTournament, awardRankingPoints, recomputeRanking } from '@/engine/tennis/tournament';
import { applyTravel } from '@/engine/tennis/travel';
import { pointsForRound } from '@/data/demo/tennis';
import { type CoachPlan, withCoachPlan, maxCoachCalls, planLabel, callCoach } from '@/engine/tennis/coaching';
import {
  describeEntry, ensureTourDepth, initUserQualCampaign, qualifyingRounds,
  pointsForQualifying, prizeForQualifying, recordLiveQualResult,
} from '@/engine/tennis/qualifying';
import { advanceTourRun, ensureTourRun, runRoundLabel } from '@/engine/tennis/draw';
import { describeConditions, ensureTournamentConditions, withConditions, type MatchConditions } from '@/engine/tennis/conditions';

export interface TennisLiveEvent {
  kind: 'ace' | 'double_fault' | 'winner' | 'break' | 'hold' | 'set' | 'match' | 'point' | 'info';
  text: string;
  setIndex: number;
  gameInSet: number;
}

export interface TennisLiveState {
  phase: 'pre' | 'playing' | 'done';
  playerId: string;
  opponentId: string;
  surface: Surface;
  bestOf: 3 | 5;
  sets: { p1: number; p2: number; tiebreak?: string }[];
  games: { p1: number; p2: number };
  setsWon: { p1: number; p2: number };
  server: 0 | 1;
  scoreLine: string;
  lastGamePoints?: string;
  commentary: string[];
  feed: TennisLiveEvent[];
  stats: TennisMatchStats;
  winnerId?: string;
  tournamentName?: string;
  tournamentId?: string;
  ballSide: number;
  coachPlan?: CoachPlan;
  coachGamesLeft?: number;
  coachCalls?: number;
  maxCoachCalls?: number;
  stage?: 'qualifying' | 'main' | 'exhibition';
  qualRound?: number;
  qualRounds?: number;
  roundName?: string;
  opponentRank?: number;
  conditions?: MatchConditions;
}

const FLAG = 'tennis_live_json';

export function getTennisLive(save: Save): TennisLiveState | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function setTennisLive(save: Save, s: TennisLiveState | null): void {
  if (!s) delete save.flags[FLAG];
  else save.flags[FLAG] = JSON.stringify(s);
}

function controlled(save: Save): TennisPlayer | undefined {
  if (!save.tennis) return undefined;
  return save.tennis.players.find(p => p.id === save.controlledAthleteId || p.id === save.coachCareerId);
}

export function pickOpponent(save: Save, rng: Rng): TennisPlayer | null {
  const me = controlled(save);
  if (!me || !save.tennis) return null;
  const pool = save.tennis.players
    .filter(p => p.id !== me.id && !p.retired && p.injured.length === 0)
    .sort((a, b) => Math.abs(a.ranking - me.ranking) - Math.abs(b.ranking - me.ranking));
  return pool[rng.int(0, Math.min(8, pool.length - 1))] ?? pool[0] ?? null;
}

export function startTennisLive(save: Save, rng: Rng): TennisLiveState | null {
  const me = controlled(save);
  if (!me || !save.tennis) return null;
  ensureTourDepth(save, rng);
  const tournament = currentOrNextTournament(save);
  if (tournament) applyTravel(save, tournament, save.world.date, rng);

  let stage: 'qualifying' | 'main' | 'exhibition' = 'exhibition';
  let qualRound: number | undefined;
  let qualRounds: number | undefined;
  let opp: TennisPlayer | null = null;
  let surface: Surface = tournament?.surface ?? 'hard';
  let tournamentName: string | undefined = tournament?.name;
  let bestOf: 3 | 5 = tournament?.bestOf ?? 3;
  let roundName: string | undefined;

  if (tournament) {
    const report = describeEntry(save, tournament);
    let run = ensureTourRun(save, tournament, rng);
    if (run && (run.eliminated || run.champion)) run = null;
    if (run) {
      if (run.stage === 'qualifying') {
        initUserQualCampaign(save, tournament, report.wildcard);
        stage = 'qualifying';
        qualRounds = Math.max(run.round, qualifyingRounds(tournament));
        qualRound = run.round;
        bestOf = 3;
      } else {
        stage = 'main';
      }
      opp = save.tennis.players.find(p => p.id === run.nextOpponentId) ?? null;
      roundName = runRoundLabel(run, tournament.drawSize);
      tournamentName = `${tournament.name} · ${roundName}`;
    }
  }
  opp = opp ?? pickOpponent(save, rng);
  if (!opp) return null;

  const wx = tournament
    ? ensureTournamentConditions(save, tournament, rng)
    : undefined;
  const state: TennisLiveState = {
    phase: 'pre',
    playerId: me.id,
    opponentId: opp.id,
    surface,
    bestOf,
    sets: [],
    games: { p1: 0, p2: 0 },
    setsWon: { p1: 0, p2: 0 },
    server: 0,
    scoreLine: '0-0',
    commentary: [
      `Match spotlight: ${me.firstName} ${me.lastName} vs ${opp.firstName} ${opp.lastName}`,
      stage === 'qualifying'
        ? `Qualificazioni Q${qualRound}/${qualRounds} · ${tournament?.name ?? ''} · ${surface}`
        : `Superficie: ${surface}${tournamentName ? ` · ${tournamentName}` : ' · exhibition'}`,
      ...(wx ? [describeConditions(wx)] : []),
    ],
    feed: [{
      kind: 'info', setIndex: 0, gameInSet: 0,
      text: stage === 'qualifying'
        ? `${me.lastName} vs ${opp.lastName} · Q${qualRound} · ${surface}${wx ? ` · ${wx.label}` : ''}`
        : `${me.lastName} vs ${opp.lastName} · ${surface} · BO${bestOf}${wx ? ` · ${wx.label}` : ''}`,
    }],
    stats: emptyMatchStats(),
    tournamentName,
    tournamentId: tournament?.id,
    ballSide: 0,
    coachCalls: 0,
    maxCoachCalls: maxCoachCalls(save),
    stage,
    qualRound,
    qualRounds,
    roundName,
    opponentRank: opp.ranking,
    conditions: wx,
  };
  setTennisLive(save, state);
  return state;
}

export function applyTennisCoach(save: Save, plan: CoachPlan): { ok: boolean; message: string } {
  const live = getTennisLive(save);
  if (!live || live.phase === 'done') return { ok: false, message: 'Nessun match in corso' };
  const r = callCoach(save, plan, live);
  setTennisLive(save, live);
  return r;
}

const PT = ['0', '15', '30', '40'];

function fmtPoints(a: number, b: number): string {
  if (a >= 3 && b >= 3) {
    if (a === b) return '40-40';
    if (a > b) return 'Ad-40';
    return '40-Ad';
  }
  return `${PT[Math.min(a, 3)]}-${PT[Math.min(b, 3)]}`;
}

function refreshScoreLine(live: TennisLiveState): void {
  const parts = live.sets.map(s =>
    s.tiebreak ? `${s.p1}-${s.p2}(${s.tiebreak})` : `${s.p1}-${s.p2}`,
  );
  if (live.phase !== 'done') {
    parts.push(`${live.games.p1}-${live.games.p2}`);
  }
  live.scoreLine = parts.join(' ') || '0-0';
}

function runTiebreak(
  players: [TennisPlayer, TennisPlayer],
  startServer: 0 | 1,
  surface: Surface,
  rng: Rng,
  cfg: Save['settings']['cfg'],
  stats: TennisMatchStats,
): { p1: number; p2: number; tiebreak: string } {
  let p1 = 0, p2 = 0;
  let server = startServer;
  let pointsPlayed = 0;
  while (true) {
    const srv = players[server];
    const ret = players[(1 - server) as 0 | 1];
    const r = simulatePoint(srv, ret, surface, { isBreakPoint: false, isSetPoint: p1 >= 6 || p2 >= 6 }, rng, cfg, stats, server);
    if (server === 0) { if (r.serverWon) p1++; else p2++; }
    else { if (r.serverWon) p2++; else p1++; }
    pointsPlayed++;
    if (p1 >= 7 && p1 - p2 >= 2) return { p1, p2, tiebreak: `${p1}-${p2}` };
    if (p2 >= 7 && p2 - p1 >= 2) return { p1, p2, tiebreak: `${p1}-${p2}` };
    if (pointsPlayed === 1 || pointsPlayed % 2 === 1) server = (1 - server) as 0 | 1;
  }
}

export function playNextGame(save: Save, rng: Rng): TennisLiveState | null {
  const live = getTennisLive(save);
  if (!live || live.phase === 'done' || !save.tennis) return null;
  const me = save.tennis.players.find(p => p.id === live.playerId);
  const opp = save.tennis.players.find(p => p.id === live.opponentId);
  if (!me || !opp) return null;

  live.phase = 'playing';
  const players: [TennisPlayer, TennisPlayer] = [me, opp];
  const cfg = save.settings.cfg;
  const serverIdx = live.server;
  const setIndex = live.sets.length;
  const gameInSet = live.games.p1 + live.games.p2 + 1;

  const g = withConditions(live.conditions, () =>
    withCoachPlan(me, live.coachPlan, () =>
      simulateGame(serverIdx, players, live.surface, rng, cfg, live.stats),
    ),
  );
  if (live.coachGamesLeft != null) {
    live.coachGamesLeft -= 1;
    if (live.coachGamesLeft <= 0) {
      live.feed.push({ kind: 'info', setIndex, gameInSet, text: 'Il piano del box scade.' });
      live.coachPlan = undefined;
      live.coachGamesLeft = 0;
    }
  }

  for (const pt of g.points) {
    if (pt.ace) {
      const srv = players[serverIdx];
      live.feed.push({ kind: 'ace', setIndex, gameInSet, text: `⚡ Ace di ${srv.lastName}!` });
      live.commentary.push(`Ace ${srv.lastName}`);
    } else if (pt.doubleFault) {
      const srv = players[serverIdx];
      live.feed.push({ kind: 'double_fault', setIndex, gameInSet, text: `❌ Doppio fallo ${srv.lastName}` });
      live.commentary.push(`Doppio fallo ${srv.lastName}`);
    }
  }
  const last = g.points[g.points.length - 1];
  if (last) live.lastGamePoints = fmtPoints(last.pServer, last.pReturner);

  live.ballSide = g.wonBy === 0 ? -0.6 : 0.6;

  if (g.wonBy === 0) live.games.p1++; else live.games.p2++;

  const serverName = players[serverIdx].lastName;
  if (g.converted) {
    const breaker = players[(1 - serverIdx) as 0 | 1].lastName;
    live.feed.push({ kind: 'break', setIndex, gameInSet, text: `🔥 BREAK! ${breaker} strappa il servizio a ${serverName}` });
    live.commentary.push(`BREAK ${breaker}`);
    live.stats.breakPointsFaced[serverIdx]++;
    live.stats.breakPoints[(1 - serverIdx) as 0 | 1]++;
  } else if (g.breakPointFaced) {
    live.stats.breakPointsFaced[serverIdx]++;
    live.stats.breakPoints[serverIdx]++;
    live.feed.push({ kind: 'hold', setIndex, gameInSet, text: `🧱 ${serverName} salva e tiene il servizio` });
    live.commentary.push(`Hold sotto pressione ${serverName}`);
  } else if (g.wonBy === serverIdx) {
    live.feed.push({ kind: 'hold', setIndex, gameInSet, text: `✓ Hold ${serverName}` });
    live.commentary.push(`Hold ${serverName}`);
  } else {
    live.feed.push({ kind: 'break', setIndex, gameInSet, text: `Break ${players[g.wonBy].lastName}` });
    live.commentary.push(`Break ${players[g.wonBy].lastName}`);
  }

  let setDone = false;
  let tiebreak: string | undefined;
  if (live.games.p1 >= 6 && live.games.p1 - live.games.p2 >= 2) setDone = true;
  if (live.games.p2 >= 6 && live.games.p2 - live.games.p1 >= 2) setDone = true;
  if (live.games.p1 === 6 && live.games.p2 === 6) {
    const tb = withConditions(live.conditions, () =>
      runTiebreak(players, live.server, live.surface, rng, cfg, live.stats),
    );
    live.games = { p1: tb.p1 >= tb.p2 ? 7 : 6, p2: tb.p2 > tb.p1 ? 7 : 6 };
    // Standard display: 7-6 with tiebreak score
    if (tb.p1 > tb.p2) live.games = { p1: 7, p2: 6 };
    else live.games = { p1: 6, p2: 7 };
    tiebreak = tb.tiebreak;
    setDone = true;
    live.feed.push({ kind: 'set', setIndex, gameInSet, text: `Tie-break ${tiebreak}` });
  }

  if (setDone) {
    const setRes = { p1: live.games.p1, p2: live.games.p2, tiebreak };
    live.sets.push(setRes);
    if (setRes.p1 > setRes.p2) live.setsWon.p1++; else live.setsWon.p2++;
    live.feed.push({
      kind: 'set', setIndex, gameInSet,
      text: `Set ${setIndex + 1}: ${setRes.p1}-${setRes.p2}${tiebreak ? ` (${tiebreak})` : ''} → ${setRes.p1 > setRes.p2 ? me.lastName : opp.lastName}`,
    });
    live.commentary.push(`Set ${setIndex + 1}: ${setRes.p1}-${setRes.p2}`);
    live.games = { p1: 0, p2: 0 };
    if (live.coachPlan) {
      live.feed.push({ kind: 'info', setIndex, gameInSet, text: `Cambio campo: il piano ${planLabel(live.coachPlan)} si chiude. Nuova visita al box?` });
      live.coachPlan = undefined;
      live.coachGamesLeft = 0;
    }
  }

  live.server = (1 - live.server) as 0 | 1;
  refreshScoreLine(live);

  const need = (live.bestOf + 1) / 2;
  if (live.setsWon.p1 >= need || live.setsWon.p2 >= need) {
    live.phase = 'done';
    live.winnerId = live.setsWon.p1 >= need ? me.id : opp.id;
    const won = live.winnerId === me.id;
    refreshScoreLine(live);
    live.feed.push({
      kind: 'match', setIndex: live.sets.length, gameInSet: 0,
      text: won
        ? `🏆 Vittoria! ${me.firstName} ${me.lastName} si impone ${live.scoreLine}.`
        : `Sconfitta ${live.scoreLine}. Testa al prossimo impegno.`,
    });
    live.commentary.push(won
      ? `Vittoria! ${me.firstName} ${me.lastName} si impone ${live.scoreLine}.`
      : `Sconfitta ${live.scoreLine}. Testa al prossimo impegno.`);
    me.form = clamp(me.form + (won ? 1 : -0.5), -3, 3);
    me.morale = clamp(me.morale + (won ? 6 : -4), 0, 100);
    me.confidence = clamp(me.confidence + (won ? 5 : -3), 0, 100);
    me.fatigue = clamp(me.fatigue + (14 + live.sets.length * 4) * (live.conditions?.fatigueMul ?? 1), 0, 100);
    me.seasonStats.matches++;
    me.careerStats.matches++;
    if (won) { me.seasonStats.wins++; me.careerStats.wins++; }
    else { me.seasonStats.losses++; me.careerStats.losses++; }
    if (live.tournamentId) {
      const t = save.tennis.tournaments.find(x => x.id === live.tournamentId);
      if (t && live.stage === 'qualifying') {
        const camp = recordLiveQualResult(save, t, won, rng);
        const pts = pointsForQualifying(t.category, camp.wins, camp.qualified);
        awardRankingPoints(me, t.id, pts);
        if (won && me.id === save.controlledAthleteId) {
          save.finances.balance += prizeForQualifying(t.category, camp.qualified);
        }
        if (camp.luckyLoser) {
          live.feed.push({ kind: 'info', setIndex: live.sets.length, gameInSet: 0, text: 'Lucky loser: entri nel tabellone principale.' });
          live.commentary.push('Lucky loser: tabellone principale.');
        } else if (camp.qualified) {
          live.feed.push({ kind: 'info', setIndex: live.sets.length, gameInSet: 0, text: 'Qualificato per il tabellone principale!' });
          live.commentary.push('Qualificato per il main draw.');
        }
      } else {
        const pts = t ? pointsForRound(t.category, 1, t.drawSize) : 45;
        if (won) awardRankingPoints(me, live.tournamentId, Math.round(pts * 1.6));
        else awardRankingPoints(me, live.tournamentId, pts);
      }
      advanceTourRun(save, won, live.scoreLine, rng);
      recomputeRanking(save);
    }
    emitNews(save,
      won
        ? `Vittoria${live.tournamentName ? ` al ${live.tournamentName}` : ''} di ${me.lastName}`
        : `${me.lastName} eliminato${live.tournamentName ? ` al ${live.tournamentName}` : ''}`,
      live.scoreLine, 'sport');
  }

  setTennisLive(save, live);
  return live;
}

export function playNextSet(save: Save, rng: Rng): TennisLiveState | null {
  let live = getTennisLive(save);
  if (!live || live.phase === 'done') return live;
  const setsBefore = live.sets.length;
  let guard = 0;
  while (live && live.phase !== 'done' && live.sets.length === setsBefore && guard++ < 30) {
    live = playNextGame(save, rng);
  }
  return live;
}

export function playFullTennisLive(save: Save, rng: Rng): TennisLiveState | null {
  let live = getTennisLive(save) ?? startTennisLive(save, rng);
  if (!live) return null;
  let guard = 0;
  while (live && live.phase !== 'done' && guard++ < 80) {
    live = playNextGame(save, rng);
  }
  return live;
}

export function clearTennisLive(save: Save): void {
  setTennisLive(save, null);
}

export function simFullExhibition(save: Save, rng: Rng): void {
  const me = controlled(save);
  const opp = pickOpponent(save, rng);
  if (!me || !opp || !save.tennis) return;
  simulateTennisMatch(0, [me, opp], 'hard', 3, rng, save.settings.cfg);
}
