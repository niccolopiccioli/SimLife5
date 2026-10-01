import type {
  FootClub, FootMatchEvent, FootMatchResult, FootTactics, FootPlayer,
  FootTacticStyle, DifficultyConfig, Save,
} from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp, avg, round as roundTo } from '@/lib/util/math';
import { rollInjury } from '@/engine/common/injuries';
import { rollMatchWeather, getFixtureWeather, ensureFixtureWeather, type MatchWeather } from '@/engine/football/weather';
import { getSetPiecePlan, setPieceBoost, ensureTakers, type SetPiecePlan } from '@/engine/football/setPieces';
import { captainMatchMultiplier } from '@/engine/football/leadership';
import { familiarityMatchMultiplier } from '@/engine/football/familiarity';
import { isOnIntlDuty } from '@/engine/football/internationals';

const ROLE_WEIGHTS: Record<string, Partial<Record<keyof FootPlayer['skills'], number>>> = {
  GK: { defending: 0.95, physical: 0.2, passing: 0.05 },
  CB: { defending: 0.7, physical: 0.18, passing: 0.12 },
  LB: { defending: 0.5, pace: 0.32, dribbling: 0.12, shooting: 0.06 },
  RB: { defending: 0.5, pace: 0.32, dribbling: 0.12, shooting: 0.06 },
  LWB: { defending: 0.42, pace: 0.34, dribbling: 0.18 },
  RWB: { defending: 0.42, pace: 0.34, dribbling: 0.18 },
  CDM: { defending: 0.42, passing: 0.34, physical: 0.2, dribbling: 0.1 },
  CM: { passing: 0.32, dribbling: 0.26, defending: 0.22, shooting: 0.1 },
  CAM: { dribbling: 0.34, passing: 0.3, shooting: 0.28, pace: 0.06 },
  LM: { pace: 0.36, dribbling: 0.3, passing: 0.22, shooting: 0.1 },
  RM: { pace: 0.36, dribbling: 0.3, passing: 0.22, shooting: 0.1 },
  LW: { pace: 0.34, dribbling: 0.3, shooting: 0.22, passing: 0.14 },
  RW: { pace: 0.34, dribbling: 0.3, shooting: 0.22, passing: 0.14 },
  ST: { shooting: 0.5, pace: 0.2, dribbling: 0.16, physical: 0.14 },
  CF: { shooting: 0.4, dribbling: 0.24, passing: 0.18, physical: 0.18 },
};

function effective(player: FootPlayer): number {
  const wMap = ROLE_WEIGHTS[player.position] ?? {};
  let sum = 0, ws = 0;
  for (const k of Object.keys(wMap) as (keyof FootPlayer['skills'])[]) {
    const w = wMap[k] ?? 0;
    sum += player.skills[k] * w;
    ws += w;
  }
  const base = ws > 0 ? sum / ws : player.overall;
  // form (-3..+2) → ~ ±5%; morale 0..100 → midpoint 50; fatigue 0..100 → penalty
  const formAdj = player.form * 1.2;
  const moraleAdj = (player.morale - 50) * 0.07;
  const fatigueAdj = -player.fatigue * 0.06;
  return clamp(base + formAdj + moraleAdj + fatigueAdj, 30, 99);
}

function styleMods(style: FootTacticStyle) {
  switch (style) {
    case 'attacking': return { attack: 1.06, defense: 0.92 };
    case 'defensive': return { attack: 0.88, defense: 1.12 };
    case 'counter': return { attack: 0.96, defense: 1.04 };
    case 'pressing': return { attack: 1.05, defense: 0.95 };
    case 'possession': return { attack: 1.02, defense: 0.97 };
    default: return { attack: 1, defense: 1 };
  }
}

interface TeamRating { score: number; attack: number; defense: number; possession: number; pressure: number; }

function teamRating(club: FootClub, today?: string): TeamRating {
  const tactics = club.tactics;
  const ids = tactics.starting11.filter(Boolean);
  const starting = ids
    .map(id => club.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p && isAvailable(p));
  // If fewer than 7 are available pick top-rated fallbacks
  const ranked = club.players.filter(p => isAvailable(p)).sort((a, b) => effective(b) - effective(a));
  let squad = starting;
  if (squad.length < 11) {
    const used = new Set(squad.map(p => p.id));
    const fallbacks = ranked.filter(p => !used.has(p.id));
    squad = [...squad, ...fallbacks].slice(0, 11);
  }
  squad = squad.length ? squad : ranked.slice(0, 11);

  if (squad.length === 0) return { score: 50, attack: 50, defense: 50, possession: 50, pressure: 50 };

  const score = avg(squad.map(effective));
  const style = styleMods(tactics.style);
  const tacticDouble = tactics.pressing / 100 + tactics.aggression / 200;

  // Per-line aggregates weighted; bench penalty if squad <11
  const forwards = squad.filter(p => ['ST','CF','LW','RW'].includes(p.position));
  const mids = squad.filter(p => ['CAM','CM','CDM','LM','RM','LWB','RWB'].includes(p.position));
  const backs = squad.filter(p => ['CB','LB','RB'].includes(p.position));
  const gks = squad.filter(p => p.position === 'GK');
  const attBase = forwards.length ? avg(forwards.map(effective)) : score - 4;
  const midBase = mids.length ? avg(mids.map(effective)) : score - 2;
  const defBase = backs.length ? avg(backs.map(effective)) : score - 1;
  const gkBase = gks.length ? avg(gks.map(effective)) : score;

  const capMul = captainMatchMultiplier(club, today ?? '2026-01-01');
  return {
    score: roundTo(score * capMul, 1),
    attack: roundTo((attBase * 0.5 + midBase * 0.4 + score * 0.1) * style.attack * (0.85 + tactics.tempo / 350) * capMul, 1),
    defense: roundTo((defBase * 0.55 + gkBase * 0.2 + midBase * 0.25) * style.defense * (0.95 + (60 - tactics.defensiveLine) / 600) * capMul, 1),
    possession: roundTo(50 + (midBase - 50) * 0.5 + (tactics.style === 'possession' ? 8 : 0) - (tactics.style === 'counter' ? 6 : 0), 1),
    pressure: roundTo(50 + tacticDouble * 15, 1),
  };
}

export function isAvailable(player: FootPlayer): boolean {
  return player.injured.filter(i => !i.recovered).length === 0 && player.suspended === 0;
}

export function applyCard(player: FootPlayer, red: boolean): void {
  if (red) {
    player.advanced.reds++;
    player.seasonStats.reds++;
    player.suspended += 1;
  } else {
    player.advanced.yellows++;
    player.seasonStats.yellows++;
    if (player.seasonStats.yellows > 0 && player.seasonStats.yellows % 5 === 0) {
      player.suspended += 1;
    }
  }
}

export function serveSuspensions(club: FootClub): void {
  for (const p of club.players) {
    if (p.suspended > 0) p.suspended -= 1;
  }
}

export interface MatchSimContext {
  save?: Save;
  matchId?: string;
  weather?: MatchWeather;
}

function poisson(rng: Rng, lambda: number): number {
  // Knuth
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= rng.next(); } while (p > L);
  return k - 1;
}

/**
 * Simulate a football match end-to-end: strength, xG, goals, scorers, assists,
 * cards, subs, injuries, per-player ratings. Updates the supplied clubs' player
 * stats (season + career + advanced) and form.
 *
 * Returns a fully populated FootMatchResult.
 */
export function simulateFootballMatch(
  home: FootClub,
  away: FootClub,
  compId: string,
  round: string,
  date: string,
  rng: Rng,
  cfg: DifficultyConfig,
  ctx?: MatchSimContext,
): FootMatchResult {
  ensureTakers(home);
  ensureTakers(away);
  const sittingOut = new Set<string>(
    [...home.players, ...away.players].filter(p => p.suspended > 0).map(p => p.id),
  );
  if (ctx?.save) {
    for (const p of [...home.players, ...away.players]) {
      if (isOnIntlDuty(ctx.save, p.id)) sittingOut.add(p.id);
    }
  }
  const wx = resolveWeather(ctx, date, rng);
  const plan = ctx?.save ? getSetPiecePlan(ctx.save) : undefined;
  const spHome = setPieceBoost(home, plan);
  const spAway = setPieceBoost(away, plan);

  const h = teamRating(home, date);
  const a = teamRating(away, date);
  if (ctx?.save) {
    const hm = familiarityMatchMultiplier(ctx.save, home.id);
    const am = familiarityMatchMultiplier(ctx.save, away.id);
    h.attack *= hm; h.defense *= hm; h.score *= hm;
    a.attack *= am; a.defense *= am; a.score *= am;
  }

  const homeBoost = 6; // home-field advantage points
  let homePoss = clamp(50 + (h.possession - a.possession) / 2 + homeBoost / 4, 35, 65);

  const riskHome = 1 + (home.tactics.riskVsResult ?? 0) * 0.04;
  const riskAway = 1 + (away.tactics.riskVsResult ?? 0) * 0.04;
  const noise = (amp: number) => rng.normal(0, amp);
  const homexG = clamp(
    (h.attack / Math.max(40, a.defense)) * 1.05 * wx.shotAccuracy * spHome * riskHome
    + homeBoost / 18 + (tacticsWidth(home) ? 0.08 : 0) + noise(cfg.randomness * 1.2),
    0.15, 5.5,
  );
  const awayxG = clamp(
    (a.attack / Math.max(40, h.defense)) * 0.97 * wx.shotAccuracy * spAway * riskAway
    + noise(cfg.randomness * 1.2),
    0.1, 5,
  );
  const shotsHome = clamp(poisson(rng, homexG * 3.2 * wx.tempoMod) + Math.round(h.attack / 20), 4, 32);
  const shotsAway = clamp(poisson(rng, awayxG * 3 * wx.tempoMod) + Math.round(a.attack / 22), 3, 30);

  const homeGoals = poisson(rng, homexG);
  const awayGoals = poisson(rng, awayxG);

  const events: FootMatchEvent[] = [];
  // Goals: select scorer + minute + possibly assist
  const homeScorers = selectScorers(home, homeGoals, rng);
  const awayScorers = selectScorers(away, awayGoals, rng);
  const homeMinutes = distributeMinutes(homeGoals, rng);
  const awayMinutes = distributeMinutes(awayGoals, rng);
  homeScorers.forEach((sc, i) => {
    const minute = homeMinutes[i];
    events.push({ minute, type: 'goal', clubId: home.id, playerId: sc.scorerId, detail: `Gol di ${sc.scorerName} (${sc.scorerPos})` });
    if (sc.assistId) {
      const ap = home.players.find(p => p.id === sc.assistId);
      events.push({ minute, type: 'assist', clubId: home.id, playerId: sc.assistId, detail: `Assist di ${ap?.firstName} ${ap?.lastName}` });
    }
  });
  awayScorers.forEach((sc, i) => {
    const minute = awayMinutes[i];
    events.push({ minute, type: 'goal', clubId: away.id, playerId: sc.scorerId, detail: `Gol di ${sc.scorerName} (${sc.scorerPos})` });
    if (sc.assistId) {
      const ap = away.players.find(p => p.id === sc.assistId);
      events.push({ minute, type: 'assist', clubId: away.id, playerId: sc.assistId, detail: `Assist di ${ap?.firstName} ${ap?.lastName}` });
    }
  });
  const minutesPlayed: Record<string, number> = {};
  for (const club of [home, away]) {
    for (const id of club.tactics.starting11) {
      if (club.players.find(p => p.id === id && isAvailable(p))) minutesPlayed[id] = 90;
    }
  }

  // Cards
  for (const club of [home, away]) {
    const cards = poisson(rng, (club.tactics.aggression / 100) * 2.6 * wx.injuryRisk);
    for (let i = 0; i < cards; i++) {
      const minute = rng.int(5, 90);
      const playerId = pickDefender(club, rng) ?? pickStarter(club, rng);
      if (!playerId) continue;
      const p = club.players.find(x => x.id === playerId);
      const red = rng.bool(0.07);
      events.push({ minute, type: red ? 'red' : 'yellow', clubId: club.id, playerId, detail: red ? `Rossi a ${p?.firstName} ${p?.lastName}` : `Giallo a ${p?.firstName} ${p?.lastName}` });
      if (p && isAvailable(p)) {
        applyCard(p, red);
        if (red) minutesPlayed[p.id] = Math.min(minutesPlayed[p.id] ?? 90, minute);
      }
    }
  }
  // Substitutions: bring on 2-3 players from bench around minute 60-75
  for (const club of [home, away]) {
    const benchIds = club.tactics.bench.filter(id => {
      if (club.tactics.starting11.includes(id)) return false;
      const p = club.players.find(x => x.id === id);
      return !!p && isAvailable(p);
    });
    const nSubs = Math.min(3, benchIds.length, Math.max(0, rng.int(1, 3)));
    const minutes = rng.shuffle([58, 64, 72]).slice(0, nSubs);
    const outIds = club.tactics.starting11.filter(id => {
      const p = club.players.find(x => x.id === id);
      return p && isAvailable(p) && (minutesPlayed[id] ?? 0) > 50;
    }).sort((x, y) => (club.players.find(p => p.id === y)?.fatigue ?? 0) - (club.players.find(p => p.id === x)?.fatigue ?? 0)).slice(0, nSubs);
    for (let i = 0; i < nSubs; i++) {
      const outId = outIds[i];
      const inId = benchIds[i];
      if (!outId || !inId) continue;
      const offMin = minutes[i] ?? 65;
      minutesPlayed[outId] = Math.min(minutesPlayed[outId] ?? 90, offMin);
      minutesPlayed[inId] = 90 - offMin;
      events.push({ minute: offMin, type: 'sub', clubId: club.id, playerId: inId, detail: `${club.players.find(p => p.id === outId)?.lastName} ➡ ${club.players.find(p => p.id === inId)?.lastName}` });
    }
  }

  // Build result skeleton
  const result: FootMatchResult = {
    id: uid('m'), competition: compId, round, date,
    homeId: home.id, awayId: away.id,
    homeGoals, awayGoals,
    homeXg: roundTo(homexG, 2), awayXg: roundTo(awayxG, 2),
    possesionHome: roundTo(homePoss, 1),
    shotsHome, shotsAway,
    events: events.sort((a, b) => a.minute - b.minute),
    ratings: {},
    played: true,
  };

  // Injuries during match — only players who actually featured
  for (const club of [home, away]) {
    for (const p of club.players) {
      if ((minutesPlayed[p.id] ?? 0) < 15) continue;
      const injury = rollInjury(rng, cfg, p.fatigue, 'football', date, true);
      if (injury) {
        p.injured.push(injury);
        const minute = rng.int(15, Math.max(16, minutesPlayed[p.id] ?? 80));
        minutesPlayed[p.id] = Math.min(minutesPlayed[p.id] ?? 90, minute);
        events.push({ minute, type: 'injury', clubId: club.id, playerId: p.id, detail: `${p.firstName} ${p.lastName} fuori per ${injury.type} (${injury.expectedDays}g)` });
        p.advanced.injuries++;
        p.seasonStats.injuries++;
      }
    }
  }

  result.events = events.sort((a, b) => a.minute - b.minute);

  applyPlayerMatchStats(home, away, result, rng, cfg, homeGoals, awayGoals, minutesPlayed);
  applyPlayerMatchStats(away, home, result, rng, cfg, awayGoals, homeGoals, minutesPlayed);

  for (const club of [home, away]) {
    const won = (club === home) ? (homeGoals > awayGoals) : (awayGoals > homeGoals);
    const lost = (club === home) ? (homeGoals < awayGoals) : (awayGoals < homeGoals);
    for (const p of club.players) {
      const mins = minutesPlayed[p.id] ?? 0;
      if (mins <= 0) continue;
      p.fatigue = clamp(p.fatigue + Math.round((mins / 90) * 16 * wx.fatigueMod), 0, 100);
      p.form = clamp(p.form + (won ? 1 : lost ? -1 : 0), -3, 3);
      p.morale = clamp(p.morale + (won ? 4 : lost ? -4 : 0), 0, 100);
    }
    for (const p of club.players) {
      if (sittingOut.has(p.id) && p.suspended > 0) p.suspended -= 1;
    }
  }

  return result;
}

function resolveWeather(ctx: MatchSimContext | undefined, date: string, rng: Rng): MatchWeather {
  if (ctx?.weather) return ctx.weather;
  if (ctx?.save && ctx.matchId) {
    return ctx.save.flags
      ? (getFixtureWeather(ctx.save, ctx.matchId) ?? ensureFixtureWeather(ctx.save, ctx.matchId, rng))
      : rollMatchWeather(rng, Number(date.slice(5, 7)));
  }
  return rollMatchWeather(rng, Number(date.slice(5, 7)));
}

function tacticsWidth(club: FootClub): boolean {
  return club.tactics.width > 65;
}

function pickDefender(club: FootClub, rng: Rng): string | undefined {
  const cands = club.tactics.starting11
    .map(id => club.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p && isAvailable(p) && ['CB','LB','RB','LWB','RWB','CDM'].includes(p.position));
  if (cands.length === 0) return pickStarter(club, rng);
  const w = cands.map(p => ({ item: p.id, w: p.skills.defending + p.skills.physical * 0.4 + p.form + 2 }));
  return rng.weighted(w);
}

function pickStarter(club: FootClub, rng: Rng): string | undefined {
  const ids = club.tactics.starting11.filter(id => {
    const p = club.players.find(x => x.id === id);
    return p && isAvailable(p);
  });
  return ids.length ? rng.pick(ids) : undefined;
}

interface ScorerSelect { scorerId: string; scorerName: string; scorerPos: string; assistId?: string; }

function selectScorers(club: FootClub, goals: number, rng: Rng): ScorerSelect[] {
  const out: ScorerSelect[] = [];
  const starters = club.tactics.starting11
    .map(id => club.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p && isAvailable(p));
  const fwd = starters.filter(p => ['ST','CF','LW','RW','CAM'].includes(p.position));
  const mid = starters.filter(p => ['CM','CDM','LM','RM'].includes(p.position));
  const weakFootFactor = (p: FootPlayer) => 0.92 + (p.weakFoot ?? 3) * 0.03;
  // weights
  const weightedPool: { p: FootPlayer; w: number }[] = [
    ...fwd.map(p => ({ p, w: (p.skills.shooting * 1.0 + p.form * 2 + 8) * weakFootFactor(p) })),
    ...mid.map(p => ({ p, w: (p.skills.shooting * 0.3 + p.form + 1) * weakFootFactor(p) })),
  ];
  if (weightedPool.length === 0) {
    starters.forEach(p => weightedPool.push({ p, w: (1 + p.skills.shooting * 0.3) * weakFootFactor(p) }));
  }
  for (let i = 0; i < goals; i++) {
    if (weightedPool.length === 0) break;
    const scorer = rng.weighted(weightedPool.map(x => ({ item: x, w: x.w }))).p;
    const assistCandidate = starters.filter(p => p.id !== scorer.id);
    const assist = rng.bool(0.65) && assistCandidate.length
      ? rng.weighted(assistCandidate.map(p => ({ item: p, w: p.skills.passing * 0.8 + p.form + 2 })))
      : undefined;
    out.push({
      scorerId: scorer.id,
      scorerName: `${scorer.firstName} ${scorer.lastName}`,
      scorerPos: scorer.position,
      assistId: assist?.id,
    });
    // commit goals+assists history directly
    scorer.advanced.goals++;
    scorer.seasonStats.goals++;
    scorer.careerStats.goals++;
    if (assist) {
      assist.advanced.assists++;
      assist.seasonStats.assists++;
      assist.careerStats.assists++;
    }
  }
  return out;
}

function distributeMinutes(goals: number, rng: Rng): number[] {
  if (goals === 0) return [];
  const minutes: number[] = [];
  for (let i = 0; i < goals; i++) minutes.push(rng.int(3, 90));
  return minutes.sort((a, b) => a - b);
}

function applyPlayerMatchStats(
  club: FootClub,
  opp: FootClub,
  _result: FootMatchResult,
  rng: Rng,
  _cfg: DifficultyConfig,
  myGoals: number,
  oppGoals: number,
  minutesPlayed?: Record<string, number>,
): void {
  for (const p of club.players) {
    const minutes = minutesPlayed?.[p.id] ?? 0;
    if (minutes === 0) continue;
    p.advanced.appearances++;
    p.seasonStats.appearances++;
    p.careerStats.appearances++;
    p.advanced.minutes += minutes;
    p.seasonStats.minutes += minutes;
    p.careerStats.minutes += minutes;

    // rating: baseline by overall + team performance + own contributions
    const performanceDelta =
      (p.advanced.reds > 0 ? -1.4 : 0) +
      (myGoals - oppGoals) * 0.18 +
      rng.normal(0, 0.4);
    const rating = clamp(roundTo(5.6 + (p.overall - 68) * 0.018 + performanceDelta, 1), 4.5, 9.5);

    const prevAvg = p.advanced.avgRating;
    const prevApps = Math.max(1, p.advanced.appearances);
    p.advanced.avgRating = roundTo((prevAvg * (prevApps - 1) + rating) / prevApps, 2);
    p.seasonStats.avgRating = roundTo((p.seasonStats.avgRating * (p.seasonStats.appearances - 1) + rating) / Math.max(1, p.seasonStats.appearances), 2);

    // GK + clean sheet
    if (p.position === 'GK' && oppGoals === 0) {
      p.advanced.cleanSheets++;
      p.seasonStats.cleanSheets++;
    }
    _result.ratings[p.id] = rating;
  }
  // mark unused var to keep TS happy with above `opp` ref usage
  void opp;
}

export function applyResultToStanding(result: FootMatchResult, standings: { [clubId: string]: any }): void {
  const h = standings[result.homeId];
  const a = standings[result.awayId];
  if (!h || !a) return;
  h.played++; a.played++;
  h.gf += result.homeGoals; h.ga += result.awayGoals;
  a.gf += result.awayGoals; a.ga += result.homeGoals;
  if (result.homeGoals > result.awayGoals) {
    h.won++; a.lost++; h.pts += 3; h.form.unshift('W'); a.form.unshift('L');
  } else if (result.homeGoals < result.awayGoals) {
    a.won++; h.lost++; a.pts += 3; a.form.unshift('W'); h.form.unshift('L');
  } else {
    h.drawn++; a.drawn++; h.pts++; a.pts++; h.form.unshift('D'); a.form.unshift('D');
  }
  if (h.form.length > 5) h.form.length = 5;
  if (a.form.length > 5) a.form.length = 5;
}