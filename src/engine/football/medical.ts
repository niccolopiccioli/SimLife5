/**
 * Medical center: injury overview, rush recovery, preventive rest.
 */
import type { Save, FootPlayer, Injury } from '@/types';
import { uid } from '@/lib/util/id';
import { clamp } from '@/lib/util/math';
import { Rng } from '@/lib/util/rng';
import { emitNews } from '@/engine/common/news';

export interface MedicalReport {
  playerId: string;
  name: string;
  position: string;
  injuries: Injury[];
  fatigue: number;
  risk: 'low' | 'medium' | 'high';
  daysOut: number;
}

export function clubMedicalReport(save: Save): MedicalReport[] {
  if (!save.football || !save.clubId) return [];
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return [];
  return club.players.map(p => {
    const daysOut = p.injured.reduce((m, i) => Math.max(m, Math.max(0, i.expectedDays - i.elapsedDays)), 0);
    const risk: MedicalReport['risk'] =
      p.fatigue > 80 || p.injured.some(i => i.severity === 'severe') ? 'high'
        : p.fatigue > 55 || p.injured.length > 0 ? 'medium' : 'low';
    return {
      playerId: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      injuries: p.injured,
      fatigue: p.fatigue,
      risk,
      daysOut,
    };
  }).sort((a, b) => {
    const rank = { high: 0, medium: 1, low: 2 };
    return rank[a.risk] - rank[b.risk] || b.fatigue - a.fatigue;
  });
}

/** Rush recovery: shortens injury but risks relapse. Cost in morale/fitness. */
export function rushRecovery(save: Save, playerId: string, rng: Rng): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: '—' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const p = club?.players.find(x => x.id === playerId);
  if (!p || !p.injured.length) return { ok: false, message: 'Nessun infortunio attivo' };

  const cost = 25_000 * p.injured.length;
  if (save.finances.balance < cost) return { ok: false, message: 'Budget insufficiente per cure intensive' };

  save.finances.balance -= cost;
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category: 'medical',
    label: `Cure intensive ${p.lastName}`, amount: -cost,
  });

  for (const inj of p.injured) {
    inj.expectedDays = Math.max(inj.elapsedDays + 1, Math.round(inj.expectedDays * 0.55));
    inj.riskRelapse = clamp(inj.riskRelapse + 0.15, 0, 0.8);
  }
  p.fatigue = clamp(p.fatigue + 15, 0, 100);
  p.morale = clamp(p.morale + 4, 0, 100);

  if (rng.bool(0.18)) {
    // Relapse — extend again
    const inj = p.injured[0];
    inj.expectedDays += rng.int(5, 14);
    inj.severity = inj.severity === 'mild' ? 'moderate' : 'severe';
    emitNews(save, `Ricarica fallita: ${p.firstName} ${p.lastName}`, 'Ricarica troppo aggressiva, tempi allungati.', 'injury');
    return { ok: true, message: 'Cure applicate ma ricaduta! Tempi allungati.' };
  }

  emitNews(save, `Protocollo accelerato per ${p.lastName}`, `Rientro stimato più vicino. Costo ${cost.toLocaleString('it-IT')} €.`, 'injury');
  return { ok: true, message: `Rientro accelerato (−45% tempi). Costo ${cost.toLocaleString('it-IT')} €.` };
}

/** Put a player on rest to cut fatigue and lower injury risk. */
export function restPlayer(save: Save, playerId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: '—' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const p = club?.players.find(x => x.id === playerId);
  if (!p) return { ok: false, message: 'Giocatore non trovato' };
  p.fatigue = Math.max(0, p.fatigue - 25);
  p.morale = clamp(p.morale - 2, 0, 100);
  // Soft-suspend from next XI if selected
  club!.tactics.starting11 = club!.tactics.starting11.filter(id => id !== p.id);
  return { ok: true, message: `${p.lastName} a riposo. Fatica −25.` };
}

export function injuredCount(save: Save): number {
  return clubMedicalReport(save).filter(r => r.injuries.length > 0).length;
}

export type { FootPlayer };
