/**
 * Persistent user tournament run. Live match plays the next draw opponent,
 * not a fresh random (which used to collapse to #1 / Sinner).
 */
import type { Save, TennisPlayer, TennisTournament } from '@/types';
import { Rng } from '@/lib/util/rng';
import { simulateTennisMatch } from '@/engine/tennis/match';
import { ensureTournamentConditions, withConditions } from '@/engine/tennis/conditions';
import {
  assembleEntryLists, controlledTennisPlayer, entryStatus, qualifyingRounds, userInMainDraw,
} from '@/engine/tennis/qualifying';

export interface TourRunMatch {
  stage: 'qualifying' | 'main';
  round: number;
  opponentId: string;
  opponentName: string;
  opponentRank: number;
  won: boolean;
  score: string;
}

export interface UserTourRun {
  tournamentId: string;
  tournamentName: string;
  stage: 'qualifying' | 'main';
  round: number;
  nextOpponentId: string;
  nextOpponentName: string;
  nextOpponentRank: number;
  eliminated: boolean;
  champion: boolean;
  qualified: boolean;
  history: TourRunMatch[];
}

const FLAG = 'tennis_draw_json';

export function getTourRun(save: Save): UserTourRun | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as UserTourRun;
  } catch { /* ignore */ }
  return null;
}

export function setTourRun(save: Save, run: UserTourRun | null): void {
  if (!run) delete save.flags[FLAG];
  else save.flags[FLAG] = JSON.stringify(run);
}

export function seedCount(drawSize: number): number {
  if (drawSize >= 128) return 32;
  if (drawSize >= 56) return 16;
  if (drawSize >= 32) return 8;
  if (drawSize >= 16) return 8;
  return 4;
}

export function mainRoundLabel(drawSize: number, wins: number): string {
  const remaining = drawSize / 2 ** wins;
  if (remaining <= 2) return 'Finale';
  if (remaining <= 4) return 'Semifinale';
  if (remaining <= 8) return 'Quarti';
  if (remaining <= 16) return 'Ottavi';
  if (remaining <= 32) return 'Terzo turno';
  if (remaining <= 64) return 'Secondo turno';
  return 'Primo turno';
}

export function runRoundLabel(run: UserTourRun, drawSize: number): string {
  if (run.champion) return 'Campione';
  if (run.eliminated) return run.qualified && run.stage === 'qualifying' ? 'Eliminato in tabellone' : 'Eliminato';
  if (run.stage === 'qualifying') return `Qualificazioni · Q${run.round}`;
  return mainRoundLabel(drawSize, run.round - 1);
}

function healthy(p: TennisPlayer): boolean {
  return !p.retired && p.injured.every(i => i.recovered);
}

function nameOf(p: TennisPlayer): string {
  return `${p.firstName} ${p.lastName}`;
}

/**
 * First-round opponent. Qualifiers / unseeded face a mid-low seed, almost never #1.
 * Seeds face an unseeded / qualifier. Later rounds are rolled after each win.
 */
export function rollOpponent(
  me: TennisPlayer,
  pool: TennisPlayer[],
  opts: { stage: 'qualifying' | 'main'; round: number; drawSize: number; used?: Set<string> },
  rng: Rng,
): TennisPlayer | null {
  const used = opts.used ?? new Set<string>();
  const field = pool.filter(p => p.id !== me.id && healthy(p) && !used.has(p.id));
  if (!field.length) return null;
  const seedsN = seedCount(opts.drawSize);

  if (opts.stage === 'qualifying') {
    const band = field.slice().sort((a, b) =>
      Math.abs(a.ranking - me.ranking) - Math.abs(b.ranking - me.ranking));
    return band[rng.int(0, Math.min(7, band.length - 1))] ?? band[0];
  }

  if (opts.round <= 1) {
    if (me.ranking > seedsN) {
      const seeds = field.filter(p => p.ranking <= seedsN).sort((a, b) => a.ranking - b.ranking);
      if (seeds.length) {
        const tail = seeds.filter(p => p.ranking >= Math.ceil(seedsN * 0.35));
        const bag = tail.length ? tail : seeds.slice(Math.floor(seeds.length / 3));
        if (rng.bool(1 / Math.max(8, seedsN)) && seeds[0]) return seeds[0];
        return rng.pick(bag);
      }
    }
    const unseeded = field.filter(p => p.ranking > seedsN);
    const bag = unseeded.length ? unseeded : field;
    bag.sort((a, b) => Math.abs(a.ranking - Math.max(me.ranking, seedsN + 10)) - Math.abs(b.ranking - Math.max(me.ranking, seedsN + 10)));
    return bag[rng.int(0, Math.min(10, bag.length - 1))] ?? bag[0];
  }

  const target = Math.max(1, Math.round(opts.drawSize / 2 ** (opts.round + 1)));
  field.sort((a, b) => Math.abs(a.ranking - target) - Math.abs(b.ranking - target));
  return field[rng.int(0, Math.min(4, field.length - 1))] ?? field[0];
}

export function ensureTourRun(save: Save, tournament: TennisTournament, rng: Rng): UserTourRun | null {
  const me = controlledTennisPlayer(save);
  if (!me || !save.tennis) return null;
  const prev = getTourRun(save);
  if (prev && prev.tournamentId === tournament.id) {
    if (prev.eliminated || prev.champion) return prev;
    const still = save.tennis.players.find(p => p.id === prev.nextOpponentId);
    if (still && healthy(still)) return prev;
  }

  const st = userInMainDraw(save, tournament) ? 'main' : entryStatus(me, tournament, true);
  if (st === 'ineligible') return null;
  const stage: 'qualifying' | 'main' = st === 'main' ? 'main' : 'qualifying';
  const lists = assembleEntryLists(save, tournament, true);
  const pool = stage === 'qualifying' ? lists.qualifying : [...lists.direct, ...lists.qualifying];
  const used = new Set(prev?.history.map(h => h.opponentId) ?? []);
  const opp = rollOpponent(me, pool.length >= 2 ? pool : save.tennis.players, {
    stage, round: 1, drawSize: tournament.drawSize, used,
  }, rng);
  if (!opp) return null;

  const run: UserTourRun = {
    tournamentId: tournament.id,
    tournamentName: tournament.name,
    stage,
    round: 1,
    nextOpponentId: opp.id,
    nextOpponentName: nameOf(opp),
    nextOpponentRank: opp.ranking,
    eliminated: false,
    champion: false,
    qualified: stage === 'main',
    history: prev?.tournamentId === tournament.id ? prev.history : [],
  };
  setTourRun(save, run);
  return run;
}

export function advanceTourRun(
  save: Save,
  won: boolean,
  score: string,
  rng: Rng,
): UserTourRun | null {
  const run = getTourRun(save);
  const me = controlledTennisPlayer(save);
  if (!run || !me || !save.tennis) return run;
  const t = save.tennis.tournaments.find(x => x.id === run.tournamentId);
  if (!t) return run;

  run.history.push({
    stage: run.stage,
    round: run.round,
    opponentId: run.nextOpponentId,
    opponentName: run.nextOpponentName,
    opponentRank: run.nextOpponentRank,
    won,
    score,
  });

  if (!won) {
    run.eliminated = true;
    setTourRun(save, run);
    return run;
  }

  const used = new Set(run.history.map(h => h.opponentId));
  if (run.stage === 'qualifying') {
    const need = Math.max(1, qualifyingRounds(t));
    if (run.round >= need) {
      run.qualified = true;
      run.stage = 'main';
      run.round = 1;
    } else {
      run.round += 1;
    }
  } else {
    const nextRemaining = t.drawSize / 2 ** run.round;
    if (nextRemaining <= 1) {
      run.champion = true;
      setTourRun(save, run);
      return run;
    }
    run.round += 1;
  }

  const lists = assembleEntryLists(save, t, true);
  const pool = run.stage === 'qualifying' ? lists.qualifying : save.tennis.players;
  const opp = rollOpponent(me, pool, {
    stage: run.stage, round: run.round, drawSize: t.drawSize, used,
  }, rng);
  if (!opp) {
    run.champion = run.stage === 'main';
    run.qualified = true;
    setTourRun(save, run);
    return run;
  }
  run.nextOpponentId = opp.id;
  run.nextOpponentName = nameOf(opp);
  run.nextOpponentRank = opp.ranking;
  setTourRun(save, run);
  return run;
}

/** Resolve the rest of the field around the user so the world still has a champion. */
export function simulateRestOfField(save: Save, tournament: TennisTournament, rng: Rng): void {
  if (!save.tennis) return;
  const me = controlledTennisPlayer(save);
  const lists = assembleEntryLists(save, tournament, false);
  const field = lists.direct.slice(0, Math.max(2, tournament.drawSize - 1));
  if (field.length < 2) return;
  const a = field[0];
  const b = field[Math.min(3, field.length - 1)];
  if (!a || !b || a.id === b.id) return;
  if (me && (a.id === me.id || b.id === me.id)) return;
  const wx = ensureTournamentConditions(save, tournament, rng);
  withConditions(wx, () =>
    simulateTennisMatch(0, [a, b], tournament.surface, tournament.bestOf, rng, save.settings.cfg),
  );
}
