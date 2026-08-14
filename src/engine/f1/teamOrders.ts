/**
 * Team orders: hold station or prefer a designated #1.
 * Applied lap-by-lap when teammates are close; morale after the flag.
 */
import type { F1Driver, F1RaceResult, Save } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';

export type TeamOrderPolicy = 'free' | 'hold' | 'prefer';

export interface TeamOrder {
  teamId: string;
  policy: TeamOrderPolicy;
  preferredDriverId?: string;
  swaps?: number;
  refused?: boolean;
}

export interface OrderPack {
  teamOf: Record<string, string>;
  orders: Record<string, TeamOrder>;
}

const FLAG = 'f1_team_orders_json';

export function orderLabel(o: TeamOrder | null | undefined): string {
  if (!o || o.policy === 'free') return 'Gara libera';
  if (o.policy === 'hold') return 'Tieni posizione';
  return 'Favorisci il #1';
}

export function getOrderStore(save: Save): Record<string, TeamOrder> {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as Record<string, TeamOrder>;
  } catch { /* ignore */ }
  return {};
}

export function setOrderStore(save: Save, store: Record<string, TeamOrder>): void {
  save.flags[FLAG] = JSON.stringify(store);
}

export function teamIdOf(save: Save, driverId: string): string | undefined {
  return save.f1?.teams.find(t => t.drivers.some(d => d.id === driverId))?.id;
}

export function getTeamOrder(save: Save, teamId: string): TeamOrder {
  const store = getOrderStore(save);
  return store[teamId] ?? { teamId, policy: 'free' };
}

export function setTeamOrder(save: Save, teamId: string, patch: Partial<TeamOrder>): TeamOrder {
  const store = getOrderStore(save);
  const prev = store[teamId] ?? { teamId, policy: 'free' as const };
  const next: TeamOrder = {
    ...prev,
    ...patch,
    teamId,
    swaps: 0,
    refused: false,
  };
  store[teamId] = next;
  setOrderStore(save, store);
  return next;
}

export function packTeamOrders(save: Save): OrderPack {
  const teamOf: Record<string, string> = {};
  const orders: Record<string, TeamOrder> = {};
  if (!save.f1) return { teamOf, orders };
  const store = getOrderStore(save);
  for (const t of save.f1.teams) {
    for (const d of t.drivers) teamOf[d.id] = t.id;
    const saved = store[t.id];
    orders[t.id] = saved ?? aiDefaultOrder(save, t.id);
  }
  return { teamOf, orders };
}

export function aiDefaultOrder(save: Save, teamId: string): TeamOrder {
  const team = save.f1?.teams.find(t => t.id === teamId);
  if (!team || team.drivers.length < 2) return { teamId, policy: 'free' };
  const [a, b] = team.drivers.slice().sort((x, y) => y.seasonStats.points - x.seasonStats.points);
  if (a.seasonStats.points - b.seasonStats.points >= 22) {
    return { teamId, policy: 'prefer', preferredDriverId: a.id };
  }
  return { teamId, policy: 'free' };
}

export function ensureAiOrders(save: Save): void {
  if (!save.f1) return;
  const store = getOrderStore(save);
  const userTeam = save.mode === 'f1_team_principal' ? save.teamId : undefined;
  for (const t of save.f1.teams) {
    if (t.id === userTeam) continue;
    if (store[t.id]) continue;
    store[t.id] = aiDefaultOrder(save, t.id);
  }
  setOrderStore(save, store);
}

interface OrderCar {
  driver: F1Driver;
  position: number;
  cumulativeTime: number;
  crashed: boolean;
  finished: boolean;
  pitThisLap?: boolean;
}

export interface OrderLapEvent {
  text: string;
  driverId: string;
  victimId?: string;
}

export function applyTeamOrdersOnLap(
  state: OrderCar[],
  pack: OrderPack,
  lap: number,
  totalLaps: number,
  rng: Rng,
): OrderLapEvent[] {
  const events: OrderLapEvent[] = [];
  if (lap < 3) return events;
  const byTeam = new Map<string, OrderCar[]>();
  for (const s of state) {
    if (s.crashed || s.finished) continue;
    const tid = pack.teamOf[s.driver.id];
    if (!tid) continue;
    const list = byTeam.get(tid) ?? [];
    list.push(s);
    byTeam.set(tid, list);
  }

  for (const [tid, cars] of byTeam) {
    if (cars.length < 2) continue;
    const order = pack.orders[tid];
    if (!order || order.policy === 'free') continue;
    const sorted = cars.slice().sort((a, b) => a.cumulativeTime - b.cumulativeTime);
    const ahead = sorted[0];
    const behind = sorted[1];
    const gap = behind.cumulativeTime - ahead.cumulativeTime;
    if (gap < 0 || gap > 2.6) continue;

    if (order.policy === 'hold') {
      if (gap < 0.62) {
        behind.cumulativeTime += 0.42;
        if (rng.bool(0.28)) {
          events.push({
            driverId: behind.driver.id,
            victimId: ahead.driver.id,
            text: `📻 G${lap} — Box a ${behind.driver.lastName}: "Tieni posizione, non attaccare ${ahead.driver.lastName}."`,
          });
        }
      }
      continue;
    }

    if (order.policy === 'prefer' && order.preferredDriverId) {
      const preferred = cars.find(c => c.driver.id === order.preferredDriverId);
      if (!preferred || preferred === ahead) continue;
      if (lap < Math.round(totalLaps * 0.28)) continue;
      if (preferred.pitThisLap || ahead.pitThisLap) continue;
      if (gap > 2.2) continue;
      const stubborn = preferred.driver.skills.pressureHandling < 68 && rng.bool(0.14);
      if (stubborn && (order.swaps ?? 0) === 0) {
        order.refused = true;
        events.push({
          driverId: ahead.driver.id,
          victimId: preferred.driver.id,
          text: `📻 G${lap} — ${ahead.driver.lastName}: "Negative. Sono più veloce, resto davanti."`,
        });
        continue;
      }
      if ((order.swaps ?? 0) >= 1) continue;
      const delta = gap + 0.18;
      ahead.cumulativeTime += delta;
      preferred.cumulativeTime -= 0.04;
      order.swaps = (order.swaps ?? 0) + 1;
      events.push({
        driverId: ahead.driver.id,
        victimId: preferred.driver.id,
        text: `📻 G${lap} — Box a ${ahead.driver.lastName}: "Fagli strada a ${preferred.driver.lastName}. Adesso."`,
      });
    }
  }
  return events;
}

export function applyTeamOrderAftermath(save: Save, res: F1RaceResult): void {
  if (!save.f1) return;
  const pack = packTeamOrders(save);
  const store = getOrderStore(save);
  const drivers = save.f1.teams.flatMap(t => t.drivers);

  for (const t of save.f1.teams) {
    const order = pack.orders[t.id];
    if (!order || order.policy === 'free') continue;
    const pair = t.drivers;
    if (pair.length < 2) continue;
    const fin = pair.map(d => res.finishers.find(f => f.driverId === d.id));
    if (order.policy === 'prefer' && order.preferredDriverId) {
      const star = pair.find(d => d.id === order.preferredDriverId);
      const other = pair.find(d => d.id !== order.preferredDriverId);
      if (!star || !other) continue;
      if (order.refused) {
        star.morale = clamp(star.morale - 4, 0, 100);
        other.morale = clamp(other.morale + 2, 0, 100);
        other.form = clamp(other.form + 0.2, -3, 3);
        if (t.id === save.teamId || star.id === save.controlledAthleteId || other.id === save.controlledAthleteId) {
          emitNews(save, `${other.lastName} ignora l'ordine di scuderia`,
            `${other.firstName} ${other.lastName} non ha lasciato strada a ${star.lastName}.`, 'sport');
        }
      } else if ((order.swaps ?? 0) > 0) {
        star.morale = clamp(star.morale + 3, 0, 100);
        star.form = clamp(star.form + 0.25, -3, 3);
        other.morale = clamp(other.morale - 7, 0, 100);
        other.form = clamp(other.form - 0.35, -3, 3);
        if (t.id === save.teamId || star.id === save.controlledAthleteId || other.id === save.controlledAthleteId) {
          emitNews(save, `Ordine di scuderia: ${other.lastName} lascia strada`,
            `${other.lastName} ha fatto passare ${star.lastName} come da radio.`, 'sport');
        }
      }
    }
    if (order.policy === 'hold') {
      const close = fin.every(f => f && f.status === 'finished' && Math.abs((fin[0]!.pos) - (fin[1]!.pos)) === 1);
      if (close) {
        for (const d of pair) d.morale = clamp(d.morale - 1, 0, 100);
      }
    }
    store[t.id] = { ...order, swaps: 0, refused: false };
    void drivers;
  }
  setOrderStore(save, store);
}
