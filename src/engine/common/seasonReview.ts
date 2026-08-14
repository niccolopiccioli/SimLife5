/**
 * End-of-season cinematic review: key stats, awards, narrative arcs.
 */
import type { Save } from '@/types';
import { formatMoney } from '@/lib/util/format';

export interface SeasonReview {
  season: number;
  title: string;
  subtitle: string;
  chapters: { heading: string; body: string; tone: 'ok' | 'warn' | 'bad' | 'brand' | 'info' }[];
  stats: { label: string; value: string }[];
  grade: string;
  generatedAt: string;
}

const FLAG = 'season_review_json';
const ARCHIVE = 'season_review_archive_json';

export function getSeasonReview(save: Save): SeasonReview | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function getSeasonArchive(save: Save): SeasonReview[] {
  try {
    const raw = save.flags[ARCHIVE];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function generateSeasonReview(save: Save): SeasonReview {
  const season = Math.max(1, save.world.season - 1);
  const chapters: SeasonReview['chapters'] = [];
  const stats: SeasonReview['stats'] = [];
  let gradePts = 50;

  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
    const played = league?.schedule.filter(m => m.played && (m.homeId === save.clubId || m.awayId === save.clubId)) ?? [];
    let w = 0, d = 0, l = 0, gf = 0, ga = 0;
    for (const m of played) {
      const mine = m.homeId === save.clubId ? m.homeGoals : m.awayGoals;
      const th = m.homeId === save.clubId ? m.awayGoals : m.homeGoals;
      gf += mine; ga += th;
      if (mine > th) w++; else if (mine < th) l++; else d++;
    }
    const standings = league?.standings.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga)) ?? [];
    const pos = standings.findIndex(s => s.clubId === save.clubId) + 1;
    stats.push(
      { label: 'Record', value: `${w}V-${d}P-${l}S` },
      { label: 'Gol', value: `${gf}:${ga}` },
      { label: 'Posizione', value: pos > 0 ? `${pos}°` : '—' },
      { label: 'Trasferimenti', value: String(save.football.transfers.filter(t => t.date.startsWith(String(save.world.year - 1)) || true).slice(0, 20).length) },
    );
    if (pos === 1) { gradePts += 35; chapters.push({ heading: 'Scudetto', body: `${club?.name} domina e alza il trofeo.`, tone: 'ok' }); }
    else if (pos > 0 && pos <= 4) { gradePts += 20; chapters.push({ heading: 'Europa', body: `Chiusura al ${pos}° posto: biglietto continentale quasi certo.`, tone: 'brand' }); }
    else if (pos > 0 && pos >= standings.length - 2) { gradePts -= 15; chapters.push({ heading: 'Salvezza', body: 'Annata di sofferenza in zona calda.', tone: 'warn' }); }
    else chapters.push({ heading: 'Campionato', body: `Stagione chiusa al ${pos || '—'}° posto con ${w} vittorie.`, tone: 'info' });

    const topScorer = club?.players.slice().sort((a, b) => b.seasonStats.goals - a.seasonStats.goals)[0];
    if (topScorer && topScorer.seasonStats.goals > 0) {
      chapters.push({
        heading: 'Bomber',
        body: `${topScorer.firstName} ${topScorer.lastName} chiude con ${topScorer.seasonStats.goals} gol e ${topScorer.seasonStats.assists} assist.`,
        tone: 'brand',
      });
      gradePts += Math.min(10, topScorer.seasonStats.goals);
    }
    const conf = Number(save.flags.boardConfidence ?? 65);
    chapters.push({
      heading: 'Dirigenza',
      body: conf >= 60 ? 'La board apprezza il lavoro svolto.' : 'La panchina ha tremato: servirà un mercato ispirato.',
      tone: conf >= 60 ? 'ok' : 'warn',
    });
    gradePts += Math.round((conf - 50) / 5);
  } else if (save.sport === 'f1' && save.f1) {
    const team = save.f1.teams.find(t => t.id === save.teamId)
      ?? save.f1.teams.find(t => t.drivers.some(d => d.id === save.controlledAthleteId));
    const drivers = team?.drivers ?? save.f1.teams.flatMap(t => t.drivers).filter(d => d.id === save.controlledAthleteId);
    const pts = drivers.reduce((s, d) => s + d.seasonStats.points, 0);
    const wins = drivers.reduce((s, d) => s + d.seasonStats.wins, 0);
    stats.push(
      { label: 'Punti', value: String(pts) },
      { label: 'Vittorie', value: String(wins) },
      { label: 'Podi', value: String(drivers.reduce((s, d) => s + d.seasonStats.podiums, 0)) },
      { label: 'DNF', value: String(drivers.reduce((s, d) => s + d.seasonStats.dnfs, 0)) },
    );
    gradePts += Math.min(30, pts / 8) + wins * 5;
    chapters.push({
      heading: 'Mondiale',
      body: team
        ? `${team.name} chiude con ${pts} punti e ${wins} successi.`
        : `Il pilota controllato totalizza ${pts} punti.`,
      tone: wins > 0 ? 'ok' : 'info',
    });
    if (team) {
      chapters.push({
        heading: 'Monoposto',
        body: `Performance auto ${team.car.performance} · affidabilità ${team.car.reliability}.`,
        tone: 'brand',
      });
    }
  } else if (save.sport === 'tennis' && save.tennis) {
    const me = save.tennis.players.find(p => p.id === save.controlledAthleteId || p.id === save.coachCareerId);
    if (me) {
      stats.push(
        { label: 'Ranking', value: `#${me.ranking}` },
        { label: 'W-L', value: `${me.seasonStats.wins}-${me.seasonStats.losses}` },
        { label: 'Titoli', value: String(me.seasonStats.titles) },
        { label: 'Slam', value: String(me.seasonStats.slams) },
      );
      gradePts += me.seasonStats.titles * 12 + me.seasonStats.slams * 20 + Math.max(0, 40 - me.ranking);
      chapters.push({
        heading: 'Circuito',
        body: `${me.firstName} ${me.lastName} chiude #${me.ranking} con ${me.seasonStats.titles} titoli.`,
        tone: me.seasonStats.titles > 0 ? 'ok' : 'info',
      });
      if (me.seasonStats.slams > 0) {
        chapters.push({ heading: 'Grande Slam', body: `${me.seasonStats.slams} slam in bacheca quest'anno.`, tone: 'ok' });
      }
    }
  }

  stats.push({ label: 'Cassa', value: formatMoney(save.finances.balance) });
  stats.push({ label: 'Notizie', value: String(save.news.length) });

  const awards = (() => {
    try {
      const raw = save.flags.season_awards_json;
      if (typeof raw === 'string') return JSON.parse(raw) as { title: string }[];
    } catch { /* */ }
    return [];
  })();
  if (awards.length) {
    chapters.push({
      heading: 'Premi',
      body: awards.slice(0, 4).map(a => a.title).join(' · '),
      tone: 'brand',
    });
    gradePts += awards.length * 3;
  }

  gradePts = Math.max(20, Math.min(99, Math.round(gradePts)));
  const grade = gradePts >= 90 ? 'S' : gradePts >= 80 ? 'A' : gradePts >= 70 ? 'B' : gradePts >= 55 ? 'C' : gradePts >= 40 ? 'D' : 'E';

  const review: SeasonReview = {
    season,
    title: `Stagione ${season} — voto ${grade}`,
    subtitle: chapters[0]?.body ?? 'Una stagione da ricordare.',
    chapters,
    stats,
    grade,
    generatedAt: save.world.date,
  };

  save.flags[FLAG] = JSON.stringify(review);
  const arch = getSeasonArchive(save);
  arch.unshift(review);
  save.flags[ARCHIVE] = JSON.stringify(arch.slice(0, 12));
  save.careerHistory.unshift({ season, text: `${review.title}: ${review.subtitle}` });
  return review;
}
