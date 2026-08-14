import type { Save, FootCompetition, FootClub } from '@/types';
import { Rng } from '@/lib/util/rng';
import { addDays } from '@/lib/util/date';
import { round } from '@/lib/util/math';
import { simulateFootballMatch, applyResultToStanding } from './match';
import { resolveCupBracket, cupWinner, buildCupSchedule, decideCupDraw, formatCupScore, cupTieWinner } from './cup';
import { emitNews, newsTemplates } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { uid } from '@/lib/util/id';
import {
  buildLeagueSchedule, continentalQualifiers, clubObjectives, NATION_LAYOUTS,
  buildCup, pickNationalCupClubs, nationalCupId, nationalCupName,
} from '@/data/demo/football';
import { recomputeRoundsRemaining } from './liveMatch';

/**
 * Advance the football world by `days` calendar days. This is the per-sport
 * "tick". Returns events that happened, so the time engine can serialise the
 * headlines for the user.
 */
export interface FootballDayOutcome {
  matches: ReturnType<typeof simulateFootballMatch>[];
  cupMatches: ReturnType<typeof simulateFootballMatch>[];
}

export function stepFootballDays(save: Save, days: number, rng: Rng): FootballDayOutcome {
  if (!save.football) return { matches: [], cupMatches: [] };
  ensureNationalCups(save);
  const out: FootballDayOutcome = { matches: [], cupMatches: [] };
  const clubById = new Map(save.football.clubs.map(c => [c.id, c]));
  let currentDate = save.world.date;
  const end = addDays(currentDate, days);
  let guard = 0;
  while (currentDate < end && guard < 400) {
    for (const comp of save.football.competitions) {
      if (comp.kind === 'cup') resolveCupBracket(comp, rng);
      const matches = comp.schedule.filter(m => m.date === currentDate && !m.played);
      if (matches.length === 0) continue;
      for (let i = 0; i < matches.length; i += 8) {
        const batch = matches.slice(i, i + 8);
        for (const m of batch) {
          const home = clubById.get(m.homeId);
          const away = clubById.get(m.awayId);
          if (!home || !away) { m.played = true; continue; }
          const res = simulateFootballMatch(home, away, m.competition, m.round, m.date, rng, save.settings.cfg, { save, matchId: m.id });
          out[comp.kind === 'cup' ? 'cupMatches' : 'matches'].push(res);
          m.homeGoals = res.homeGoals; m.awayGoals = res.awayGoals;
          m.homeXg = res.homeXg; m.awayXg = res.awayXg;
          m.possesionHome = res.possesionHome; m.shotsHome = res.shotsHome; m.shotsAway = res.shotsAway;
          m.played = true;
          m.events = res.events;
          m.ratings = res.ratings;
          if (comp.kind === 'cup') decideCupDraw(m, rng);
          if (comp.kind === 'league') {
            const idx = comp.standings.findIndex(s => s.clubId === home.id);
            if (idx >= 0) {
              const map = Object.fromEntries(comp.standings.map(s => [s.clubId, s]));
              applyResultToStanding(m, map);
            }
          } else {
            comp.roundsRemaining = Math.max(0, comp.roundsRemaining - 1);
          }
          if (save.clubId && (home.id === save.clubId || away.id === save.clubId)) {
            const mine = save.clubId === home.id ? home : away;
            const other = save.clubId === home.id ? away : home;
            const myGoals = save.clubId === home.id ? m.homeGoals : m.awayGoals;
            const otherGoals = save.clubId === home.id ? m.awayGoals : m.homeGoals;
            const score = comp.kind === 'cup' ? formatCupScore(m) : `${m.homeGoals}-${m.awayGoals}`;
            const cupW = comp.kind === 'cup' ? cupTieWinner(m) : null;
            const won = cupW ? cupW === save.clubId : myGoals > otherGoals;
            const lost = cupW ? cupW !== save.clubId : myGoals < otherGoals;
            if (won) emitNews(save, newsTemplates.wonMatch(mine.name, other.name, score), `Risultato in ${comp.name}.`, 'sport');
            else if (lost) emitNews(save, newsTemplates.lostMatch(mine.name, other.name, score), `Risultato in ${comp.name}.`, 'sport');
            else emitNews(save, newsTemplates.drewMatch(mine.name, other.name, score), `Risultato in ${comp.name}.`, 'sport');
            const mineClub = clubById.get(save.clubId);
            if (mineClub) {
              const d = won ? 2.4 : lost ? -1.8 : 0.6;
              mineClub.reputation = adjustReputation(mineClub.reputation, d);
            }
          }
        }
      }
      if (comp.kind === 'league') recomputeRoundsRemaining(comp);
    }
    naturalDayTick(save);
    currentDate = addDays(currentDate, 1);
    save.world.date = currentDate;
    save.world.dayIndex++;
    guard++;
    if (save.decisions.length > 0) break;
  }
  return out;
}

function naturalDayTick(save: Save): void {
  for (const club of save.football!.clubs) {
    for (const p of club.players) {
      p.fatigue = Math.max(0, p.fatigue - 5);
      if (p.injured.length) {
        p.injured = p.injured.map(i => ({ ...i, elapsedDays: i.elapsedDays + 1, recovered: i.elapsedDays + 1 >= i.expectedDays })).filter(i => i.elapsedDays < i.expectedDays + 7);
      }
    }
  }
}

/** Compute controlled club's projected monthly income (sponsor + tickets). */
export function recomputeFootballFinances(save: Save): void {
  if (!save.football || !save.clubId) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return;
  // Monthly income: tickets ~ rep * 100k + sponsor revenues (from Save.sponsors)
  const ticketIncome = round((club.reputation / 100) * 1_200_000 * (club.stadiumCapacity / 40000));
  const sponsorIncome = save.sponsors.reduce((s, d) => s + d.annualValue, 0) / 12;
  save.finances.projectedMonthlyIncome = round(ticketIncome + sponsorIncome);
  // Monthly expense: total wages /52 *4.3 = monthly; staff wages
  const wagesYearly = club.players.reduce((s, p) => s + p.wage, 0);
  const staffWages = club.staff.reduce((s, p) => s + p.wage, 0);
  save.finances.projectedMonthlyExpense = round((wagesYearly + staffWages) / 12);
}

/** Season-end processing: standings finalisation, development, generation of
 youth players, retirements of AI entities. Called by the time engine once
 `seasonsRemaining === 0` (when next season date resets the world). */

const PROMOTION_COUNT = 3;

export function endFootballSeason(save: Save, rng: Rng): void {
  if (!save.football) return;
  const clubs = save.football.clubs;
  const clubById = new Map(clubs.map(c => [c.id, c]));
  const leagues = save.football.competitions.filter(c => c.kind === 'league');
  const rankedByComp = new Map<string, FootClub[]>();
  for (const comp of leagues) {
    rankedByComp.set(
      comp.id,
      comp.standings.slice().sort(byStandings).map(s => clubById.get(s.clubId)).filter((c): c is FootClub => !!c),
    );
  }

  // Apply standings to history; award reputation for league position champions.
  for (const comp of leagues) {
    const ranked = rankedByComp.get(comp.id) ?? [];
    ranked.forEach((club, i) => {
      const prevHist = club.history.find(h => h.season === save.world.season);
      if (prevHist) prevHist.leaguePos = i + 1;
      else club.history.push({ season: save.world.season, leaguePos: i + 1, trophies: [] });
      // Reputation bump
      const repDelta = i === 0 ? 4 : i <= 3 ? 1.5 : i >= ranked.length - 3 ? -3 : 0;
      club.reputation = adjustReputation(club.reputation, repDelta);
      if (i === 0) {
        club.history[club.history.length - 1].trophies.push(comp.name);
        emitNews(save, newsTemplates.wonTitle(club.name), `${club.name} conquista il ${comp.name} in stagione ${save.world.season}.`, 'sport');
      }
    });
  }

  // Cup winners: trophy, news, reputation.
  for (const comp of save.football.competitions) {
    if (comp.kind !== 'cup') continue;
    const winnerId = cupWinner(comp);
    if (!winnerId) continue;
    const club = clubById.get(winnerId);
    if (!club) continue;
    const hist = club.history.find(h => h.season === save.world.season);
    if (hist) hist.trophies.push(comp.name);
    else club.history.push({ season: save.world.season, leaguePos: 0, trophies: [comp.name] });
    club.reputation = adjustReputation(club.reputation, 5);
    emitNews(save, newsTemplates.wonTitle(club.name), `${club.name} vince la ${comp.name} in stagione ${save.world.season}.`, 'sport');
    const prize = cupPrize(comp.id, comp.cupType);
    club.budget += prize;
    if (winnerId === save.clubId) {
      save.finances.balance += prize;
      save.finances.transferBudget += Math.round(prize * 0.4);
      save.finances.ledger.push({
        id: uid('led'), date: save.world.date, category: 'prize',
        label: `Premio ${comp.name}`, amount: prize,
      });
    }
  }

  // Move clubs up/down each nation's pyramid (3 per boundary).
  promoteAndRelegate(save, rankedByComp, clubById);

  // Reserve—at minimum—ticking some season stats resetting
  for (const club of clubs) {
    for (const p of club.players) {
      p.seasonStats = { goals: 0, assists: 0, appearances: 0, minutes: 0, avgRating: 0, yellows: 0, reds: 0, injuries: 0, cleanSheets: 0 };
    }
  }

  // Rebuild schedule for the next season — depending on the year
  save.world.season += 1;
  save.world.year += 1;
  const newStart = `${save.world.year}-08-15`;
  save.world.date = newStart;
  for (const comp of leagues) {
    comp.standings = comp.clubs.map(id => ({ clubId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0, form: [] }));
    comp.schedule = buildLeagueSchedule(comp.id, comp.clubs, newStart);
    comp.roundsRemaining = comp.clubs.length - 1;
  }

  // Re-seed continental cups from the final D1 standings of each nation.
  const positionsByCountry: Record<string, string[]> = {};
  for (const comp of leagues) {
    positionsByCountry[comp.country ?? ''] = (rankedByComp.get(comp.id) ?? []).map(c => c.id);
  }
  const d1 = clubs.filter(c => c.tier === 1);
  const { champions, europa } = continentalQualifiers(d1, positionsByCountry);
  reseedCup(save, 'champions_league', champions, newStart);
  reseedCup(save, 'europa_league', europa, newStart);
  for (const nation of NATION_LAYOUTS) {
    const ids = pickNationalCupClubs(clubs, nation.iso);
    if (ids.length < 4) continue;
    const id = nationalCupId(nation.iso);
    const existing = save.football.competitions.find(c => c.id === id);
    if (existing) {
      reseedCup(save, id, ids, newStart, { firstDateOffset: 10, roundGapDays: 21 });
      existing.cupType = 'national';
      existing.country = nation.iso;
      existing.name = nationalCupName(nation.iso);
    } else {
      save.football.competitions.push(buildCup(
        id, nationalCupName(nation.iso), ids, newStart,
        { cupType: 'national', country: nation.iso, firstDateOffset: 10, roundGapDays: 21 },
      ));
    }
  }
  save.flags.ncup_ensured = 1;
  void rng;
}

export function ensureNationalCups(save: Save): void {
  if (!save.football) return;
  if (save.flags.ncup_ensured) return;
  if (save.football.competitions.some(c => c.kind === 'cup' && c.cupType === 'national')) {
    save.flags.ncup_ensured = 1;
    return;
  }
  const today = save.world.date;
  for (const nation of NATION_LAYOUTS) {
    const id = nationalCupId(nation.iso);
    if (save.football.competitions.some(c => c.id === id)) continue;
    const ids = pickNationalCupClubs(save.football.clubs, nation.iso);
    if (ids.length < 4) continue;
    save.football.competitions.push(buildCup(
      id, nationalCupName(nation.iso), ids, today,
      { cupType: 'national', country: nation.iso, firstDateOffset: 4, roundGapDays: 21 },
    ));
  }
  save.flags.ncup_ensured = 1;
}

function cupPrize(compId: string, cupType?: string): number {
  if (compId === 'champions_league') return 18_000_000;
  if (compId === 'europa_league') return 8_000_000;
  if (cupType === 'national') return 3_500_000;
  return 2_000_000;
}

function promoteAndRelegate(
  save: Save,
  rankedByComp: Map<string, FootClub[]>,
  clubById: Map<string, FootClub>,
): void {
  const categoryByName = new Map(NATION_LAYOUTS.map(n => [n.iso, n.category]));
  const byCountry = new Map<string, FootCompetition[]>();
  for (const comp of save.football!.competitions) {
    if (comp.kind !== 'league') continue;
    const list = byCountry.get(comp.country ?? '') ?? [];
    list.push(comp);
    byCountry.set(comp.country ?? '', list);
  }
  for (const [country, comps] of byCountry) {
    comps.sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0));
    for (let t = 1; t < comps.length; t++) {
      const upper = comps[t - 1];
      const lower = comps[t];
      const relegate = (rankedByComp.get(upper.id) ?? []).slice(-PROMOTION_COUNT).map(c => c.id);
      const promote = (rankedByComp.get(lower.id) ?? []).slice(0, PROMOTION_COUNT).map(c => c.id);
      for (const id of relegate) {
        const club = clubById.get(id);
        if (!club) continue;
        club.league = lower.id;
        club.tier = lower.tier ?? club.tier;
        club.objectives = clubObjectives(club.tier, categoryByName.get(country) ?? 'minor');
      }
      for (const id of promote) {
        const club = clubById.get(id);
        if (!club) continue;
        club.league = upper.id;
        club.tier = upper.tier ?? club.tier;
        club.objectives = clubObjectives(club.tier, categoryByName.get(country) ?? 'minor');
      }
      const relSet = new Set(relegate);
      upper.clubs = upper.clubs.filter(id => !relSet.has(id)).concat(promote);
      const promSet = new Set(promote);
      lower.clubs = lower.clubs.filter(id => !promSet.has(id)).concat(relegate);
    }
  }
}

function reseedCup(
  save: Save,
  compId: string,
  clubIds: string[],
  startDate: string,
  opts?: { firstDateOffset?: number; roundGapDays?: number },
): void {
  const comp = save.football!.competitions.find(c => c.id === compId);
  if (!comp) return;
  const { schedule, roundsRemaining } = buildCupSchedule(compId, clubIds, startDate, opts);
  comp.clubs = clubIds;
  comp.schedule = schedule;
  comp.roundsRemaining = roundsRemaining;
  comp.standings = [];
}

function byStandings(a: { pts: number; gf: number; ga: number }, b: { pts: number; gf: number; ga: number }): number {
  if (a.pts !== b.pts) return b.pts - a.pts;
  const aDiff = a.gf - a.ga;
  const bDiff = b.gf - b.ga;
  if (aDiff !== bDiff) return bDiff - aDiff;
  return b.gf - a.gf;
}

/** Find the next competition fixture date for the controlled club (or any). */
export function nextFixtureDate(save: Save, afterDate?: string): string | null {
  if (!save.football) return null;
  const from = afterDate ?? save.world.date;
  let nearest: string | null = null;
  for (const comp of save.football.competitions) {
    for (const m of comp.schedule) {
      if (m.played) continue;
      if (m.date < from) continue;
      if (save.clubId && m.homeId !== save.clubId && m.awayId !== save.clubId) continue;
      if (!nearest || m.date < nearest) nearest = m.date;
    }
  }
  return nearest;
}

export function currentStandings(save: Save, competitionId: string) {
  const comp = save.football!.competitions.find(c => c.id === competitionId);
  if (!comp) return [];
  return comp.standings.slice().sort(byStandings);
}

export function isSeasonEndNear(save: Save): boolean {
  if (!save.football) return false;
  // Prefer controlled club's league; fall back to any top-tier domestic league with fixtures
  const leagues = save.football.competitions.filter(c => c.kind === 'league');
  if (!leagues.length) return false;
  for (const league of leagues) {
    recomputeRoundsRemaining(league);
  }
  if (save.clubId) {
    const mine = leagues.find(c => c.clubs.includes(save.clubId!));
    if (mine) {
      const mineLeft = mine.schedule.some(m => !m.played && (m.homeId === save.clubId || m.awayId === save.clubId));
      const cupsOpen = save.football.competitions.some(c =>
        c.kind === 'cup' && c.schedule.some(m => !m.played && m.homeId !== '__tbd' && m.awayId !== '__tbd'
          && (m.homeId === save.clubId || m.awayId === save.clubId)));
      if (mineLeft || cupsOpen) return false;
      if (mine.roundsRemaining <= 0) return true;
      if (!mine.schedule.some(m => !m.played)) return true;
      return false;
    }
  }
  const remaining = leagues.reduce((min, c) => Math.min(min, c.roundsRemaining), Infinity);
  return remaining <= 0;
}