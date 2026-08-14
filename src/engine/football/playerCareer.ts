/**
 * Deepen football_player mode: transfer requests, growth focus, media heat.
 */
import type { Save, FootPlayer } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';

export type GrowthFocus = 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending' | 'physical' | 'balanced';

export interface PlayerCareerState {
  growthFocus: GrowthFocus;
  transferListed: boolean;
  mediaHeat: number; // 0..100
  happiness: number; // 0..100
  goals: { id: string; label: string; progress: number; target: number; done: boolean }[];
}

const FLAG = 'player_career_json';

export function getPlayerCareer(save: Save): PlayerCareerState {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return {
    growthFocus: 'balanced',
    transferListed: false,
    mediaHeat: 35,
    happiness: 70,
    goals: [
      { id: 'apps', label: 'Presenze stagionali', progress: 0, target: 25, done: false },
      { id: 'goals', label: 'Gol / contributi', progress: 0, target: 8, done: false },
      { id: 'rating', label: 'Media voto 7+', progress: 0, target: 1, done: false },
    ],
  };
}

function setState(save: Save, st: PlayerCareerState): void {
  save.flags[FLAG] = JSON.stringify(st);
}

export function controlledPlayer(save: Save): FootPlayer | undefined {
  if (!save.football || !save.controlledAthleteId) return undefined;
  return save.football.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)
    ?? save.football.freeAgents.find(p => p.id === save.controlledAthleteId);
}

export function setGrowthFocus(save: Save, focus: GrowthFocus): void {
  const st = getPlayerCareer(save);
  st.growthFocus = focus;
  setState(save, st);
}

export function requestTransfer(save: Save): { ok: boolean; message: string } {
  const p = controlledPlayer(save);
  if (!p) return { ok: false, message: 'Giocatore non trovato' };
  const st = getPlayerCareer(save);
  st.transferListed = true;
  st.happiness = clamp(st.happiness - 8, 0, 100);
  st.mediaHeat = clamp(st.mediaHeat + 15, 0, 100);
  p.morale = clamp(p.morale - 6, 0, 100);
  setState(save, st);
  emitNews(save, `${p.lastName} chiede di essere ceduto`, 'Richiesta formale al club.', 'market');
  save.notifications.unshift({
    id: uid('n'), date: save.world.date, category: 'market',
    title: 'Richiesta di trasferimento inviata',
    body: 'Il club valuterà offerte in arrivo.',
    read: false,
  });
  return { ok: true, message: 'Richiesta inviata al club' };
}

export function cancelTransferRequest(save: Save): void {
  const st = getPlayerCareer(save);
  st.transferListed = false;
  st.happiness = clamp(st.happiness + 4, 0, 100);
  setState(save, st);
  const p = controlledPlayer(save);
  if (p) p.morale = clamp(p.morale + 3, 0, 100);
}

/** Weekly growth tick for controlled football player. */
export function tickPlayerCareerWeekly(save: Save, rng: Rng): void {
  if (save.mode !== 'football_player') return;
  const p = controlledPlayer(save);
  if (!p) return;
  const st = getPlayerCareer(save);

  const key = st.growthFocus === 'balanced'
    ? rng.pick(['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] as const)
    : st.growthFocus;

  if (rng.bool(0.35) && p.overall < p.potential) {
    const skills = p.skills as unknown as Record<string, number>;
    if (skills[key] != null) {
      skills[key] = clamp(skills[key] + rng.float(0.15, 0.45), 1, 99);
      p.overall = clamp(
        Math.round((p.skills.pace + p.skills.shooting + p.skills.passing + p.skills.dribbling + p.skills.defending + p.skills.physical) / 6),
        40, p.potential,
      );
    }
  }

  // Sync goals from season stats
  const gApps = st.goals.find(g => g.id === 'apps');
  const gGoals = st.goals.find(g => g.id === 'goals');
  const gRat = st.goals.find(g => g.id === 'rating');
  if (gApps) {
    gApps.progress = p.seasonStats.appearances;
    gApps.done = gApps.progress >= gApps.target;
  }
  if (gGoals) {
    gGoals.progress = p.seasonStats.goals + p.seasonStats.assists;
    gGoals.done = gGoals.progress >= gGoals.target;
  }
  if (gRat) {
    gRat.progress = p.seasonStats.avgRating >= 7 ? 1 : 0;
    gRat.done = gRat.progress >= 1;
  }

  const doneCount = st.goals.filter(g => g.done).length;
  st.happiness = clamp(55 + doneCount * 10 - (st.transferListed ? 10 : 0) + (p.morale - 50) * 0.3, 0, 100);
  st.mediaHeat = clamp(st.mediaHeat + (doneCount >= 2 ? 2 : -1) + rng.int(-2, 3), 0, 100);
  setState(save, st);

  // AI clubs sniff transfer-listed stars
  if (st.transferListed && p.overall >= 72 && rng.bool(0.12)) {
    const buyers = save.football!.clubs.filter(c => c.id !== save.clubId && c.reputation >= p.overall - 5);
    if (buyers.length) {
      const b = rng.pick(buyers.slice(0, 20));
      const fee = Math.round(p.value * rng.float(0.95, 1.25));
      save.decisions.push({
        id: uid('dec'),
        kind: 'transfer_offer',
        title: `Offerta da ${b.name}`,
        body: `${b.name} offre ${fee.toLocaleString('it-IT')} € e stipendio ${Math.round(p.wage * 1.2).toLocaleString('it-IT')} €/a.`,
        options: [
          { id: 'accept', label: 'Accetta il trasferimento' },
          { id: 'reject', label: 'Rifiuta' },
        ],
        payload: { kind: 'player_outbound', playerId: p.id, buyerId: b.id, fee, wage: Math.round(p.wage * 1.2) },
      });
      emitNews(save, `Interesse per ${p.lastName}: ${b.name}`, `Trattativa in corso.`, 'market');
    }
  }
}

export function focusLabel(f: GrowthFocus): string {
  return ({
    pace: 'Velocità', shooting: 'Tiro', passing: 'Passaggio',
    dribbling: 'Dribbling', defending: 'Difesa', physical: 'Fisico', balanced: 'Equilibrato',
  })[f];
}
