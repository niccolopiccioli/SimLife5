import type {
  Save, TennisPlayer, TennisTournament, TennisDrawMatch, Surface,
} from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { simulateTennisMatch, type TennisMatchResult } from './match';
import { ensureTournamentConditions, withConditions } from '@/engine/tennis/conditions';
import { emitNews, newsTemplates } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { pointsForRound, prizeForRound, categoryRank, buildTennisCalendar } from '@/data/demo/tennis';
import { controlledTennisPlayer, entryStatus } from '@/engine/tennis/qualifying';
import { getTourRun } from '@/engine/tennis/draw';

export interface TennisTournamentOutcome {
  tournamentId: string;
  winnerId: string;
  winnerName: string;
  runnerUpId: string;
  matches: TennisDrawMatch[];
  rounds: number;
}

export function simulateTournament(
  save: Save, tournament: TennisTournament, rng: Rng,
  entrants: TennisPlayer[],
): TennisTournamentOutcome {
  // Seeded draw: top N by ranking; if draw bigger than the entrants pool,
  // fill with the next-ranked available players (simulating qualifying spots).
  const userId = save.controlledAthleteId;
  const user = userId ? entrants.find(p => p.id === userId) : undefined;
  const userPlays = !!(user && user.injured.length === 0 && !user.retired);
  let draw = entrants.filter(p => p.injured.length === 0 && !p.retired && p.id !== userId);
  draw.sort((a, b) => a.ranking - b.ranking);
  draw = draw.slice(0, tournament.drawSize - (userPlays ? 1 : 0));
  if (userPlays && user) draw.push(user);
  if (draw.length < tournament.drawSize) {
    const seededIds = new Set(draw.map(p => p.id));
    const others = save.tennis!.players
      .filter(p => !seededIds.has(p.id) && p.injured.length === 0)
      .sort((a, b) => a.ranking - b.ranking)
      .slice(0, tournament.drawSize - draw.length);
    draw = [...draw, ...others].slice(0, tournament.drawSize);
  }
  draw = seededBracket(draw);

  const matches: TennisDrawMatch[] = [];
  let round = 0;
  let current = draw;
  const wx = ensureTournamentConditions(save, tournament, rng);

  while (current.length > 1) {
    round++;
    const next: TennisPlayer[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const p1 = current[i];
      const p2 = current[i + 1];
      if (!p1 || !p2) continue;
      const res = withConditions(wx, () =>
        simulateTennisMatch(0, [p1, p2], tournament.surface, tournament.bestOf, rng, save.settings.cfg),
      );
      const winner = p1.id === res.winnerId ? p1 : p2;
      const loser = p1.id === res.winnerId ? p2 : p1;
      matches.push({
        id: uid('tmatch'), round, player1Id: p1.id, player2Id: p2.id,
        winnerId: winner.id, score: res.score,
        sets: res.sets, stats: res.stats,
      });
      applyMatchToSeason(save, p1, p2, res, tournament);
      maybeEmitMatchNews(save, p1, p2, res, tournament);
      next.push(winner);
    }
    current = next;
    recomputeRanking(save);
  }
  const champion = current[0];
  const finalMatch = matches.find(m => m.round === round && m.winnerId === champion.id);
  const runnerUp = save.tennis!.players.find(p => p.id === (finalMatch?.player1Id === champion.id ? finalMatch.player2Id : finalMatch?.player1Id));
  if (champion) {
    champion.titles++;
    champion.seasonStats.titles++;
    champion.careerStats.titles++;
    if (tournament.category === 'grand_slam') {
      champion.slams++;
      champion.seasonStats.slams++;
      champion.careerStats.slams++;
    }
    champion.reputation = adjustReputation(champion.reputation, tournament.category === 'grand_slam' ? 4 : 1.6);
    emitNews(save, newsTemplates.slam(`${champion.firstName} ${champion.lastName}`, tournament.name), `${champion.firstName} ${champion.lastName} vince il ${tournament.name}!`, 'sport');
  }

  // Award points + prize money per eliminated round
  for (const m of matches) {
    const loserId = m.player1Id === m.winnerId ? m.player2Id : m.player1Id;
    const loser = save.tennis!.players.find(p => p.id === loserId);
    if (loser) {
      const ptsL = pointsForRound(tournament.category, m.round, tournament.drawSize);
      awardRankingPoints(loser, tournament.id, ptsL);
      const prize = prizeForRound(tournament.category, m.round, tournament.drawSize);
      if (loser.id === save.controlledAthleteId) save.finances.balance += prize;
    }
  }
  if (champion) {
    const champPoints = pointsForRound(tournament.category, round, tournament.drawSize);
    awardRankingPoints(champion, tournament.id, champPoints);
    const prize = prizeForRound(tournament.category, round, tournament.drawSize);
    if (champion.id === save.controlledAthleteId) save.finances.balance += prize;
  }

  recomputeRanking(save);
  return {
    tournamentId: tournament.id,
    winnerId: champion.id,
    winnerName: `${champion.firstName} ${champion.lastName}`,
    runnerUpId: runnerUp?.id ?? '',
    matches,
    rounds: round,
  };
}

/** Standard single-elimination seeded bracket: top seed plays lowest first. */
function seededBracket(players: TennisPlayer[]): TennisPlayer[] {
  if (players.length < 4) return players;
  const seeded = players.slice();
  // Apply classical interleave: 1 vs n, 2 vs (n-1) for first round, then re-pair.
  const n = seeded.length;
  const positions = new Array<TennisPlayer>(n);
  // Recursive seeding helper computing seed order
  const order = generateSeedOrder(n);
  for (let slot = 0; slot < n; slot++) {
    positions[slot] = seeded[order[slot]];
  }
  return positions;
}

/** Recursively generate the canonical seeded positions for an n-player draw. */
function generateSeedOrder(n: number): number[] {
  // Build the canonical bracket slot for each seed i (0-based): seed 0 → slot 0,
  // seed 1 → slot n/2, seed 2 → slot n/4, …
  let order = [0, 1];
  while (order.length < n) {
    const next: number[] = [];
    for (const s of order) {
      next.push(s);
      next.push(order.length * 2 - 1 - s);
    }
    order = next;
  }
  return order.slice(0, n);
}

function applyMatchToSeason(save: Save, p1: TennisPlayer, p2: TennisPlayer, res: TennisMatchResult, tournament: TennisTournament): void {
  const winner = p1.id === res.winnerId ? p1 : p2;
  const loser = p1.id === res.winnerId ? p2 : p1;
  const idxW = winner === p1 ? 0 : 1;
  const idxL = loser === p1 ? 0 : 1;
  winner.seasonStats.matches++; winner.seasonStats.wins++;
  loser.seasonStats.matches++; loser.seasonStats.losses++;
  winner.careerStats.matches++; winner.careerStats.wins++;
  loser.careerStats.matches++; loser.careerStats.losses++;
  winner.seasonStats.aces += res.stats.aces[idxW];
  loser.seasonStats.aces += res.stats.aces[idxL];
  winner.seasonStats.breakPointsConverted += res.stats.breakPoints[idxW];
  loser.seasonStats.breakPointsConverted += res.stats.breakPoints[idxL];
  winner.seasonStats.breakPointsFaced += res.stats.breakPointsFaced[idxW];
  loser.seasonStats.breakPointsFaced += res.stats.breakPointsFaced[idxL];
  const surface = tournament.surface as 'hard' | 'clay' | 'grass';
  winner.seasonStats.surfaceWins[surface]++;
  winner.seasonStats.surfaceMatches[surface]++;
  loser.seasonStats.surfaceMatches[surface]++;
  void save;
}

function maybeEmitMatchNews(save: Save, p1: TennisPlayer, p2: TennisPlayer, res: TennisMatchResult, t: TennisTournament): void {
  if (!save.controlledAthleteId) return;
  if (res.winnerId !== save.controlledAthleteId && res.loserId !== save.controlledAthleteId) return;
  const mineWon = res.winnerId === save.controlledAthleteId;
  const mine = (p1.id === save.controlledAthleteId) ? p1 : p2;
  if (mineWon) {
    emitNews(save, `Vittoria per ${mine.firstName} ${mine.lastName} al ${t.name}`, `Risultato: ${res.score}.`, 'sport');
  } else {
    emitNews(save, `Sconfitta di ${mine.firstName} ${mine.lastName} al ${t.name}`, `Eliminato/a con ${res.score}.`, 'sport');
  }
}

export function awardRankingPoints(player: TennisPlayer, tournamentId: string, pts: number): void {
  const prev = player.pointsToDefend[tournamentId] ?? 0;
  player.rankingPoints = Math.max(0, player.rankingPoints - prev + pts);
  player.pointsToDefend[tournamentId] = pts;
  player.racePoints += pts;
}

export function expireDefendedPoints(player: TennisPlayer): void {
  let drop = 0;
  for (const pts of Object.values(player.pointsToDefend)) drop += pts;
  player.rankingPoints = Math.max(0, player.rankingPoints - drop);
  player.pointsToDefend = {};
}

/** Eventi obbligatori per ranking: top 30 → Slam + Masters 1000, top 8 → ATP Finals. */
export function isMandatoryEntry(player: TennisPlayer, t: TennisTournament): boolean {
  if (t.category === 'grand_slam' || t.category === 'atp1000') return player.ranking <= 30;
  if (t.category === 'finals' && !t.name.startsWith('Next Gen')) return player.ranking <= 8;
  return false;
}

/** Totale punti attualmente in scadenza (da difendere nelle prossime settimane). */
export function totalPointsToDefend(player: TennisPlayer): number {
  return Object.values(player.pointsToDefend ?? {}).reduce((s, n) => s + n, 0);
}

/** Pressione mediatica quando il giocatore salta un torneo con punti da difendere. */
export function applySkipPressure(save: Save, p: TennisPlayer, t: TennisTournament, lostPoints: number): void {
  const important = t.category === 'grand_slam' || t.category === 'atp1000';
  p.reputation = Math.max(0, p.reputation - (important ? 3 : 1));
  p.confidence = Math.max(0, p.confidence - 5);
  p.morale = Math.max(0, p.morale - 2);
  const isMine = p.id === save.controlledAthleteId || p.id === save.coachCareerId;
  const who = isMine ? 'Il tuo team' : `${p.firstName} ${p.lastName}`;
  emitNews(
    save,
    isMine ? `Hai saltato il ${t.name}` : `${p.lastName} salta il ${t.name}`,
    `${who} perde ${lostPoints} punti difesi. ${important ? 'La stampa attacca la scelta: reputazione e fiducia in calo.' : 'Una scelta che fa discutere gli addetti ai lavori.'}`,
    'sport',
  );
}

export function tournamentsOnDate(save: Save, date: string): TennisTournament[] {
  if (!save.tennis) return [];
  return save.tennis.calendar
    .filter(c => c.date === date)
    .map(c => save.tennis!.tournaments.find(t => t.id === c.tournamentId))
    .filter((t): t is TennisTournament => !!t)
    .sort((a, b) => categoryRank(b.category) - categoryRank(a.category));
}

/** Slam / Masters / Finals unless skipped or ineligible; 500/250/team only if signed up. One event per week. */
export function pickUserTournament(save: Save, events: TennisTournament[]): TennisTournament | null {
  if (!events.length) return null;
  const me = controlledTennisPlayer(save);
  const eligible = (t: TennisTournament) => !me || entryStatus(me, t, true) !== 'ineligible';
  const signed = events.filter(t => {
    const f = save.flags['play_' + t.id];
    return (f === true || f === 1 || f === '1') && eligible(t);
  });
  if (signed.length) {
    return signed.slice().sort((a, b) => categoryRank(b.category) - categoryRank(a.category))[0];
  }
  const majors = events.filter(t => {
    const f = save.flags['play_' + t.id];
    if (f === false || f === 0 || f === '0') return false;
    if (!eligible(t)) return false;
    return t.category === 'grand_slam' || t.category === 'atp1000'
      || (t.category === 'finals' && !t.name.startsWith('Next Gen'));
  });
  if (!majors.length) return null;
  return majors.slice().sort((a, b) => categoryRank(b.category) - categoryRank(a.category))[0];
}

export function currentOrNextTournament(save: Save): TennisTournament | null {
  if (!save.tennis) return null;
  const from = save.world.date;
  const me = controlledTennisPlayer(save);
  const dates = [...new Set(
    save.tennis.calendar.filter(c => c.date >= from).map(c => c.date),
  )].sort();
  const doneId = (() => {
    const run = getTourRun(save);
    return run && (run.eliminated || run.champion) ? run.tournamentId : null;
  })();
  for (const date of dates) {
    const events = tournamentsOnDate(save, date).filter(t => t.id !== doneId);
    const playable = me
      ? events.filter(t => entryStatus(me, t, true) !== 'ineligible')
      : events;
    const picked = pickUserTournament(save, playable.length ? playable : events);
    if (picked && (!me || entryStatus(me, picked, true) !== 'ineligible')) return picked;
    if (playable[0]) return playable[0];
  }
  return null;
}

export function recomputeRanking(save: Save): void {
  if (!save.tennis) return;
  const players = save.tennis.players.slice().sort((a, b) => b.rankingPoints - a.rankingPoints);
  players.forEach((p, i) => {
    p.ranking = i + 1;
    if (p.bestRanking === 0 || p.ranking < p.bestRanking) p.bestRanking = p.ranking;
  });
}

/** Posizione proiettata se il giocatore guadagnasse extraPts (ranking live). */
export function projectedRank(save: Save, player: TennisPlayer, extraPts: number): number {
  if (!save.tennis) return player.ranking;
  const target = player.rankingPoints + extraPts;
  let above = 0;
  for (const p of save.tennis.players) {
    if (p.id !== player.id && p.rankingPoints > target) above++;
  }
  return above + 1;
}

export function nextTournamentDate(save: Save, after?: string): string | null {
  if (!save.tennis) return null;
  const from = after ?? save.world.date;
  return save.tennis.calendar.filter(c => c.date >= from).slice().sort((a, b) => (a.date < b.date ? -1 : 1))[0]?.date ?? null;
}

export function isTennisSeasonEnd(save: Save): boolean {
  if (!save.tennis) return false;
  const last = save.tennis.calendar.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  return last != null && save.world.date > last.date;
}

export function endTennisSeason(save: Save, rng: Rng): void {
  if (!save.tennis) return;
  const top = save.tennis.players.slice().sort((a, b) => a.ranking - b.ranking)[0];
  if (top) emitNews(save, newsTemplates.wonTitle(`${top.firstName} ${top.lastName}`), `${top.firstName} ${top.lastName} chiude la stagione al n.${top.ranking}.`, 'sport');
  for (const p of save.tennis.players) {
    p.history.push({ season: save.world.season, titles: p.seasonStats.titles, slams: p.seasonStats.slams, yearEndRank: p.ranking });
    p.seasonStats = {
      matches: 0, wins: 0, losses: 0, titles: 0, slams: 0, aces: 0,
      breakPointsConverted: 0, breakPointsFaced: 0,
      surfaceWins: { hard: 0, clay: 0, grass: 0 },
      surfaceMatches: { hard: 0, clay: 0, grass: 0 },
    };
    p.racePoints = 0;
  }
  save.world.season++;
  save.world.year++;
  const newStart = `${save.world.year}-01-02`;
  save.world.date = newStart;
  save.tennis.calendar = buildTennisCalendar(save.tennis.tournaments, save.world.year);
  recomputeRanking(save);
  void rng;
}