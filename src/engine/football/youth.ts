/**
 * Youth academy: promote, loan out, recall and development ticks.
 */
import type { Save, FootPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';
import { ageFromBirth } from '@/engine/common/development';

const LOAN_FLAG = 'youth_loans_json';

export interface YouthLoan {
  playerId: string;
  playerName: string;
  hostClubId: string;
  hostClubName: string;
  untilSeason: number;
  weeksLeft: number;
  apps: number;
  goals: number;
  ovrGain: number;
}

export function getYouthLoans(save: Save): YouthLoan[] {
  try {
    const raw = save.flags[LOAN_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setLoans(save: Save, loans: YouthLoan[]): void {
  save.flags[LOAN_FLAG] = JSON.stringify(loans);
}

export function promoteYouth(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return { ok: false, message: 'N/A' };
  const idx = save.football.youthPool.findIndex(y => y.id === playerId);
  if (idx < 0) return { ok: false, message: 'Giovane non trovato' };
  const pl = save.football.youthPool[idx];
  save.football.youthPool.splice(idx, 1);
  club.players.unshift(pl);
  club.squadValue += pl.value;
  emitNews(save, `Promosso dalla Primavera: ${pl.firstName} ${pl.lastName}.`,
    `${pl.position} · POT ${pl.potential}`, 'general');
  if (pl.potential >= 85) save.flags._promotedStar = 1;
  return { ok: true, message: `${pl.lastName} in prima squadra` };
}

export function loanYouth(save: Save, playerId: string, rng: Rng): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const idx = save.football.youthPool.findIndex(y => y.id === playerId);
  if (idx < 0) return { ok: false, message: 'Giovane non trovato' };
  const pl = save.football.youthPool[idx];
  const loans = getYouthLoans(save);
  if (loans.some(l => l.playerId === playerId)) return { ok: false, message: 'Già in prestito' };

  const hosts = save.football.clubs
    .filter(c => c.id !== save.clubId && c.tier >= 2 && c.country === (save.football!.clubs.find(x => x.id === save.clubId)?.country))
    .sort((a, b) => a.reputation - b.reputation);
  const pool = hosts.length ? hosts : save.football.clubs.filter(c => c.id !== save.clubId && c.tier >= 2);
  if (!pool.length) return { ok: false, message: 'Nessun club ospite' };
  const host = rng.pick(pool.slice(0, Math.min(12, pool.length)));

  save.football.youthPool.splice(idx, 1);
  loans.push({
    playerId: pl.id,
    playerName: `${pl.firstName} ${pl.lastName}`,
    hostClubId: host.id,
    hostClubName: host.name,
    untilSeason: save.world.season + 1,
    weeksLeft: 30 + rng.int(0, 10),
    apps: 0,
    goals: 0,
    ovrGain: 0,
  });
  // stash player body
  save.flags[`loan_player_${pl.id}`] = JSON.stringify(pl);
  setLoans(save, loans);
  emitNews(save, `${pl.lastName} in prestito a ${host.shortName}`,
    `Fino a fine stagione per maturare.`, 'market');
  return { ok: true, message: `Prestito a ${host.name}` };
}

export function recallLoan(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football) return { ok: false, message: 'N/A' };
  const loans = getYouthLoans(save);
  const loan = loans.find(l => l.playerId === playerId);
  if (!loan) return { ok: false, message: 'Prestito non trovato' };
  const raw = save.flags[`loan_player_${playerId}`];
  if (typeof raw !== 'string') return { ok: false, message: 'Dati giocatore persi' };
  const pl = JSON.parse(raw) as FootPlayer;
  pl.overall = clamp(pl.overall + loan.ovrGain, 40, pl.potential);
  pl.seasonStats.appearances += loan.apps;
  pl.seasonStats.goals += loan.goals;
  save.football.youthPool.unshift(pl);
  setLoans(save, loans.filter(l => l.playerId !== playerId));
  delete save.flags[`loan_player_${playerId}`];
  emitNews(save, `Rientro prestito: ${loan.playerName}`,
    `+${loan.ovrGain} OVR · ${loan.apps} presenze a ${loan.hostClubName}`, 'general');
  return { ok: true, message: `${pl.lastName} torna in primavera` };
}

export function tickYouthLoans(save: Save, rng: Rng): void {
  if (!save.football) return;
  const loans = getYouthLoans(save);
  if (!loans.length) return;
  const next: YouthLoan[] = [];
  for (const loan of loans) {
    loan.weeksLeft -= 1;
    if (rng.bool(0.65)) {
      loan.apps += 1;
      if (rng.bool(0.18)) loan.goals += 1;
      if (rng.bool(0.25)) loan.ovrGain = clamp(loan.ovrGain + 1, 0, 6);
    }
    if (loan.weeksLeft <= 0 || save.world.season >= loan.untilSeason) {
      const raw = save.flags[`loan_player_${loan.playerId}`];
      if (typeof raw === 'string') {
        const pl = JSON.parse(raw) as FootPlayer;
        pl.overall = clamp(pl.overall + loan.ovrGain, 40, pl.potential);
        pl.value = Math.round(pl.value * (1 + loan.ovrGain * 0.04));
        pl.seasonStats.appearances += loan.apps;
        pl.seasonStats.goals += loan.goals;
        save.football.youthPool.unshift(pl);
        delete save.flags[`loan_player_${loan.playerId}`];
        emitNews(save, `Fine prestito: ${loan.playerName}`,
          `Torna da ${loan.hostClubName} con +${loan.ovrGain} OVR`, 'market');
      }
    } else {
      next.push(loan);
    }
  }
  setLoans(save, next);
}

export function academyGrade(save: Save): { grade: string; score: number; note: string } {
  if (!save.football || !save.clubId) return { grade: '—', score: 0, note: '' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const youth = save.football.youthPool;
  const loans = getYouthLoans(save);
  const avgPot = youth.length
    ? youth.reduce((s, p) => s + p.potential, 0) / youth.length
    : 60;
  const stars = youth.filter(p => p.potential >= 82).length + loans.filter(l => l.ovrGain >= 3).length;
  const fac = club?.facilities ?? 1;
  const score = clamp(Math.round(avgPot * 0.55 + stars * 6 + fac * 5), 20, 99);
  const grade = score >= 85 ? 'A' : score >= 75 ? 'B' : score >= 65 ? 'C' : score >= 50 ? 'D' : 'E';
  const young = youth.filter(p => ageFromBirth(p.birthDate, save.world.date) <= 18).length;
  return {
    grade,
    score,
    note: `${youth.length} in primavera · ${loans.length} in prestito · ${young} under 18 · strutture liv.${fac}`,
  };
}
