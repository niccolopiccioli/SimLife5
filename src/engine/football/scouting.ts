/**
 * Scouting fog-of-war: reveal player attributes by spending scout reports.
 */
import type { Save, FootPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { emitNews } from '@/engine/common/news';

const FLAG = 'scouted_players_json';
const CREDITS = 'scout_credits';

export function getScoutCredits(save: Save): number {
  const v = save.flags[CREDITS];
  if (typeof v === 'number') return v;
  // Seed by facilities / staff
  const club = save.football?.clubs.find(c => c.id === save.clubId);
  const scouts = club?.staff.filter(s => s.role === 'scout').length ?? 1;
  const base = 3 + (club?.facilities ?? 1) + scouts;
  save.flags[CREDITS] = base;
  return base;
}

export function setScoutCredits(save: Save, n: number): void {
  save.flags[CREDITS] = Math.max(0, n);
}

export function getScoutedIds(save: Save): Set<string> {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return new Set(JSON.parse(raw) as string[]);
  } catch { /* ignore */ }
  return new Set();
}

function saveScouted(save: Save, ids: Set<string>): void {
  save.flags[FLAG] = JSON.stringify([...ids].slice(-200));
}

export function isScouted(save: Save, playerId: string): boolean {
  // Own squad always known
  if (save.football?.clubs.find(c => c.id === save.clubId)?.players.some(p => p.id === playerId)) return true;
  return getScoutedIds(save).has(playerId);
}

export function scoutPlayer(save: Save, playerId: string): { ok: boolean; message: string; player?: FootPlayer } {
  const credits = getScoutCredits(save);
  if (credits <= 0) return { ok: false, message: 'Nessun report scouting rimasto (si ricaricano a fine stagione)' };
  if (isScouted(save, playerId)) return { ok: false, message: 'Già osservato' };

  let player: FootPlayer | undefined;
  if (save.football) {
    player = save.football.freeAgents.find(p => p.id === playerId)
      ?? save.football.youthPool.find(p => p.id === playerId)
      ?? save.football.clubs.flatMap(c => c.players).find(p => p.id === playerId);
  }
  if (!player) return { ok: false, message: 'Giocatore non trovato' };

  const ids = getScoutedIds(save);
  ids.add(playerId);
  saveScouted(save, ids);
  setScoutCredits(save, credits - 1);
  emitNews(save, `Report scouting: ${player.firstName} ${player.lastName}`,
    `OVR ${player.overall} · POT ${player.potential} · ${player.position}`, 'general');
  return { ok: true, message: `Profilo svelato. Crediti rimasti: ${credits - 1}`, player };
}

/** Fogged view for UI. */
export function fogPlayer(save: Save, p: FootPlayer): {
  overall: string | number;
  potential: string | number;
  skills: Partial<Record<keyof FootPlayer['skills'], number | string>>;
  value: string | number;
  revealed: boolean;
} {
  if (isScouted(save, p.id)) {
    return { overall: p.overall, potential: p.potential, skills: p.skills, value: p.value, revealed: true };
  }
  const band = (v: number) => {
    const lo = Math.floor(v / 5) * 5;
    return `${lo}-${lo + 4}`;
  };
  return {
    overall: band(p.overall),
    potential: '???',
    skills: {
      pace: '?', shooting: '?', passing: '?', dribbling: '?', defending: '?', physical: '?',
    },
    value: '???',
    revealed: false,
  };
}

export function refreshScoutCreditsOnSeason(save: Save): void {
  const club = save.football?.clubs.find(c => c.id === save.clubId);
  const scouts = club?.staff.filter(s => s.role === 'scout') ?? [];
  const level = scouts.reduce((s, x) => s + x.level, 0);
  setScoutCredits(save, 4 + (club?.facilities ?? 1) + level);
}

export function buyScoutPack(save: Save): { ok: boolean; message: string } {
  const cost = 150_000;
  if (save.finances.balance < cost) return { ok: false, message: 'Fondi insufficienti' };
  save.finances.balance -= cost;
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category: 'scouting',
    label: 'Pacchetto report scouting (+3)', amount: -cost,
  });
  setScoutCredits(save, getScoutCredits(save) + 3);
  return { ok: true, message: '+3 crediti scouting' };
}
