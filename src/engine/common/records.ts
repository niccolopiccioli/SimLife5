/**
 * Persistent career records (within a save). Updated after matches / season end.
 */
import type { Save, RecordEntry } from '@/types';
import { uid } from '@/lib/util/id';

function upsert(save: Save, title: string, holder: string, value: number, unit: string, higherIsBetter = true): void {
  const existing = save.records.find(r => r.title === title);
  if (!existing) {
    save.records.push({
      id: uid('rec'), title, holder, value, unit,
      season: save.world.season, date: save.world.date,
    });
    return;
  }
  const better = higherIsBetter ? value > existing.value : value < existing.value;
  if (better) {
    existing.holder = holder;
    existing.value = value;
    existing.season = save.world.season;
    existing.date = save.world.date;
  }
}

export function updateRecordsAfterSeason(save: Save): void {
  if (save.sport === 'football' && save.football) {
    let topScorer = { name: '—', goals: 0 };
    let topRating = { name: '—', rating: 0 };
    for (const c of save.football.clubs) {
      for (const p of c.players) {
        if (p.seasonStats.goals > topScorer.goals) {
          topScorer = { name: `${p.firstName} ${p.lastName}`, goals: p.seasonStats.goals };
        }
        if (p.seasonStats.appearances >= 10 && p.seasonStats.avgRating > topRating.rating) {
          topRating = { name: `${p.firstName} ${p.lastName}`, rating: p.seasonStats.avgRating };
        }
      }
    }
    if (topScorer.goals > 0) upsert(save, 'Capocannoniere stagione', topScorer.name, topScorer.goals, 'gol');
    if (topRating.rating > 0) upsert(save, 'Miglior media voto', topRating.name, Number(topRating.rating.toFixed(2)), 'voto');

    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(club.id));
      if (league) {
        const standings = league.standings.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
        const pos = standings.findIndex(s => s.clubId === club.id) + 1;
        if (pos > 0) upsert(save, 'Miglior piazzamento campionato', club.name, pos, 'posizione', false);
        if (pos === 1) upsert(save, 'Titoli nazionali', club.name, (save.records.find(r => r.title === 'Titoli nazionali')?.value ?? 0) + 1, 'titoli');
      }
    }
  }

  if (save.sport === 'f1' && save.f1) {
    const drivers = save.f1.teams.flatMap(t => t.drivers);
    const top = drivers.slice().sort((a, b) => b.seasonStats.points - a.seasonStats.points)[0];
    if (top) {
      upsert(save, 'Più punti in una stagione', `${top.firstName} ${top.lastName}`, top.seasonStats.points, 'punti');
      if (top.seasonStats.wins > 0) {
        upsert(save, 'Più vittorie in una stagione', `${top.firstName} ${top.lastName}`, top.seasonStats.wins, 'vittorie');
      }
    }
    const poles = drivers.slice().sort((a, b) => b.seasonStats.poles - a.seasonStats.poles)[0];
    if (poles && poles.seasonStats.poles > 0) {
      upsert(save, 'Più pole in una stagione', `${poles.firstName} ${poles.lastName}`, poles.seasonStats.poles, 'pole');
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    const top = save.tennis.players.slice().sort((a, b) => a.ranking - b.ranking)[0];
    if (top) upsert(save, 'N.1 fine stagione', `${top.firstName} ${top.lastName}`, top.rankingPoints, 'punti');
    const titles = save.tennis.players.slice().sort((a, b) => b.seasonStats.titles - a.seasonStats.titles)[0];
    if (titles && titles.seasonStats.titles > 0) {
      upsert(save, 'Più titoli in una stagione', `${titles.firstName} ${titles.lastName}`, titles.seasonStats.titles, 'titoli');
    }
    const slams = save.tennis.players.slice().sort((a, b) => b.seasonStats.slams - a.seasonStats.slams)[0];
    if (slams && slams.seasonStats.slams > 0) {
      upsert(save, 'Più Slam in una stagione', `${slams.firstName} ${slams.lastName}`, slams.seasonStats.slams, 'slam');
    }
  }
}

export function listRecords(save: Save): RecordEntry[] {
  return save.records.slice().sort((a, b) => (a.title < b.title ? -1 : 1));
}
