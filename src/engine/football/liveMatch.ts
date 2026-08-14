/**
 * Interactive live match day with minute-step simulation.
 * User advances in blocks (default 5'); random events + live stats each step.
 * HT pause still supports tactics/subs; FT commits into competition schedule.
 */
import type {
  Save, FootClub, FootMatchResult, FootMatchEvent, FootTactics, DifficultyConfig, FootPlayer,
} from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp, round as roundTo, avg } from '@/lib/util/math';
import { applyResultToStanding, applyCard } from '@/engine/football/match';
import { emitNews, newsTemplates } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { updateRivalriesFromFootball } from '@/engine/common/rivalries';
import { tickFansAfterMatch } from '@/engine/common/fans';
import { captureFootballHighlight } from '@/engine/common/highlights';
import { ensureFixtureWeather, type MatchWeather } from '@/engine/football/weather';
import { getSetPiecePlan, setPieceBoost, ensureTakers } from '@/engine/football/setPieces';
import { captainMatchMultiplier, pitchCaptainId } from '@/engine/football/leadership';
import { familiarityMatchMultiplier, noteTacticsChange } from '@/engine/football/familiarity';
import { isOnIntlDuty } from '@/engine/football/internationals';
import { journalFromMatch } from '@/engine/common/journal';
import { decideCupDraw, formatCupScore, cupTieWinner } from '@/engine/football/cup';

export interface LiveSub {
  outId: string;
  inId: string;
  outName: string;
  inName: string;
}

export interface LiveStepEvent {
  minute: number;
  kind: 'goal' | 'chance' | 'save' | 'yellow' | 'red' | 'injury' | 'sub' | 'commentary' | 'kickoff' | 'whistle';
  clubId?: string;
  playerId?: string;
  text: string;
}

export interface LiveMatchState {
  matchId: string;
  competitionId: string;
  /** pre → live (0-45) → ht → live (45-90) → ft */
  phase: 'pre' | 'live' | 'ht' | 'ft';
  minute: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  homeXg: number;
  awayXg: number;
  events: FootMatchEvent[];
  /** Chronological feed including colour commentary */
  liveFeed: LiveStepEvent[];
  commentary: string[];
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnHome: number;
  shotsOnAway: number;
  cornersHome: number;
  cornersAway: number;
  foulsHome: number;
  foulsAway: number;
  ratings: Record<string, number>;
  date: string;
  competition: string;
  round: string;
  pendingSubs?: LiveSub[];
  subsUsed?: number;
  /** Ball side for visual: -1 left (home attack right), 0 center, 1 right */
  ballSide: number;
  /** Attack pressure 0..100 home */
  pressureHome: number;
  weather?: MatchWeather['weather'];
  weatherLabel?: string;
}

const FLAG = 'live_match_json';
const DEFAULT_STEP = 5;

export function getLiveMatch(save: Save): LiveMatchState | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function setLiveMatch(save: Save, state: LiveMatchState | null): void {
  if (!state) delete save.flags[FLAG];
  else save.flags[FLAG] = JSON.stringify(state);
}

export function findNextUserMatch(save: Save): { compId: string; match: FootMatchResult } | null {
  if (!save.football || !save.clubId) return null;
  let best: { compId: string; match: FootMatchResult } | null = null;
  for (const comp of save.football.competitions) {
    for (const m of comp.schedule) {
      if (m.played) continue;
      if (m.homeId !== save.clubId && m.awayId !== save.clubId) continue;
      if (m.homeId === '__tbd' || m.awayId === '__tbd') continue;
      if (!best || m.date < best.match.date) best = { compId: comp.id, match: m };
    }
  }
  return best;
}

export function startLiveMatch(save: Save, matchId?: string): LiveMatchState | null {
  if (!save.football) return null;
  let found: { compId: string; match: FootMatchResult } | null = null;
  if (matchId) {
    for (const comp of save.football.competitions) {
      const m = comp.schedule.find(x => x.id === matchId && !x.played);
      if (m) { found = { compId: comp.id, match: m }; break; }
    }
  } else {
    found = findNextUserMatch(save);
  }
  if (!found) return null;
  const { match: m, compId } = found;
  const rng = new Rng(`${save.id}:wx:${m.id}`);
  const wx = ensureFixtureWeather(save, m.id, rng);
  // ensure set-piece takers for user club
  if (save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) ensureTakers(club);
  }
  const capLine = [m.homeId, m.awayId].map(id => {
    const c = save.football!.clubs.find(x => x.id === id);
    if (!c) return null;
    const capId = pitchCaptainId(c);
    const cap = c.players.find(p => p.id === capId);
    return cap ? `${c.shortName}: fascia a ${cap.lastName}` : `${c.shortName}: senza capitano in campo`;
  }).filter(Boolean).join(' · ');
  const state: LiveMatchState = {
    matchId: m.id,
    competitionId: compId,
    phase: 'pre',
    minute: 0,
    homeId: m.homeId,
    awayId: m.awayId,
    homeGoals: 0,
    awayGoals: 0,
    homeXg: 0,
    awayXg: 0,
    events: [],
    liveFeed: [
      { minute: 0, kind: 'commentary', text: 'Le squadre entrano in campo. Si avvicina il fischio d\'inizio.' },
      { minute: 0, kind: 'commentary', text: `Meteo: ${wx.label}.` },
      ...(capLine ? [{ minute: 0, kind: 'commentary' as const, text: capLine }] : []),
    ],
    commentary: [
      'Le squadre entrano in campo. Si avvicina il fischio d\'inizio.',
      `Meteo: ${wx.label}.`,
      ...(capLine ? [capLine] : []),
    ],
    possessionHome: 50,
    shotsHome: 0,
    shotsAway: 0,
    shotsOnHome: 0,
    shotsOnAway: 0,
    cornersHome: 0,
    cornersAway: 0,
    foulsHome: 0,
    foulsAway: 0,
    ratings: {},
    date: m.date,
    competition: m.competition,
    round: m.round,
    ballSide: 0,
    pressureHome: 50,
    weather: wx.weather,
    weatherLabel: wx.label,
  };
  setLiveMatch(save, state);
  if (save.world.date < m.date) save.world.date = m.date;
  return state;
}

/**
 * Advance the live match by `stepMinutes` (default 5).
 * Stops at HT (45') or FT (90') automatically.
 * Returns the updated state, or null if not advanceable.
 */
export function playMatchStep(save: Save, rng: Rng, stepMinutes = DEFAULT_STEP): LiveMatchState | null {
  const live = getLiveMatch(save);
  if (!live || !save.football) return null;
  if (live.phase === 'ft' || live.phase === 'ht') return live;
  if (live.phase === 'pre') {
    live.phase = 'live';
    live.minute = 0;
    pushFeed(live, 0, 'kickoff', '📣 Fischio d\'inizio! Palla al centro.');
  }
  if (live.phase !== 'live') return live;

  const home = save.football.clubs.find(c => c.id === live.homeId);
  const away = save.football.clubs.find(c => c.id === live.awayId);
  if (!home || !away) return null;

  const cfg = save.settings.cfg;
  const targetCap = live.minute < 45 ? 45 : 90;
  const end = Math.min(live.minute + Math.max(1, stepMinutes), targetCap);

  for (let m = live.minute + 1; m <= end; m++) {
    tickMinute(live, home, away, m, rng, cfg, save);
  }
  live.minute = end;

  if (end === 45 && live.phase === 'live') {
    live.phase = 'ht';
    pushFeed(live, 45, 'whistle', `— Intervallo: ${live.homeGoals}-${live.awayGoals}. Tempo di aggiustare la tattica.`);
  } else if (end === 90) {
    live.phase = 'ft';
    pushFeed(live, 90, 'whistle', `— Fine partita: ${live.homeGoals}-${live.awayGoals}.`);
    finalizeRatings(live, home, away, rng);
    commitLiveResult(save, live, rng);
  }

  setLiveMatch(save, live);
  return live;
}

/** Resume second half after HT (sets phase live at 45). */
export function resumeSecondHalf(save: Save): LiveMatchState | null {
  const live = getLiveMatch(save);
  if (!live || live.phase !== 'ht') return null;
  if (live.pendingSubs?.length) {
    pushFeed(live, 46, 'commentary',
      `Si riparte con ${live.pendingSubs.length} cambio/i: ${live.pendingSubs.map(s => s.inName.split(' ').pop()).join(', ')}.`);
  } else {
    pushFeed(live, 46, 'kickoff', '📣 Ripresa! Secondo tempo in corso.');
  }
  live.phase = 'live';
  live.minute = 45;
  setLiveMatch(save, live);
  return live;
}

/** Back-compat: play entire first half in one go. */
export function playFirstHalf(save: Save, rng: Rng): LiveMatchState | null {
  let live = getLiveMatch(save);
  if (!live || live.phase !== 'pre') return live;
  live = playMatchStep(save, rng, 45);
  return getLiveMatch(save);
}

/** Back-compat: resume + play entire second half. */
export function playSecondHalf(save: Save, rng: Rng): LiveMatchState | null {
  const live = getLiveMatch(save);
  if (!live || live.phase !== 'ht') return null;
  resumeSecondHalf(save);
  playMatchStep(save, rng, 45);
  return getLiveMatch(save);
}

export function playFullLive(save: Save, rng: Rng): LiveMatchState | null {
  let live = getLiveMatch(save);
  if (!live) live = startLiveMatch(save);
  if (!live) return null;
  if (live.phase === 'pre') playFirstHalf(save, rng);
  live = getLiveMatch(save);
  if (live?.phase === 'ht') playSecondHalf(save, rng);
  return getLiveMatch(save);
}

export function applyHalfTimeTactics(
  save: Save,
  patch: Partial<Pick<FootTactics, 'style' | 'pressing' | 'tempo' | 'aggression' | 'defensiveLine'>>,
): void {
  if (!save.football || !save.clubId) return;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return;
  Object.assign(club.tactics, patch);
  if (patch.style) noteTacticsChange(save, { style: patch.style });
  const live = getLiveMatch(save);
  if (live) {
    const labels: Record<string, string> = {
      style: 'stile', pressing: 'pressing', tempo: 'tempo',
      aggression: 'aggressività', defensiveLine: 'linea',
    };
    const bits = Object.entries(patch).map(([k, v]) => `${labels[k] ?? k}→${v}`).join(', ');
    pushFeed(live, live.minute, 'commentary', `🎙️ Intervallo: il mister cambia piano tattico (${bits}).`);
    setLiveMatch(save, live);
  }
}

/**
 * Named substitution at HT or during second half (between minute steps).
 * Max 3 total. Works in phase 'ht' or 'live' with minute >= 45.
 */
export function applyHalfTimeSub(save: Save, outId: string, inId: string): { ok: boolean; message: string } {
  if (!save.football || !save.clubId) return { ok: false, message: 'N/A' };
  const live = getLiveMatch(save);
  if (!live) return { ok: false, message: 'Nessuna partita live' };
  const canSub = live.phase === 'ht' || (live.phase === 'live' && live.minute >= 45 && live.minute < 90);
  if (!canSub) return { ok: false, message: 'Sostituzioni all\'intervallo o nel 2° tempo (tra uno step e l\'altro)' };
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return { ok: false, message: 'Club non trovato' };
  if (live.homeId !== club.id && live.awayId !== club.id) {
    return { ok: false, message: 'Non è la tua partita' };
  }

  const used = live.subsUsed ?? 0;
  if (used >= 3) return { ok: false, message: 'Limite 3 sostituzioni raggiunto' };
  if (outId === inId) return { ok: false, message: 'Stesso giocatore' };

  const xi = club.tactics.starting11.slice();
  const outIdx = xi.indexOf(outId);
  if (outIdx < 0) return { ok: false, message: 'Il titolare non è in campo' };
  const incoming = club.players.find(p => p.id === inId);
  const outgoing = club.players.find(p => p.id === outId);
  if (!incoming || !outgoing) return { ok: false, message: 'Giocatore non trovato' };
  if (incoming.injured.some(i => !i.recovered) || incoming.suspended > 0 || isOnIntlDuty(save, incoming.id)) {
    return { ok: false, message: 'Subentrante non disponibile' };
  }
  if (xi.includes(inId)) return { ok: false, message: 'Già in campo' };

  xi[outIdx] = inId;
  club.tactics.starting11 = xi;
  club.tactics.bench = club.tactics.bench.filter(id => id !== inId);
  if (!club.tactics.bench.includes(outId)) club.tactics.bench.unshift(outId);

  const minute = live.phase === 'ht' ? 46 : Math.max(46, live.minute);
  const sub: LiveSub = {
    outId, inId,
    outName: `${outgoing.firstName} ${outgoing.lastName}`,
    inName: `${incoming.firstName} ${incoming.lastName}`,
  };
  live.pendingSubs = [...(live.pendingSubs ?? []), sub];
  live.subsUsed = used + 1;
  live.events.push({
    minute,
    type: 'sub',
    clubId: club.id,
    playerId: inId,
    detail: `${outgoing.lastName} → ${incoming.lastName}`,
  });
  const wasCap = club.tactics.captainId === outId;
  const armband = wasCap ? pitchCaptainId(club) : undefined;
  const armbandName = armband ? club.players.find(p => p.id === armband)?.lastName : undefined;
  pushFeed(live, minute, 'sub',
    wasCap
      ? `🔄 ${minute}' — Esce il capitano ${outgoing.lastName}. Fascia a ${armbandName ?? 'nessuno'}.`
      : `🔄 ${minute}' — Sostituzione ${club.shortName}: esce ${outgoing.lastName}, entra ${incoming.lastName}.`,
    club.id, inId);
  incoming.fatigue = clamp(incoming.fatigue - 8, 0, 100);
  incoming.morale = clamp(incoming.morale + 3, 0, 100);
  outgoing.morale = clamp(outgoing.morale - 1, 0, 100);

  setLiveMatch(save, live);
  return { ok: true, message: `${outgoing.lastName} → ${incoming.lastName}` };
}

/** Alias for clarity in UI. */
export const applyLiveSub = applyHalfTimeSub;

export function clearLiveMatch(save: Save): void {
  setLiveMatch(save, null);
}

/* ---------- internals ---------- */

function pushFeed(
  live: LiveMatchState,
  minute: number,
  kind: LiveStepEvent['kind'],
  text: string,
  clubId?: string,
  playerId?: string,
): void {
  live.liveFeed.push({ minute, kind, text, clubId, playerId });
  live.commentary.push(text);
}

function squadStrength(club: FootClub, today?: string, save?: Save): number {
  const ids = club.tactics.starting11.filter(Boolean);
  const xi = ids.map(id => club.players.find(p => p.id === id)).filter((p): p is FootPlayer => !!p);
  const pool = xi.length >= 7 ? xi : club.players.slice().sort((a, b) => b.overall - a.overall).slice(0, 11);
  const base = avg(pool.map(p => p.overall + p.form * 1.2 + (p.morale - 50) * 0.05 - p.fatigue * 0.04));
  const style = club.tactics.style === 'attacking' ? 1.04 : club.tactics.style === 'defensive' ? 0.96 : 1;
  const press = 1 + (club.tactics.pressing - 50) * 0.001;
  const fam = save ? familiarityMatchMultiplier(save, club.id) : 1;
  return base * style * press * captainMatchMultiplier(club, today ?? '2026-01-01') * fam;
}

function xiPlayers(club: FootClub): FootPlayer[] {
  const ids = club.tactics.starting11.filter(Boolean);
  const xi = ids.map(id => club.players.find(p => p.id === id)).filter((p): p is FootPlayer => !!p);
  if (xi.length >= 7) return xi;
  return club.players.slice().sort((a, b) => b.overall - a.overall).slice(0, 11);
}

function weatherMods(live: LiveMatchState): { tempoMod: number; shotAccuracy: number; injuryRisk: number } {
  const w = live.weather;
  if (w === 'dry') return { tempoMod: 1.05, shotAccuracy: 1.05, injuryRisk: 0.9 };
  if (w === 'wet') return { tempoMod: 0.95, shotAccuracy: 0.94, injuryRisk: 1.15 };
  if (w === 'light_rain') return { tempoMod: 0.9, shotAccuracy: 0.9, injuryRisk: 1.25 };
  if (w === 'heavy_rain') return { tempoMod: 0.82, shotAccuracy: 0.82, injuryRisk: 1.4 };
  return { tempoMod: 1, shotAccuracy: 1, injuryRisk: 1 };
}

function tickMinute(
  live: LiveMatchState,
  home: FootClub,
  away: FootClub,
  minute: number,
  rng: Rng,
  cfg: DifficultyConfig,
  save?: Save,
): void {
  const wx = weatherMods(live);
  const hs = squadStrength(home, save?.world.date, save);
  const as_ = squadStrength(away, save?.world.date, save);
  const noise = cfg.randomness ?? 0.28;
  const homeBias = (hs - as_) / 40;
  live.pressureHome = clamp(Math.round(50 + homeBias * 18 + rng.int(-8, 8)), 18, 82);
  live.possessionHome = clamp(Math.round(
    live.possessionHome * 0.92 + live.pressureHome * 0.08 + rng.int(-1, 1),
  ), 28, 72);
  live.ballSide = live.pressureHome > 58 ? 1 : live.pressureHome < 42 ? -1 : rng.pick([-0.4, 0, 0.4] as number[]);

  const homeTempo = home.tactics.tempo * wx.tempoMod;
  const awayTempo = away.tactics.tempo * wx.tempoMod;
  const homeXgTick = clamp((hs * (0.9 + homeTempo / 500) - as_ * 0.85) / 28 / 45 + rng.float(0, 0.012 * noise), 0, 0.08);
  const awayXgTick = clamp((as_ * (0.9 + awayTempo / 500) - hs * 0.85) / 28 / 45 + rng.float(0, 0.012 * noise), 0, 0.08);
  live.homeXg = roundTo(live.homeXg + homeXgTick, 2);
  live.awayXg = roundTo(live.awayXg + awayXgTick, 2);

  const homeShotP = 0.04 + homeXgTick * 2.2 + (live.pressureHome - 50) * 0.0006;
  const awayShotP = 0.04 + awayXgTick * 2.2 + (50 - live.pressureHome) * 0.0006;

  if (rng.bool(homeShotP)) resolveChance(live, home, away, minute, rng, true, wx.shotAccuracy);
  else if (rng.bool(awayShotP)) resolveChance(live, away, home, minute, rng, false, wx.shotAccuracy);

  // Set-piece chance (corner → header/shot)
  const setPlan = save ? getSetPiecePlan(save) : undefined;
  if (rng.bool(0.012 * ((setPlan?.emphasis ?? 55) / 55))) {
    const attack = rng.bool(live.pressureHome / 100) ? home : away;
    const isHome = attack.id === home.id;
    const boost = setPieceBoost(attack, setPlan);
    if (rng.bool(0.35 * boost * wx.shotAccuracy)) {
      resolveChance(live, attack, isHome ? away : home, minute, rng, isHome, wx.shotAccuracy * boost);
      if (isHome) live.cornersHome++; else live.cornersAway++;
      pushFeed(live, minute, 'commentary', `${minute}' — Calcio d'angolo pericoloso per ${attack.shortName}.`);
    }
  }

  if (rng.bool(0.018 + (home.tactics.aggression + away.tactics.aggression) / 8000)) {
    const club = rng.bool(0.5) ? home : away;
    const p = rng.pick(xiPlayers(club));
    if (p) {
      if (club.id === home.id) live.foulsHome++; else live.foulsAway++;
      const red = rng.bool(0.06);
      applyCard(p, red);
      if (red) {
        live.events.push({ minute, type: 'red', clubId: club.id, playerId: p.id });
        pushFeed(live, minute, 'red', `🟥 ${minute}' — Espulso ${p.lastName}!`, club.id, p.id);
      } else {
        live.events.push({ minute, type: 'yellow', clubId: club.id, playerId: p.id });
        const ban = p.seasonStats.yellows > 0 && p.seasonStats.yellows % 5 === 0;
        pushFeed(live, minute, 'yellow', ban
          ? `🟨 ${minute}' — Ammonito ${p.lastName}. Quinto giallo: squalifica.`
          : `🟨 ${minute}' — Ammonito ${p.lastName}.`, club.id, p.id);
      }
    }
  }

  if (rng.bool(0.0035 * (cfg.injuryFrequency ?? 1) * wx.injuryRisk)) {
    const club = rng.bool(0.5) ? home : away;
    const p = rng.pick(xiPlayers(club));
    if (p) {
      live.events.push({ minute, type: 'injury', clubId: club.id, playerId: p.id, detail: 'problema muscolare' });
      pushFeed(live, minute, 'injury', `🏥 ${minute}' — Si ferma ${p.lastName}, sembra un problema muscolare.`, club.id, p.id);
    }
  }

  if (rng.bool(0.04)) {
    const lines = [
      `${minute}' — Ritmo alto, le squadre si rincorrono a centrocampo.`,
      `${minute}' — Pressing alto, palla che scotta.`,
      `${minute}' — Il pubblico spinge, atmosfera calda.`,
      `${minute}' — Cambio di gioco, allungano le linee.`,
      ...(live.weather === 'heavy_rain' || live.weather === 'light_rain'
        ? [`${minute}' — Campo pesante, la palla scivola.`]
        : []),
    ];
    pushFeed(live, minute, 'commentary', rng.pick(lines));
  }
}

function resolveChance(
  live: LiveMatchState,
  attack: FootClub,
  defense: FootClub,
  minute: number,
  rng: Rng,
  isHome: boolean,
  accuracyMod = 1,
): void {
  const attackers = xiPlayers(attack);
  const shooter = attackers.length ? rng.pick(attackers.filter(p => p.position !== 'GK').concat(attackers)) : attack.players[0];
  if (!shooter) return;

  if (isHome) live.shotsHome++; else live.shotsAway++;
  const onTarget = rng.bool((0.42 + shooter.overall / 400) * accuracyMod);
  if (onTarget) {
    if (isHome) live.shotsOnHome++; else live.shotsOnAway++;
  }

  const xgShot = clamp(roundTo(0.06 + (shooter.overall - 65) * 0.004 + rng.float(0, 0.18), 2), 0.03, 0.55);
  if (isHome) live.homeXg = roundTo(live.homeXg + xgShot * 0.15, 2);
  else live.awayXg = roundTo(live.awayXg + xgShot * 0.15, 2);

  live.ballSide = isHome ? 0.85 : -0.85;

  const convertP = xgShot * (0.85 + (rng.float(0, 0.3)));
  if (onTarget && rng.bool(convertP)) {
    // GOAL
    if (isHome) live.homeGoals++; else live.awayGoals++;
    live.events.push({ minute, type: 'goal', clubId: attack.id, playerId: shooter.id, detail: shooter.lastName });
    const goalLines = [
      `⚽ ${minute}' — GOOOOL! ${shooter.firstName} ${shooter.lastName} trova la rete!`,
      `⚽ ${minute}' — Che conclusione! ${shooter.lastName} non perdona!`,
      `⚽ ${minute}' — Rete di ${shooter.lastName}, lo stadio esplode!`,
    ];
    pushFeed(live, minute, 'goal', rng.pick(goalLines), attack.id, shooter.id);
    shooter.seasonStats.goals++;
    shooter.careerStats.goals++;
    shooter.advanced.goals++;
    if (rng.bool(0.55)) {
      const pool = attackers.filter(p => p.id !== shooter.id);
      if (pool.length) {
        const a = rng.pick(pool);
        live.events.push({ minute, type: 'assist', clubId: attack.id, playerId: a.id });
        a.seasonStats.assists++;
        a.careerStats.assists++;
        a.advanced.assists++;
        pushFeed(live, minute, 'commentary', `${minute}' — Servizio d'oro di ${a.lastName}.`, attack.id, a.id);
      }
    }
    return;
  }

  if (onTarget) {
    const gk = defense.players.find(p => p.position === 'GK') ?? defense.players[0];
    if (gk) {
      live.events.push({ minute, type: 'save', clubId: defense.id, playerId: gk.id });
      pushFeed(live, minute, 'save', `${minute}' — Miracolo di ${gk.lastName}! Para e tiene in piedi la squadra.`, defense.id, gk.id);
    }
  } else if (rng.bool(0.35)) {
    if (isHome) live.cornersHome++; else live.cornersAway++;
    live.events.push({ minute, type: 'chance', clubId: attack.id, playerId: shooter.id });
    pushFeed(live, minute, 'chance', `${minute}' — Occasione per ${shooter.lastName}, deviata in corner.`, attack.id, shooter.id);
  } else {
    live.events.push({ minute, type: 'chance', clubId: attack.id, playerId: shooter.id });
    pushFeed(live, minute, 'chance', `${minute}' — ${shooter.lastName} ci prova: alta o larga.`, attack.id, shooter.id);
  }
}

function finalizeRatings(live: LiveMatchState, home: FootClub, away: FootClub, rng: Rng): void {
  for (const p of [...home.players, ...away.players].slice(0, 28)) {
    const bonus = live.events.filter(e => e.playerId === p.id && e.type === 'goal').length * 0.6
      + live.events.filter(e => e.playerId === p.id && e.type === 'assist').length * 0.3;
    live.ratings[p.id] = clamp(roundTo(5.8 + (p.overall - 70) * 0.02 + bonus + rng.normal(0, 0.45), 1), 4.5, 9.5);
  }
}

function commitLiveResult(save: Save, live: LiveMatchState, rng: Rng): void {
  if (!save.football) return;
  const comp = save.football.competitions.find(c => c.id === live.competitionId);
  const m = comp?.schedule.find(x => x.id === live.matchId);
  if (!m || !comp) return;

  m.played = true;
  m.homeGoals = live.homeGoals;
  m.awayGoals = live.awayGoals;
  m.homeXg = live.homeXg;
  m.awayXg = live.awayXg;
  m.possesionHome = live.possessionHome;
  m.shotsHome = live.shotsHome;
  m.shotsAway = live.shotsAway;
  m.events = live.events;
  m.ratings = live.ratings;
  if (comp.kind === 'cup') {
    decideCupDraw(m, rng);
    live.homeGoals = m.homeGoals;
    live.awayGoals = m.awayGoals;
    if (m.decidedBy === 'penalties' && m.penalties) {
      live.commentary.push(`Calci di rigore: ${formatCupScore(m)}.`);
    } else if (m.decidedBy === 'extra_time') {
      live.commentary.push(`Finale ai supplementari: ${formatCupScore(m)}.`);
    }
  }

  if (comp.kind === 'league') {
    const map = Object.fromEntries(comp.standings.map(s => [s.clubId, s]));
    applyResultToStanding(m, map);
    recomputeRoundsRemaining(comp);
  }

  for (const clubId of [live.homeId, live.awayId]) {
    const club = save.football.clubs.find(c => c.id === clubId);
    if (!club) continue;
    for (const id of club.tactics.starting11) {
      const p = club.players.find(x => x.id === id);
      if (p) {
        p.fatigue = clamp(p.fatigue + rng.int(12, 22), 0, 100);
        p.seasonStats.appearances++;
        p.careerStats.appearances++;
        p.seasonStats.minutes += rng.int(70, 90);
      }
    }
  }

  if (save.clubId && (live.homeId === save.clubId || live.awayId === save.clubId)) {
    const home = save.football.clubs.find(c => c.id === live.homeId)!;
    const away = save.football.clubs.find(c => c.id === live.awayId)!;
    const mine = save.clubId === home.id ? home : away;
    const other = save.clubId === home.id ? away : home;
    const myG = save.clubId === home.id ? live.homeGoals : live.awayGoals;
    const thG = save.clubId === home.id ? live.awayGoals : live.homeGoals;
    const score = comp.kind === 'cup' ? formatCupScore(m) : `${live.homeGoals}-${live.awayGoals}`;
    const cupW = comp.kind === 'cup' ? cupTieWinner(m) : null;
    const result = cupW
      ? (cupW === save.clubId ? 'W' as const : 'L' as const)
      : myG > thG ? 'W' as const : myG < thG ? 'L' as const : 'D' as const;
    if (result === 'W') emitNews(save, newsTemplates.wonMatch(mine.name, other.name, score), 'Partita live.', 'sport');
    else if (result === 'L') emitNews(save, newsTemplates.lostMatch(mine.name, other.name, score), 'Partita live.', 'sport');
    else emitNews(save, newsTemplates.drewMatch(mine.name, other.name, score), 'Partita live.', 'sport');
    mine.reputation = adjustReputation(mine.reputation, result === 'W' ? 2.4 : result === 'L' ? -1.8 : 0.6);
    const isDerby = (mine.rivals ?? []).includes(other.id) || (other.rivals ?? []).includes(mine.id);
    tickFansAfterMatch(save, result, isDerby, myG, thG);
    captureFootballHighlight(save, { result, score, opponent: other.name, isDerby, goals: myG });
    journalFromMatch(save, result, score, other.name, isDerby);
  }
  updateRivalriesFromFootball(save);
  void rng;
}

export function recomputeRoundsRemaining(comp: { kind: string; schedule: FootMatchResult[]; roundsRemaining: number }): void {
  if (comp.kind !== 'league') return;
  const unplayedRounds = new Set(comp.schedule.filter(m => !m.played).map(m => m.round));
  comp.roundsRemaining = unplayedRounds.size;
}
