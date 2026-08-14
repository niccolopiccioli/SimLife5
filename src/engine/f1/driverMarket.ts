/**
 * F1 driver market with multi-year contracts, seat pressure and buyouts.
 */
import type { Save, F1Driver } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { pushHighlight } from '@/engine/common/highlights';

export interface DriverContractOffer {
  id: string;
  driverId: string;
  seat: 0 | 1;
  years: number;
  wage: number;
  bonusWin: number;
  bonusPodium: number;
  status: 'pending' | 'accepted' | 'rejected';
}

const FLAG = 'f1_driver_offers_json';

export function getDriverOffers(save: Save): DriverContractOffer[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setOffers(save: Save, list: DriverContractOffer[]): void {
  save.flags[FLAG] = JSON.stringify(list.slice(0, 20));
}

export function listMarketDrivers(save: Save): { driver: F1Driver; source: 'free' | 'rival' }[] {
  if (!save.f1) return [];
  const free = save.f1.freeAgentDrivers.map(d => ({ driver: d, source: 'free' as const }));
  const rivals = save.f1.teams
    .filter(t => t.id !== save.teamId)
    .flatMap(t => t.drivers.map(d => ({ driver: d, source: 'rival' as const })))
    .filter(x => x.driver.contractUntil <= save.world.year + 1)
    .sort((a, b) => b.driver.skills.pureSpeed - a.driver.skills.pureSpeed)
    .slice(0, 12);
  return [...free.sort((a, b) => b.driver.skills.pureSpeed - a.driver.skills.pureSpeed).slice(0, 20), ...rivals];
}

export function offerDriverContract(
  save: Save,
  driverId: string,
  seat: 0 | 1,
  years: number,
  wage: number,
  rng: Rng,
): { ok: boolean; message: string } {
  if (!save.f1 || !save.teamId) return { ok: false, message: 'Solo Team Principal' };
  const team = save.f1.teams.find(t => t.id === save.teamId);
  if (!team) return { ok: false, message: 'Team non trovato' };

  let driver =
    save.f1.freeAgentDrivers.find(d => d.id === driverId)
    ?? save.f1.teams.flatMap(t => t.drivers).find(d => d.id === driverId);
  if (!driver) return { ok: false, message: 'Pilota non trovato' };

  const expected = Math.round(150_000 + driver.skills.pureSpeed * 12_000 + driver.reputation * 5_000);
  const yearsClamped = clamp(years, 1, 4);
  if (wage < expected * 0.7) {
    return { ok: false, message: `Rifiuta: chiede almeno ~${Math.round(expected * 0.85).toLocaleString('it-IT')} €/a` };
  }

  const acceptP = clamp(0.35 + (wage / expected - 1) * 0.5 + (team.reputation - 50) * 0.004, 0.15, 0.92);
  const offer: DriverContractOffer = {
    id: uid('f1o'),
    driverId, seat, years: yearsClamped, wage,
    bonusWin: Math.round(wage * 0.08),
    bonusPodium: Math.round(wage * 0.03),
    status: 'pending',
  };

  if (!rng.bool(acceptP)) {
    offer.status = 'rejected';
    const offers = getDriverOffers(save);
    offers.unshift(offer);
    setOffers(save, offers);
    return { ok: false, message: `${driver.lastName} rifiuta le condizioni (vuole più soldi o un top team).` };
  }

  // Accept — move driver
  // remove from free agents or rival
  save.f1.freeAgentDrivers = save.f1.freeAgentDrivers.filter(d => d.id !== driverId);
  for (const t of save.f1.teams) {
    if (t.id === team.id) continue;
    const i = t.drivers.findIndex(d => d.id === driverId);
    if (i >= 0) {
      t.drivers.splice(i, 1);
      t.driverIds = t.drivers.map(d => d.id);
    }
  }

  driver = { ...driver };
  driver.wage = wage;
  driver.contractUntil = save.world.year + yearsClamped;
  driver.bonusWin = offer.bonusWin;
  driver.bonusPodium = offer.bonusPodium;
  driver.morale = clamp(driver.morale + 12, 0, 100);

  while (team.drivers.length < 2) {
    // pad shouldn't happen
    break;
  }
  if (team.drivers[seat]) {
    const dropped = team.drivers[seat];
    save.f1.freeAgentDrivers.unshift(dropped);
  }
  team.drivers[seat] = driver;
  team.driverIds[seat] = driver.id;
  // cost
  const signing = Math.round(wage * 0.15);
  if (team.budget * 1e6 >= signing) team.budget -= signing / 1e6;
  else save.finances.balance -= signing;

  offer.status = 'accepted';
  const offers = getDriverOffers(save);
  offers.unshift(offer);
  setOffers(save, offers);

  emitNews(save, `${driver.firstName} ${driver.lastName} firma con ${team.name}`,
    `${yearsClamped} anni · ${wage.toLocaleString('it-IT')} €/a · sedile ${seat + 1}.`, 'market');
  pushHighlight(save, {
    sport: 'f1',
    kind: 'transfer',
    title: `${driver.lastName} → ${team.shortName}`,
    body: `Contratto ${yearsClamped}a`,
  });
  return { ok: true, message: `${driver.lastName} in ${team.shortName} (${yearsClamped}a)!` };
}
