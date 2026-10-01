/**
 * One-shot extractor: real 2025/26 squads for the 5 flagship D1 leagues.
 *
 * Source: openfootball match files with lineups (public domain, Football.TXT
 * format). Players are grouped per match in GK - defense - midfield - attack
 * lines; the relative line position voted across the season yields a coarse
 * role (G/D/M/F). Top 16 by appearances per club are kept.
 *
 * Usage: pnpm tsx --tsconfig tsconfig.app.json scripts/extract-squads.ts
 * Output: src/data/demo/realSquads.ts (committed). No dump file needed.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();

const SOURCES: { url: string; clubs: Record<string, string> }[] = [
  {
    url: 'https://raw.githubusercontent.com/openfootball/italy/master/2025-26/1-seriea-full.txt',
    clubs: {
      'AS Roma': 'AS Roma', 'Atalanta': 'Atalanta BC', 'Bologna': 'Bologna FC',
      'Cagliari': 'Cagliari Calcio', 'Como': 'Como 1907',
      'FC Internazionale Milano': 'Inter', 'Fiorentina': 'ACF Fiorentina',
      'Genoa': 'Genoa CFC', 'Juventus FC': 'Juventus FC', 'Lazio': 'SS Lazio',
      'Lecce': 'US Lecce', 'Milan': 'AC Milan', 'Napoli': 'SSC Napoli',
      'Parma': 'Parma Calcio', 'Sassuolo': 'US Sassuolo', 'Torino': 'Torino FC',
      'Udinese': 'Udinese Calcio',
    },
  },
  {
    url: 'https://raw.githubusercontent.com/openfootball/espana/master/2025-26/1-liga-full.txt',
    clubs: {
      'Athletic Club': 'Athletic Club', 'Atlético de Madrid': 'Atlético Madrid',
      'Barcelona': 'FC Barcelona', 'CA Osasuna': 'CA Osasuna',
      'Deportivo Alavés': 'Deportivo Alavés', 'Getafe CF': 'Getafe CF',
      'Girona FC': 'Girona FC', 'RC Celta': 'Celta de Vigo',
      'RCD Espanyol': 'RCD Espanyol', 'RCD Mallorca': 'RCD Mallorca',
      'Rayo Vallecano': 'Rayo Vallecano', 'Real Betis': 'Real Betis',
      'Real Madrid C.F.': 'Real Madrid', 'Real Sociedad': 'Real Sociedad',
      'Sevilla': 'Sevilla FC', 'Valencia CF': 'Valencia CF',
      'Villarreal': 'Villarreal CF',
    },
  },
  {
    url: 'https://raw.githubusercontent.com/openfootball/england/master/2025-26/1-premierleague-full.txt',
    clubs: {
      'Arsenal': 'Arsenal', 'Aston Villa': 'Aston Villa',
      'Bournemouth': 'AFC Bournemouth', 'Brentford': 'Brentford',
      'Brighton & Hove Albion': 'Brighton & Hove Albion', 'Chelsea FC': 'Chelsea',
      'Crystal Palace': 'Crystal Palace', 'Everton': 'Everton', 'Fulham': 'Fulham',
      'Liverpool': 'Liverpool', 'Manchester City': 'Manchester City',
      'Manchester United': 'Manchester United', 'Newcastle United': 'Newcastle United',
      'Nottingham Forest': 'Nottingham Forest', 'Tottenham Hotspur': 'Tottenham Hotspur',
      'West Ham United': 'West Ham United',
      'Wolverhampton Wanderers': 'Wolverhampton Wanderers',
    },
  },
  {
    url: 'https://raw.githubusercontent.com/openfootball/deutschland/master/2025-26/1-bundesliga-full.txt',
    clubs: {
      '1. FC Köln': 'FC Köln', '1. FSV Mainz 05': 'Mainz 05',
      'Bayer Leverkusen': 'Bayer Leverkusen', 'Borussia Dortmund': 'Borussia Dortmund',
      "Borussia M'gladbach": 'Borussia Mönchengladbach',
      'Eintracht Frankfurt': 'Eintracht Frankfurt', 'FC Augsburg': 'FC Augsburg',
      'FC Bayern München': 'Bayern München', 'Heidenheim': 'FC Heidenheim',
      'RB Leipzig': 'RB Leipzig', 'SC Freiburg': 'SC Freiburg',
      'TSG 1899 Hoffenheim': 'TSG Hoffenheim', 'Union Berlin': 'FC Union Berlin',
      'VfB Stuttgart': 'VfB Stuttgart', 'Werder Bremen': 'Werder Bremen',
      'Wolfsburg': 'VfL Wolfsburg',
    },
  },
  {
    url: 'https://raw.githubusercontent.com/openfootball/europe/master/france/2025-26_fr1-full.txt',
    clubs: {
      'AS Monaco': 'AS Monaco', 'Auxerre': 'AJ Auxerre', 'FC Nantes': 'FC Nantes',
      'Le Havre': 'Le Havre AC', 'Lens': 'RC Lens', 'Lille': 'LOSC Lille',
      'OGC Nice': 'OGC Nice', 'Olympique Lyonnais': 'Olympique Lyonnais',
      'Olympique Marseille': 'Olympique Marseille',
      'Paris Saint-Germain': 'Paris Saint-Germain',
      'RC Strasbourg Alsace': 'RC Strasbourg', 'Rennes': 'Stade Rennais',
      'Stade Brestois': 'Stade Brestois', 'Toulouse FC': 'Toulouse FC',
    },
  },
];

type Role = 'G' | 'D' | 'M' | 'F';

function cleanPlayer(tok: string): string {
  return tok.replace(/\([^)]*\)/g, '').replace(/\[c\]/gi, '').trim().replace(/^,|,$/g, '').trim();
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|[\s\-'])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
    .replace(/\bMc([a-z])/g, (_m, ch: string) => `Mc${ch.toUpperCase()}`);
}

/** club -> player -> list of relative line positions (0 = first line). */
function parseLineups(text: string): Map<string, Map<string, number[]>> {
  const clubs = new Map<string, Map<string, number[]>>();
  const teamRe = /^([A-Za-zÀ-ÿ0-9 .'\-/&()]+?):\s+(.*)$/;
  let cur: string[] = [];
  const flush = (): void => {
    if (cur.length === 0) return;
    const joined = cur.join(' ');
    const m = /^(.+?):\s+(.*)$/.exec(joined);
    if (!m) return;
    const club = m[1].trim();
    const rest = m[2];
    if (club.length > 40) return;
    const groups = rest.split(' - ').map(g => g.trim()).filter(Boolean);
    if (groups.length < 2) return;
    const denom = groups.length - 1;
    groups.forEach((g, gi) => {
      for (const tok of g.split(',')) {
        const name = cleanPlayer(tok);
        if (name.length < 2) continue;
        let mp = clubs.get(club);
        if (!mp) { mp = new Map(); clubs.set(club, mp); }
        let arr = mp.get(name);
        if (!arr) { arr = []; mp.set(name, arr); }
        arr.push(denom > 0 ? gi / denom : 0);
      }
    });
  };
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.trim() === '') { flush(); cur = []; continue; }
    if (/^[ \t]/.test(line) || /^[=▪#]/.test(line)) { cur.push(line.trim()); continue; }
    if (teamRe.test(line)) { flush(); cur = [line.trim()]; }
    else cur.push(line.trim());
  }
  flush();
  return clubs;
}

function roleOf(fracs: number[]): Role {
  const avg = fracs.reduce((s, v) => s + v, 0) / fracs.length;
  if (avg < 0.12) return 'G';
  if (avg < 0.38) return 'D';
  if (avg < 0.78) return 'M';
  return 'F';
}

function splitName(raw: string): [string, string] {
  const t = titleCase(raw);
  const i = t.lastIndexOf(' ');
  if (i < 0) return [t, ''];
  return [t.slice(0, i), t.slice(i + 1)];
}

async function main(): Promise<void> {
  const squads: Record<string, { first: string; last: string; pos: Role }[]> = {};
  for (const src of SOURCES) {
    const res = await fetch(src.url);
    if (!res.ok) throw new Error(`fetch failed: ${src.url} (${res.status})`);
    const clubs = parseLineups(await res.text());
    for (const [ofName, seedName] of Object.entries(src.clubs)) {
      const mp = clubs.get(ofName);
      if (!mp) { console.log(`  MISSING ${ofName}`); continue; }
      const ranked = [...mp.entries()]
        .map(([name, fracs]) => ({ name, apps: fracs.length, role: roleOf(fracs) }))
        .sort((a, b) => b.apps - a.apps)
        .slice(0, 16);
      squads[seedName] = ranked.map(p => {
        const [first, last] = splitName(p.name);
        return { first, last, pos: p.role };
      });
      const roles = ranked.map(p => p.role).join('');
      console.log(`  ${seedName}: ${ranked.length} (${roles})`);
    }
  }
  const str = (s: string): string => JSON.stringify(s);
  const out: string[] = [];
  out.push('/** AUTO-GENERATED by scripts/extract-squads.ts — do not edit by hand. */');
  out.push('/** Real 2025/26 squads (top 16 by appearances) for the 5 flagship D1 leagues. Source: openfootball (public domain). */');
  out.push('');
  out.push("export type RealSquadRole = 'G' | 'D' | 'M' | 'F';");
  out.push('');
  out.push('export interface RealSquadPlayer { first: string; last: string; pos: RealSquadRole }');
  out.push('');
  out.push('export const REAL_SQUADS: Record<string, RealSquadPlayer[]> = {');
  for (const [club, players] of Object.entries(squads)) {
    out.push(`  ${str(club)}: [${players.map(p => `{ first: ${str(p.first)}, last: ${str(p.last)}, pos: ${str(p.pos)} }`).join(', ')}],`);
  }
  out.push('};');
  out.push('');
  writeFileSync(join(ROOT, 'src/data/demo/realSquads.ts'), out.join('\n'));
  console.log(`clubs: ${Object.keys(squads).length}, players: ${Object.values(squads).reduce((s, l) => s + l.length, 0)}`);
}

void main();
