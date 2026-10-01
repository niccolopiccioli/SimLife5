import type { Save, F1RaceStrategy, F1Driver, TennisPlayer } from '@/types';
import { Rng } from '@/lib/util/rng';
import { addDays, diffDays } from '@/lib/util/date';
import { stepFootballDays, endFootballSeason, nextFixtureDate, isSeasonEndNear, ensureNationalCups } from '@/engine/football/calendar';
import { stepF1Days, endF1Season, nextRaceDate, isF1SeasonEnd } from '@/engine/f1/calendar';
import {
  getRaceWeekend, completeRaceWeekend, buildWeekendRecap, clearRaceWeekend, findNextRace,
  isWeekendLocked, startRaceWeekend,
} from '@/engine/f1/raceWeekend';
import { officialGpName } from '@/engine/f1/gpNames';
import { simulateTournament, endTennisSeason, nextTournamentDate, isTennisSeasonEnd, tournamentsOnDate, pickUserTournament, applySkipPressure } from '@/engine/tennis/tournament';
import { applyTravel, applyAiTravel, aiShouldWithdraw } from '@/engine/tennis/travel';
import { tickPeak, applyPeakFor } from '@/engine/tennis/peak';
import { emitNews } from '@/engine/common/news';
import { ensureAtpCalendar, categoryRank } from '@/data/demo/tennis';
import {
  assembleEntryLists, ensureTourDepth, runQualifying, setUserQualCampaign, userWantsToPlay, controlledTennisPlayer,
} from '@/engine/tennis/qualifying';
import { runWorldAiSeasonEnd, tickWorldWeekly } from '@/engine/common/worldAi';
import { processMonthlyEconomy } from '@/engine/common/economy';
import { ensureRivalries } from '@/engine/common/rivalries';
import { resolveDecision } from '@/engine/common/contracts';
import { checkAchievements } from '@/engine/common/achievements';
import { updateRecordsAfterSeason } from '@/engine/common/records';
import { grantSeasonAwards } from '@/engine/common/awards';
import { queuePressConference } from '@/engine/common/press';
import { tickTransferMarket } from '@/engine/football/transfers';
import { tickTennisStaff } from '@/engine/common/tennisStaff';
import { generateWeeklyBrief } from '@/engine/common/weeklyBrief';
import { tickClubStaffWeekly, refreshStaffCandidates } from '@/engine/common/clubStaff';
import { tickYouthLoans } from '@/engine/football/youth';
import { tickSeniorLoans } from '@/engine/football/loans';
import { computePowerRankings } from '@/engine/football/powerRankings';
import { generateSeasonReview } from '@/engine/common/seasonReview';
import { tickClubFacilitiesWeekly } from '@/engine/football/clubFacilities';
import { tickPlayerCareerWeekly } from '@/engine/football/playerCareer';
import { tickStoryArcs } from '@/engine/common/storyArc';
import { tickAcademyWeekly, ensureAcademy } from '@/engine/f1/academy';
import { applyWeeklyTraining } from '@/engine/common/training';
import { tickDressingRoomWeekly } from '@/engine/football/leadership';
import { tickFamiliarityWeekly } from '@/engine/football/familiarity';
import { tickInternationals } from '@/engine/football/internationals';

export interface AdvanceOutcome {
  days: number;
  matches?: unknown[];
  races?: unknown[];
  tournaments?: unknown[];
  headlines: string[];
  reachedEventDate?: string;
  seasonEnded?: boolean;
  f1Recap?: import('@/engine/f1/raceWeekend').F1WeekendRecap;
}

/**
 * Advance the currently loaded save by N days. Dispatches into the sport's
 * day-stepping engine, handles end-of-season transitions, economy, and world AI.
 */
export function advanceTime(save: Save, days: number, opts?: { onDecisionBlock?: () => void }): AdvanceOutcome {
  const out: AdvanceOutcome = { days, headlines: [] };
  if (save.sport === 'f1' && isWeekendLocked(save)) {
    const w = getRaceWeekend(save)!;
    const circuit = save.f1?.circuits.find(c => c.id === w.circuitId);
    const name = circuit ? officialGpName(circuit) : `Round ${w.round}`;
    return { days: 0, headlines: [`🏁 Weekend in corso: ${name} — chiudi il weekend in Race Weekend prima di avanzare nel tempo.`] };
  }
  if (days <= 0 && !opts) return out;

  ensureRivalries(save, new Rng(`${save.id}:riv`));
  if (save.sport === 'football') ensureNationalCups(save);
  if (save.sport === 'tennis') ensureAtpCalendar(save);

  let remainingDays = days;
  let guard = 0;
  let daysSinceMonth = Number(save.flags._daysSinceMonth ?? 0);
  let daysSinceWeek = Number(save.flags._daysSinceWeek ?? 0);

  while (remainingDays > 0 && guard < 2000) {
    guard++;
    const stepDays = Math.min(remainingDays, 7);
    const rng = new Rng(`${save.id}:${save.world.dayIndex}`);

    if (save.sport === 'football' && save.football) {
      const r = stepFootballDays(save, stepDays, rng);
      out.headlines = r.matches.length ? r.matches.slice(0, 3).map((m: any) => matchHeadline(save, m)) : out.headlines;
    } else if (save.sport === 'f1' && save.f1) {
      const { driver, strategy } = loadUserF1Strategy(save);
      const r = stepF1Days(save, stepDays, rng, driver, strategy);
      out.headlines = r.races.length ? r.races.slice(0, 3).map((race: any) => raceHeadline(save, race)) : out.headlines;
    } else if (save.sport === 'tennis' && save.tennis) {
      out.tournaments = simulateTennisRange(save, stepDays);
      out.headlines = (out.tournaments as any[]).length
        ? (out.tournaments as any[]).map(t => `Tennis: vincitore del torneo ${t.winnerName}`)
        : out.headlines;
    }

    daysSinceMonth += stepDays;
    daysSinceWeek += stepDays;
    if (daysSinceWeek >= 7) {
      tickWorldWeekly(save, rng);
      if (save.sport === 'football') {
        tickTransferMarket(save, rng);
        tickYouthLoans(save, rng);
        tickSeniorLoans(save, rng);
        tickClubFacilitiesWeekly(save);
        tickPlayerCareerWeekly(save, rng);
        tickDressingRoomWeekly(save);
        tickInternationals(save, rng);
      }
      if (save.sport === 'tennis') tickTennisStaff(save);
      if (save.sport === 'f1') {
        ensureAcademy(save, rng);
        tickAcademyWeekly(save, rng);
      }
      tickClubStaffWeekly(save, rng);
      applyWeeklyTraining(save, rng);
      if (save.sport === 'football') tickFamiliarityWeekly(save);
      tickStoryArcs(save, rng);
      if (rng.bool(0.4)) queuePressConference(save, rng);
      if (rng.bool(0.25) || !save.flags.staff_candidates_json) refreshStaffCandidates(save, rng);
      generateWeeklyBrief(save);
      if (save.sport === 'football') computePowerRankings(save, undefined, { persist: true });
      daysSinceWeek = 0;
    }
    if (daysSinceMonth >= 30) {
      processMonthlyEconomy(save);
      daysSinceMonth = 0;
    }

    const ended = save.sport === 'football' ? isSeasonEndNear(save)
      : save.sport === 'f1' ? isF1SeasonEnd(save)
      : save.sport === 'tennis' ? isTennisSeasonEnd(save)
      : false;
    if (ended) {
      rollSeasonEnd(save);
      out.seasonEnded = true;
      out.headlines.unshift(`Fine stagione ${save.world.season - 1}: inizia la stagione ${save.world.season}.`);
    }

    if (save.decisions.length > 0) {
      opts?.onDecisionBlock?.();
      break;
    }
    remainingDays -= stepDays;
  }

  save.flags._daysSinceMonth = daysSinceMonth;
  save.flags._daysSinceWeek = daysSinceWeek;
  checkAchievements(save);
  return out;
}

export function advanceToNextEvent(save: Save): AdvanceOutcome {
  if (save.sport === 'f1') return advanceF1Event(save);
  let next = getNextEventDate(save);
  if (!next) {
    rollSeasonEnd(save);
    return { days: 0, headlines: ['Nessun evento in programma — stagione avanzata.'] };
  }
  let days = diffDays(save.world.date, next);
  if (days <= 0) {
    // Siamo già sull'evento di oggi: salta al prossimo evento strettamente futuro.
    next = getNextEventDate(save, addDays(save.world.date, 1));
    if (!next) {
      rollSeasonEnd(save);
      return { days: 0, headlines: ['Nessun evento in programma — stagione avanzata.'] };
    }
    days = diffDays(save.world.date, next);
  }
  const r = advanceTime(save, days);
  r.reachedEventDate = next;
  return r;
}

function advanceF1Event(save: Save): AdvanceOutcome {
  const rng = new Rng(`${save.id}:event:${save.world.date}:${save.world.dayIndex}`);
  const open = getRaceWeekend(save);
  const upcoming = findNextRace(save);

  if (open) {
    const circuit = save.f1?.circuits.find(c => c.id === open.circuitId);
    const name = circuit ? officialGpName(circuit) : `Round ${open.round}`;
    const phaseLabel = open.phase === 'racing' ? 'Gara in corso — guarda la diretta' : open.phase === 'pre' ? 'Prove in attesa: conferma setup' : open.phase === 'practice_done' ? 'Qualifiche in attesa' : open.phase === 'quali_done' || open.phase === 'sprint_done' ? 'Gara in attesa: conferma strategia' : 'Weekend in chiusura';
    return {
      days: 0,
      headlines: [`🏁 Weekend in corso: ${name} — ${phaseLabel}. Apri Race Weekend per continuare.`],
      reachedEventDate: open.date,
    };
  }

  if (!open && upcoming && save.world.date < upcoming.date) {
    const days = diffDays(save.world.date, upcoming.date);
    const r = advanceTime(save, Math.max(1, days));
    r.reachedEventDate = upcoming.date;
    return r;
  }

  if (!open && upcoming && save.world.date >= upcoming.date) {
    startRaceWeekend(save);
    const w2 = getRaceWeekend(save);
    return {
      days: 0,
      headlines: [`🏁 Weekend pronto: ${officialGpName(save.f1!.circuits.find(c => c.id === upcoming.circuitId)!)} — apri Race Weekend per iniziare prove e qualifiche.`],
      reachedEventDate: w2?.date ?? upcoming.date,
    };
  }

  const done = getRaceWeekend(save);
  const recap = done ? buildWeekendRecap(save, done) : null;
  if (done) clearRaceWeekend(save);

  const headlines: string[] = [];
  if (recap) {
    const p1 = recap.podium[0];
    if (p1) headlines.push(`${recap.circuitName}: vince ${p1.name}.`);
    if (recap.pole) headlines.push(`Pole: ${recap.pole.name} (${recap.pole.time.toFixed(3)}s).`);
    if (recap.my) headlines.push(recap.my.status === 'dnf' ? `Tu: ritiro.` : `Tu: P${recap.my.pos} · ${recap.my.points} pt.`);
  }

  if (recap && save.world.date <= recap.date) {
    const after = addDays(recap.date, 1);
    const skip = diffDays(save.world.date, after);
    if (skip > 0) advanceTime(save, skip);
  }

  const next = nextRaceDate(save);
  if (next && next > save.world.date) {
    const jump = advanceTime(save, diffDays(save.world.date, next));
    return {
      days: jump.days,
      headlines: [...headlines, ...jump.headlines],
      seasonEnded: jump.seasonEnded,
      reachedEventDate: next,
      f1Recap: recap ?? undefined,
    };
  }
  if (!next) {
    rollSeasonEnd(save);
    return { days: 0, headlines, seasonEnded: true, f1Recap: recap ?? undefined };
  }
  return { days: 0, headlines, f1Recap: recap ?? undefined, reachedEventDate: next };
}

export function simulateSeason(save: Save): AdvanceOutcome {
  let outcome: AdvanceOutcome = { days: 0, headlines: [] };
  let guard = 0;
  while (guard++ < 200) {
    // If F1 weekend is open, auto-complete it for season sim (season sim is intentional skip)
    if (save.sport === 'f1' && getRaceWeekend(save)) {
      const rng = new Rng(`${save.id}:seasonF1:${save.world.dayIndex}:${guard}`);
      completeRaceWeekend(save, rng);
      const done = getRaceWeekend(save);
      if (done) {
        const recap = buildWeekendRecap(save, done);
        if (recap) outcome.headlines.push(`${recap.circuitName}: vince ${recap.podium[0]?.name ?? '—'}.`);
        clearRaceWeekend(save);
        const nxt = nextRaceDate(save);
        if (nxt && nxt > save.world.date) {
          const jump = diffDays(save.world.date, nxt);
          if (jump > 0) {
            const o = advanceTime(save, jump);
            outcome.days += o.days || jump;
            outcome.headlines.push(...o.headlines);
            if (o.seasonEnded) { outcome.seasonEnded = true; break; }
          }
        }
        continue;
      }
    }
    // Auto-resolve non-critical decisions during full-season sim so it doesn't stall
    if (save.decisions.length > 0) {
      const dec = save.decisions[0];
      const opt = dec.options[0]?.id ?? 'accept';
      resolveDecision(save, dec.id, opt, new Rng(`${save.id}:autodec:${guard}`));
    }
    const next = getNextEventDate(save);
    if (!next) {
      rollSeasonEnd(save);
      outcome.seasonEnded = true;
      outcome.headlines.unshift(`Stagione ${save.world.season - 1} conclusa.`);
      break;
    }
    const days = Math.max(1, diffDays(save.world.date, next));
    const o = advanceTime(save, days);
    outcome.days += o.days || days;
    outcome.headlines.push(...o.headlines);
    if (o.seasonEnded) { outcome.seasonEnded = true; break; }
  }
  return outcome;
}

function getNextEventDate(save: Save, after?: string): string | null {
  if (save.sport === 'football') return nextFixtureDate(save, after);
  if (save.sport === 'f1') return nextRaceDate(save, after);
  if (save.sport === 'tennis') return nextTournamentDate(save, after);
  return null;
}

function rollSeasonEnd(save: Save): void {
  const rng = new Rng(`${save.id}:season:${save.world.season}`);
  // Capture records & awards BEFORE sport engines reset season stats
  updateRecordsAfterSeason(save);
  grantSeasonAwards(save);
  generateSeasonReview(save);
  if (save.sport === 'football') endFootballSeason(save, rng);
  else if (save.sport === 'f1') endF1Season(save, rng);
  else if (save.sport === 'tennis') endTennisSeason(save, rng);
  runWorldAiSeasonEnd(save, rng);
}

function simulateTennisRange(save: Save, days: number): unknown[] {
  const out: unknown[] = [];
  let currentDate = save.world.date;
  const endDate = addDays(currentDate, days);
  let guard = 0;
  while (currentDate <= endDate && guard < 200) {
    guard++;
    const weekEvents = tournamentsOnDate(save, currentDate);
    if (weekEvents.length) {
      const me = controlledTennisPlayer(save);
      if (me) tickPeak(save, me, currentDate);
      const userEvent = pickUserTournament(save, weekEvents);

      // 1. Liste d'ingresso grezze per ogni evento della settimana.
      const rawLists = new Map<string, { direct: TennisPlayer[]; qualifying: TennisPlayer[] }>();
      for (const tournament of weekEvents) {
        const rngT = new Rng(`${save.id}:${currentDate}:${tournament.id}`);
        ensureTourDepth(save, rngT);
        const includeUser = userEvent?.id === tournament.id && userWantsToPlay(save, tournament);
        rawLists.set(tournament.id, assembleEntryLists(save, tournament, includeUser));
      }

      // 2. Conflitti: un giocatore può entrare in un solo evento a settimana.
      // L'AI difende i punti: sceglie l'evento dove ha più punti in scadenza,
      // poi la categoria superiore, poi la superficie dove è più forte.
      // Se è stanco (o gioca da troppe settimane) rinuncia agli eventi non
      // obbligatori per riposare. Il giocatore controllato resta sul suo torneo.
      const eventOf = new Map<string, string>();
      const controlledId = save.controlledAthleteId ?? save.coachCareerId ?? '';
      for (const p of save.tennis!.players) {
        if (p.id === controlledId) {
          const userOptions = weekEvents
            .map(t => t.id)
            .filter(id => {
              const l = rawLists.get(id)!;
              return l.direct.includes(p) || l.qualifying.includes(p);
            });
          if (userEvent && userOptions.includes(userEvent.id)) eventOf.set(p.id, userEvent.id);
          else eventOf.set(p.id, '');
          continue;
        }
        const options = weekEvents
          .map(t => t.id)
          .filter(id => {
            const l = rawLists.get(id)!;
            return l.direct.includes(p) || l.qualifying.includes(p);
          });
        if (options.length === 0) continue;
        if (options.length > 1) {
          options.sort((a, b) => {
            const da = p.pointsToDefend[a] ?? 0;
            const db = p.pointsToDefend[b] ?? 0;
            if (da !== db) return db - da;
            const ta = save.tennis!.tournaments.find(t => t.id === a)!;
            const tb = save.tennis!.tournaments.find(t => t.id === b)!;
            const cat = categoryRank(tb.category) - categoryRank(ta.category);
            if (cat !== 0) return cat;
            return (p.surface[tb.surface] ?? 60) - (p.surface[ta.surface] ?? 60);
          });
        }
        const choice = options[0];
        const chosen = save.tennis!.tournaments.find(t => t.id === choice)!;
        if (aiShouldWithdraw(p, chosen)) {
          eventOf.set(p.id, '');
        } else {
          eventOf.set(p.id, choice);
        }
      }

      // Il circuito si accorge dei forfait dei big con punti a rischio.
      for (const p of save.tennis!.players) {
        if (p.id === controlledId) continue;
        if (eventOf.get(p.id) !== '') continue;
        if (p.ranking > 10) continue;
        const lost = weekEvents
          .map(t => t.id)
          .filter(id => (p.pointsToDefend[id] ?? 0) > 0)
          .reduce((s, id) => s + (p.pointsToDefend[id] ?? 0), 0);
        if (lost <= 0) continue;
        emitNews(
          save,
          `${p.lastName} salta la settimana`,
          `Il n.${p.ranking} rinuncia al torneo: ${lost} punti difesi a rischio. Gestione del corpo o scelta tattica?`,
          'sport',
        );
      }

      const used = new Set<string>();
      for (const tournament of weekEvents) {
        const rngT = new Rng(`${save.id}:${currentDate}:${tournament.id}`);
        const lists = rawLists.get(tournament.id)!;
        const mine = tournament.id === userEvent?.id;
        const direct = lists.direct.filter(p => {
          const assigned = eventOf.get(p.id);
          if (assigned === undefined) return true;
          return assigned === tournament.id;
        });
        const qualifying = lists.qualifying.filter(p => {
          const assigned = eventOf.get(p.id);
          if (assigned === undefined) return true;
          return assigned === tournament.id;
        });
        for (const p of direct) used.add(p.id);
        for (const p of qualifying) used.add(p.id);
        let main = direct.slice();
        if (qualifying.length >= 2) {
          const q = runQualifying(save, tournament, rngT, qualifying);
          main = [...main, ...q.winners];
        }
        // Trasferta e carico calendario per il giocatore controllato.
        if (mine) {
          applyPeakFor(save, tournament);
          applyTravel(save, tournament, currentDate, rngT);
        }
        const leftovers = save.tennis!.players
          .filter(p => !used.has(p.id) && p.injured.length === 0 && !p.retired && (eventOf.get(p.id) ?? tournament.id) === tournament.id)
          .sort((a, b) => a.ranking - b.ranking);
        while (main.length < tournament.drawSize && leftovers.length) {
          const next = leftovers.shift()!;
          used.add(next.id);
          main.push(next);
        }

        // Stesso prezzo di calendario per tutti: l'IA paga voli e settimane
        // di fila come l'utente (fatica, forma, rischio infortunio).
        const aiTravelled = new Set<string>();
        for (const p of [...direct, ...qualifying, ...main]) {
          if (p.id === controlledId || aiTravelled.has(p.id)) continue;
          aiTravelled.add(p.id);
          applyAiTravel(save, p, tournament, currentDate, rngT);
        }

        // 3. Scadenza punti difesi: chi non partecipa a questa edizione perde i punti
        // guadagnati un anno fa (regola 52 settimane). I partecipanti aggiornano
        // i propri valori durante l'assegnazione dei punti.
        const participants = new Set<string>([...direct, ...qualifying, ...main].map(p => p.id));
        for (const p of save.tennis!.players) {
          if (participants.has(p.id)) continue;
          let dropped = 0;
          for (const key of Object.keys(p.pointsToDefend)) {
            if (key === tournament.id || key.startsWith(`${tournament.id}_qr`)) {
              dropped += p.pointsToDefend[key] ?? 0;
              delete p.pointsToDefend[key];
            }
          }
          if (dropped > 0) {
            p.rankingPoints = Math.max(0, p.rankingPoints - dropped);
            const isMine = p.id === save.controlledAthleteId || p.id === save.coachCareerId;
            if (isMine && p.injured.length === 0 && !p.retired) {
              applySkipPressure(save, p, tournament, dropped);
            }
          }
        }

        const result = simulateTournament(save, tournament, rngT, main);
        out.push(result);
        for (const m of result.matches) {
          if (m.player1Id) used.add(m.player1Id);
          if (m.player2Id) used.add(m.player2Id);
        }
        if (mine) setUserQualCampaign(save, null);
      }
    }
    for (const p of save.tennis!.players) p.fatigue = Math.max(0, p.fatigue - 5);
    currentDate = addDays(currentDate, 1);
  }
  save.world.date = endDate;
  save.world.dayIndex += days;
  return out;
}

function matchHeadline(save: Save, m: any): string {
  const home = save.football!.clubs.find(c => c.id === m.homeId)?.shortName ?? m.homeId;
  const away = save.football!.clubs.find(c => c.id === m.awayId)?.shortName ?? m.awayId;
  return `Calcio: ${home} ${m.homeGoals}-${m.awayGoals} ${away}`;
}

function raceHeadline(save: Save, race: any): string {
  if (!race?.finishers?.length) return 'GP senza risultati';
  const winner = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === race.finishers[0].driverId);
  return `GP: numero ${race.round}, vince ${winner ? `${winner.firstName} ${winner.lastName}` : '—'}`;
}

/** Load per-driver strategy from save.flags.strategy_<driverId> or global strategy. */
export function loadUserF1Strategy(save: Save): { driver?: F1Driver; strategy?: F1RaceStrategy } {
  if (!save.f1) return {};
  const all = save.f1.teams.flatMap(t => t.drivers);
  const controlled = all.find(d => d.id === save.controlledAthleteId);
  const team = save.f1.teams.find(t => t.id === save.teamId);

  const parse = (raw: unknown): F1RaceStrategy | undefined => {
    if (typeof raw !== 'string') return undefined;
    try {
      const o = JSON.parse(raw);
      return {
        plan: o.plan ?? 'one_stop',
        startingTyre: o.startingTyre ?? 'medium',
        pitWindow: o.pitWindow ?? [10, 30],
        aggressiveness: Number(o.aggressiveness ?? 50),
        fuelMode: Number(o.fuelMode ?? 50),
        ersMode: Number(o.ersMode ?? 50),
        risk: Number(o.risk ?? 40),
      };
    } catch { return undefined; }
  };

  // Prefer per-driver for controlled athlete
  if (controlled) {
    const s = parse(save.flags[`strategy_${controlled.id}`]) ?? parse(save.flags.strategy);
    if (s) return { driver: controlled, strategy: s };
  }
  // Team principal: apply first driver's stored strategy as template
  if (team?.drivers[0]) {
    const s = parse(save.flags[`strategy_${team.drivers[0].id}`]) ?? parse(save.flags.strategy);
    if (s) return { driver: team.drivers[0], strategy: s };
  }
  return {};
}

export { resolveDecision };
