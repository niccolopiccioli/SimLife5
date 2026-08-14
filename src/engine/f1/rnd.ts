/**
 * F1 R&D queue: upgrades take weeks, can fail, then apply to car.
 */
import type { Save, F1Upgrade, F1CarSpec, F1Team } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { uid } from '@/lib/util/id';
import { emitNews } from '@/engine/common/news';
import { addDays } from '@/lib/util/date';

export const UPGRADE_CATALOG: { area: keyof F1CarSpec; name: string; costMillions: number; weeks: number; gain: number; risk: number }[] = [
  { area: 'aero', name: 'Pacchetto aero', costMillions: 18, weeks: 4, gain: 2, risk: 0.12 },
  { area: 'engine', name: 'Mappatura motore', costMillions: 24, weeks: 6, gain: 3, risk: 0.18 },
  { area: 'chassis', name: 'Telaio leggero', costMillions: 16, weeks: 4, gain: 2, risk: 0.1 },
  { area: 'reliability', name: 'Affidabilità power unit', costMillions: 12, weeks: 3, gain: 4, risk: 0.08 },
  { area: 'tyre', name: 'Finestra gomme', costMillions: 10, weeks: 3, gain: 2, risk: 0.1 },
  { area: 'suspension', name: 'Sospensioni adaptive', costMillions: 10, weeks: 3, gain: 2, risk: 0.11 },
  { area: 'weight', name: 'Dieta chili', costMillions: 14, weeks: 5, gain: 2, risk: 0.15 },
  { area: 'cooling', name: 'Cooling package', costMillions: 8, weeks: 2, gain: 2, risk: 0.07 },
];

function recomputePerformance(car: F1CarSpec): void {
  car.performance = Math.round(
    (car.engine + car.aero + car.chassis + car.suspension + car.cooling + car.reliability + car.weight + car.tyre) / 8,
  );
}

export function enqueueUpgrade(team: F1Team, area: keyof F1CarSpec, save: Save): boolean {
  const spec = UPGRADE_CATALOG.find(u => u.area === area);
  if (!spec) return false;
  if (team.budget < spec.costMillions) return false;
  if (team.upgradeQueue.filter(u => !u.completed).length >= 3) return false;

  team.budget -= spec.costMillions;
  const upgrade: F1Upgrade = {
    id: uid('upg'),
    area: spec.area,
    name: spec.name,
    costMillions: spec.costMillions,
    weeks: spec.weeks,
    gain: spec.gain,
    risk: spec.risk,
    startedOn: save.world.date,
    completed: false,
  };
  team.upgradeQueue.push(upgrade);
  emitNews(save, `R&D avviato: ${spec.name}`,
    `Completamento stimato in ${spec.weeks} settimane. Costo ${spec.costMillions} mln.`, 'general');
  return true;
}

/**
 * Advance R&D queues. If seasonEnd, force-complete remaining with higher risk.
 * Weekly: complete items whose elapsed weeks >= weeks.
 */
export function processRndQueues(save: Save, rng: Rng, seasonEnd: boolean): void {
  if (!save.f1) return;
  for (const team of save.f1.teams) {
    if (!team.upgradeQueue) team.upgradeQueue = [];
    for (const u of team.upgradeQueue) {
      if (u.completed) continue;
      if (!u.startedOn) u.startedOn = save.world.date;
      const start = new Date(u.startedOn + 'T00:00:00Z').getTime();
      const now = new Date(save.world.date + 'T00:00:00Z').getTime();
      const weeksElapsed = (now - start) / (7 * 86400000);
      if (!seasonEnd && weeksElapsed < u.weeks) continue;

      u.completed = true;
      const failChance = seasonEnd ? u.risk * 1.4 : u.risk;
      // Facilities reduce risk
      const rndFac = team.facilities.find(f => f.kind === 'rnd' || f.kind === 'windtunnel');
      const risk = clamp(failChance - (rndFac ? rndFac.level * 0.02 : 0), 0.02, 0.5);

      if (rng.bool(risk)) {
        emitNews(save, `Upgrade fallito: ${u.name}`,
          team.id === save.teamId ? 'I test al banco non hanno confermato i guadagni.' : '', 'general');
        continue;
      }
      const area = u.area;
      if (area !== 'performance') {
        (team.car as any)[area] = clamp(((team.car as any)[area] ?? 50) + u.gain, 30, 99);
      }
      recomputePerformance(team.car);
      if (team.id === save.teamId) {
        emitNews(save, `Upgrade completato: ${u.name}`,
          `+${u.gain} su ${u.area}. Performance auto: ${team.car.performance}.`, 'general');
      }
    }
    // Prune old completed
    team.upgradeQueue = team.upgradeQueue.filter(u => !u.completed).concat(
      team.upgradeQueue.filter(u => u.completed).slice(0, 5),
    );
  }
  void addDays;
}
