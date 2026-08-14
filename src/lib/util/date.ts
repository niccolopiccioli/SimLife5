/**
 * Date helpers built around native Date — engines store dates as ISO strings.
 * Career time advances by `advanceDays`; engines parse with these helpers.
 */

export const YMD = (d: Date): string => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return YMD(d);
}

export function diffDays(aIso: string, bIso: string): number {
  const a = new Date(aIso + 'T00:00:00Z').getTime();
  const b = new Date(bIso + 'T00:00:00Z').getTime();
  return Math.round((b - a) / 86400000);
}

export function dateLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function shortDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' });
}

export function weekday(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('it-IT', { weekday: 'short', timeZone: 'UTC' });
}

export function monthLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function yearOf(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getUTCFullYear();
}

export function seasonStart(year: number): string {
  // Football-style calendar starts mid-August; engines handle per-sport starts.
  return `${year}-08-01`;
}

export function yearsBetween(aIso: string, bIso: string): number {
  return diffDays(aIso, bIso) / 365.25;
}

export function ageAt(isoBirth: string, isoToday: string): number {
  const b = new Date(isoBirth + 'T00:00:00Z');
  const t = new Date(isoToday + 'T00:00:00Z');
  let age = t.getUTCFullYear() - b.getUTCFullYear();
  const m = t.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}