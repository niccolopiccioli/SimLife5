/**
 * Captaincy and dressing-room leadership. The armband is not cosmetic:
 * leadership scores drive match multipliers, weekly morale, and XI cohesion.
 */
import type { FootClub, FootPlayer, Save } from '@/types';
import { clamp } from '@/lib/util/math';
import { ageFromBirth } from '@/engine/common/development';
import { emitNews } from '@/engine/common/news';

const LEAD_POS = new Set(['CB', 'CDM', 'CM', 'GK']);

function available(p: FootPlayer): boolean {
  return p.injured.filter(i => !i.recovered).length === 0 && p.suspended === 0;
}

export function leadershipScore(player: FootPlayer, today: string): number {
  const age = ageFromBirth(player.birthDate, today);
  let agePts = 48;
  if (age >= 27 && age <= 32) agePts = 74;
  else if (age >= 24 && age <= 34) agePts = 64;
  else if (age >= 33 && age <= 36) agePts = 70;
  else if (age < 21) agePts = 26;
  else if (age > 36) agePts = 56;
  const pos = LEAD_POS.has(player.position) ? 8 : player.position === 'ST' ? 3 : 4;
  const exp = clamp(player.careerStats.appearances / 4, 0, 12);
  return clamp(Math.round(player.overall * 0.36 + agePts * 0.28 + pos + exp + player.morale * 0.16), 20, 99);
}

export function rankLeaders(club: FootClub, today: string): FootPlayer[] {
  return club.players.slice().sort((a, b) => leadershipScore(b, today) - leadershipScore(a, today));
}

export function pitchCaptainId(club: FootClub): string | undefined {
  const xi = new Set(club.tactics.starting11.filter(Boolean));
  for (const id of [club.tactics.captainId, club.tactics.viceCaptainId]) {
    if (!id || !xi.has(id)) continue;
    const p = club.players.find(x => x.id === id);
    if (p && available(p)) return id;
  }
  return undefined;
}

export function captainMatchMultiplier(club: FootClub, today: string): number {
  const id = pitchCaptainId(club);
  if (!id) return 0.972;
  const p = club.players.find(x => x.id === id);
  if (!p) return 0.972;
  const lead = leadershipScore(p, today);
  return clamp(0.972 + lead / 1400, 0.96, 1.055);
}

export interface DressingRoomReport {
  captain?: FootPlayer;
  vice?: FootPlayer;
  pitchCaptain?: FootPlayer;
  captainLead: number;
  cohesion: number;
  matchBoost: number;
  notes: string[];
}

export function dressingRoomReport(club: FootClub, today: string): DressingRoomReport {
  const captain = club.players.find(p => p.id === club.tactics.captainId);
  const vice = club.players.find(p => p.id === club.tactics.viceCaptainId);
  const pitchId = pitchCaptainId(club);
  const pitchCaptain = club.players.find(p => p.id === pitchId);
  const captainLead = captain ? leadershipScore(captain, today) : 40;
  const viceLead = vice ? leadershipScore(vice, today) : 32;
  const morale = club.players.length
    ? club.players.reduce((s, p) => s + p.morale, 0) / club.players.length
    : 50;
  let cohesion = Math.round(morale * 0.42 + captainLead * 0.38 + viceLead * 0.12 + (pitchCaptain ? 6 : -5));
  if (captain && captain.morale < 40) cohesion -= 10;
  cohesion = clamp(cohesion, 18, 99);
  const notes: string[] = [];
  if (!captain) notes.push('Nessun capitano nominato: lo spogliatoio è senza voce.');
  else if (!pitchCaptain) notes.push(`${captain.lastName} non è in campo: fascia al vice o vuota.`);
  else if (pitchCaptain.id !== captain.id) notes.push(`Fascia a ${pitchCaptain.lastName} (vice).`);
  else notes.push(`${captain.lastName} guida dal campo (lead ${captainLead}).`);
  if (captain && captain.morale < 45) notes.push('Il capitano è a terra: il gruppo ne risente.');
  if (vice && vice.morale < 40) notes.push('Il vice è scontento.');
  const boost = captainMatchMultiplier(club, today);
  if (boost >= 1.03) notes.push('La fascia solleva l\'XI.');
  else if (boost < 0.985) notes.push('Senza leadership in campo l\'XI perde compattezza.');
  return { captain, vice, pitchCaptain, captainLead, cohesion, matchBoost: boost, notes };
}

export function ensureArmband(club: FootClub, today: string): void {
  const ranked = rankLeaders(club, today).filter(available);
  if (!ranked.length) return;
  const capOk = club.tactics.captainId && club.players.some(p => p.id === club.tactics.captainId);
  if (!capOk) club.tactics.captainId = ranked[0].id;
  const viceOk = club.tactics.viceCaptainId
    && club.tactics.viceCaptainId !== club.tactics.captainId
    && club.players.some(p => p.id === club.tactics.viceCaptainId);
  if (!viceOk) {
    club.tactics.viceCaptainId = ranked.find(p => p.id !== club.tactics.captainId)?.id;
  }
}

export function setArmband(
  club: FootClub,
  role: 'captain' | 'vice',
  playerId: string,
  today: string,
): { ok: boolean; message: string } {
  const p = club.players.find(x => x.id === playerId);
  if (!p) return { ok: false, message: 'Giocatore non trovato' };
  if (role === 'captain') {
    const prev = club.players.find(x => x.id === club.tactics.captainId);
    if (prev && prev.id !== p.id) prev.morale = clamp(prev.morale - 8, 0, 100);
    if (club.tactics.viceCaptainId === p.id) club.tactics.viceCaptainId = prev?.id;
    club.tactics.captainId = p.id;
    p.morale = clamp(p.morale + 10, 0, 100);
    return { ok: true, message: `${p.lastName} è il nuovo capitano (lead ${leadershipScore(p, today)})` };
  }
  if (club.tactics.captainId === p.id) {
    return { ok: false, message: 'Il capitano non può essere anche vice' };
  }
  club.tactics.viceCaptainId = p.id;
  p.morale = clamp(p.morale + 4, 0, 100);
  return { ok: true, message: `${p.lastName} è il vice-capitano` };
}

export function tickDressingRoomWeekly(save: Save): void {
  if (!save.football) return;
  const today = save.world.date;
  for (const club of save.football.clubs) {
    ensureArmband(club, today);
    const cap = club.players.find(p => p.id === club.tactics.captainId);
    if (!cap) continue;
    const lead = leadershipScore(cap, today);
    const lift = cap.morale >= 55 ? clamp((lead - 50) / 18, 0.4, 2.4) : -1.2;
    const lowest = club.players
      .filter(p => p.id !== cap.id && available(p))
      .sort((a, b) => a.morale - b.morale)
      .slice(0, 4);
    for (const p of lowest) {
      p.morale = clamp(p.morale + lift, 0, 100);
    }
    if (cap.morale < 38) {
      for (const p of club.players.slice(0, 8)) {
        if (p.id === cap.id) continue;
        p.morale = clamp(p.morale - 0.8, 0, 100);
      }
    }
  }
  if (save.clubId && save.mode === 'football_manager') {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (!club) return;
    const report = dressingRoomReport(club, today);
    if (report.cohesion < 40 && save.world.dayIndex % 21 < 7) {
      emitNews(save, 'Spogliatoio freddo',
        report.captain
          ? `${report.captain.lastName} non tiene insieme il gruppo (coesione ${report.cohesion}).`
          : 'Manca un capitano riconosciuto.',
        'general');
    }
  }
}
