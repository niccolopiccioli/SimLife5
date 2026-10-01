/** Human-friendly formatting for big numbers, currency, percents, dates, country. */

export function formatMoney(euros: number, compact = true): string {
  const abs = Math.abs(euros);
  if (!compact) {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(euros);
  }
  const sign = euros < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(abs >= 1e10 ? 0 : 1).replace('.0', '')} mld €`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(abs >= 1e8 ? 0 : 1).replace('.0', '')} mln €`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(abs >= 1e5 ? 0 : 1).replace('.0', '')} k €`;
  return `${sign}${abs.toFixed(0)} €`;
}

/** Millions for F1 budgets. */
export function formatMln(m: number): string {
  const sign = m < 0 ? '-' : '';
  const abs = Math.abs(m);
  if (abs >= 1000) return `${sign}${(abs / 1000).toFixed(2)} mlr €`;
  return `${sign}${abs.toFixed(abs >= 100 ? 0 : 1).replace('.0', '')} mln €`;
}

export function formatPoints(p: number): string {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 }).format(Math.round(p));
}

export function formatPct(p: number, d = 0): string {
  return `${(p * 100).toFixed(d)}%`;
}

export function formatSigned(n: number): string {
  if (n > 0) return `+${n}`;
  return `${n}`;
}

const COUNTRIES: Record<string, string> = {
  IT: 'Italia', ES: 'Spagna', FR: 'Francia', GB: 'Regno Unito', DE: 'Germania',
  PT: 'Portogallo', NL: 'Paesi Bassi', BE: 'Belgio', AR: 'Argentina', BR: 'Brasile',
  CL: 'Cile', CO: 'Colombia', US: 'Stati Uniti', MX: 'Messico', AU: 'Australia',
  CA: 'Canada', JP: 'Giappone', KR: 'Corea del Sud', CN: 'Cina', IN: 'India',
  DEHR: 'Germania', RU: 'Russia', UA: 'Ucraina', SE: 'Svezia', NO: 'Norvegia',
  DK: 'Danimarca', FI: 'Finlandia', PL: 'Polonia', CZ: 'Repubblica Ceca', GR: 'Grecia',
  TR: 'Turchia', SA: 'Arabia Saudita', AE: 'Emirati Arabi', QA: 'Qatar', ZA: 'Sudafrica',
  CH: 'Svizzera', AT: 'Austria', MC: 'Monaco', HU: 'Ungheria', RS: 'Serbia', RO: 'Romania',
  SG: 'Singapore', MY: 'Malesia', TH: 'Thailandia', NZ: 'Nuova Zelanda', IL: 'Israele',
  BH: 'Bahrain', AZ: 'Azerbaigian', PE: 'Perù',
  HK: 'Hong Kong', MA: 'Marocco', HR: 'Croazia', KZ: 'Kazakistan',
  XX: 'Internazionale', EU: 'Europa',
};

export function countryName(iso: string): string {
  if (COUNTRIES[iso]) return COUNTRIES[iso];
  if (iso.length === 2) return iso;
  return iso;
}

export function ageFromBirth(iso: string, today = new Date()): number {
  const b = new Date(iso);
  let age = today.getFullYear() - b.getFullYear();
  const m = today.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < b.getDate())) age -= 1;
  return age;
}

export function daysToYearsDays(days: number): string {
  const y = Math.floor(days / 365);
  const d = days % 365;
  if (y <= 0) return `${d}g`;
  return `${y}a ${d}g`;
}

export function initials(first: string, last: string): string {
  return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase();
}

export function romanize(n: number): string {
  const table: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of table) { while (n >= v) { out += s; n -= v; } }
  return out;
}

export function formatLapTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const rem = sec - m * 60;
  const whole = Math.floor(rem);
  const ms = Math.round((rem - whole) * 1000);
  return `${m}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function driverCode(lastName: string): string {
  const letters = lastName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '');
  return (letters.slice(0, 3) || '???').toUpperCase();
}