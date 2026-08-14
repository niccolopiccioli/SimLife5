/**
 * World AI: other clubs/teams evolve, AI transfers, morale drift, board pressure.
 */
import type { Save, FootClub, FootPlayer } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { uid } from '@/lib/util/id';
import {
  ageFromBirth, developFootballPlayer, developF1Driver, developTennisPlayer,
} from '@/engine/common/development';
import { generateSeasonalTalents } from '@/engine/common/talents';
import { processContractWindow } from '@/engine/common/contracts';
import { settleSponsorBonuses } from '@/engine/common/economy';
import { refreshSeasonRivalries, updateRivalriesFromFootball } from '@/engine/common/rivalries';
import { processRndQueues } from '@/engine/f1/rnd';
import { emitNews } from '@/engine/common/news';
import { checkAchievements } from '@/engine/common/achievements';
import { logToCareerHistory } from '@/lib/career/create';
import { refreshScoutCreditsOnSeason } from '@/engine/football/scouting';
import { refreshJobMarket } from '@/engine/common/jobs';
import { getListings } from '@/engine/football/transfers';
import { adaptBoardObjectives } from '@/engine/common/objectives';

/** Run full end-of-season world evolution (after sport-specific season roll). */
export function runWorldAiSeasonEnd(save: Save, rng: Rng): void {
  const growth = save.settings.cfg.youthGrowth;
  const transferFreq = save.settings.cfg.transferFrequency;

  if (save.sport === 'football' && save.football) {
    updateRivalriesFromFootball(save);

    // Develop all players (sampled for performance — full clubs of player, all free agents light)
    for (const club of save.football.clubs) {
      const isMine = club.id === save.clubId;
      const sample = isMine ? club.players : club.players.filter((_, i) => i % 2 === 0 || club.players[i].overall >= 70);
      for (const p of sample) {
        const age = ageFromBirth(p.birthDate, save.world.date);
        developFootballPlayer(p, age, growth, rng);
      }
      // Squad value refresh
      club.squadValue = club.players.reduce((s, p) => s + p.value, 0);
      // Light season-end roster churn — weekly AI market does the real work
      if (!isMine && rng.bool(0.18 * transferFreq)) {
        trimOrFillClub(save, club, rng);
      }
    }

    // Board confidence for manager
    if (save.mode === 'football_manager' && save.clubId) {
      updateBoardConfidence(save, rng);
    }
  }

  if (save.sport === 'f1' && save.f1) {
    processRndQueues(save, rng, true);
    for (const team of save.f1.teams) {
      for (const d of team.drivers) {
        const age = ageFromBirth(d.birthDate, save.world.date);
        developF1Driver(d, age, growth, rng);
      }
      // AI R&D small bumps
      if (team.id !== save.teamId && rng.bool(0.7)) {
        const areas = ['aero', 'engine', 'reliability', 'chassis'] as const;
        const area = rng.pick([...areas]);
        team.car[area] = clamp(team.car[area] + rng.int(0, 2), 30, 99);
        team.car.performance = Math.round(
          (team.car.engine + team.car.aero + team.car.chassis + team.car.suspension
            + team.car.cooling + team.car.reliability + team.car.weight + team.car.tyre) / 8,
        );
      }
      // Fill empty seats from free agents
      while (team.drivers.length < 2 && save.f1.freeAgentDrivers.length > 0) {
        const d = save.f1.freeAgentDrivers.shift()!;
        team.drivers.push(d);
        team.driverIds.push(d.id);
      }
    }
  }

  if (save.sport === 'tennis' && save.tennis) {
    for (const p of save.tennis.players) {
      if (p.retired) continue;
      const age = ageFromBirth(p.birthDate, save.world.date);
      developTennisPlayer(p, age, growth, rng);
      if (age >= 38 && rng.bool(0.25)) {
        p.retired = true;
        emitNews(save, `${p.firstName} ${p.lastName} si ritira`, 'Fine di una carriera sul circuito.', 'general');
      }
    }
    save.tennis.players = save.tennis.players.filter(p => !p.retired).sort((a, b) => b.rankingPoints - a.rankingPoints);
    save.tennis.players.forEach((p, i) => { p.ranking = i + 1; });
  }

  generateSeasonalTalents(save, rng);
  processContractWindow(save, rng);
  settleSponsorBonuses(save, rng);
  refreshSeasonRivalries(save, rng);
  if (save.sport === 'football') refreshScoutCreditsOnSeason(save);
  refreshJobMarket(save, rng);
  checkAchievements(save);

  logToCareerHistory(save, save.world.season, `Chiusura stagione ${save.world.season - 1} — mondo aggiornato (sviluppo, talenti, contratti).`);
}

function updateBoardConfidence(save: Save, rng: Rng): void {
  if (!save.football || !save.clubId) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return;
  const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(club.id));
  if (!league) return;
  const standings = league.standings.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
  const pos = standings.findIndex(s => s.clubId === club.id) + 1;
  const n = standings.length || 20;
  let conf = Number(save.flags.boardConfidence ?? 60);
  if (pos === 1) conf += 18;
  else if (pos <= 4) conf += 10;
  else if (pos <= Math.ceil(n / 2)) conf += 2;
  else if (pos > n - 3) conf -= 20;
  else conf -= 8;
  conf = clamp(conf + rng.int(-3, 3), 0, 100);
  save.flags.boardConfidence = conf;

  if (conf < 25 && save.mode === 'football_manager') {
    save.decisions.push({
      id: uid('dec'),
      kind: 'sacking',
      title: 'La dirigenza è furiosa',
      body: `Fiducia al ${conf}%. La società valuta il tuo esonero.`,
      options: [
        { id: 'fight', label: 'Chiedi fiducia', hint: 'Prometti risultati' },
        { id: 'resign', label: 'Dimettiti', hint: '-15 reputazione' },
      ],
      payload: { confidence: conf },
    });
    emitNews(save, 'Crisi di fiducia della dirigenza', `Fiducia consiglio: ${conf}%.`, 'contract');
  } else if (conf >= 80) {
    emitNews(save, 'La dirigenza ti sostiene', `Fiducia al ${conf}%.`, 'info');
  }
}

/** Lightweight weekly tick used during advanceTime. */
export function tickWorldWeekly(save: Save, rng: Rng): void {
  if (save.sport === 'f1') processRndQueues(save, rng, false);
  if (save.sport === 'football' && save.football) {
    tickAiClubTransfers(save, rng);
    adaptBoardObjectives(save);
    if (save.clubId) {
      const club = save.football.clubs.find(c => c.id === save.clubId);
      if (club) {
        for (const p of club.players) {
          p.morale = clamp(p.morale + (60 - p.morale) * 0.05, 0, 100);
          p.fatigue = Math.max(0, p.fatigue - 3);
        }
      }
    }
  }
}

const POS_GROUPS: Record<string, string[]> = {
  GK: ['GK'],
  DF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MF: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  FW: ['ST', 'CF', 'LW', 'RW'],
};

function groupOf(pos: string): string {
  for (const [g, list] of Object.entries(POS_GROUPS)) {
    if (list.includes(pos)) return g;
  }
  return 'MF';
}

function trimOrFillClub(save: Save, club: FootClub, rng: Rng): void {
  if (!save.football) return;
  if (club.players.length > 22) {
    const sell = club.players.filter(p => p.overall < 68).sort((a, b) => a.overall - b.overall)[0];
    if (sell) {
      club.players = club.players.filter(p => p.id !== sell.id);
      save.football.freeAgents.push(sell);
      club.budget += Math.round(sell.value * 0.55);
    }
  } else if (club.players.length < 16 && save.football.freeAgents.length) {
    const fa = save.football.freeAgents.find(p => p.value < club.budget * 0.35);
    if (fa) {
      save.football.freeAgents = save.football.freeAgents.filter(p => p.id !== fa.id);
      club.players.push(fa);
      club.budget -= Math.round(fa.value * 0.45);
    }
  }
  void rng;
}

/** Club-to-club AI moves driven by role need + budget. Never silently sells user players. */
export function tickAiClubTransfers(save: Save, rng: Rng): void {
  if (!save.football) return;
  if (!transferWindowOpen(save)) return;
  const freq = save.settings.cfg.transferFrequency;
  if (!rng.bool(0.55 * freq)) return;

  const clubs = save.football.clubs.filter(c => c.id !== save.clubId && c.players.length >= 14);
  const sample = rng.shuffle(clubs).slice(0, 14);
  let deals = 0;
  for (const buyer of sample) {
    if (deals >= 4) break;
    pruneAgingSquad(save, buyer);
    if (buyer.budget < 2_000_000) continue;
    const counts: Record<string, number> = { GK: 0, DF: 0, MF: 0, FW: 0 };
    for (const p of buyer.players) counts[groupOf(p.position)]++;
    const need = (['FW', 'DF', 'MF', 'GK'] as const).find(g => counts[g] < (g === 'GK' ? 2 : g === 'FW' ? 3 : 5));
    if (!need) continue;
    const sellers = save.football.clubs.filter(c => c.id !== buyer.id && c.players.length > 13);
    let picked: { seller: FootClub; player: FootPlayer } | null = null;
    for (const seller of sellers) {
      const cand = seller.players
        .filter(p => groupOf(p.position) === need && p.overall >= 62 && p.overall <= buyer.reputation + 8 && p.value < buyer.budget * 0.4)
        .sort((a, b) => b.overall - a.overall)[0];
      if (cand) { picked = { seller, player: cand }; break; }
    }
    if (!picked) continue;
    const fee = Math.round(picked.player.value * rng.float(0.85, 1.15));
    if (fee > buyer.budget) continue;
    picked.seller.players = picked.seller.players.filter(p => p.id !== picked.player.id);
    buyer.players.push(picked.player);
    buyer.budget -= fee;
    picked.seller.budget += fee;
    buyer.squadValue += picked.player.value;
    picked.seller.squadValue = Math.max(0, picked.seller.squadValue - picked.player.value);
    save.football.transfers.unshift({
      id: uid('t'), date: save.world.date,
      from: picked.seller.name, to: buyer.name,
      playerId: picked.player.id, fee, loan: false,
    });
    if (fee >= 12_000_000) {
      emitNews(save, `Mercato: ${picked.player.lastName} al ${buyer.name}`, `${picked.seller.name} cede ${picked.player.firstName} ${picked.player.lastName} per ${(fee / 1_000_000).toFixed(1)} mln €.`, 'sport');
    }
    deals++;
  }

  // Seconda passata: i club ambiziosi investono sul potenziale (giovani ≤21 con POT alto).
  let talentDeals = 0;
  const hunters = rng.shuffle(
    save.football.clubs.filter(c => c.id !== save.clubId && c.reputation >= 62 && c.budget >= 8_000_000),
  ).slice(0, 6);
  for (const buyer of hunters) {
    if (talentDeals >= 3) break;
    let picked: { seller: FootClub; player: FootPlayer } | null = null;
    for (const seller of rng.shuffle(save.football.clubs.filter(c => c.id !== buyer.id && c.reputation < buyer.reputation && c.players.length > 13))) {
      const cand = seller.players
        .filter(p => ageFromBirth(p.birthDate, save.world.date) <= 21 && p.potential >= 82 && p.overall >= 55 && p.value * 2.4 < buyer.budget)
        .sort((a, b) => b.potential - a.potential)[0];
      if (cand) { picked = { seller, player: cand }; break; }
    }
    if (!picked) continue;
    const fee = Math.round(picked.player.value * rng.float(1.6, 2.4));
    if (fee > buyer.budget) continue;
    picked.seller.players = picked.seller.players.filter(p => p.id !== picked.player.id);
    buyer.players.push(picked.player);
    buyer.budget -= fee;
    picked.seller.budget += fee;
    buyer.squadValue += picked.player.value;
    picked.seller.squadValue = Math.max(0, picked.seller.squadValue - picked.player.value);
    save.football.transfers.unshift({
      id: uid('t'), date: save.world.date,
      from: picked.seller.name, to: buyer.name,
      playerId: picked.player.id, fee, loan: false,
    });
    emitNews(save, `${buyer.name} strappa il gioiello ${picked.player.lastName}`, `${picked.seller.name} saluta il talento ${picked.player.firstName} ${picked.player.lastName} (${ageFromBirth(picked.player.birthDate, save.world.date)} anni): affare da ${(fee / 1_000_000).toFixed(1)} mln €.`, 'sport');
    talentDeals++;
  }

  bidOnUserListings(save, rng);
}

/** Finestre di mercato: gennaio (inverno) e luglio/agosto (estate). */
export function transferWindowOpen(save: Save): boolean {
  const month = Number((save.world.date ?? '').slice(5, 7));
  return month === 1 || month === 7 || month === 8;
}

/** Le rose AI ringiovaniscono: gli over-34 (o over-33 sotto 68 OVR) vengono svincolati. */
export function pruneAgingSquad(save: Save, club: FootClub): number {
  if (!save.football) return 0;
  let released = 0;
  for (const p of [...club.players]) {
    const age = ageFromBirth(p.birthDate, save.world.date);
    if (age >= 34 || (age >= 33 && p.overall < 68)) {
      club.players = club.players.filter(x => x.id !== p.id);
      save.football.freeAgents.push(p);
      released++;
    }
  }
  return released;
}

function bidOnUserListings(save: Save, rng: Rng): void {
  if (!save.football || !save.clubId) return;
  if (save.decisions.some(d => d.kind === 'transfer_offer' && (d.payload as { kind?: string })?.kind === 'club_sale')) return;
  const listings = getListings(save).filter(l => l.listed && l.clubId === save.clubId);
  if (!listings.length || !rng.bool(0.35)) return;
  const listing = rng.pick(listings);
  const club = save.football.clubs.find(c => c.id === save.clubId);
  const player = club?.players.find(p => p.id === listing.playerId);
  if (!club || !player) return;
  const buyers = save.football.clubs.filter(c => c.id !== club.id && c.budget > listing.askPrice * 0.8);
  if (!buyers.length) return;
  const buyer = rng.pick(buyers);
  const fee = Math.round(listing.askPrice * rng.float(0.9, 1.1));
  save.decisions.push({
    id: uid('dec'),
    kind: 'transfer_offer',
    title: `${buyer.name} offre per ${player.lastName}`,
    body: `Offerta di ${fee.toLocaleString('it-IT')} € per ${player.firstName} ${player.lastName} (${player.position}, ${player.overall}).`,
    options: [
      { id: 'accept', label: 'Accetta', hint: 'Cessione immediata' },
      { id: 'reject', label: 'Rifiuta' },
    ],
    payload: { kind: 'club_sale', playerId: player.id, buyerId: buyer.id, fee },
  });
}
