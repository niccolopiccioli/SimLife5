/**
 * Monthly finances, wage payments, sponsor payouts and seasonal bonuses.
 */
import type { Save, SponsorDeal } from '@/types';
import { uid } from '@/lib/util/id';
import { emitNews } from '@/engine/common/news';
import { Rng } from '@/lib/util/rng';
import { applyFanMatchdayBonus } from '@/engine/common/fans';

function ledger(save: Save, category: string, label: string, amount: number): void {
  save.finances.ledger.push({
    id: uid('led'), date: save.world.date, category, label, amount,
  });
  if (save.finances.ledger.length > 120) {
    save.finances.ledger = save.finances.ledger.slice(-120);
  }
  save.finances.balance += amount;
}

/** Called every ~30 days of simulation. */
export function processMonthlyEconomy(save: Save): void {
  // Wages
  let wages = 0;
  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      wages = Math.round(club.players.reduce((s, p) => s + p.wage, 0) / 12);
      wages += Math.round(club.staff.reduce((s, p) => s + p.wage, 0) / 12);
    }
  } else if (save.sport === 'f1' && save.f1 && save.teamId) {
    const team = save.f1.teams.find(t => t.id === save.teamId);
    if (team) {
      wages = Math.round(team.drivers.reduce((s, d) => s + d.wage, 0) / 12);
      wages += Math.round(team.staff.reduce((s, st) => s + st.wage, 0) / 12);
    }
  } else if (save.mode === 'tennis_player' || save.mode === 'tennis_coach') {
    wages = 8_000; // baseline living / staff
  }

  if (wages > 0) {
    ledger(save, 'wages', 'Stipendi mensili', -wages);
    save.finances.projectedMonthlyExpense = wages;
  }

  // Sponsor income
  let sponsorIncome = 0;
  for (const deal of save.sponsors) {
    const monthly = Math.round(deal.annualValue / 12);
    sponsorIncome += monthly;
  }
  if (sponsorIncome > 0) {
    ledger(save, 'sponsors', 'Entrate sponsor', sponsorIncome);
  }
  save.finances.projectedMonthlyIncome = sponsorIncome + Math.round((save.finances.projectedMonthlyIncome || 0) * 0.1);

  // Match day / prize rough income for football managers (scaled by fan attendance)
  if (save.sport === 'football' && save.mode === 'football_manager' && save.clubId && save.football) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      const gate = applyFanMatchdayBonus(save)
        || Math.round(club.stadiumCapacity * 18 * (club.reputation / 70));
      ledger(save, 'matchday', 'Incassi da stadio (stimati)', gate);
      save.finances.projectedMonthlyIncome += gate;
    }
  }

  // Keep transfer budget in sync for managers
  if (save.mode === 'football_manager' || save.mode === 'f1_team_principal') {
    save.finances.transferBudget = Math.max(0, Math.round(save.finances.balance * 0.45));
  }
}

/** Evaluate sponsor objectives at season end and pay bonuses. */
export function settleSponsorBonuses(save: Save, rng: Rng): void {
  for (const deal of save.sponsors.slice()) {
    const sp = save.sponsorCatalog.find(s => s.id === deal.sponsorId);
    if (!sp) continue;
    let earned = 0;
    for (const target of sp.bonusTargets) {
      if (evaluateSponsorTarget(save, target.label, rng)) {
        earned += target.reward;
      }
    }
    if (earned > 0) {
      ledger(save, 'sponsor_bonus', `Bonus ${sp.name}`, earned);
      emitNews(save, `Bonus sponsor da ${sp.name}`, `Hai guadagnato ${earned.toLocaleString('it-IT')} € per obiettivi raggiunti.`, 'finance');
    }
    // Expire deals
    const yearsLeft = deal.durationYears - (save.world.season - deal.startedSeason);
    if (yearsLeft <= 0) {
      save.sponsors = save.sponsors.filter(d => d.id !== deal.id);
      emitNews(save, `Contratto sponsor scaduto: ${sp.name}`, 'Puoi firmare un nuovo accordo dal marketplace.', 'finance');
    }
  }
}

function evaluateSponsorTarget(save: Save, label: string, rng: Rng): boolean {
  const l = label.toLowerCase();
  if (save.sport === 'football' && save.football && save.clubId) {
    const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
    if (!league) return rng.bool(0.3);
    const standings = league.standings.slice().sort((a, b) => b.pts - a.pts);
    const pos = standings.findIndex(s => s.clubId === save.clubId) + 1;
    if (l.includes('titolo') || l.includes('campion')) return pos === 1;
    if (l.includes('top 4') || l.includes('champions')) return pos > 0 && pos <= 4;
    if (l.includes('top 6') || l.includes('europa')) return pos > 0 && pos <= 6;
    if (l.includes('salvezza')) return pos > 0 && pos <= standings.length - 3;
  }
  if (save.sport === 'f1' && save.f1) {
    const drivers = save.f1.teams.flatMap(t => t.drivers);
    const mine = drivers.find(d => d.id === save.controlledAthleteId)
      ?? save.f1.teams.find(t => t.id === save.teamId)?.drivers[0];
    if (!mine) return rng.bool(0.25);
    if (l.includes('titolo') || l.includes('campion')) return mine.seasonStats.points === Math.max(...drivers.map(d => d.seasonStats.points));
    if (l.includes('podi') || l.includes('podium')) return mine.seasonStats.podiums >= 3;
    if (l.includes('vittor')) return mine.seasonStats.wins >= 1;
  }
  if (save.sport === 'tennis' && save.tennis) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
    if (!p) return rng.bool(0.25);
    if (l.includes('slam')) return p.seasonStats.slams >= 1;
    if (l.includes('titolo')) return p.seasonStats.titles >= 1;
    if (l.includes('top 10')) return p.ranking <= 10;
    if (l.includes('top 50')) return p.ranking <= 50;
  }
  return rng.bool(0.35);
}

export function signSponsorDeal(save: Save, sponsorId: string, role: SponsorDeal['role'] = 'secondary'): boolean {
  const sp = save.sponsorCatalog.find(s => s.id === sponsorId);
  if (!sp) return false;
  if (save.sponsors.some(d => d.sponsorId === sponsorId)) return false;
  const mult = role === 'title' ? 1.4 : role === 'principal' ? 1.15 : 1;
  save.sponsors.unshift({
    id: uid('deal'),
    sponsorId: sp.id,
    startedSeason: save.world.season,
    durationYears: sp.durationYears,
    annualValue: Math.round(sp.baseValuePerYear * mult),
    role,
  });
  save.finances.projectedMonthlyIncome += Math.round((sp.baseValuePerYear * mult) / 12);
  emitNews(save, `Nuovo sponsor: ${sp.name}`, `Ruolo ${role} · ${sp.durationYears} anni.`, 'finance');
  return true;
}
