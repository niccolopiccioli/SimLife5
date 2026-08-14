/**
 * Job market: board offers for managers / team principals between seasons or mid-crisis.
 */
import type { Save, PendingDecision } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { emitNews } from '@/engine/common/news';
import { clamp } from '@/lib/util/math';

export interface JobOffer {
  id: string;
  clubOrTeamId: string;
  name: string;
  reputation: number;
  wage: number;
  contractYears: number;
  sport: 'football' | 'f1';
}

const FLAG = 'job_offers_json';

export function getJobOffers(save: Save): JobOffer[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function setJobOffers(save: Save, offers: JobOffer[]): void {
  save.flags[FLAG] = JSON.stringify(offers.slice(0, 12));
}

/** Generate 0–3 job offers based on reputation and board confidence. */
export function refreshJobMarket(save: Save, rng: Rng): void {
  if (save.mode !== 'football_manager' && save.mode !== 'f1_team_principal') return;
  const conf = Number(save.flags.boardConfidence ?? 65);
  const rep = save.controlledManager?.reputation ?? 50;
  // More offers if successful or if about to be sacked
  const chance = conf > 75 ? 0.55 : conf < 30 ? 0.7 : 0.25;
  if (!rng.bool(chance)) {
    setJobOffers(save, []);
    return;
  }

  const offers: JobOffer[] = [];
  if (save.sport === 'football' && save.football) {
    const candidates = save.football.clubs
      .filter(c => c.id !== save.clubId)
      .filter(c => Math.abs(c.reputation - rep) < 25 || (conf < 35 && c.reputation < rep + 10))
      .sort((a, b) => b.reputation - a.reputation);
    const pick = rng.shuffle(candidates).slice(0, rng.int(1, 3));
    for (const c of pick) {
      offers.push({
        id: uid('job'),
        clubOrTeamId: c.id,
        name: c.name,
        reputation: c.reputation,
        wage: Math.round(180_000 + c.reputation * 8_000),
        contractYears: rng.int(2, 4),
        sport: 'football',
      });
    }
  }
  if (save.sport === 'f1' && save.f1) {
    const candidates = save.f1.teams.filter(t => t.id !== save.teamId);
    const pick = rng.shuffle(candidates).slice(0, rng.int(1, 2));
    for (const t of pick) {
      offers.push({
        id: uid('job'),
        clubOrTeamId: t.id,
        name: t.name,
        reputation: t.reputation,
        wage: Math.round(400_000 + t.reputation * 12_000),
        contractYears: rng.int(2, 3),
        sport: 'f1',
      });
    }
  }
  setJobOffers(save, offers);
  if (offers.length) {
    emitNews(save, `${offers.length} offerte di lavoro sul mercato`,
      offers.map(o => o.name).join(', '), 'contract');
    // Optional decision for best offer
    const best = offers.slice().sort((a, b) => b.reputation - a.reputation)[0];
    if (best && conf < 40 && !save.decisions.some(d => (d.payload as any)?.kind === 'job')) {
      const dec: PendingDecision = {
        id: uid('dec'),
        kind: 'board',
        title: `Offerta da ${best.name}`,
        body: `Contratto ${best.contractYears} anni · ${best.wage.toLocaleString('it-IT')} €/anno. Accetti?`,
        options: [
          { id: 'accept_job', label: 'Accetta e cambia', hint: best.name },
          { id: 'reject_job', label: 'Resta', hint: 'Continua qui' },
        ],
        payload: { kind: 'job', offerId: best.id },
      };
      save.decisions.push(dec);
    }
  }
}

export function acceptJobOffer(save: Save, offerId: string): { ok: boolean; message: string } {
  const offer = getJobOffers(save).find(o => o.id === offerId);
  if (!offer || !save.controlledManager) return { ok: false, message: 'Offerta non valida' };

  if (offer.sport === 'football' && save.football) {
    const club = save.football.clubs.find(c => c.id === offer.clubOrTeamId);
    if (!club) return { ok: false, message: 'Club non trovato' };
    save.clubId = club.id;
    save.finances.balance = club.budget;
    save.finances.transferBudget = club.budget;
    save.finances.wageBudget = club.wageBudget;
    save.flags.boardConfidence = 70;
    save.controlledManager.reputation = clamp(save.controlledManager.reputation + 2, 0, 100);
    emitNews(save, `${save.controlledManager.firstName} ${save.controlledManager.lastName} è il nuovo tecnico del ${club.name}`,
      `Contratto ${offer.contractYears} anni.`, 'career');
    save.careerHistory.unshift({ season: save.world.season, text: `Nuovo incarico: ${club.name}` });
    setJobOffers(save, []);
    return { ok: true, message: `Benvenuto al ${club.name}!` };
  }

  if (offer.sport === 'f1' && save.f1) {
    const team = save.f1.teams.find(t => t.id === offer.clubOrTeamId);
    if (!team) return { ok: false, message: 'Team non trovato' };
    save.teamId = team.id;
    team.principalName = `${save.controlledManager.firstName} ${save.controlledManager.lastName}`;
    save.finances.balance = team.budget * 1_000_000;
    save.flags.boardConfidence = 70;
    emitNews(save, `Nuovo Team Principal in ${team.name}`,
      `${save.controlledManager.firstName} ${save.controlledManager.lastName} prende il comando.`, 'career');
    save.careerHistory.unshift({ season: save.world.season, text: `TP: ${team.name}` });
    setJobOffers(save, []);
    return { ok: true, message: `Ora guidi la ${team.name}!` };
  }
  return { ok: false, message: '—' };
}

/** Resolve job decision from modal. */
export function tryResolveJobDecision(save: Save, optionId: string, payload: Record<string, unknown>): boolean {
  if (payload.kind !== 'job') return false;
  if (optionId === 'accept_job' && typeof payload.offerId === 'string') {
    acceptJobOffer(save, payload.offerId);
    return true;
  }
  if (optionId === 'reject_job') {
    emitNews(save, 'Hai rifiutato l\'offerta di lavoro', 'Resti al tuo posto.', 'contract');
    return true;
  }
  return false;
}
