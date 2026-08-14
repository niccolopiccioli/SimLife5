/**
 * Weekly inbox briefing — digest of form, next event, finances and alerts.
 */
import type { Save } from '@/types';
import { findNextUserMatch } from '@/engine/football/liveMatch';
import { clubOnDuty } from '@/engine/football/internationals';
import { nextRaceDate } from '@/engine/f1/calendar';
import { ensureDriverPu, puSummary } from '@/engine/f1/powerUnit';
import { getTeamOrder, orderLabel } from '@/engine/f1/teamOrders';
import { nextTournamentDate, currentOrNextTournament } from '@/engine/tennis/tournament';
import { describeEntry, entryLabel } from '@/engine/tennis/qualifying';
import { conditionsForKind, getStoredConditions } from '@/engine/tennis/conditions';
import { formatMoney } from '@/lib/util/format';
import { dateLabel } from '@/lib/util/date';

export interface BriefItem {
  tone: 'ok' | 'warn' | 'bad' | 'info' | 'brand';
  title: string;
  body: string;
}

export interface WeeklyBrief {
  weekOf: string;
  season: number;
  headline: string;
  items: BriefItem[];
  generatedAt: string;
}

const FLAG = 'weekly_brief_json';

export function getWeeklyBrief(save: Save): WeeklyBrief | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as WeeklyBrief;
  } catch { /* ignore */ }
  return null;
}

export function setWeeklyBrief(save: Save, brief: WeeklyBrief): void {
  save.flags[FLAG] = JSON.stringify(brief);
}

export function generateWeeklyBrief(save: Save): WeeklyBrief {
  const items: BriefItem[] = [];
  let headline = `Settimana del ${dateLabel(save.world.date)}`;

  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    const next = findNextUserMatch(save);
    if (club) {
      const form = save.football.competitions
        .flatMap(c => c.schedule)
        .filter(m => m.played && (m.homeId === club.id || m.awayId === club.id))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5);
      let w = 0, d = 0, l = 0;
      for (const m of form) {
        const mine = m.homeId === club.id ? m.homeGoals : m.awayGoals;
        const th = m.homeId === club.id ? m.awayGoals : m.homeGoals;
        if (mine > th) w++; else if (mine < th) l++; else d++;
      }
      items.push({
        tone: w >= l ? 'ok' : 'warn',
        title: `Forma recente ${w}V-${d}P-${l}S`,
        body: form.length ? `Ultime ${form.length} uscite di ${club.shortName}.` : 'Nessuna gara ancora disputata.',
      });
      const injured = club.players.filter(p => p.injured.some(i => !i.recovered));
      if (injured.length) {
        items.push({
          tone: 'bad',
          title: `${injured.length} infortunati`,
          body: injured.slice(0, 4).map(p => p.lastName).join(', '),
        });
      }
      const away = clubOnDuty(save, club.id);
      if (away.length) {
        items.push({
          tone: 'warn',
          title: `${away.length} in nazionale`,
          body: away.slice(0, 4).map(p => p.lastName).join(', ') + ' assenti per il ritiro.',
        });
      }
      const tired = club.players.filter(p => p.fatigue >= 75).length;
      if (tired >= 3) {
        items.push({ tone: 'warn', title: 'Carico fisico alto', body: `${tired} giocatori con fatica ≥ 75. Valuta recupero.` });
      }
      const conf = Number(save.flags.boardConfidence ?? 65);
      items.push({
        tone: conf >= 60 ? 'ok' : conf >= 40 ? 'warn' : 'bad',
        title: `Fiducia dirigenza ${Math.round(conf)}%`,
        body: conf < 40 ? 'La panchina trema: servono risultati.' : 'La dirigenza resta al tuo fianco.',
      });
    }
    if (next) {
      const oppId = next.match.homeId === save.clubId ? next.match.awayId : next.match.homeId;
      const opp = save.football.clubs.find(c => c.id === oppId);
      headline = next ? `Prossima: vs ${opp?.shortName ?? '?'}` : headline;
      items.unshift({
        tone: 'brand',
        title: `Prossima gara · ${dateLabel(next.match.date)}`,
        body: `${next.match.competition} · ${next.match.round} · ${opp?.name ?? 'TBD'}`,
      });
    }
  } else if (save.sport === 'f1' && save.f1) {
    const next = nextRaceDate(save);
    const team = save.f1.teams.find(t => t.id === save.teamId)
      ?? save.f1.teams.find(t => t.drivers.some(d => d.id === save.controlledAthleteId));
    if (next) {
      const cir = save.f1.circuits.find(c => c.id === save.f1!.calendar.find(x => x.date === next)?.circuitId);
      items.push({
        tone: 'brand',
        title: `Prossimo GP · ${dateLabel(next)}`,
        body: cir ? `${cir.name} · ${cir.country}` : 'Circuito in calendario',
      });
      headline = cir ? `Verso ${cir.name}` : headline;
    }
    if (team) {
      items.push({
        tone: 'info',
        title: `Monoposto ${team.car.performance} perf.`,
        body: `Budget R&D ${team.budget.toFixed(1)} mln · coda upgrade ${team.upgradeQueue?.filter(u => !u.completed).length ?? 0}`,
      });
      for (const d of team.drivers) {
        items.push({
          tone: d.seasonStats.points > 0 ? 'ok' : 'info',
          title: `${d.lastName}: ${d.seasonStats.points} pt`,
          body: `${d.seasonStats.wins}V · ${d.seasonStats.podiums} podi · forma ${d.form > 0 ? '+' : ''}${d.form}`,
        });
      }
      for (const d of team.drivers) {
        const row = ensureDriverPu(save, d.id);
        if (row.pendingGrid > 0 || row.ice.used >= row.ice.quota) {
          items.push({
            tone: row.pendingGrid > 0 ? 'warn' : 'info',
            title: `PU ${d.lastName}`,
            body: puSummary(row),
          });
        }
      }
      const orders = getTeamOrder(save, team.id);
      if (orders.policy !== 'free') {
        const star = team.drivers.find(d => d.id === orders.preferredDriverId);
        items.push({
          tone: 'warn',
          title: `Ordini: ${orderLabel(orders)}`,
          body: star ? `Priorità a ${star.lastName}.` : 'I due monoposto non si attaccano.',
        });
      }
    }
  } else if (save.sport === 'tennis' && save.tennis) {
    const me = save.tennis.players.find(p => p.id === save.controlledAthleteId || p.id === save.coachCareerId);
    const next = nextTournamentDate(save);
    if (me) {
      items.push({
        tone: me.ranking <= 20 ? 'ok' : 'info',
        title: `Ranking #${me.ranking}`,
        body: `${me.rankingPoints} pt · ${me.seasonStats.wins}V-${me.seasonStats.losses}S · confidenza ${Math.round(me.confidence)}`,
      });
      if (me.fatigue > 65) items.push({ tone: 'warn', title: 'Fatica elevata', body: 'Valuta un torneo di riposo o sessioni recovery.' });
    }
    if (next) {
      const t = currentOrNextTournament(save);
      const entry = t ? describeEntry(save, t) : null;
      const wx = t ? (getStoredConditions(save, t.id) ?? (t.indoor ? conditionsForKind('indoor') : null)) : null;
      items.unshift({
        tone: entry?.status === 'ineligible' ? 'warn' : 'brand',
        title: t ? `${t.name} · ${dateLabel(next)}` : `Prossimo appuntamento · ${dateLabel(next)}`,
        body: [
          entry ? `${entryLabel(entry.status, entry.wildcard)}. ${entry.hint}` : 'Controlla il calendario tornei e conferma l\'iscrizione.',
          wx ? wx.label + ': ' + wx.hint : '',
        ].filter(Boolean).join(' '),
      });
    }
  }

  items.push({
    tone: save.finances.balance >= 0 ? 'info' : 'bad',
    title: `Cassa ${formatMoney(save.finances.balance)}`,
    body: `Entrate stimate ${formatMoney(save.finances.projectedMonthlyIncome)} / uscite ${formatMoney(save.finances.projectedMonthlyExpense)} al mese.`,
  });

  if (save.decisions.length) {
    items.unshift({
      tone: 'warn',
      title: `${save.decisions.length} decisioni in sospeso`,
      body: save.decisions[0]?.title ?? 'Apri le notifiche per rispondere.',
    });
  }

  const unread = save.notifications.filter(n => !n.read).length;
  if (unread > 0) {
    items.push({ tone: 'info', title: `${unread} notifiche non lette`, body: 'Controlla la casella notifiche.' });
  }

  const brief: WeeklyBrief = {
    weekOf: save.world.date,
    season: save.world.season,
    headline,
    items: items.slice(0, 10),
    generatedAt: save.world.date,
  };
  setWeeklyBrief(save, brief);
  return brief;
}
