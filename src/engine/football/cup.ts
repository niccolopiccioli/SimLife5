import type { FootCompetition, FootMatchResult } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { addDays } from '@/lib/util/date';

/**
 * Knockout cup engine. Rounds are pre-seeded as a single-elimination bracket:
 * round 1 pairs are drawn up front, later rounds are filled with winners as
 * the tournament progresses (`resolveCupBracket`). Works for any power-of-two
 * participant count (8, 16, 32…). Draws go to extra time then penalties.
 */

export const CUP_TBD = '__tbd';

export const CUP_ROUND_NAMES = ['32esimi', '16esimi', 'Ottavi', 'Quarti', 'Semifinale', 'Finale'] as const;

/** Round 1 pairs strongest vs weakest (seeded bracket), rest deterministic. */
export function buildCupSchedule(
  compId: string,
  clubIds: string[],
  today: string,
  opts?: { firstDateOffset?: number; roundGapDays?: number },
): { schedule: FootMatchResult[]; roundsRemaining: number } {
  const n = clubIds.length;
  const rounds = Math.log2(n);
  const nameFor = (r: number) => CUP_ROUND_NAMES[CUP_ROUND_NAMES.length - rounds + r];
  const gap = opts?.roundGapDays ?? 21;
  const firstOffset = opts?.firstDateOffset ?? 3;
  const schedule: FootMatchResult[] = [];
  const round = (i: number): string => nameFor(i);

  for (let r = 0; r < rounds; r++) {
    const teamsThisRound = n / Math.pow(2, r);
    const date = addDays(today, firstOffset + r * gap);
    const isFirst = r === 0;
    for (let k = 0; k < teamsThisRound / 2; k++) {
      const homeId = isFirst ? clubIds[k * 2] : CUP_TBD;
      const awayId = isFirst ? clubIds[k * 2 + 1] : CUP_TBD;
      schedule.push({
        id: uid(`m_${compId}`), competition: compId, round: round(r), date,
        homeId, awayId, homeGoals: 0, awayGoals: 0,
        homeXg: 0, awayXg: 0, possesionHome: 0, shotsHome: 0, shotsAway: 0,
        events: [], ratings: {}, played: false,
      });
    }
  }
  return { schedule, roundsRemaining: rounds };
}

function poisson(rng: Rng, lambda: number): number {
  const L = Math.exp(-Math.max(0.01, lambda));
  let k = 0, p = 1;
  do { k++; p *= rng.next(); } while (p > L);
  return k - 1;
}

function shootout(rng: Rng): { home: number; away: number } {
  let home = 0, away = 0;
  for (let i = 0; i < 5; i++) {
    if (rng.bool(0.74)) home++;
    if (rng.bool(0.74)) away++;
    const left = 4 - i;
    if (home > away + left || away > home + left) break;
  }
  while (home === away) {
    const h = rng.bool(0.72);
    const a = rng.bool(0.72);
    if (h) home++;
    if (a) away++;
  }
  return { home, away };
}

/** If a played cup tie is still level, run extra time then a penalty shootout. */
export function decideCupDraw(m: FootMatchResult, rng: Rng): void {
  if (!m.played) return;
  if (m.homeId === CUP_TBD || m.awayId === CUP_TBD) return;
  if (m.homeGoals !== m.awayGoals) {
    m.decidedBy = m.decidedBy ?? 'regular';
    return;
  }
  if (m.decidedBy === 'penalties' && m.penalties) return;

  const homeEt = poisson(rng, Math.max(0.18, (m.homeXg || 1) * 0.22));
  const awayEt = poisson(rng, Math.max(0.18, (m.awayXg || 1) * 0.22));
  if (homeEt > 0) {
    m.homeGoals += homeEt;
    m.events.push({ minute: 105, type: 'goal', clubId: m.homeId, detail: `suppl. ×${homeEt}` });
  }
  if (awayEt > 0) {
    m.awayGoals += awayEt;
    m.events.push({ minute: 108, type: 'goal', clubId: m.awayId, detail: `suppl. ×${awayEt}` });
  }
  if (m.homeGoals !== m.awayGoals) {
    m.decidedBy = 'extra_time';
    return;
  }
  const pens = shootout(rng);
  m.penalties = pens;
  m.decidedBy = 'penalties';
  m.events.push({
    minute: 121,
    type: 'chance',
    clubId: pens.home > pens.away ? m.homeId : m.awayId,
    detail: `dcr ${pens.home}-${pens.away}`,
  });
}

export function cupTieWinner(m: FootMatchResult): string | null {
  if (!m.played) return null;
  if (m.homeId === CUP_TBD || m.awayId === CUP_TBD) return null;
  if (m.homeGoals > m.awayGoals) return m.homeId;
  if (m.awayGoals > m.homeGoals) return m.awayId;
  if (m.penalties) {
    if (m.penalties.home > m.penalties.away) return m.homeId;
    if (m.penalties.away > m.penalties.home) return m.awayId;
  }
  return null;
}

export function formatCupScore(m: FootMatchResult): string {
  const base = `${m.homeGoals}-${m.awayGoals}`;
  if (m.decidedBy === 'penalties' && m.penalties) {
    return `${base} (${m.penalties.home}-${m.penalties.away} dcr)`;
  }
  if (m.decidedBy === 'extra_time') return `${base} dts`;
  return base;
}

/**
 * Advance the bracket: after the current round is fully played, fills the
 * placeholders of the following round with the winners (in fixture order).
 * Level ties go to extra time / penalties.
 */
export function resolveCupBracket(comp: FootCompetition, rng: Rng): void {
  const groups = groupByRound(comp.schedule);
  for (const g of groups) {
    for (const m of g) {
      if (m.played && m.homeGoals === m.awayGoals && !m.penalties) decideCupDraw(m, rng);
    }
  }
  for (let i = 1; i < groups.length; i++) {
    const prev = groups[i - 1];
    const next = groups[i];
    if (!prev.length || !next.length) continue;
    if (!prev.every(m => m.played)) continue;
    if (next.some(m => m.homeId !== CUP_TBD || m.awayId !== CUP_TBD)) continue;
    const winners = prev.map(m => {
      decideCupDraw(m, rng);
      return cupTieWinner(m) ?? m.homeId;
    });
    next.forEach((m, k) => {
      m.homeId = winners[k * 2];
      m.awayId = winners[k * 2 + 1];
    });
    break;
  }
  comp.roundsRemaining = countUnplayedRounds(comp.schedule);
}

export function cupWinner(comp: FootCompetition): string | null {
  const finalGroup = groupByRound(comp.schedule).find(g => g[0]?.round === 'Finale');
  const f = finalGroup?.[0];
  if (!f || !f.played) return null;
  return cupTieWinner(f);
}

function groupByRound(matches: FootMatchResult[]): FootMatchResult[][] {
  const order = new Map<string, number>(CUP_ROUND_NAMES.map((name, i) => [name, i]));
  const groups: FootMatchResult[][] = CUP_ROUND_NAMES.map(() => []);
  for (const m of matches) {
    groups[order.get(m.round) ?? 0].push(m);
  }
  return groups;
}

function countUnplayedRounds(matches: FootMatchResult[]): number {
  const rounds = groupByRound(matches);
  let remaining = 0;
  for (const g of rounds) {
    if (g.length && g.some(m => !m.played)) remaining++;
  }
  return remaining;
}
