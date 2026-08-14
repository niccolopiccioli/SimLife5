/**
 * Per-circuit racing direction. `true` = travel opposite the SVG path.
 */
import { STORAGE_KEYS } from '@/config/constants';
import { resolveCircuitKey } from '@/components/live/f1CircuitPaths';

function readAll(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.f1TrackDir);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, boolean>): void {
  localStorage.setItem(STORAGE_KEYS.f1TrackDir, JSON.stringify(map));
}

function circuitKey(name?: string, country?: string): string {
  return resolveCircuitKey(name, country);
}

export function isTrackReversed(name?: string, country?: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  return readAll()[circuitKey(name, country)] === true;
}

export function setTrackReversed(name: string | undefined, country: string | undefined, reversed: boolean): boolean {
  const key = circuitKey(name, country);
  const map = readAll();
  if (reversed) map[key] = true;
  else delete map[key];
  writeAll(map);
  return reversed;
}

export function toggleTrackReversed(name?: string, country?: string): boolean {
  return setTrackReversed(name, country, !isTrackReversed(name, country));
}