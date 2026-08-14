/**
 * Track user club progress in cups (national + continental).
 */
import type { Save, FootMatchResult, FootCompetition } from '@/types';
import { cupTieWinner, formatCupScore } from '@/engine/football/cup';

export interface CupTie {
  round: string;
  date: string;
  opponentId: string;
  opponentName: string;
  home: boolean;
  played: boolean;
  score?: string;
  won?: boolean;
  matchId: string;
}

export interface CupRun {
  competitionId: string;
  name: string;
  cupType?: string;
  status: 'active' | 'eliminated' | 'champion' | 'not_entered';
  currentRound?: string;
  ties: CupTie[];
  nextMatch?: CupTie;
}

export function getCupRuns(save: Save): CupRun[] {
  if (!save.football || !save.clubId) return [];
  const clubId = save.clubId;
  const cups = save.football.competitions.filter(c => c.kind === 'cup');
  const runs: CupRun[] = [];

  for (const cup of cups) {
    const entered = cup.clubs.includes(clubId)
      || cup.schedule.some(m => m.homeId === clubId || m.awayId === clubId);
    if (!entered) {
      runs.push({
        competitionId: cup.id, name: cup.name, cupType: cup.cupType,
        status: 'not_entered', ties: [],
      });
      continue;
    }

    const myMatches = cup.schedule
      .filter(m => m.homeId === clubId || m.awayId === clubId)
      .sort((a, b) => a.date.localeCompare(b.date));

    const ties: CupTie[] = myMatches.map(m => toTie(save, m, clubId));
    let status: CupRun['status'] = 'active';
    const lastPlayed = [...ties].reverse().find(t => t.played);
    if (lastPlayed && lastPlayed.won === false) status = 'eliminated';
    const winner = cupWinnerId(cup);
    if (winner === clubId) status = 'champion';
    else if (winner && status === 'active' && myMatches.every(m => m.played)) {
      // finished all ties but not winner
      if (lastPlayed && lastPlayed.won === false) status = 'eliminated';
    }

    const nextMatch = ties.find(t => !t.played);
    runs.push({
      competitionId: cup.id,
      name: cup.name,
      cupType: cup.cupType,
      status,
      currentRound: nextMatch?.round ?? lastPlayed?.round,
      ties,
      nextMatch,
    });
  }
  return runs;
}

function toTie(save: Save, m: FootMatchResult, clubId: string): CupTie {
  const home = m.homeId === clubId;
  const oppId = home ? m.awayId : m.homeId;
  const opp = save.football!.clubs.find(c => c.id === oppId);
  let won: boolean | undefined;
  if (m.played) {
    const winner = cupTieWinner(m);
    won = winner ? winner === clubId : undefined;
  }
  return {
    round: m.round,
    date: m.date,
    opponentId: oppId,
    opponentName: opp?.name ?? (oppId === '__tbd' ? 'TBD' : oppId),
    home,
    played: m.played,
    score: m.played ? formatCupScore(m) : undefined,
    won: m.played ? won : undefined,
    matchId: m.id,
  };
}

function cupWinnerId(cup: FootCompetition): string | undefined {
  const finals = cup.schedule.filter(m => /final/i.test(m.round) && m.played);
  if (!finals.length) return undefined;
  const f = finals[finals.length - 1];
  if (f.homeGoals > f.awayGoals) return f.homeId;
  if (f.awayGoals > f.homeGoals) return f.awayId;
  return f.homeId;
}

export function statusLabel(s: CupRun['status']): string {
  return ({
    active: 'In corsa',
    eliminated: 'Eliminati',
    champion: 'Campioni',
    not_entered: 'Non iscritti',
  })[s];
}
