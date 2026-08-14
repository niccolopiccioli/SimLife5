/**
 * Seasonal talent generation: football youth, F1 rookies, tennis challengers.
 */
import type { Save, FootPosition } from '@/types';
import { Rng } from '@/lib/util/rng';
import { generateFootballPlayer } from '@/data/demo/football';
import { generateDriver } from '@/data/demo/f1';
import { generateTennisPlayer } from '@/data/demo/tennis';
import { emitNews, newsTemplates } from '@/engine/common/news';

const POSITIONS: FootPosition[] = ['GK', 'CB', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'ST'];

export function generateSeasonalTalents(save: Save, rng: Rng): void {
  if (save.sport === 'football' && save.football) {
    const count = Math.round(8 * save.settings.cfg.youthGrowth);
    const club = save.football.clubs.find(c => c.id === save.clubId);
    const country = club?.country ?? 'IT';
    const facilities = club?.facilities ?? 2;
    const newYouth = Array.from({ length: count }, (_, i) =>
      generateFootballPlayer({
        position: rng.pick(POSITIONS),
        country,
        reputation: 45 + facilities * 6,
        tier: 3,
        slot: i,
        ageRange: [15, 18],
        overall: undefined,
        rng,
        today: save.world.date,
      }),
    );
    // Boost potential for good academies
    for (const y of newYouth) {
      y.potential = Math.min(95, y.potential + facilities + rng.int(0, 3));
      y.overall = Math.min(y.potential - 2, y.overall);
    }
    save.football.youthPool = [...newYouth, ...save.football.youthPool].slice(0, 40);
    const star = newYouth.slice().sort((a, b) => b.potential - a.potential)[0];
    if (star && star.potential >= 80) {
      emitNews(save, newsTemplates.risingTalent(`${star.firstName} ${star.lastName}`),
        `POT ${star.potential} · ${star.position} · ${star.nationality}`, 'general');
    }
  }

  if (save.sport === 'f1' && save.f1) {
    const rookies = Array.from({ length: 4 }, () =>
      generateDriver({ rng, teamRepu: rng.int(62, 78), age: rng.int(18, 22), reserve: true }),
    );
    save.f1.rookiePool = [...rookies, ...save.f1.rookiePool].slice(0, 16);
    save.f1.freeAgentDrivers = [...rookies.slice(0, 2), ...save.f1.freeAgentDrivers].slice(0, 40);
    const star = rookies[0];
    emitNews(save, `Rookie emergente: ${star.firstName} ${star.lastName}`,
      `Il giovane pilota entra nel pool dei free agent.`, 'general');
  }

  if (save.sport === 'tennis' && save.tennis) {
    const n = Math.round(6 * save.settings.cfg.youthGrowth);
    const newcomers = Array.from({ length: n }, (_, i) =>
      generateTennisPlayer({ rng, ranking: 200 + i * 10 + rng.int(0, 40) }),
    );
    for (const p of newcomers) {
      p.overall = Math.min(p.overall, 68);
      p.potential = Math.max(p.potential, p.overall + rng.int(8, 20));
      p.rankingPoints = rng.int(10, 120);
    }
    save.tennis.challengerPool = [...newcomers, ...(save.tennis.challengerPool ?? [])].slice(0, 40);
    // Promote a few into main tour every season
    const promote = newcomers.slice(0, 2);
    save.tennis.players.push(...promote);
    if (promote[0]) {
      emitNews(save, newsTemplates.risingTalent(`${promote[0].firstName} ${promote[0].lastName}`),
        `Entra nel circuito ATP dal pool Challenger.`, 'general');
    }
  }
}
