/**
 * Club-to-club transfer negotiations with multi-step bids,
 * agents and multi-year clauses.
 */
import type { Save, FootPlayer, FootClub } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { assertWindowOpen } from '@/engine/football/transferWindow';
import {
  negotiatePackage, storeClauses, clauseSummary, type ContractClauses, type AgentProfile,
} from '@/engine/football/agents';
import { pushHighlight } from '@/engine/common/highlights';
import { loanOf } from '@/engine/football/loans';

export interface TransferListing {
  playerId: string;
  clubId: string;
  askPrice: number;
  listed: boolean;
}

export interface TransferOfferState {
  id: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  bid: number;
  wageOffer: number;
  years: number;
  status: 'pending' | 'accepted' | 'rejected' | 'countered';
  counterBid?: number;
  step: number;
  agentName?: string;
  clauses?: ContractClauses;
  totalCost?: number;
  playerHappiness?: number;
}

const OFFERS_KEY = 'transfer_offers_json';
const LISTINGS_KEY = 'transfer_listings_json';

export function getOffers(save: Save): TransferOfferState[] {
  try {
    const raw = save.flags[OFFERS_KEY];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function setOffers(save: Save, offers: TransferOfferState[]): void {
  save.flags[OFFERS_KEY] = JSON.stringify(offers.slice(0, 40));
}

export function getListings(save: Save): TransferListing[] {
  try {
    const raw = save.flags[LISTINGS_KEY];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function setListings(save: Save, list: TransferListing[]): void {
  save.flags[LISTINGS_KEY] = JSON.stringify(list.slice(0, 80));
}

/** Browse sellable players from other clubs (same sport world). */
export function marketPlayers(save: Save, opts?: { max?: number; minOvr?: number; excludeClubId?: string }): {
  player: FootPlayer; club: FootClub; askPrice: number;
}[] {
  if (!save.football) return [];
  const max = opts?.max ?? 60;
  const minOvr = opts?.minOvr ?? 62;
  const exclude = opts?.excludeClubId ?? save.clubId;
  const listings = getListings(save);
  const out: { player: FootPlayer; club: FootClub; askPrice: number }[] = [];

  for (const club of save.football.clubs) {
    if (club.id === exclude) continue;
    for (const p of club.players) {
      if (p.overall < minOvr) continue;
      if (p.injured.length > 0) continue;
      const listing = listings.find(l => l.playerId === p.id);
      const ask = listing?.askPrice ?? Math.round(p.value * (listing?.listed ? 0.95 : 1.15));
      out.push({ player: p, club, askPrice: ask });
    }
  }
  return out.sort((a, b) => b.player.overall - a.player.overall).slice(0, max);
}

/** Place a bid on a player from another club. */
export function placeBid(
  save: Save,
  playerId: string,
  fromClubId: string,
  bid: number,
  wageOffer: number,
  years: number,
  rng: Rng,
  opts?: { releaseClause?: number; sellOnPct?: number },
): { ok: boolean; message: string; offer?: TransferOfferState } {
  if (!save.football) return { ok: false, message: 'Mondo calcio assente' };
  const window = assertWindowOpen(save);
  if (!window.ok) return { ok: false, message: window.message };

  const toClub = save.football.clubs.find(c => c.players.some(p => p.id === playerId));
  const fromClub = save.football.clubs.find(c => c.id === fromClubId);
  const player = toClub?.players.find(p => p.id === playerId);
  if (!toClub || !fromClub || !player) return { ok: false, message: 'Giocatore non trovato' };
  if (bid > save.finances.transferBudget) return { ok: false, message: 'Budget insufficiente' };
  if (bid < player.value * 0.5) return { ok: false, message: 'Offerta troppo bassa (min 50% valore)' };

  const deal = negotiatePackage(save, player, bid, wageOffer, years, rng, opts);
  if (deal.totalCost > save.finances.transferBudget + save.finances.balance * 0.1) {
    return { ok: false, message: `Costo totale (fee+agente+premio) ${deal.totalCost.toLocaleString('it-IT')} € troppo alto` };
  }

  const ask = Math.round(player.value * 1.1);
  const offer: TransferOfferState = {
    id: uid('bid'),
    playerId, fromClubId, toClubId: toClub.id,
    bid, wageOffer, years: deal.clauses.years,
    status: 'pending', step: 1,
    agentName: deal.agent.name,
    clauses: deal.clauses,
    totalCost: deal.totalCost,
    playerHappiness: deal.playerHappiness,
  };

  // AI seller evaluation
  const greed = 0.85 + (toClub.reputation / 200) + deal.agent.greed * 0.15;
  const acceptThreshold = ask * greed * (player.overall >= 80 ? 1.1 : 1);
  const repGap = fromClub.reputation - toClub.reputation;
  const playerOk = deal.playerHappiness >= 48;

  if ((bid >= acceptThreshold || (player.releaseClause && bid >= player.releaseClause)) && playerOk) {
    const done = completeTransfer(save, offer, player, toClub, fromClub, deal.agent);
    return done
      ? { ok: true, message: `Accettata via ${deal.agent.name}! ${player.lastName} · ${clauseSummary(deal.clauses)}`, offer: { ...offer, status: 'accepted' } }
      : { ok: false, message: 'Trasferimento fallito in fase di firma' };
  }

  if (bid >= ask * 0.75 || repGap > 10) {
    offer.status = 'countered';
    offer.counterBid = Math.round(ask * rng.float(0.95, 1.12) * (1 + deal.agent.greed * 0.08));
    if (offer.clauses) {
      offer.clauses.wage = Math.round(wageOffer * (1 + deal.agent.greed * 0.12));
      offer.clauses.signingBonus = Math.round((offer.clauses.signingBonus ?? 0) * 1.1);
    }
    offer.step = 2;
    const offers = getOffers(save);
    offers.unshift(offer);
    setOffers(save, offers);
    return {
      ok: true,
      message: `Controfferta ${offer.counterBid!.toLocaleString('it-IT')} € (agente ${deal.agent.name})${!playerOk ? ' · giocatore titubante' : ''}`,
      offer,
    };
  }

  offer.status = 'rejected';
  const offers = getOffers(save);
  offers.unshift(offer);
  setOffers(save, offers);
  return { ok: false, message: `Respinta da ${deal.agent.name}. Alza la bid o lo stipendio.`, offer };
}

/** Accept a counter-offer from seller. */
export function acceptCounter(save: Save, offerId: string): { ok: boolean; message: string } {
  if (!save.football) return { ok: false, message: '—' };
  const offers = getOffers(save);
  const offer = offers.find(o => o.id === offerId);
  if (!offer || offer.status !== 'countered' || !offer.counterBid) {
    return { ok: false, message: 'Controfferta non valida' };
  }
  if (offer.counterBid > save.finances.transferBudget) {
    return { ok: false, message: 'Budget insufficiente per la controfferta' };
  }
  offer.bid = offer.counterBid;
  if (offer.clauses) offer.totalCost = offer.bid + (offer.clauses.agentFee ?? 0) + (offer.clauses.signingBonus ?? 0);
  const toClub = save.football.clubs.find(c => c.id === offer.toClubId);
  const fromClub = save.football.clubs.find(c => c.id === offer.fromClubId);
  const player = toClub?.players.find(p => p.id === offer.playerId);
  if (!toClub || !fromClub || !player) return { ok: false, message: 'Entità non trovate' };
  const done = completeTransfer(save, offer, player, toClub, fromClub);
  offer.status = done ? 'accepted' : 'rejected';
  setOffers(save, offers);
  return done
    ? { ok: true, message: `${player.firstName} ${player.lastName} firmato!${offer.clauses ? ' · ' + clauseSummary(offer.clauses) : ''}` }
    : { ok: false, message: 'Firma fallita' };
}

export function rejectOffer(save: Save, offerId: string): void {
  const offers = getOffers(save).map(o => o.id === offerId ? { ...o, status: 'rejected' as const } : o);
  setOffers(save, offers);
}

function completeTransfer(
  save: Save,
  offer: TransferOfferState,
  player: FootPlayer,
  seller: FootClub,
  buyer: FootClub,
  agent?: AgentProfile,
): boolean {
  if (!save.football) return false;
  seller.players = seller.players.filter(p => p.id !== player.id);
  const wage = offer.clauses?.wage ?? offer.wageOffer;
  const years = offer.clauses?.years ?? offer.years;
  player.wage = wage;
  player.contractUntil = save.world.year + years;
  if (offer.clauses?.releaseClause) player.releaseClause = offer.clauses.releaseClause;
  player.morale = clamp(player.morale + 12, 0, 100);
  buyer.players.unshift(player);
  buyer.squadValue += player.value;
  seller.squadValue = Math.max(0, seller.squadValue - player.value);
  seller.budget += offer.bid;

  const agentFee = offer.clauses?.agentFee ?? 0;
  const signing = offer.clauses?.signingBonus ?? 0;
  const total = offer.bid + agentFee + signing;
  save.finances.transferBudget = Math.max(0, save.finances.transferBudget - total);
  save.finances.balance -= total;
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category: 'transfer_out',
    label: `Acquisto ${player.firstName} ${player.lastName}`, amount: -offer.bid,
  });
  if (agentFee > 0) {
    save.finances.ledger.push({
      id: uid('led'), date: save.world.date, category: 'wages',
      label: `Commissione agente ${agent?.name ?? offer.agentName ?? ''}`, amount: -agentFee,
    });
  }
  if (signing > 0) {
    save.finances.ledger.push({
      id: uid('led'), date: save.world.date, category: 'wages',
      label: `Premio firma ${player.lastName}`, amount: -signing,
    });
  }
  if (offer.clauses) storeClauses(save, player.id, offer.clauses);
  save.football.transfers.unshift({
    id: uid('t'), date: save.world.date,
    from: seller.name, to: buyer.name,
    playerId: player.id, fee: offer.bid, loan: false,
  });
  const clauseTxt = offer.clauses ? clauseSummary(offer.clauses) : `${years} anni`;
  emitNews(save, `Colpo di mercato: ${player.firstName} ${player.lastName} al ${buyer.name}`,
    `Dal ${seller.name} per ${offer.bid.toLocaleString('it-IT')} € · ${clauseTxt}${agent ? ` · agente ${agent.name}` : ''}.`, 'transfer');
  pushHighlight(save, {
    sport: 'football',
    kind: 'transfer',
    title: `${player.lastName} al ${buyer.shortName}`,
    body: `Fee ${offer.bid.toLocaleString('it-IT')} € · ${clauseTxt}`,
  });
  return true;
}

/** List a player from your squad for sale. */
export function listPlayerForSale(save: Save, playerId: string, askPrice?: number): boolean {
  if (!save.football || !save.clubId) return false;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const p = club?.players.find(x => x.id === playerId);
  if (!p || !club) return false;
  if (loanOf(save, playerId)) return false;
  const listings = getListings(save).filter(l => l.playerId !== playerId);
  listings.unshift({
    playerId: p.id, clubId: club.id,
    askPrice: askPrice ?? Math.round(p.value * 1.05),
    listed: true,
  });
  setListings(save, listings);
  p.morale = clamp(p.morale - 5, 0, 100);
  return true;
}

/** AI interest in the user club becomes a blocking decision — never a silent sale. */
export function tickTransferMarket(save: Save, rng: Rng): void {
  if (!save.football || save.mode !== 'football_manager' || !save.clubId) return;
  if (save.decisions.some(d => d.kind === 'transfer_offer')) return;
  if (!rng.bool(0.06 * save.settings.cfg.transferFrequency)) return;

  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club || club.players.length < 16) return;

  const listings = getListings(save).filter(l => l.listed && l.clubId === club.id);
  const listedIds = new Set(listings.map(l => l.playerId));
  const pool = club.players.filter(p =>
    p.id !== save.controlledAthleteId
    && (listedIds.has(p.id) || (p.overall < 68 && p.morale < 55)),
  );
  if (!pool.length) return;
  const p = rng.pick(pool);
  const fee = Math.round(p.value * rng.float(0.85, 1.2));
  const buyers = save.football.clubs.filter(c => c.id !== club.id && c.budget > fee).slice(0, 40);
  if (!buyers.length) return;
  const buyer = rng.pick(buyers);
  save.decisions.push({
    id: uid('dec'),
    kind: 'transfer_offer',
    title: `${buyer.name} vuole ${p.lastName}`,
    body: `Offerta di ${fee.toLocaleString('it-IT')} € per ${p.firstName} ${p.lastName} (${p.position}, ${p.overall}).`,
    options: [
      { id: 'accept', label: 'Accetta cessione', hint: `+${fee.toLocaleString('it-IT')} €` },
      { id: 'reject', label: 'Tienilo' },
    ],
    payload: { kind: 'club_sale', playerId: p.id, buyerId: buyer.id, fee },
  });
}
