/**
 * Pre-match scouting briefing: form, threats, H2H and predicted scoreline.
 */
import type { Save, FootClub, FootMatchResult } from '@/types';
import { findNextUserMatch } from '@/engine/football/liveMatch';
import { formationSlots } from '@/engine/football/lineup';
import { clamp, round as roundTo } from '@/lib/util/math';

export interface PrematchReport {
  matchId: string;
  date: string;
  competition: string;
  round: string;
  homeId: string;
  awayId: string;
  isHome: boolean;
  opponentId: string;
  opponentName: string;
  myForm: ('W' | 'D' | 'L')[];
  oppForm: ('W' | 'D' | 'L')[];
  keyThreats: { id: string; name: string; position: string; overall: number; goals: number }[];
  h2h: { wins: number; draws: number; losses: number; lastScore?: string };
  predicted: { home: number; away: number; confidence: number };
  tips: string[];
  injuryList: string[];
  suspended: string[];
  atmosphere: 'derby' | 'cup' | 'title_race' | 'relegation' | 'routine';
}

function recentForm(clubId: string, schedule: FootMatchResult[], n = 5): ('W' | 'D' | 'L')[] {
  const played = schedule
    .filter(m => m.played && (m.homeId === clubId || m.awayId === clubId))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, n);
  return played.map(m => {
    const mine = m.homeId === clubId ? m.homeGoals : m.awayGoals;
    const theirs = m.homeId === clubId ? m.awayGoals : m.homeGoals;
    if (mine > theirs) return 'W';
    if (mine < theirs) return 'L';
    return 'D';
  });
}

function strength(club: FootClub): number {
  const ids = club.tactics.starting11.filter(Boolean);
  const xi = ids.map(id => club.players.find(p => p.id === id)).filter(Boolean) as { overall: number; form: number; fatigue: number }[];
  const pool = xi.length >= 7
    ? xi
    : club.players.slice().sort((a, b) => b.overall - a.overall).slice(0, 11);
  const base = pool.reduce((s, p) => s + p.overall + p.form * 1.2 - p.fatigue * 0.04, 0) / Math.max(1, pool.length);
  return base * (club.tactics.style === 'attacking' ? 1.03 : club.tactics.style === 'defensive' ? 0.97 : 1);
}

export function buildPrematchReport(save: Save): PrematchReport | null {
  if (!save.football || !save.clubId) return null;
  const next = findNextUserMatch(save);
  if (!next) return null;
  const m = next.match;
  const home = save.football.clubs.find(c => c.id === m.homeId);
  const away = save.football.clubs.find(c => c.id === m.awayId);
  if (!home || !away) return null;

  const isHome = m.homeId === save.clubId;
  const mine = isHome ? home : away;
  const opp = isHome ? away : home;
  const all = save.football.competitions.flatMap(c => c.schedule);

  const h2hMatches = all.filter(x =>
    x.played &&
    ((x.homeId === mine.id && x.awayId === opp.id) || (x.homeId === opp.id && x.awayId === mine.id)),
  ).sort((a, b) => b.date.localeCompare(a.date));

  let wins = 0, draws = 0, losses = 0;
  for (const h of h2hMatches) {
    const myG = h.homeId === mine.id ? h.homeGoals : h.awayGoals;
    const og = h.homeId === mine.id ? h.awayGoals : h.homeGoals;
    if (myG > og) wins++;
    else if (myG < og) losses++;
    else draws++;
  }

  const keyThreats = opp.players
    .slice()
    .sort((a, b) => (b.seasonStats.goals * 2 + b.seasonStats.assists + b.overall) - (a.seasonStats.goals * 2 + a.seasonStats.assists + a.overall))
    .slice(0, 3)
    .map(p => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      overall: p.overall,
      goals: p.seasonStats.goals,
    }));

  const hs = strength(home);
  const as_ = strength(away);
  const homeBias = 1.06;
  const predHome = clamp(roundTo(Math.max(0.3, (hs * homeBias - as_ * 0.9) / 22 + 1.1), 1), 0.3, 3.5);
  const predAway = clamp(roundTo(Math.max(0.2, (as_ - hs * 0.92) / 22 + 0.9), 1), 0.2, 3.2);
  const gap = Math.abs(hs - as_);
  const confidence = clamp(Math.round(40 + gap * 2.2), 35, 88);

  const tips: string[] = [];
  if (opp.tactics.pressing >= 70) tips.push('L\'avversario pressa alto: costruisci con calma e usa i lanci lunghi.');
  if (opp.tactics.style === 'counter') tips.push('Attenzione alle ripartenze: non scoprirti in fase di possesso.');
  if (opp.tactics.style === 'possession') tips.push('Blocca le linee di passaggio e ruba palla a centrocampo.');
  if (mine.players.filter(p => p.fatigue > 70).length >= 3) tips.push('Rosa stanca: valuta rotazioni o intensità ridotta.');
  if (keyThreats[0] && keyThreats[0].overall >= 80) tips.push(`Marcatura speciale su ${keyThreats[0].name}.`);
  if (!tips.length) tips.push('Partita bilanciata: resta fedele al piano e capitalizza le ripartenze.');

  const isDerby = (mine.rivals ?? []).includes(opp.id) || (opp.rivals ?? []).includes(mine.id);
  let atmosphere: PrematchReport['atmosphere'] = 'routine';
  if (isDerby) atmosphere = 'derby';
  else if (m.competition.toLowerCase().includes('cup') || m.competition.toLowerCase().includes('champions') || m.competition.toLowerCase().includes('europa')) atmosphere = 'cup';
  else {
    const league = save.football.competitions.find(c => c.id === next.compId && c.kind === 'league');
    if (league) {
      const st = league.standings.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
      const myPos = st.findIndex(s => s.clubId === mine.id) + 1;
      if (myPos > 0 && myPos <= 3) atmosphere = 'title_race';
      if (myPos >= st.length - 2) atmosphere = 'relegation';
    }
  }

  const slots = formationSlots(mine.tactics.formation);
  void slots;

  return {
    matchId: m.id,
    date: m.date,
    competition: m.competition,
    round: m.round,
    homeId: m.homeId,
    awayId: m.awayId,
    isHome,
    opponentId: opp.id,
    opponentName: opp.name,
    myForm: recentForm(mine.id, all),
    oppForm: recentForm(opp.id, all),
    keyThreats,
    h2h: {
      wins, draws, losses,
      lastScore: h2hMatches[0] ? `${h2hMatches[0].homeGoals}-${h2hMatches[0].awayGoals}` : undefined,
    },
    predicted: {
      home: Math.round(predHome),
      away: Math.round(predAway),
      confidence,
    },
    tips,
    injuryList: opp.players.filter(p => p.injured.some(i => !i.recovered)).map(p => `${p.lastName}`),
    suspended: opp.players.filter(p => p.suspended > 0).map(p => p.lastName),
    atmosphere,
  };
}

export function atmosphereLabel(a: PrematchReport['atmosphere']): string {
  return ({
    derby: 'Derby — atmosfera incandescente',
    cup: 'Gara a eliminazione',
    title_race: 'Corsa al titolo',
    relegation: 'Scontro salvezza',
    routine: 'Partita di campionato',
  })[a];
}
