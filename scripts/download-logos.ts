/**
 * One-shot downloader: official club/team badges into public/logos/.
 *
 * Sources: ESPN CDN (football flagship leagues, by ESPN team id) and
 * Wikipedia infobox crests (clubs missing from ESPN + all F1 teams).
 * Emits src/data/demo/teamLogos.ts with the name -> file manifest.
 *
 * Usage: pnpm tsx --tsconfig tsconfig.app.json scripts/download-logos.ts
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const FOOT_DIR = join(ROOT, 'public/logos/foot');
const F1_DIR = join(ROOT, 'public/f1/logos');
const LEAGUE_DIR = join(ROOT, 'public/logos/leagues');
const UA = { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36' };

/** Flagship club name -> ESPN soccer team id. */
const ESPN: Record<string, number> = {
  'Inter': 110, 'AC Milan': 103, 'Juventus FC': 111, 'Como 1907': 2572, 'AS Roma': 104,
  'SSC Napoli': 114, 'Atalanta BC': 105, 'ACF Fiorentina': 109, 'Bologna FC': 107,
  'SS Lazio': 112, 'Parma Calcio': 115, 'US Sassuolo': 3997, 'Genoa CFC': 3263,
  'Udinese Calcio': 118, 'Torino FC': 239, 'Cagliari Calcio': 2925, 'Venezia FC': 17530,
  'US Lecce': 113, 'Frosinone Calcio': 4057, 'AC Monza': 4007,
  'Manchester United': 360, 'Manchester City': 382, 'Liverpool': 364, 'Chelsea': 363,
  'Arsenal': 359, 'Tottenham Hotspur': 367, 'Newcastle United': 361, 'Aston Villa': 362,
  'Brighton & Hove Albion': 331, 'Everton': 368, 'Nottingham Forest': 393,
  'Brentford': 337, 'Fulham': 370, 'Crystal Palace': 384, 'AFC Bournemouth': 349,
  'Ipswich Town': 373,
  'Real Madrid': 86, 'Atlético Madrid': 1068, 'FC Barcelona': 83, 'Sevilla FC': 243,
  'Real Sociedad': 89, 'Villarreal CF': 102, 'Real Betis': 244, 'Athletic Club': 93,
  'Valencia CF': 94, 'Celta de Vigo': 85, 'CA Osasuna': 97, 'Rayo Vallecano': 101,
  'Getafe CF': 2922, 'Deportivo Alavés': 96, 'RCD Espanyol': 88,
  'Bayern München': 132, 'Borussia Dortmund': 124, 'RB Leipzig': 11420,
  'Bayer Leverkusen': 131, 'Eintracht Frankfurt': 125, 'VfB Stuttgart': 134,
  'Borussia Mönchengladbach': 268, 'SC Freiburg': 126, 'TSG Hoffenheim': 7911,
  'Werder Bremen': 137, 'FC Augsburg': 3841, 'Mainz 05': 2950, 'FC Union Berlin': 598,
  'FC Köln': 122,
  'Paris Saint-Germain': 160, 'Olympique Marseille': 176, 'Olympique Lyonnais': 167,
  'AS Monaco': 174, 'LOSC Lille': 166, 'Stade Rennais': 169, 'OGC Nice': 2502,
  'RC Lens': 175, 'Stade Brestois': 6997, 'Toulouse FC': 179, 'RC Strasbourg': 180,
  'Le Havre AC': 3236, 'AJ Auxerre': 172,
};

/** Flagship club name -> Wikipedia titles to try (first 200 wins). */
const WIKI_FOOT: Record<string, string[]> = {
  'West Ham United': ['West_Ham_United_F.C.'],
  'Wolverhampton Wanderers': ['Wolverhampton_Wanderers_F.C.'],
  'Southampton FC': ['Southampton_F.C.'],
  'Leicester City': ['Leicester_City_F.C.'],
  'Girona FC': ['Girona_FC'],
  'RCD Mallorca': ['RCD_Mallorca'],
  'UD Las Palmas': ['UD_Las_Palmas'],
  'CD Leganés': ['CD_Legan%C3%A9s'],
  'Real Valladolid': ['Real_Valladolid'],
  'VfL Wolfsburg': ['VfL_Wolfsburg'],
  'FC Heidenheim': ['1._FC_Heidenheim'],
  'FC Nantes': ['FC_Nantes'],
  'Montpellier HSC': ['Montpellier_HSC'],
  'Stade de Reims': ['Stade_de_Reims'],
};

/** League (our competition id) -> { titles, file }. D1 + D2 of flagship nations. */
const WIKI_LEAGUES: Record<string, { titles: string[]; file: string }> = {
  'serie_a': { titles: ['Serie_A'], file: 'serie-a' },
  'IT_d2': { titles: ['Serie_B'], file: 'it-d2' },
  'premier': { titles: ['Premier_League'], file: 'premier-league' },
  'GB_d2': { titles: ['EFL_Championship'], file: 'gb-d2' },
  'laliga': { titles: ['La_Liga'], file: 'laliga' },
  'ES_d2': { titles: ['Segunda_Divisi%C3%B3n'], file: 'es-d2' },
  'bundesliga': { titles: ['Bundesliga'], file: 'bundesliga' },
  'DE_d2': { titles: ['2._Bundesliga'], file: 'de-d2' },
  'ligue1': { titles: ['Ligue_1'], file: 'ligue-1' },
  'FR_d2': { titles: ['Ligue_2'], file: 'fr-d2' },
};

/** F1 short -> Wikipedia titles to try. */
const WIKI_F1: Record<string, string[]> = {  'RBR': ['Red_Bull_Racing'],
  'FER': ['Scuderia_Ferrari'],
  'MCL': ['McLaren'],
  'MER': ['Mercedes-Benz_in_Formula_One'],
  'AST': ['Aston_Martin_in_Formula_One'],
  'ALP': ['Alpine_F1_Team'],
  'VCB': ['RB_Formula_One_Team'],
  'WIL': ['Williams_Racing', 'Williams_Grand_Prix_Engineering'],
  'SAU': ['Sauber_Motorsport', 'Kick_Sauber'],
  'HAA': ['Haas_F1_Team'],
};

const SKIP_IMG = /Red_pog\.svg|location_map|Kit_|_kit_|Flag_of_|Increase_|Decrease_|Commons-logo|Wiki_letter|Ambox_|Question_book|Crystal_Clear/i;

function slug(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function save(url: string, path: string): Promise<number> {
  let lastErr = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await new Promise(r => setTimeout(r, 1500 * attempt));
    const res = await fetch(url, { headers: UA });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      writeFileSync(path, buf);
      return buf.length;
    }
    lastErr = `HTTP ${res.status}: ${url}`;
    if (res.status !== 429) break;
  }
  throw new Error(lastErr);
}

const sleep = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms));

/** First upload.wikimedia.org image inside the infobox table (protocol-relative ok). */
function infoboxImage(html: string): string | null {
  const table = /<table class="infobox[^>]*>([\s\S]*?)<\/table>/i.exec(html);
  const scope = table ? table[1] : html;
  const imgs = [...scope.matchAll(/<img[^>]+src="((?:https:)??\/\/upload\.wikimedia\.org[^"]+)"/gi)]
    .map(m => m[1].split('?')[0])
    .map(u => (u.startsWith('https:') ? u : `https:${u}`));
  const good = imgs.find(u => !SKIP_IMG.test(decodeURIComponent(u)));
  if (!good) return null;
  const full = good.replace(/\/thumb\//, '/').replace(/\/\d+px-[^/]+$/, '');
  return full.startsWith('https://upload.wikimedia.org/wikipedia/') ? full : good;
}

function extOf(url: string): string {
  const m = /\.([a-z0-9]+)(?:\?.*)?$/i.exec(url);
  return (m ? m[1] : 'png').toLowerCase();
}

async function main(): Promise<void> {
  mkdirSync(FOOT_DIR, { recursive: true });
  mkdirSync(F1_DIR, { recursive: true });
  mkdirSync(LEAGUE_DIR, { recursive: true });
  const foot: Record<string, string> = {};
  const f1: Record<string, string> = {};
  const leagues: Record<string, string> = {};

  for (const [name, id] of Object.entries(ESPN)) {
    const file = `${id}.png`;
    const dest = join(FOOT_DIR, file);
    if (!existsSync(dest)) {
      const bytes = await save(`https://a.espncdn.com/i/teamlogos/soccer/500/${id}.png`, dest);
      console.log(`  ESPN ${name} (${bytes}B)`);
    }
    foot[name] = `/logos/foot/${file}`;
  }

  const wikiOne = async (name: string, titles: string[], dir: string, webPrefix: string, fileSlug: string, map: Record<string, string>): Promise<void> => {
    for (const t of titles) {
      await sleep(600);
      const res = await fetch(`https://en.wikipedia.org/wiki/${t}`, { headers: UA });
      if (!res.ok) continue;
      const img = infoboxImage(await res.text());
      if (!img) continue;
      const file = `${fileSlug}.${extOf(img)}`;
      const dest = join(dir, file);
      try {
        if (!existsSync(dest)) await save(img, dest);
      } catch (e) {
        console.log(`  RETRY-LATER ${name}: ${(e as Error).message}`);
        continue;
      }
      map[name] = `${webPrefix}/${file}`;
      console.log(`  WIKI ${name} <- ${img}`);
      return;
    }
    console.log(`  MISSING ${name}`);
  };

  for (const [name, titles] of Object.entries(WIKI_FOOT)) {
    await wikiOne(name, titles, FOOT_DIR, '/logos/foot', slug(name), foot);
  }
  for (const [short, titles] of Object.entries(WIKI_F1)) {
    await wikiOne(short, titles, F1_DIR, '/f1/logos', short.toLowerCase(), f1);
  }
  for (const [compId, spec] of Object.entries(WIKI_LEAGUES)) {
    await wikiOne(compId, spec.titles, LEAGUE_DIR, '/logos/leagues', spec.file, leagues);
  }

  const str = (s: string): string => JSON.stringify(s);
  const out: string[] = [];
  out.push('/** AUTO-GENERATED by scripts/download-logos.ts — do not edit by hand. */');
  out.push('/** Official badges (ESPN CDN / Wikipedia crests) stored under public/logos/. Missing teams fall back to generated SVG avatars. */');
  out.push('');
  out.push('export const FOOTBALL_LOGOS: Record<string, string> = {');
  for (const [k, v] of Object.entries(foot)) out.push(`  ${str(k)}: ${str(v)},`);
  out.push('};');
  out.push('');
  out.push('export const F1_LOGOS: Record<string, string> = {');
  for (const [k, v] of Object.entries(f1)) out.push(`  ${str(k)}: ${str(v)},`);
  out.push('};');
  out.push('');
  out.push('export const LEAGUE_LOGOS: Record<string, string> = {');
  for (const [k, v] of Object.entries(leagues)) out.push(`  ${str(k)}: ${str(v)},`);
  out.push('};');
  out.push('');
  out.push('/** Local badge for a football club by exact flagship name, or null (use SVG placeholder). */');
  out.push('export function clubLogoSrc(name: string): string | null {');
  out.push('  return FOOTBALL_LOGOS[name] ?? null;');
  out.push('}');
  out.push('');
  out.push('/** Local badge for an F1 team by short code (RBR, FER, …), or null. */');
  out.push('export function f1LogoSrc(short: string): string | null {');
  out.push('  return F1_LOGOS[short] ?? null;');
  out.push('}');
  out.push('');
  out.push('/** Local badge for a league by competition id (serie_a, GB_d2, …), or null. */');
  out.push('export function leagueLogoSrc(compId: string): string | null {');
  out.push('  return LEAGUE_LOGOS[compId] ?? null;');
  out.push('}');
  out.push('');
  writeFileSync(join(ROOT, 'src/data/demo/teamLogos.ts'), out.join('\n'));
  console.log(`football: ${Object.keys(foot).length}/${Object.keys(ESPN).length + Object.keys(WIKI_FOOT).length}, f1: ${Object.keys(f1).length}/${Object.keys(WIKI_F1).length}, leagues: ${Object.keys(leagues).length}/${Object.keys(WIKI_LEAGUES).length}`);
}

void main();
