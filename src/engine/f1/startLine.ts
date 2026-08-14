/**
 * Per-circuit start/finish overrides (user-tuned), persisted in localStorage.
 */
import { STORAGE_KEYS } from '@/config/constants';
import { resolveCircuitKey } from '@/components/live/f1CircuitPaths';

function readAll(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.f1StartLine);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, number>): void {
  localStorage.setItem(STORAGE_KEYS.f1StartLine, JSON.stringify(map));
}

export function circuitStartKey(name?: string, country?: string): string {
  return resolveCircuitKey(name, country);
}

export function getStartLineT(name?: string, country?: string): number | null {
  if (typeof localStorage === 'undefined') return null;
  const key = circuitStartKey(name, country);
  const v = readAll()[key];
  return typeof v === 'number' && Number.isFinite(v) ? ((v % 1) + 1) % 1 : null;
}

export function setStartLineT(name: string | undefined, country: string | undefined, t: number): number {
  const key = circuitStartKey(name, country);
  const next = ((t % 1) + 1) % 1;
  const map = readAll();
  map[key] = next;
  writeAll(map);
  return next;
}

export function clearStartLineT(name?: string, country?: string): void {
  const key = circuitStartKey(name, country);
  const map = readAll();
  delete map[key];
  writeAll(map);
}
