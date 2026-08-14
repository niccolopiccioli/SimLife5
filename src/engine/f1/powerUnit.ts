/**
 * Seasonal PU / gearbox allocation. Extra elements beyond the quota
 * cost grid places at the next start. Mileage wears reliability.
 */
import type { F1Circuit, F1Driver, F1QualiResult, F1RaceResult, Save } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';

export type PuPart = 'ice' | 'ers' | 'gearbox';

export interface PuSlot {
  used: number;
  quota: number;
  mileage: number;
  fresh: boolean;
}

export interface DriverPu {
  driverId: string;
  ice: PuSlot;
  ers: PuSlot;
  gearbox: PuSlot;
  pendingGrid: number;
}

export interface GridDrop {
  driverId: string;
  places: number;
  from: number;
  to: number;
}

export interface FitResult {
  ok: boolean;
  penalty: number;
  message: string;
}

const FLAG = 'f1_pu_json';

export const PU_QUOTA: Record<PuPart, number> = { ice: 4, ers: 2, gearbox: 4 };
export const PU_PENALTY: Record<PuPart, number> = { ice: 10, ers: 5, gearbox: 5 };

export function puLabel(p: PuPart): string {
  return ({ ice: 'ICE', ers: 'ERS', gearbox: 'Cambio' } as const)[p];
}

export function emptySlot(part: PuPart): PuSlot {
  return { used: 1, quota: PU_QUOTA[part], mileage: 0, fresh: true };
}

export function emptyDriverPu(driverId: string): DriverPu {
  return {
    driverId,
    ice: emptySlot('ice'),
    ers: emptySlot('ers'),
    gearbox: emptySlot('gearbox'),
    pendingGrid: 0,
  };
}

export function getPuStore(save: Save): Record<string, DriverPu> {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as Record<string, DriverPu>;
  } catch { /* ignore */ }
  return {};
}

export function setPuStore(save: Save, store: Record<string, DriverPu>): void {
  save.flags[FLAG] = JSON.stringify(store);
}

export function ensureDriverPu(save: Save, driverId: string): DriverPu {
  const store = getPuStore(save);
  if (!store[driverId]) {
    store[driverId] = emptyDriverPu(driverId);
    setPuStore(save, store);
  }
  return store[driverId];
}

export function ensureAllPu(save: Save): Record<string, DriverPu> {
  if (!save.f1) return {};
  const store = getPuStore(save);
  for (const d of save.f1.teams.flatMap(t => t.drivers)) {
    if (!store[d.id]) store[d.id] = emptyDriverPu(d.id);
  }
  setPuStore(save, store);
  return store;
}

export function fitPart(save: Save, driverId: string, part: PuPart, forced = false): FitResult {
  if (!save.f1) return { ok: false, penalty: 0, message: 'Nessun campionato F1' };
  const store = ensureAllPu(save);
  const row = store[driverId] ?? emptyDriverPu(driverId);
  const slot = row[part];
  slot.used += 1;
  slot.mileage = 0;
  slot.fresh = true;
  let penalty = 0;
  if (slot.used > slot.quota) {
    penalty = PU_PENALTY[part];
    row.pendingGrid += penalty;
  }
  store[driverId] = row;
  setPuStore(save, store);

  const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === driverId);
  const name = d ? `${d.firstName} ${d.lastName}` : driverId;
  const extra = penalty
    ? ` Oltre quota (${slot.used}/${slot.quota}): +${penalty} in griglia.`
    : ` ${slot.used}/${slot.quota} in stagione.`;
  const message = forced
    ? `${name}: nuovo ${puLabel(part)} dopo il ritiro.${extra}`
    : `${name}: montato ${puLabel(part)}.${extra}`;
  if (penalty > 0 || forced) {
    emitNews(save, `Elemento ${puLabel(part)} · ${d?.lastName ?? 'pilota'}`, message, 'sport');
  }
  return { ok: true, penalty, message };
}

export function applyGridPenalties(quali: F1QualiResult[], save: Save): GridDrop[] {
  const store = ensureAllPu(save);
  const rows = quali.slice().sort((a, b) => a.gridPos - b.gridPos);
  const scored = rows.map(r => {
    const pen = store[r.driverId]?.pendingGrid ?? 0;
    return { r, key: r.gridPos + pen, orig: r.gridPos, pen };
  });
  scored.sort((a, b) => a.key - b.key || a.orig - b.orig);
  const drops: GridDrop[] = [];
  scored.forEach((s, i) => {
    const to = i + 1;
    s.r.gridPos = to;
    if (s.pen > 0) drops.push({ driverId: s.r.driverId, places: s.pen, from: s.orig, to });
    if (store[s.r.driverId]) store[s.r.driverId].pendingGrid = 0;
  });
  setPuStore(save, store);
  return drops;
}

export function applyPuToCarSpec(save: Save, driver: F1Driver): void {
  if (!driver.carSpec) return;
  const pu = ensureDriverPu(save, driver.id);
  const wear = pu.ice.mileage * 1.15 + pu.ers.mileage * 0.85 + pu.gearbox.mileage * 0.55;
  driver.carSpec = {
    ...driver.carSpec,
    reliability: clamp(driver.carSpec.reliability - wear, 18, 99),
    engine: clamp(
      driver.carSpec.engine + (pu.ice.fresh ? 2.2 : 0) - (pu.ice.mileage >= 6 ? 2 : pu.ice.mileage >= 4 ? 1 : 0),
      22,
      99,
    ),
  };
}

export function applyPuToField(save: Save): void {
  if (!save.f1) return;
  ensureAllPu(save);
  for (const d of save.f1.teams.flatMap(t => t.drivers)) applyPuToCarSpec(save, d);
}

export function parseFailedPart(reason?: string): PuPart | null {
  if (!reason) return null;
  const r = reason.toLowerCase();
  if (r.includes('ice') || r.includes('motore') || r.includes('power unit') || r.includes('pu')) return 'ice';
  if (r.includes('ers') || r.includes('batteria') || r.includes('ibrido')) return 'ers';
  if (r.includes('cambio') || r.includes('gear')) return 'gearbox';
  if (r.includes('guasto') || r.includes('meccan')) return 'ice';
  return null;
}

export function pickFailedPart(rng: Rng): PuPart {
  const roll = rng.next();
  if (roll < 0.45) return 'ice';
  if (roll < 0.75) return 'gearbox';
  return 'ers';
}

export function failedPartReason(part: PuPart): string {
  return ({
    ice: 'Guasto ICE',
    ers: 'Guasto ERS',
    gearbox: 'Guasto cambio',
  } as const)[part];
}

export function tickPuAfterRace(save: Save, res: F1RaceResult): void {
  if (!save.f1) return;
  const store = ensureAllPu(save);
  for (const f of res.finishers) {
    const row = store[f.driverId] ?? emptyDriverPu(f.driverId);
    row.ice.mileage += 1;
    row.ers.mileage += 1;
    row.gearbox.mileage += 1;
    row.ice.fresh = false;
    row.ers.fresh = false;
    row.gearbox.fresh = false;
    store[f.driverId] = row;
    if (f.status === 'dnf') {
      const part = parseFailedPart(f.reason);
      if (part) {
        setPuStore(save, store);
        fitPart(save, f.driverId, part, true);
        continue;
      }
    }
  }
  setPuStore(save, store);
}

export function aiPrepareComponents(save: Save, rng: Rng, circuit?: F1Circuit): void {
  if (!save.f1) return;
  const store = ensureAllPu(save);
  const userTeam = save.teamId;
  const userDriver = save.controlledAthleteId;
  const easyOvertake = (circuit?.overtaking ?? 50) >= 62;
  for (const team of save.f1.teams) {
    for (const d of team.drivers) {
      if (d.id === userDriver) continue;
      if (save.mode === 'f1_team_principal' && team.id === userTeam) continue;
      const row = store[d.id] ?? emptyDriverPu(d.id);
      const parts: PuPart[] = ['ice', 'ers', 'gearbox'];
      for (const part of parts) {
        const slot = row[part];
        const tired = slot.mileage >= (part === 'ers' ? 5 : 6);
        const lastLife = slot.used >= slot.quota && slot.mileage >= 4;
        if (!tired && !lastLife) continue;
        const over = slot.used >= slot.quota;
        if (over && !easyOvertake && !rng.bool(0.22)) continue;
        if (!over && !rng.bool(0.55 + save.settings.cfg.aiSkill * 0.25)) continue;
        fitPart(save, d.id, part, false);
      }
    }
  }
}

export function resetPuSeason(save: Save): void {
  if (!save.f1) return;
  const store: Record<string, DriverPu> = {};
  for (const d of save.f1.teams.flatMap(t => t.drivers)) store[d.id] = emptyDriverPu(d.id);
  setPuStore(save, store);
}

export function puSummary(row: DriverPu): string {
  const bits = (['ice', 'ers', 'gearbox'] as PuPart[]).map(p => {
    const s = row[p];
    return `${puLabel(p)} ${s.used}/${s.quota} (${s.mileage} GP)`;
  });
  if (row.pendingGrid > 0) bits.push(`griglia +${row.pendingGrid}`);
  return bits.join(' · ');
}

export function managedDrivers(save: Save): F1Driver[] {
  if (!save.f1) return [];
  if (save.mode === 'f1_team_principal' && save.teamId) {
    return save.f1.teams.find(t => t.id === save.teamId)?.drivers.slice() ?? [];
  }
  if (save.controlledAthleteId) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
    return d ? [d] : [];
  }
  return [];
}
