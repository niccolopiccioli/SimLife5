/**
 * Contract renewals, offers and board decisions.
 */
import type { Save, PendingDecision, DecisionOption } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';
import { ageFromBirth } from '@/engine/common/development';
import { applyPressEffect } from '@/engine/common/press';
import { tryResolveJobDecision } from '@/engine/common/jobs';

function pushDecision(save: Save, d: Omit<PendingDecision, 'id'>): void {
  save.decisions.push({ id: uid('dec'), ...d });
}

/** Scan for expiring contracts and create renewal decisions for controlled entities / AI churn. */
export function processContractWindow(save: Save, rng: Rng): void {
  const year = save.world.year;

  if (save.sport === 'football' && save.football) {
    // Controlled player renewal
    if (save.mode === 'football_player' && save.controlledAthleteId) {
      const cp = save.football.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId);
      if (cp && cp.contractUntil <= year + 1 && !save.decisions.some(d => d.kind === 'contract_offer')) {
        const offerWage = Math.round(cp.wage * (1 + rng.float(0.05, 0.25)));
        const years = rng.int(2, 4);
        pushDecision(save, {
          kind: 'contract_offer',
          title: 'Rinnovo contratto',
          body: `Il club offre ${offerWage.toLocaleString('it-IT')} €/anno per ${years} stagioni (scadenza ${year + years}).`,
          options: [
            { id: 'accept', label: 'Accetta', hint: `Fino al ${year + years}` },
            { id: 'counter', label: 'Controfferta +20%', hint: 'Rischio rifiuto' },
            { id: 'reject', label: 'Rifiuta', hint: 'Diventi free agent a fine contratto' },
          ],
          expiresOn: save.world.date,
          payload: { playerId: cp.id, wage: offerWage, years, kind: 'player_renewal' },
        });
      }
    }

    // Manager: key players expiring — AI auto-renews some, flags top talents
    if (save.mode === 'football_manager' && save.clubId) {
      const club = save.football.clubs.find(c => c.id === save.clubId);
      if (club) {
        const expiring = club.players.filter(p => p.contractUntil <= year + 1 && p.overall >= 72);
        for (const p of expiring.slice(0, 2)) {
          if (save.decisions.some(d => (d.payload as any)?.playerId === p.id)) continue;
          const wage = Math.round(p.wage * 1.15);
          pushDecision(save, {
            kind: 'contract_offer',
            title: `Rinnovo: ${p.firstName} ${p.lastName}`,
            body: `Contratto in scadenza. Chiede ${wage.toLocaleString('it-IT')} €/anno per 3 anni.`,
            options: [
              { id: 'accept', label: 'Rinnova', hint: `${wage.toLocaleString('it-IT')} €/a` },
              { id: 'reject', label: 'Lascia scadere', hint: 'Può partire gratis' },
            ],
            payload: { playerId: p.id, wage, years: 3, kind: 'squad_renewal', clubId: club.id },
          });
        }
      }
    }

    // AI clubs: auto-renew most players
    for (const club of save.football.clubs) {
      if (club.id === save.clubId && save.mode === 'football_manager') continue;
      for (const p of club.players) {
        if (p.contractUntil <= year) {
          if (rng.bool(0.75) && ageFromBirth(p.birthDate, save.world.date) < 34) {
            p.contractUntil = year + rng.int(1, 4);
            p.wage = Math.round(p.wage * rng.float(0.95, 1.2));
          } else {
            // free agent
            club.players = club.players.filter(x => x.id !== p.id);
            save.football.freeAgents.push(p);
          }
        }
      }
    }
  }

  if (save.sport === 'f1' && save.f1) {
    if (save.mode === 'f1_driver' && save.controlledAthleteId) {
      const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
      if (d && d.contractUntil <= year + 1 && !save.decisions.some(dec => dec.kind === 'contract_offer')) {
        const wage = Math.round(d.wage * (1 + (d.seasonStats.points > 100 ? 0.3 : 0.1)));
        pushDecision(save, {
          kind: 'contract_offer',
          title: 'Rinnovo scuderia',
          body: `La scuderia offre ${wage.toLocaleString('it-IT')} €/anno per 2 stagioni.`,
          options: [
            { id: 'accept', label: 'Firma', hint: '2 anni' },
            { id: 'counter', label: 'Chiedi di più', hint: '+25% stipendio' },
            { id: 'reject', label: 'Rifiuta', hint: 'Mercato libero' },
          ],
          payload: { driverId: d.id, wage, years: 2, kind: 'f1_renewal' },
        });
      }
    }
    // AI renewals
    for (const team of save.f1.teams) {
      for (const d of team.drivers) {
        if (d.id === save.controlledAthleteId) continue;
        if (d.contractUntil <= year) {
          if (rng.bool(0.7)) d.contractUntil = year + rng.int(1, 3);
          else {
            team.drivers = team.drivers.filter(x => x.id !== d.id);
            team.driverIds = team.drivers.map(x => x.id);
            save.f1.freeAgentDrivers.push(d);
          }
        }
      }
    }
  }
}

/** Resolve a pending decision chosen by the player. */
export function resolveDecision(save: Save, decisionId: string, optionId: string, rng: Rng): void {
  const idx = save.decisions.findIndex(d => d.id === decisionId);
  if (idx < 0) return;
  const dec = save.decisions[idx];
  save.decisions.splice(idx, 1);
  const payload = (dec.payload ?? {}) as Record<string, unknown>;

  if (dec.kind === 'contract_offer') {
    const kind = payload.kind as string;
    if (kind === 'player_renewal' || kind === 'squad_renewal') {
      const playerId = payload.playerId as string;
      let wage = payload.wage as number;
      let years = payload.years as number;
      if (optionId === 'counter') {
        wage = Math.round(wage * 1.2);
        if (rng.bool(0.45)) {
          emitNews(save, 'Controfferta rifiutata', 'Il club non accetta le tue richieste.', 'contract');
          return;
        }
      }
      if (optionId === 'reject') {
        emitNews(save, 'Rinnovo rifiutato', 'Il contratto non è stato rinnovato.', 'contract');
        return;
      }
      if (save.football) {
        const p = save.football.clubs.flatMap(c => c.players).find(x => x.id === playerId)
          ?? save.football.freeAgents.find(x => x.id === playerId);
        if (p) {
          p.wage = wage;
          p.contractUntil = save.world.year + years;
          p.morale = clamp(p.morale + 8, 0, 100);
          emitNews(save, `Contratto firmato: ${p.firstName} ${p.lastName}`,
            `${wage.toLocaleString('it-IT')} €/anno fino al ${p.contractUntil}.`, 'contract');
        }
      }
    }
    if (kind === 'f1_renewal' && save.f1) {
      let wage = payload.wage as number;
      const years = payload.years as number;
      if (optionId === 'counter') {
        wage = Math.round(wage * 1.25);
        if (rng.bool(0.4)) {
          emitNews(save, 'Controfferta rifiutata dalla scuderia', '', 'contract');
          return;
        }
      }
      if (optionId === 'reject') {
        emitNews(save, 'Hai rifiutato il rinnovo', 'A fine stagione sarai free agent.', 'contract');
        return;
      }
      const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === payload.driverId);
      if (d) {
        d.wage = wage;
        d.contractUntil = save.world.year + years;
        d.morale = clamp(d.morale + 10, 0, 100);
        emitNews(save, `Rinnovo firmato da ${d.firstName} ${d.lastName}`,
          `${wage.toLocaleString('it-IT')} €/anno.`, 'contract');
      }
    }
  }

  if (dec.kind === 'transfer_offer') {
    const kind = payload.kind as string;
    if (kind === 'player_outbound' && save.football && optionId === 'accept') {
      const playerId = payload.playerId as string;
      const buyerId = payload.buyerId as string;
      const fee = Number(payload.fee ?? 0);
      const wage = Number(payload.wage ?? 0);
      const seller = save.football.clubs.find(c => c.players.some(p => p.id === playerId));
      const buyer = save.football.clubs.find(c => c.id === buyerId);
      const player = seller?.players.find(p => p.id === playerId);
      if (seller && buyer && player) {
        seller.players = seller.players.filter(p => p.id !== playerId);
        player.wage = wage || player.wage;
        player.contractUntil = save.world.year + 3;
        player.morale = clamp(player.morale + 10, 0, 100);
        buyer.players.unshift(player);
        seller.budget += fee;
        save.football.transfers.unshift({
          id: uid('t'), date: save.world.date,
          from: seller.name, to: buyer.name, playerId, fee, loan: false,
        });
        save.clubId = buyer.id;
        emitNews(save, `${player.lastName} firma con ${buyer.name}`,
          `Trasferimento da ${seller.name} per ${fee.toLocaleString('it-IT')} €.`, 'transfer');
      }
    } else if (kind === 'club_sale' && save.football && optionId === 'accept') {
      const playerId = payload.playerId as string;
      const buyerId = payload.buyerId as string;
      const fee = Number(payload.fee ?? 0);
      const seller = save.football.clubs.find(c => c.players.some(p => p.id === playerId));
      const buyer = save.football.clubs.find(c => c.id === buyerId);
      const player = seller?.players.find(p => p.id === playerId);
      if (seller && buyer && player) {
        seller.players = seller.players.filter(p => p.id !== playerId);
        buyer.players.unshift(player);
        seller.budget += fee;
        buyer.budget = Math.max(0, buyer.budget - fee);
        if (seller.id === save.clubId) {
          save.finances.balance += fee;
          save.finances.transferBudget += Math.round(fee * 0.5);
          save.finances.ledger.push({
            id: uid('led'), date: save.world.date, category: 'transfer_in',
            label: `Cessione ${player.firstName} ${player.lastName}`, amount: fee,
          });
        }
        save.football.transfers.unshift({
          id: uid('t'), date: save.world.date,
          from: seller.name, to: buyer.name, playerId, fee, loan: false,
        });
        emitNews(save, `${player.lastName} ceduto al ${buyer.name}`,
          `Incasso ${fee.toLocaleString('it-IT')} €.`, 'transfer');
      }
    } else if (optionId === 'reject') {
      emitNews(save, 'Offerta di trasferimento rifiutata', '', 'market');
    }
  }

  if (dec.kind === 'board' || dec.kind === 'sacking') {
    const payloadKind = (payload as { kind?: string }).kind;
    if (payloadKind === 'press') {
      const options = (payload as { options?: { id: string; label: string; tone: string; moraleDelta: number; repDelta: number; boardDelta: number }[] }).options ?? [];
      const opt = options.find(o => o.id === optionId);
      if (opt) applyPressEffect(save, opt);
      return;
    }
    if (payloadKind === 'job') {
      tryResolveJobDecision(save, optionId, payload as Record<string, unknown>);
      return;
    }
    if (optionId === 'resign') {
      emitNews(save, 'Ti sei dimesso', 'La carriera prosegue ma la reputazione ne risente.', 'contract');
      if (save.controlledManager) save.controlledManager.reputation = clamp(save.controlledManager.reputation - 15, 0, 100);
    }
    if (optionId === 'fight') {
      save.flags.boardConfidence = clamp(Number(save.flags.boardConfidence ?? 30) + 8, 0, 100);
      emitNews(save, 'Hai chiesto fiducia alla dirigenza', 'Ti restano poche partite per convincere il board.', 'contract');
    }
  }
}

export type { DecisionOption };
