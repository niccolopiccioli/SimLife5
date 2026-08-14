/**
 * First-team loans (in and out). Distinct from academy youth loans:
 * the player moves to the host squad, a fee changes hands, wages are shared.
 */
import type { Save, FootClub, FootPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { assertWindowOpen } from '@/engine/football/transferWindow';
import { ageFromBirth } from '@/engine/common/development';

export interface SeniorLoan {
  playerId: string;
  playerName: string;
  position: string;
  overall: number;
  parentClubId: string;
  parentClubName: string;
  hostClubId: string;
  hostClubName: string;
  fee: number;
  wageShare: number;
  weeksLeft: number;
  untilSeason: number;
  apps: number;
  goals: number;
  ovrGain: number;
}

const FLAG = 'senior_loans_json';

export function getSeniorLoans(save: Save): SeniorLoan[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setLoans(save: Save, list: SeniorLoan[]): void {
  save.flags[FLAG] = JSON.stringify(list.slice(0, 40));
}

export function loanOf(save: Save, playerId: string): SeniorLoan | undefined {
  return getSeniorLoans(save).find(l => l.playerId === playerId);
}

function stripFromTactics(club: FootClub, playerId: string): void {
  club.tactics.starting11 = club.tactics.starting11.map(id => id === playerId ? '' : id);
  club.tactics.bench = club.tactics.bench.filter(id => id !== playerId);
  if (club.tactics.captainId === playerId) club.tactics.captainId = undefined;
  if (club.tactics.viceCaptainId === playerId) club.tactics.viceCaptainId = undefined;
}

function findPlayer(save: Save, playerId: string): { club: FootClub; player: FootPlayer } | null {
  if (!save.football) return null;
  for (const club of save.football.clubs) {
    const player = club.players.find(p => p.id === playerId);
    if (player) return { club, player };
  }
  return null;
}

function gkCount(club: FootClub): number {
  return club.players.filter(p => p.position === 'GK' && p.injured.filter(i => !i.recovered).length === 0).length;
}

export function canLoanOut(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const win = assertWindowOpen(save);
  if (!win.ok) return win;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const p = club?.players.find(x => x.id === playerId);
  if (!club || !p) return { ok: false, message: 'Non è in rosa' };
  if (loanOf(save, playerId)) return { ok: false, message: 'Già in prestito' };
  if (club.tactics.captainId === playerId) return { ok: false, message: 'Il capitano non si presta' };
  if (p.position === 'GK' && gkCount(club) <= 1) return { ok: false, message: 'Ultimo portiere' };
  if (club.players.length <= 14) return { ok: false, message: 'Rosa troppo corta' };
  return { ok: true, message: 'ok' };
}

function pickHost(save: Save, parent: FootClub, rng: Rng): FootClub | null {
  const pool = save.football!.clubs
    .filter(c => c.id !== parent.id && c.country === parent.country && c.tier >= parent.tier)
    .sort((a, b) => a.reputation - b.reputation);
  const slice = pool.length ? pool.slice(0, 14) : save.football!.clubs.filter(c => c.id !== parent.id && c.tier >= 2).slice(0, 14);
  return slice.length ? rng.pick(slice) : null;
}

export function loanOut(save: Save, playerId: string, rng: Rng): { ok: boolean; message: string } {
  const gate = canLoanOut(save, playerId);
  if (!gate.ok || !save.football || !save.clubId) return gate;
  const parent = save.football.clubs.find(c => c.id === save.clubId)!;
  const idx = parent.players.findIndex(p => p.id === playerId);
  const player = parent.players[idx];
  const host = pickHost(save, parent, rng);
  if (!host) return { ok: false, message: 'Nessun club ospite' };
  const fee = Math.round(player.value * rng.float(0.04, 0.1));
  parent.players.splice(idx, 1);
  stripFromTactics(parent, player.id);
  player.morale = clamp(player.morale + (player.overall < 72 ? 6 : -2), 0, 100);
  host.players.push(player);
  parent.squadValue = Math.max(0, parent.squadValue - player.value);
  host.squadValue += player.value;
  host.budget = Math.max(0, host.budget - fee);
  parent.budget += fee;
  save.finances.balance += fee;
  save.finances.transferBudget += Math.round(fee * 0.5);
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category: 'transfer_in',
    label: `Prestito ${player.lastName} → ${host.shortName}`, amount: fee,
  });
  const loans = getSeniorLoans(save);
  loans.unshift({
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    position: player.position,
    overall: player.overall,
    parentClubId: parent.id,
    parentClubName: parent.name,
    hostClubId: host.id,
    hostClubName: host.name,
    fee,
    wageShare: 0.5,
    weeksLeft: 18 + rng.int(0, 10),
    untilSeason: save.world.season + 1,
    apps: 0, goals: 0, ovrGain: 0,
  });
  setLoans(save, loans);
  save.football.transfers.unshift({
    id: uid('t'), date: save.world.date,
    from: parent.name, to: host.name, playerId: player.id, fee, loan: true,
  });
  emitNews(save, `${player.lastName} in prestito al ${host.shortName}`,
    `Fee ${fee.toLocaleString('it-IT')} € · il ${host.name} copre il 50% dello stipendio.`, 'market');
  return { ok: true, message: `${player.lastName} a ${host.shortName} (${fee.toLocaleString('it-IT')} €)` };
}

export function loanableTargets(save: Save): { player: FootPlayer; club: FootClub; fee: number }[] {
  if (!save.football || !save.clubId) return [];
  const onLoan = new Set(getSeniorLoans(save).map(l => l.playerId));
  const out: { player: FootPlayer; club: FootClub; fee: number }[] = [];
  for (const club of save.football.clubs) {
    if (club.id === save.clubId) continue;
    for (const p of club.players) {
      if (onLoan.has(p.id)) continue;
      if (club.tactics.captainId === p.id) continue;
      if (p.overall < 58 || p.overall > 80) continue;
      if (ageFromBirth(p.birthDate, save.world.date) > 31) continue;
      if (p.position === 'GK' && gkCount(club) <= 1) continue;
      if (club.tactics.starting11.includes(p.id) && p.overall >= 76) continue;
      out.push({ player: p, club, fee: Math.round(p.value * 0.07) });
    }
  }
  return out.sort((a, b) => b.player.overall - a.player.overall).slice(0, 40);
}

export function loanIn(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const win = assertWindowOpen(save);
  if (!win.ok) return win;
  const host = save.football.clubs.find(c => c.id === save.clubId);
  if (!host) return { ok: false, message: 'N/A' };
  if (loanOf(save, playerId)) return { ok: false, message: 'Già in prestito' };
  const hit = findPlayer(save, playerId);
  if (!hit || hit.club.id === host.id) return { ok: false, message: 'Giocatore non disponibile' };
  const { club: parent, player } = hit;
  const fee = Math.round(player.value * 0.07);
  if (save.finances.transferBudget < fee) return { ok: false, message: 'Budget insufficiente' };
  parent.players = parent.players.filter(p => p.id !== playerId);
  stripFromTactics(parent, playerId);
  host.players.unshift(player);
  parent.squadValue = Math.max(0, parent.squadValue - player.value);
  host.squadValue += player.value;
  parent.budget += fee;
  save.finances.transferBudget -= fee;
  save.finances.balance -= fee;
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category: 'transfer_out',
    label: `Prestito ${player.lastName} da ${parent.shortName}`, amount: -fee,
  });
  player.morale = clamp(player.morale + 5, 0, 100);
  const loans = getSeniorLoans(save);
  loans.unshift({
    playerId: player.id,
    playerName: `${player.firstName} ${player.lastName}`,
    position: player.position,
    overall: player.overall,
    parentClubId: parent.id,
    parentClubName: parent.name,
    hostClubId: host.id,
    hostClubName: host.name,
    fee,
    wageShare: 0.5,
    weeksLeft: 16,
    untilSeason: save.world.season + 1,
    apps: 0, goals: 0, ovrGain: 0,
  });
  setLoans(save, loans);
  save.football.transfers.unshift({
    id: uid('t'), date: save.world.date,
    from: parent.name, to: host.name, playerId: player.id, fee, loan: true,
  });
  emitNews(save, `${player.lastName} arriva in prestito`,
    `Dal ${parent.name} per ${fee.toLocaleString('it-IT')} €.`, 'market');
  return { ok: true, message: `${player.lastName} in prestito dal ${parent.shortName}` };
}

function returnPlayer(save: Save, loan: SeniorLoan): void {
  if (!save.football) return;
  const host = save.football.clubs.find(c => c.id === loan.hostClubId);
  const parent = save.football.clubs.find(c => c.id === loan.parentClubId);
  if (!host || !parent) return;
  const idx = host.players.findIndex(p => p.id === loan.playerId);
  if (idx < 0) return;
  const player = host.players.splice(idx, 1)[0];
  stripFromTactics(host, player.id);
  player.overall = clamp(player.overall + loan.ovrGain, 40, player.potential);
  player.value = Math.round(player.value * (1 + loan.ovrGain * 0.03));
  player.seasonStats.appearances += loan.apps;
  player.seasonStats.goals += loan.goals;
  parent.players.unshift(player);
  host.squadValue = Math.max(0, host.squadValue - player.value);
  parent.squadValue += player.value;
  emitNews(save, `Fine prestito: ${loan.playerName}`,
    `Torna al ${parent.shortName} da ${host.shortName} · +${loan.ovrGain} OVR · ${loan.apps} pres.`, 'market');
}

export function recallLoan(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const loans = getSeniorLoans(save);
  const loan = loans.find(l => l.playerId === playerId && l.parentClubId === save.clubId);
  if (!loan) return { ok: false, message: 'Prestito in uscita non trovato' };
  returnPlayer(save, loan);
  setLoans(save, loans.filter(l => l.playerId !== playerId));
  return { ok: true, message: `${loan.playerName} richiamato` };
}

export function tickSeniorLoans(save: Save, rng: Rng): void {
  if (!save.football) return;
  const next: SeniorLoan[] = [];
  for (const loan of getSeniorLoans(save)) {
    loan.weeksLeft -= 1;
    const host = save.football.clubs.find(c => c.id === loan.hostClubId);
    const player = host?.players.find(p => p.id === loan.playerId);
    if (rng.bool(0.7)) {
      loan.apps += 1;
      if (rng.bool(0.16)) loan.goals += 1;
      if (rng.bool(0.22) && loan.ovrGain < 4) {
        loan.ovrGain += 1;
        if (player) player.overall = clamp(player.overall + 1, 40, player.potential);
      }
    }
    if (loan.weeksLeft <= 0 || save.world.season >= loan.untilSeason) {
      returnPlayer(save, loan);
    } else {
      next.push(loan);
    }
  }
  setLoans(save, next);
}
