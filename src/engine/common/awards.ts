/**
 * End-of-season awards (Ballon-style, driver of the year, etc.).
 */
import type { Save } from '@/types';
import { emitNews } from '@/engine/common/news';
import { uid } from '@/lib/util/id';
import { logToCareerHistory } from '@/lib/career/create';

export interface SeasonAward {
  id: string;
  season: number;
  title: string;
  winner: string;
  detail: string;
}

const FLAG = 'season_awards_json';

export function getSeasonAwards(save: Save): SeasonAward[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function pushAward(save: Save, award: SeasonAward): void {
  const list = getSeasonAwards(save);
  list.unshift(award);
  save.flags[FLAG] = JSON.stringify(list.slice(0, 60));
  emitNews(save, `Premio: ${award.title} → ${award.winner}`, award.detail, 'sport');
  logToCareerHistory(save, award.season, `${award.title}: ${award.winner}`);
}

/** Call BEFORE end*Season resets stats. Uses live seasonStats / standings. */
export function grantSeasonAwards(save: Save): void {
  const finished = save.world.season;

  if (save.sport === 'football' && save.football) {
    let topScorer = { name: '—', goals: 0 };
    let mvp = { name: '—', rating: 0 };
    for (const c of save.football.clubs) {
      for (const p of c.players) {
        if (p.seasonStats.goals > topScorer.goals) {
          topScorer = { name: `${p.firstName} ${p.lastName}`, goals: p.seasonStats.goals };
        }
        if (p.seasonStats.appearances >= 8 && p.seasonStats.avgRating > mvp.rating) {
          mvp = { name: `${p.firstName} ${p.lastName}`, rating: p.seasonStats.avgRating };
        }
      }
    }
    if (save.clubId) {
      const club = save.football.clubs.find(c => c.id === save.clubId);
      const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
      if (league && club) {
        const standings = league.standings.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
        const pos = standings.findIndex(s => s.clubId === club.id) + 1;
        if (pos === 1) {
          pushAward(save, {
            id: uid('aw'), season: finished, title: 'Campione nazionale',
            winner: club.name, detail: `Primo posto in ${league.name}`,
          });
        }
      }
    }
    if (topScorer.goals > 0) {
      pushAward(save, {
        id: uid('aw'), season: finished, title: 'Capocannoniere',
        winner: topScorer.name, detail: `${topScorer.goals} gol in stagione ${finished}`,
      });
    }
    if (mvp.rating > 0) {
      pushAward(save, {
        id: uid('aw'), season: finished, title: 'MVP della stagione',
        winner: mvp.name, detail: `Media voto ${mvp.rating.toFixed(2)}`,
      });
    }
  }

  if (save.sport === 'f1' && save.f1) {
    const drivers = save.f1.teams.flatMap(t => t.drivers);
    const best = drivers.slice().sort((a, b) => b.seasonStats.points - a.seasonStats.points)[0];
    if (best && best.seasonStats.points > 0) {
      pushAward(save, {
        id: uid('aw'), season: finished, title: 'Pilota dell\'anno',
        winner: `${best.firstName} ${best.lastName}`,
        detail: `${best.seasonStats.points} punti · ${best.seasonStats.wins} vittorie`,
      });
    }
    const constructors = save.f1.teams.map(t => ({
      name: t.name,
      pts: t.drivers.reduce((s, d) => s + d.seasonStats.points, 0),
    })).sort((a, b) => b.pts - a.pts);
    if (constructors[0]?.pts > 0) {
      pushAward(save, {
        id: uid('aw'), season: finished, title: 'Costruttori',
        winner: constructors[0].name, detail: `${constructors[0].pts} punti costruttori`,
      });
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const n1 = save.tennis.players.slice().sort((a, b) => a.ranking - b.ranking)[0];
    if (n1) {
      pushAward(save, {
        id: uid('aw'), season: finished, title: 'N.1 del mondo',
        winner: `${n1.firstName} ${n1.lastName}`,
        detail: `#${n1.ranking} · ${n1.seasonStats.titles} titoli · ${n1.seasonStats.slams} Slam`,
      });
      if (n1.seasonStats.slams > 0) {
        pushAward(save, {
          id: uid('aw'), season: finished, title: 'Re degli Slam',
          winner: `${n1.firstName} ${n1.lastName}`,
          detail: `${n1.seasonStats.slams} Slam nella stagione ${finished}`,
        });
      }
    }
  }
}
