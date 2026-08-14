/**
 * FIFA-style international windows: squads, caps, fatigue, club absences.
 */
import type { FootPlayer, Save } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { countryName } from '@/lib/util/format';

export type IntlKind = 'friendly' | 'qualifier' | 'nations';

export interface IntlCap {
  date: string;
  opponent: string;
  kind: IntlKind;
  minutes: number;
  goals: number;
  rating: number;
  result: 'W' | 'D' | 'L';
  score: string;
}

export interface IntlState {
  lastWindowId?: string;
  current?: { windowId: string; month: number; kind: IntlKind; squads: Record<string, string[]> };
  caps: Record<string, IntlCap[]>;
}

const FLAG = 'foot_intl_json';
const SQUAD_SIZE = 23;
const WINDOW_MONTHS: { month: number; kind: IntlKind; label: string }[] = [
  { month: 3, kind: 'qualifier', label: 'Qualificazioni' },
  { month: 6, kind: 'nations', label: 'Nations League' },
  { month: 9, kind: 'qualifier', label: 'Qualificazioni' },
  { month: 11, kind: 'friendly', label: 'Amichevoli' },
];

export function getIntlState(save: Save): IntlState {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as IntlState;
  } catch { /* ignore */ }
  return { caps: {} };
}

export function setIntlState(save: Save, st: IntlState): void {
  save.flags[FLAG] = JSON.stringify(st);
}

export function kindLabel(k: IntlKind): string {
  return k === 'friendly' ? 'Amichevole' : k === 'nations' ? 'Nations League' : 'Qualificazioni';
}

export function capsOf(save: Save, playerId: string): IntlCap[] {
  return getIntlState(save).caps[playerId] ?? [];
}

export function isOnIntlDuty(save: Save, playerId: string): boolean {
  const cur = getIntlState(save).current;
  if (!cur) return false;
  return Object.values(cur.squads).some(ids => ids.includes(playerId));
}

export function clubOnDuty(save: Save, clubId: string): FootPlayer[] {
  if (!save.football) return [];
  const club = save.football.clubs.find(c => c.id === clubId);
  if (!club) return [];
  return club.players.filter(p => isOnIntlDuty(save, p.id));
}

export function windowForMonth(month: number): { month: number; kind: IntlKind; label: string } | undefined {
  return WINDOW_MONTHS.find(w => w.month === month);
}

function allPlayers(save: Save): FootPlayer[] {
  if (!save.football) return [];
  return save.football.clubs.flatMap(c => c.players);
}

function healthy(p: FootPlayer): boolean {
  return !p.injured.some(i => !i.recovered) && p.suspended <= 0;
}

export function callUpScore(p: FootPlayer): number {
  return p.overall
    + p.form * 3.2
    + p.confidence * 0.08
    + Math.min(8, p.seasonStats.appearances * 0.15)
    - p.fatigue * 0.04;
}

export function pickNationSquad(players: FootPlayer[], nation: string, size = SQUAD_SIZE): FootPlayer[] {
  return players
    .filter(p => p.nationality === nation && healthy(p))
    .slice()
    .sort((a, b) => callUpScore(b) - callUpScore(a))
    .slice(0, size);
}

function nationPool(save: Save): string[] {
  const counts = new Map<string, number>();
  for (const p of allPlayers(save)) {
    if (!p.nationality) continue;
    counts.set(p.nationality, (counts.get(p.nationality) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= 8).map(([iso]) => iso);
}

function squadStrength(ids: string[], byId: Map<string, FootPlayer>): number {
  const ps = ids.map(id => byId.get(id)).filter(Boolean) as FootPlayer[];
  if (!ps.length) return 60;
  return ps.reduce((s, p) => s + p.overall + p.form * 1.5, 0) / ps.length;
}

function playIntl(
  rng: Rng,
  us: FootPlayer[],
  themOvr: number,
): { result: 'W' | 'D' | 'L'; score: string; gf: number; ga: number } {
  const ours = us.reduce((s, p) => s + p.overall + p.form, 0) / Math.max(1, us.length);
  const gap = (ours - themOvr) / 28;
  const pWin = clamp(0.33 + gap, 0.12, 0.78);
  const roll = rng.next();
  let gf: number;
  let ga: number;
  if (roll < pWin) {
    gf = rng.int(1, 3);
    ga = rng.int(0, 1);
    if (ga >= gf) ga = gf - 1;
  } else if (roll < pWin + 0.24) {
    gf = rng.int(0, 2);
    ga = gf;
  } else {
    ga = rng.int(1, 3);
    gf = rng.int(0, 1);
    if (gf >= ga) gf = ga - 1;
  }
  const result: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
  return { result, score: `${gf}-${ga}`, gf, ga };
}

export function tickInternationals(save: Save, rng: Rng): void {
  if (!save.football) return;
  const month = Number(save.world.date.slice(5, 7));
  const st = getIntlState(save);
  const spec = windowForMonth(month);
  const windowId = `${save.world.season}-${month}`;

  if (st.current && st.current.month !== month) {
    st.current = undefined;
    setIntlState(save, st);
  }
  if (!spec || st.lastWindowId === windowId) return;

  const byId = new Map(allPlayers(save).map(p => [p.id, p]));
  const nations = nationPool(save);
  const squads: Record<string, string[]> = {};
  for (const iso of nations) {
    squads[iso] = pickNationSquad(allPlayers(save), iso).map(p => p.id);
  }

  const userClub = save.clubId ? save.football.clubs.find(c => c.id === save.clubId) : undefined;
  const userPlayer = save.controlledAthleteId ? byId.get(save.controlledAthleteId) : undefined;
  const focusNation = userPlayer?.nationality
    ?? userClub?.country
    ?? nations[0];

  if (focusNation && !squads[focusNation]) {
    squads[focusNation] = pickNationSquad(allPlayers(save), focusNation).map(p => p.id);
  }

  const opponents = nations.filter(n => n !== focusNation);
  const oppIso = opponents.length ? rng.pick(opponents) : 'FR';
  const usIds = squads[focusNation ?? ''] ?? [];
  const usPlayers = usIds.map(id => byId.get(id)).filter(Boolean) as FootPlayer[];
  const themOvr = squadStrength(squads[oppIso] ?? [], byId);
  const match = playIntl(rng, usPlayers, themOvr || 72);

  const played: string[] = [];
  for (const p of usPlayers.slice(0, 16)) {
    const starter = usPlayers.indexOf(p) < 11;
    const minutes = starter ? rng.int(70, 94) : rng.int(12, 35);
    const rating = clamp(
      6.2 + (p.overall - 70) * 0.03 + p.form * 0.12 + rng.normal(0, 0.35) + (match.result === 'W' ? 0.2 : match.result === 'L' ? -0.15 : 0),
      5.2,
      9.4,
    );
    const goals = starter && rng.bool(0.08 + p.skills.shooting / 900) ? 1 : 0;
    const cap: IntlCap = {
      date: save.world.date,
      opponent: oppIso,
      kind: spec.kind,
      minutes,
      goals,
      rating: Math.round(rating * 10) / 10,
      result: match.result,
      score: match.score,
    };
    st.caps[p.id] = [...(st.caps[p.id] ?? []), cap].slice(-40);
    p.fatigue = clamp(p.fatigue + (starter ? 22 : 10), 0, 100);
    p.morale = clamp(p.morale + (match.result === 'W' ? 4 : match.result === 'L' ? -2 : 1), 0, 100);
    if (goals) p.confidence = clamp(p.confidence + 4, 0, 100);
    played.push(p.id);
  }

  for (const iso of Object.keys(squads)) {
    if (iso === focusNation) continue;
    for (const id of squads[iso]) {
      const p = byId.get(id);
      if (!p || played.includes(id)) continue;
      if (userClub?.players.some(x => x.id === id)) {
        p.fatigue = clamp(p.fatigue + rng.int(12, 22), 0, 100);
      }
    }
  }

  st.lastWindowId = windowId;
  st.current = { windowId, month, kind: spec.kind, squads };
  setIntlState(save, st);

  const oppName = countryName(oppIso);
  const resWord = match.result === 'W' ? 'vince' : match.result === 'D' ? 'pareggia' : 'perde';
  emitNews(
    save,
    `${countryName(focusNation ?? 'IT')} ${resWord} ${match.score} vs ${oppName}`,
    `${kindLabel(spec.kind)} · ${usPlayers.length} convocati.`,
    'sport',
  );

  if (userPlayer && usIds.includes(userPlayer.id)) {
    const cap = (st.caps[userPlayer.id] ?? []).slice(-1)[0];
    emitNews(
      save,
      `${userPlayer.lastName} in nazionale`,
      cap
        ? `${minutesLabel(cap)} vs ${countryName(cap.opponent)} · voto ${cap.rating}${cap.goals ? ` · ${cap.goals} gol` : ''}`
        : 'Convocazione ufficiale.',
      'sport',
    );
    userPlayer.confidence = clamp(userPlayer.confidence + 3, 0, 100);
  }

  if (userClub) {
    const away = userClub.players.filter(p => Object.values(squads).some(ids => ids.includes(p.id)));
    if (away.length) {
      emitNews(
        save,
        `${away.length} giocatori del ${userClub.shortName} in nazionale`,
        away.slice(0, 6).map(p => `${p.lastName} (${p.nationality})`).join(', '),
        'sport',
      );
    }
  }
}

function minutesLabel(c: IntlCap): string {
  return `${c.minutes}'`;
}

export function userIntlReport(save: Save): {
  nation: string;
  nationName: string;
  called: boolean;
  onDuty: boolean;
  caps: IntlCap[];
  windowLabel?: string;
  nextMonth?: number;
} | null {
  if (!save.football) return null;
  const p = save.controlledAthleteId
    ? allPlayers(save).find(x => x.id === save.controlledAthleteId)
    : undefined;
  const club = save.clubId ? save.football.clubs.find(c => c.id === save.clubId) : undefined;
  const nation = p?.nationality ?? club?.country;
  if (!nation) return null;
  const st = getIntlState(save);
  const month = Number(save.world.date.slice(5, 7));
  const upcoming = WINDOW_MONTHS.find(w => w.month >= month) ?? WINDOW_MONTHS[0];
  const caps = p ? (st.caps[p.id] ?? []) : [];
  return {
    nation,
    nationName: countryName(nation),
    called: !!(p && st.current?.squads[nation]?.includes(p.id)),
    onDuty: !!(p && isOnIntlDuty(save, p.id)),
    caps,
    windowLabel: st.current ? kindLabel(st.current.kind) : upcoming.label,
    nextMonth: st.current ? undefined : upcoming.month,
  };
}
