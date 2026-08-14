import { hashStr } from '@/lib/util/rng';

/**
 * Deterministic SVG placeholders for avatars / logos when no asset exists.
 * Avoids embedding binary assets; everything is data URIs at runtime.
 */

const PALETTE: [string, string][] = [
  ['#3b6df5', '#1f3fa8'], ['#22c55e', '#16a34a'], ['#ef4444', '#dc2626'],
  ['#f5c451', '#cc9a2e'], ['#8b5cf6', '#6d28d9'], ['#06b6d4', '#0e7490'],
  ['#f97316', '#c2410c'], ['#ec4899', '#be185d'], ['#14b8a6', '#0f766e'],
  ['#a855f7', '#7c3aed'], ['#10b981', '#047857'], ['#eab308', '#ca8a04'],
];

function pick(seed: string): [string, string] {
  return PALETTE[hashStr(seed) % PALETTE.length];
}

export function avatarDataUri(seed: string, initials?: string): string {
  const [a, b] = pick(seed);
  const text = (initials ?? seed.slice(0, 2)).toUpperCase();
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs>
<rect width='80' height='80' rx='16' fill='url(#g)'/>
<text x='40' y='42' font-family='Inter,sans-serif' font-size='30' font-weight='700' fill='white' text-anchor='middle' dominant-baseline='middle'>${text}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function badgeDataUri(seed: string, label: string, ring = '#151c2e'): string {
  const [a, b] = pick(seed);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'>
<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs>
<circle cx='30' cy='30' r='28' fill='url(#g)' stroke='${ring}' stroke-width='2'/>
<text x='30' y='33' font-family='Inter,sans-serif' font-size='14' font-weight='800' fill='white' text-anchor='middle' dominant-baseline='middle'>${label.toUpperCase()}</text>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function logoFor(name: string, short?: string): string {
  const s = short ?? name.slice(0, 3);
  return badgeDataUri(`logo:${name}`, s);
}

export function driverHelmetDataUri(seed: string): string {
  const [a, b] = pick(seed + 'helmet');
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>
<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs>
<path d='M16 36 C16 22, 30 14, 44 16 C60 18, 70 28, 68 44 L66 60 C66 64, 62 66, 58 65 L26 62 C20 61, 16 58, 16 50 Z' fill='url(#g)'/>
<rect x='26' y='30' width='34' height='12' rx='2' fill='rgba(255,255,255,0.85)'/>
<rect x='16' y='52' width='52' height='8' fill='${b}'/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}