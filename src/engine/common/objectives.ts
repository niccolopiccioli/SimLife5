/**
 * Track board / career objectives progress for the dashboard.
 */
import type { Save } from '@/types';
import { currentStandings } from '@/engine/football/calendar';
import { championshipDriverStandings, championshipConstructorStandings } from '@/engine/f1/calendar';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';

/** Obiettivo nazionale ricalcolato in base alla posizione attuale. */
export function adaptGoalFromPosition(pos: number, n: number): { goal: string; priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' } {
  if (pos === 1) return { goal: 'Vincere il campionato', priority: 'CRITICAL' };
  if (pos <= 4) return { goal: 'Top 4 e Champions League', priority: 'HIGH' };
  if (pos <= 7) return { goal: 'Qualificazione Europa', priority: 'MEDIUM' };
  if (pos >= n - 2) return { goal: 'Salvezza', priority: 'CRITICAL' };
  return { goal: 'Classifica tranquilla', priority: 'LOW' };
}

/**
 * A metà stagione il board rivede gli obiettivi nazionali in base alla
 * classifica reale: promozione se in vetta, allarme se in zona retrocessione.
 * Una sola volta per stagione, con news dedicata.
 */
export function adaptBoardObjectives(save: Save): void {
  if (!save.football || !save.clubId) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club?.boardExpectations) return;
  const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(club.id));
  if (!league) return;
  const standings = currentStandings(save, league.id);
  const row = standings.find(s => s.clubId === club.id);
  if (!row) return;
  const n = standings.length || 20;
  const totalRounds = Math.max(1, n - 1);
  if (row.played < Math.floor(totalRounds * 0.6)) return;
  const flagKey = `boardAdapted_s${save.world.season}_${club.id}`;
  if (save.flags[flagKey]) return;
  save.flags[flagKey] = 1;
  const prev = club.boardExpectations.national.goal;
  const pos = standings.findIndex(s => s.clubId === club.id) + 1;
  const next = adaptGoalFromPosition(pos, n);
  if (next.goal === prev) return;
  const upgrade = next.priority !== 'CRITICAL' && prev.toLowerCase().includes('salvezza');
  const downgrade = next.goal === 'Salvezza' && !prev.toLowerCase().includes('salvezza');
  club.boardExpectations.national = next;
  save.flags.boardConfidence = clamp(
    Number(save.flags.boardConfidence ?? 65) + (upgrade ? 4 : downgrade ? -6 : 0),
    5,
    100,
  );
  emitNews(
    save,
    'Il board aggiorna gli obiettivi',
    `${club.name}: obiettivo rivisto in «${next.goal}». ${upgrade ? 'La dirigenza alza l\'asticella: fiducia in crescita.' : downgrade ? 'La società è allarmata dalla classifica.' : 'Nuove ambizioni dopo la prima parte di stagione.'}`,
    'career',
  );
}

export interface ObjectiveProgress {
  id: string;
  label: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  progress: number; // 0..100
  status: 'on_track' | 'risk' | 'failed' | 'done';
  detail: string;
}

export function listObjectiveProgress(save: Save): ObjectiveProgress[] {
  if (save.sport === 'football' && save.football && save.clubId) {
    return footballObjectives(save);
  }
  if (save.sport === 'f1' && save.f1) return f1Objectives(save);
  if (save.sport === 'tennis' && save.tennis) return tennisObjectives(save);
  return [];
}

function footballObjectives(save: Save): ObjectiveProgress[] {
  const club = save.football!.clubs.find(c => c.id === save.clubId)!;
  const league = save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(club.id));
  const standings = league ? currentStandings(save, league.id) : [];
  const pos = standings.findIndex(s => s.clubId === club.id) + 1;
  const n = standings.length || 20;
  const played = standings.find(s => s.clubId === club.id)?.played ?? 0;
  const out: ObjectiveProgress[] = [];

  const be = club.boardExpectations;
  if (be) {
    out.push(trackPosition(be.national.goal, be.national.priority, pos, n, played));
    out.push({
      id: 'fin',
      label: be.financial.goal,
      priority: be.financial.priority,
      progress: clamp01(save.finances.balance > 0 ? 60 + Math.min(40, save.finances.balance / 5_000_000) : 25),
      status: save.finances.balance >= 0 ? 'on_track' : 'risk',
      detail: `Saldo ${Math.round(save.finances.balance / 1_000_000)}M€`,
    });
    out.push({
      id: 'youth',
      label: be.youth.goal,
      priority: be.youth.priority,
      progress: clamp01((save.flags._promotedStar ? 100 : 30) + (save.football!.youthPool.filter(p => p.potential >= 80).length * 5)),
      status: save.flags._promotedStar ? 'done' : 'on_track',
      detail: `${save.football!.youthPool.length} giovani in primavera`,
    });
  }

  for (const o of club.objectives) {
    if (out.some(x => x.label === o)) continue;
    out.push(trackPosition(o, 'MEDIUM', pos, n, played));
  }

  // Board confidence as meta objective
  const conf = Number(save.flags.boardConfidence ?? 65);
  out.push({
    id: 'board',
    label: 'Fiducia della dirigenza',
    priority: conf < 35 ? 'CRITICAL' : conf < 55 ? 'HIGH' : 'LOW',
    progress: conf,
    status: conf >= 70 ? 'done' : conf >= 40 ? 'on_track' : conf >= 25 ? 'risk' : 'failed',
    detail: `${conf}%`,
  });

  return out;
}

function trackPosition(
  goal: string,
  priority: ObjectiveProgress['priority'],
  pos: number,
  n: number,
  played: number,
): ObjectiveProgress {
  const g = goal.toLowerCase();
  let target = Math.ceil(n / 2);
  if (g.includes('vincere') || g.includes('campion')) target = 1;
  else if (g.includes('top 4') || g.includes('champions')) target = 4;
  else if (g.includes('top 6') || g.includes('europa') || g.includes('continental')) target = 6;
  else if (g.includes('promoz')) target = 2;
  else if (g.includes('salvezza') || g.includes('retroces') || g.includes('categoria')) target = n - 3;

  const progress = pos <= 0 ? 20 : clamp01(100 - Math.max(0, pos - target) * (100 / Math.max(1, n - target + 1)));
  let status: ObjectiveProgress['status'] = 'on_track';
  if (pos > 0 && pos <= target) status = played > n * 0.7 ? 'done' : 'on_track';
  else if (pos > target + Math.ceil(n * 0.15)) status = 'risk';
  if (played >= n - 1 && pos > target) status = 'failed';
  if (played >= n - 1 && pos > 0 && pos <= target) status = 'done';

  return {
    id: `pos_${target}`,
    label: goal,
    priority,
    progress: Math.round(progress),
    status,
    detail: pos > 0 ? `${pos}° su ${n} (${played} gare)` : 'Stagione non iniziata',
  };
}

function f1Objectives(save: Save): ObjectiveProgress[] {
  const drivers = championshipDriverStandings(save);
  const constructors = championshipConstructorStandings(save);
  const me = drivers.find(d => d.driver.id === save.controlledAthleteId);
  const myTeam = constructors.find(c => c.team.id === save.teamId);
  const racesDone = save.f1!.results.length;
  const total = save.f1!.calendar.length || 22;
  const out: ObjectiveProgress[] = [];

  if (me) {
    const pos = drivers.findIndex(d => d.driver.id === me.driver.id) + 1;
    out.push({
      id: 'wdc',
      label: 'Campionato piloti — top 5',
      priority: 'HIGH',
      progress: clamp01(100 - (pos - 1) * 12),
      status: pos <= 5 ? (racesDone > total * 0.8 ? 'done' : 'on_track') : pos <= 10 ? 'risk' : 'failed',
      detail: `#${pos} · ${me.points} pt · ${me.wins} vittorie`,
    });
  }
  if (myTeam) {
    const pos = constructors.findIndex(c => c.team.id === myTeam.team.id) + 1;
    out.push({
      id: 'wcc',
      label: 'Costruttori — podio',
      priority: 'CRITICAL',
      progress: clamp01(100 - (pos - 1) * 18),
      status: pos <= 3 ? 'on_track' : pos <= 5 ? 'risk' : 'failed',
      detail: `#${pos} · ${myTeam.points} pt`,
    });
  }
  return out;
}

function tennisObjectives(save: Save): ObjectiveProgress[] {
  const p = save.tennis!.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
  if (!p) return [];
  return [
    {
      id: 'rank',
      label: 'Entra in top 50',
      priority: 'HIGH',
      progress: clamp01(100 - Math.max(0, p.ranking - 50)),
      status: p.ranking <= 50 ? 'done' : p.ranking <= 100 ? 'on_track' : 'risk',
      detail: `Ranking #${p.ranking} · ${p.rankingPoints} pt`,
    },
    {
      id: 'titles',
      label: 'Vinci un titolo',
      priority: 'MEDIUM',
      progress: p.seasonStats.titles > 0 ? 100 : clamp01(p.seasonStats.wins * 8),
      status: p.seasonStats.titles > 0 ? 'done' : p.seasonStats.wins >= 5 ? 'on_track' : 'risk',
      detail: `${p.seasonStats.titles} titoli · W-L ${p.seasonStats.wins}-${p.seasonStats.losses}`,
    },
    {
      id: 'slam',
      label: 'Profonda corsa Slam',
      priority: 'LOW',
      progress: p.seasonStats.slams > 0 ? 100 : 15,
      status: p.seasonStats.slams > 0 ? 'done' : 'on_track',
      detail: `${p.seasonStats.slams} Slam stagionali`,
    },
  ];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}
