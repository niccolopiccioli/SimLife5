/**
 * Tournament entry: main-draw cutoff, qualifying draw, wildcards, lucky loser.
 * Career start (#256) must grind Challenger / 250 Q instead of landing in slam MD.
 */
import type { Save, TennisPlayer, TennisTournament, TennisDrawMatch, TournamentCategory } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { generateTennisPlayer } from '@/data/demo/tennis';
import { simulateTennisMatch } from '@/engine/tennis/match';
import { emitNews } from '@/engine/common/news';
import { ensureTournamentConditions, withConditions } from '@/engine/tennis/conditions';

export type EntryPath = 'main' | 'qualifying' | 'ineligible';

export interface UserQualCampaign {
  tournamentId: string;
  wins: number;
  losses: number;
  rounds: number;
  qualified: boolean;
  eliminated: boolean;
  luckyLoser: boolean;
  wildcard: boolean;
}

export interface QualifyingOutcome {
  winners: TennisPlayer[];
  luckyLosers: TennisPlayer[];
  matches: TennisDrawMatch[];
  userQualified: boolean;
  userLuckyLoser: boolean;
}

export interface EntryReport {
  status: EntryPath;
  wildcard: boolean;
  directCutoff: number;
  qualCap: number;
  spots: number;
  rounds: number;
  fieldSize: number;
  hint: string;
  campaign: UserQualCampaign | null;
}

const QUAL_FLAG = 'tennis_qual_json';
const TOUR_MIN = 200;

export function qualifyingSpots(t: TennisTournament): number {
  switch (t.category) {
    case 'grand_slam': return 16;
    case 'atp1000': return 8;
    case 'atp500': return 4;
    case 'atp250': return 4;
    case 'challenger': return 8;
    case 'itf': return 8;
    case 'finals':
    case 'team_cup': return 0;
  }
}

export function directAccepts(t: TennisTournament): number {
  return Math.max(0, t.drawSize - qualifyingSpots(t));
}

export function qualifyingFieldSize(t: TennisTournament): number {
  return qualifyingSpots(t) * 4;
}

export function qualifyingRounds(t: TennisTournament): number {
  const spots = qualifyingSpots(t);
  if (spots <= 0) return 0;
  return 2;
}

export function qualifyingRankCap(t: TennisTournament): number {
  switch (t.category) {
    case 'grand_slam': return 192;
    case 'atp1000': return 140;
    case 'atp500': return 88;
    case 'atp250': return 120;
    case 'challenger': return 280;
    case 'itf': return 800;
    case 'finals': return 8;
    case 'team_cup': return 0;
  }
}

export function entryStatus(player: TennisPlayer, t: TennisTournament, isUser = false): EntryPath {
  if (t.category === 'finals' || t.category === 'team_cup') {
    return player.ranking <= 8 ? 'main' : 'ineligible';
  }
  if (player.injured.some(i => !i.recovered) || player.retired) return 'ineligible';
  if (player.ranking <= directAccepts(t)) return 'main';
  if (player.ranking <= qualifyingRankCap(t)) return 'qualifying';
  if (isUser && (t.category === 'challenger' || t.category === 'itf')) return 'qualifying';
  if (isUser && t.category === 'atp250' && player.ranking <= 300) return 'qualifying';
  return 'ineligible';
}

export function isWildcardEntry(player: TennisPlayer, t: TennisTournament, isUser: boolean): boolean {
  if (!isUser) return false;
  if (player.ranking <= qualifyingRankCap(t)) return false;
  const st = entryStatus(player, t, true);
  return st === 'qualifying';
}

export function entryLabel(status: EntryPath, wildcard = false): string {
  if (status === 'main') return 'Tabellone';
  if (status === 'qualifying') return wildcard ? 'Qualy (WC)' : 'Qualificazioni';
  return 'Fuori tabellone';
}

export function pointsForQualifying(category: TournamentCategory, roundsWon: number, qualified: boolean): number {
  const table: Record<TournamentCategory, number[]> = {
    grand_slam: [8, 25],
    atp1000: [8, 16],
    atp500: [4, 10],
    atp250: [3, 6],
    challenger: [1, 3],
    itf: [0, 1],
    finals: [0, 0],
    team_cup: [0, 0],
  };
  const row = table[category];
  if (qualified) return row[row.length - 1] ?? 0;
  if (roundsWon <= 0) return 0;
  return row[Math.min(roundsWon, row.length) - 1] ?? 0;
}

export function prizeForQualifying(category: TournamentCategory, qualified: boolean): number {
  const base: Record<TournamentCategory, number> = {
    grand_slam: 45_000,
    atp1000: 18_000,
    atp500: 10_000,
    atp250: 6_000,
    challenger: 1_200,
    itf: 400,
    finals: 0,
    team_cup: 0,
  };
  const v = base[category];
  return qualified ? v : Math.round(v * 0.35);
}

export function ensureTourDepth(save: Save, rng: Rng, min = TOUR_MIN): void {
  if (!save.tennis) return;
  const have = save.tennis.players.length;
  if (have >= min) return;
  const startRank = have + 1;
  for (let i = 0; i < min - have; i++) {
    save.tennis.players.push(generateTennisPlayer({ rng, ranking: startRank + i }));
  }
}

export function controlledTennisPlayer(save: Save): TennisPlayer | undefined {
  if (!save.tennis) return undefined;
  return save.tennis.players.find(p => p.id === save.controlledAthleteId || p.id === save.coachCareerId);
}

export function getUserQualCampaign(save: Save): UserQualCampaign | null {
  try {
    const raw = save.flags[QUAL_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as UserQualCampaign;
  } catch { /* ignore */ }
  return null;
}

export function setUserQualCampaign(save: Save, c: UserQualCampaign | null): void {
  if (!c) delete save.flags[QUAL_FLAG];
  else save.flags[QUAL_FLAG] = JSON.stringify(c);
}

export function initUserQualCampaign(save: Save, t: TennisTournament, wildcard: boolean): UserQualCampaign {
  const prev = getUserQualCampaign(save);
  if (prev && prev.tournamentId === t.id) return prev;
  const next: UserQualCampaign = {
    tournamentId: t.id,
    wins: 0,
    losses: 0,
    rounds: qualifyingRounds(t),
    qualified: false,
    eliminated: false,
    luckyLoser: false,
    wildcard,
  };
  setUserQualCampaign(save, next);
  return next;
}

export function describeEntry(save: Save, t: TennisTournament): EntryReport {
  const me = controlledTennisPlayer(save);
  const spots = qualifyingSpots(t);
  const rounds = qualifyingRounds(t);
  const fieldSize = qualifyingFieldSize(t);
  const directCutoff = directAccepts(t);
  const qualCap = qualifyingRankCap(t);
  if (!me) {
    return {
      status: 'ineligible', wildcard: false, directCutoff, qualCap, spots, rounds, fieldSize,
      hint: 'Nessun tennista controllato.', campaign: null,
    };
  }
  const status = entryStatus(me, t, true);
  const wildcard = isWildcardEntry(me, t, true);
  const campaign = getUserQualCampaign(save);
  const camp = campaign?.tournamentId === t.id ? campaign : null;
  let hint: string;
  if (status === 'main') {
    hint = `Accettazione diretta (taglio #${directCutoff}).`;
  } else if (status === 'qualifying') {
    const wc = wildcard ? ' Wildcard nel tabellone di qualificazione.' : '';
    hint = `${rounds} turni di qualifying per ${spots} posti. Taglio Q #${qualCap}.${wc}`;
  } else if (t.category === 'finals') {
    hint = 'Solo i primi 8 della Race accedono alle Finals.';
  } else {
    hint = `Serve ranking ≤ #${qualCap} per le qualificazioni (diretti ≤ #${directCutoff}).`;
  }
  return { status, wildcard, directCutoff, qualCap, spots, rounds, fieldSize, hint, campaign: camp };
}

export function userOptedOut(save: Save, t: TennisTournament): boolean {
  const flag = save.flags['play_' + t.id];
  return flag === false || flag === 0 || flag === '0';
}

export function userWantsToPlay(save: Save, t: TennisTournament): boolean {
  if (userOptedOut(save, t)) return false;
  const me = controlledTennisPlayer(save);
  if (!me) return false;
  return entryStatus(me, t, true) !== 'ineligible';
}

function healthy(p: TennisPlayer): boolean {
  return !p.retired && p.injured.every(i => i.recovered);
}

export function assembleEntryLists(
  save: Save,
  t: TennisTournament,
  includeUser: boolean,
): { direct: TennisPlayer[]; qualifying: TennisPlayer[] } {
  if (!save.tennis) return { direct: [], qualifying: [] };
  const me = controlledTennisPlayer(save);
  const pool = save.tennis.players.filter(healthy).slice().sort((a, b) => a.ranking - b.ranking);
  const spots = qualifyingSpots(t);
  const qSize = qualifyingFieldSize(t);
  const nDirect = directAccepts(t);

  const direct: TennisPlayer[] = [];
  const qualifying: TennisPlayer[] = [];
  for (const p of pool) {
    const isUser = !!me && p.id === me.id;
    if (isUser && !includeUser) continue;
    const st = entryStatus(p, t, isUser && includeUser);
    if (st === 'main' && direct.length < nDirect) direct.push(p);
    else if (st === 'qualifying' && qualifying.length < qSize) qualifying.push(p);
  }

  if (includeUser && me && healthy(me) && !direct.some(p => p.id === me.id) && !qualifying.some(p => p.id === me.id)) {
    const st = entryStatus(me, t, true);
    if (st === 'main' && direct.length < nDirect) direct.unshift(me);
    else if (st === 'qualifying') {
      if (qualifying.length >= qSize) qualifying.pop();
      qualifying.push(me);
    }
  }

  if (spots === 0) return { direct: pool.slice(0, t.drawSize), qualifying: [] };
  return { direct: direct.slice(0, nDirect), qualifying: qualifying.slice(0, qSize) };
}

export function runQualifying(
  save: Save,
  t: TennisTournament,
  rng: Rng,
  qField: TennisPlayer[],
): QualifyingOutcome {
  const spots = qualifyingSpots(t);
  const empty: QualifyingOutcome = {
    winners: [], luckyLosers: [], matches: [], userQualified: false, userLuckyLoser: false,
  };
  if (spots <= 0 || qField.length < 2 || !save.tennis) return empty;

  const userId = save.controlledAthleteId ?? save.coachCareerId;
  let field = qField.filter(healthy);
  if (field.length % 2 === 1) field = field.slice(0, field.length - 1);
  field = seededQualOrder(field);

  const matches: TennisDrawMatch[] = [];
  const lastRoundLosers: TennisPlayer[] = [];
  let current = field;
  let round = 0;
  const target = Math.min(spots, Math.max(1, Math.floor(field.length / 4) || spots));

  while (current.length > target && current.length > 1) {
    round++;
    const next: TennisPlayer[] = [];
    const roundLosers: TennisPlayer[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const p1 = current[i];
      const p2 = current[i + 1];
      if (!p1 || !p2) {
        if (p1) next.push(p1);
        continue;
      }
      const wx = ensureTournamentConditions(save, t, rng);
      const res = withConditions(wx, () =>
        simulateTennisMatch(0, [p1, p2], t.surface, 3, rng, save.settings.cfg),
      );
      const winner = p1.id === res.winnerId ? p1 : p2;
      const loser = p1.id === res.winnerId ? p2 : p1;
      matches.push({
        id: uid('qmatch'), round, player1Id: p1.id, player2Id: p2.id,
        winnerId: winner.id, score: res.score, sets: res.sets, stats: res.stats,
      });
      const lastRound = Math.ceil(current.length / 2) <= spots;
      applyQualMatch(save, winner, loser, t, round, lastRound);
      next.push(winner);
      roundLosers.push(loser);
    }
    current = next;
    lastRoundLosers.length = 0;
    lastRoundLosers.push(...roundLosers);
  }

  const winners = current.slice(0, spots);
  const luckyLosers: TennisPlayer[] = [];
  const withdraw = rng.bool(0.08) && lastRoundLosers.length > 0;
  if (withdraw && winners.length >= 1) {
    const drop = winners[winners.length - 1];
    const ll = lastRoundLosers.slice().sort((a, b) => a.ranking - b.ranking)[0];
    if (ll && drop.id !== ll.id) {
      winners[winners.length - 1] = ll;
      luckyLosers.push(ll);
    }
    void drop;
  }

  let userQualified = winners.some(p => p.id === userId);
  let userLuckyLoser = luckyLosers.some(p => p.id === userId);

  if (userId && !userQualified) {
    const userLostLast = lastRoundLosers.some(p => p.id === userId);
    if (userLostLast && rng.bool(0.16)) {
      const slot = winners.findIndex(p => p.id !== userId);
      const user = save.tennis.players.find(p => p.id === userId);
      if (slot >= 0 && user) {
        winners[Math.max(0, winners.length - 1)] = user;
        luckyLosers.push(user);
        userQualified = true;
        userLuckyLoser = true;
        emitNews(save, `Lucky loser: ${user.lastName} entra nel tabellone`,
          `Ripescaggio all'ultimo momento al ${t.name}.`, 'sport');
      }
    }
  }

  if (userId) {
    const user = save.tennis.players.find(p => p.id === userId);
    const camp = user ? initUserQualCampaign(save, t, isWildcardEntry(user, t, true)) : null;
    if (camp) {
      camp.qualified = userQualified;
      camp.luckyLoser = userLuckyLoser;
      camp.eliminated = !userQualified;
      setUserQualCampaign(save, camp);
    }
  }

  return { winners, luckyLosers, matches, userQualified, userLuckyLoser };
}

function seededQualOrder(players: TennisPlayer[]): TennisPlayer[] {
  const seeded = players.slice().sort((a, b) => a.ranking - b.ranking);
  const n = seeded.length;
  if (n < 4) return seeded;
  let order = [0, 1];
  while (order.length < n) {
    const next: number[] = [];
    for (const s of order) {
      next.push(s);
      next.push(order.length * 2 - 1 - s);
    }
    order = next;
  }
  return order.slice(0, n).map(i => seeded[i]).filter(Boolean);
}

function stackPoints(player: TennisPlayer, key: string, pts: number): void {
  const prev = player.pointsToDefend[key] ?? 0;
  player.rankingPoints = Math.max(0, player.rankingPoints - prev + pts);
  player.pointsToDefend[key] = pts;
  player.racePoints += pts;
}

function applyQualMatch(
  save: Save,
  winner: TennisPlayer,
  loser: TennisPlayer,
  t: TennisTournament,
  round: number,
  qualified: boolean,
): void {
  winner.seasonStats.matches++; winner.seasonStats.wins++;
  loser.seasonStats.matches++; loser.seasonStats.losses++;
  winner.careerStats.matches++; winner.careerStats.wins++;
  loser.careerStats.matches++; loser.careerStats.losses++;
  const surface = t.surface;
  winner.seasonStats.surfaceWins[surface]++;
  winner.seasonStats.surfaceMatches[surface]++;
  loser.seasonStats.surfaceMatches[surface]++;
  const ptsW = pointsForQualifying(t.category, round, qualified);
  const ptsL = pointsForQualifying(t.category, Math.max(0, round - 1), false);
  stackPoints(winner, `${t.id}_qr${round}`, ptsW);
  if (ptsL > 0) stackPoints(loser, `${t.id}_qr${round}`, ptsL);
  const userId = save.controlledAthleteId;
  if (userId && (winner.id === userId || loser.id === userId)) {
    const mineWon = winner.id === userId;
    const mine = mineWon ? winner : loser;
    emitNews(
      save,
      mineWon
        ? `${mine.lastName} passa il turno di qualifying al ${t.name}`
        : `${mine.lastName} esce nelle qualificazioni del ${t.name}`,
      `Q${round} · ranking #${mine.ranking}.`,
      'sport',
    );
    if (mineWon && mine.id === userId) save.finances.balance += prizeForQualifying(t.category, false);
  }
}

export function pickQualOpponent(save: Save, me: TennisPlayer, t: TennisTournament, rng: Rng): TennisPlayer | null {
  if (!save.tennis) return null;
  const { qualifying } = assembleEntryLists(save, t, true);
  const pool = qualifying.filter(p => p.id !== me.id);
  if (!pool.length) {
    const fallback = save.tennis.players
      .filter(p => p.id !== me.id && healthy(p) && p.ranking > directAccepts(t))
      .sort((a, b) => Math.abs(a.ranking - me.ranking) - Math.abs(b.ranking - me.ranking));
    return fallback[rng.int(0, Math.min(6, Math.max(0, fallback.length - 1)))] ?? fallback[0] ?? null;
  }
  pool.sort((a, b) => Math.abs(a.ranking - me.ranking) - Math.abs(b.ranking - me.ranking));
  return pool[rng.int(0, Math.min(5, pool.length - 1))] ?? pool[0] ?? null;
}

export function recordLiveQualResult(save: Save, t: TennisTournament, won: boolean, rng: Rng): UserQualCampaign {
  const me = controlledTennisPlayer(save);
  const wildcard = me ? isWildcardEntry(me, t, true) : false;
  const camp = initUserQualCampaign(save, t, wildcard);
  if (won) {
    camp.wins += 1;
    if (camp.wins >= camp.rounds) {
      camp.qualified = true;
      camp.eliminated = false;
    }
  } else {
    camp.losses += 1;
    if (camp.wins >= camp.rounds - 1 && rng.bool(0.16)) {
      camp.luckyLoser = true;
      camp.qualified = true;
      camp.eliminated = false;
    } else {
      camp.eliminated = true;
      camp.qualified = false;
    }
  }
  setUserQualCampaign(save, camp);
  return camp;
}

export function userInMainDraw(save: Save, t: TennisTournament): boolean {
  const me = controlledTennisPlayer(save);
  if (!me) return false;
  const st = entryStatus(me, t, true);
  if (st === 'main') return true;
  const camp = getUserQualCampaign(save);
  return !!camp && camp.tournamentId === t.id && camp.qualified;
}
