/**
 * Calendar load: consecutive weeks, intercontinental hops, rest recovery.
 * Makes tournament selection cost fatigue, form and injury risk.
 */
import type { Save, TennisPlayer, TennisTournament } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';
import { diffDays } from '@/lib/util/date';
import { emitNews } from '@/engine/common/news';
import { rollInjury } from '@/engine/common/injuries';
import { controlledTennisPlayer } from '@/engine/tennis/qualifying';

export type TravelRegion = 'europe' | 'americas' | 'asia' | 'oceania' | 'africa';

export interface TravelLoad {
  hop: boolean;
  restDays: number;
  consecutive: number;
  fromRegion?: TravelRegion;
  toRegion: TravelRegion;
  fatigueDelta: number;
  formDelta: number;
  injuryChance: number;
  label: string;
  hint: string;
}

export interface TravelState {
  lastDate?: string;
  lastRegion?: TravelRegion;
  lastTournamentId?: string;
  consecutiveWeeks: number;
  lastLoad?: TravelLoad;
}

const FLAG = 'tennis_travel_json';

const REGION: Record<string, TravelRegion> = {
  AU: 'oceania', NZ: 'oceania',
  CN: 'asia', JP: 'asia', HK: 'asia', AE: 'asia', QA: 'asia', KZ: 'asia', IN: 'asia', KR: 'asia', SG: 'asia',
  US: 'americas', CA: 'americas', MX: 'americas', BR: 'americas', AR: 'americas', CL: 'americas',
  MA: 'africa', ZA: 'africa', EG: 'africa',
};

export function regionOf(country: string): TravelRegion {
  return REGION[country.toUpperCase()] ?? 'europe';
}

export function regionLabel(r: TravelRegion): string {
  return ({
    europe: 'Europa', americas: 'Americhe', asia: 'Asia', oceania: 'Oceania', africa: 'Africa',
  } as const)[r];
}

export function getTravelState(save: Save): TravelState {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as TravelState;
  } catch { /* ignore */ }
  return { consecutiveWeeks: 0 };
}

export function setTravelState(save: Save, st: TravelState): void {
  save.flags[FLAG] = JSON.stringify(st);
}

export function resetTravel(save: Save): void {
  setTravelState(save, { consecutiveWeeks: 0 });
}

export function previewTravel(save: Save, t: TennisTournament, date: string): TravelLoad {
  const st = getTravelState(save);
  const to = regionOf(t.country);
  const restDays = st.lastDate ? Math.max(0, diffDays(st.lastDate, date)) : 21;
  const hop = !!st.lastRegion && st.lastRegion !== to;
  const consecutive = restDays <= 9 ? (st.consecutiveWeeks || 0) + 1 : 1;
  const me = controlledTennisPlayer(save);
  const recovery = me?.physical.recovery ?? 60;
  let fatigueDelta = 0;
  if (hop) fatigueDelta += 15;
  if (consecutive >= 2) fatigueDelta += 6 + (consecutive - 2) * 4;
  if (t.category === 'grand_slam' || t.bestOf === 5) fatigueDelta += 4;
  if (t.category === 'challenger') fatigueDelta += 2;
  if (restDays >= 12) fatigueDelta -= Math.min(16, Math.round((restDays - 8) * 0.9));
  fatigueDelta -= Math.round((recovery - 55) / 18);
  const formDelta = hop ? -0.35 : restDays >= 18 ? -0.25 : consecutive >= 3 ? -0.2 : 0;
  const injuryChance = clamp(
    (hop ? 0.04 : 0) + Math.max(0, consecutive - 2) * 0.035 + Math.max(0, (me?.fatigue ?? 0) - 55) / 400,
    0,
    0.28,
  );
  let label = 'Settimana normale';
  if (hop && consecutive >= 2) label = 'Back-to-back + volo';
  else if (hop) label = `Volo ${regionLabel(st.lastRegion!)} → ${regionLabel(to)}`;
  else if (consecutive >= 3) label = `${consecutive} settimane di fila`;
  else if (consecutive === 2) label = 'Back-to-back';
  else if (restDays >= 14) label = 'Rientro dal riposo';
  const hint = hop
    ? `Jet lag: fatica ${fatigueDelta >= 0 ? '+' : ''}${fatigueDelta}, rischio infortunio ${(injuryChance * 100).toFixed(0)}%.`
    : consecutive >= 2
      ? `Carico accumulato: fatica ${fatigueDelta >= 0 ? '+' : ''}${fatigueDelta}.`
      : restDays >= 14
        ? 'Recupero lungo: gambe fresche, un po\' di ruggine.'
        : 'Trasferta nella stessa area.';
  return {
    hop, restDays, consecutive, fromRegion: st.lastRegion, toRegion: to,
    fatigueDelta, formDelta, injuryChance, label, hint,
  };
}

export function applyTravel(
  save: Save,
  t: TennisTournament,
  date: string,
  rng: Rng,
): TravelLoad | null {
  const me = controlledTennisPlayer(save);
  if (!me) return null;
  const st = getTravelState(save);
  if (st.lastTournamentId === t.id) return st.lastLoad ?? null;
  const load = previewTravel(save, t, date);
  me.fatigue = clamp(me.fatigue + load.fatigueDelta, 0, 100);
  me.form = clamp(me.form + load.formDelta, -3, 3);
  if (load.injuryChance > 0 && rng.bool(load.injuryChance * save.settings.cfg.injuryFrequency)) {
    const inj = rollInjury(rng, save.settings.cfg, me.fatigue, 'tennis', date, false);
    if (inj) {
      me.injured.push(inj);
      emitNews(save, `Infortunio in trasferta: ${me.lastName}`, inj.type, 'injury');
    }
  }
  if (load.hop || load.consecutive >= 3) {
    emitNews(
      save,
      load.hop ? `${me.lastName}: volo intercontinentale` : `${me.lastName}: ${load.consecutive} settimane di fila`,
      load.hint,
      'sport',
    );
  }
  setTravelState(save, {
    lastDate: date,
    lastRegion: load.toRegion,
    lastTournamentId: t.id,
    consecutiveWeeks: load.consecutive,
    lastLoad: load,
  });
  return load;
}

export function travelReport(save: Save): {
  state: TravelState;
  player?: TennisPlayer;
} {
  return { state: getTravelState(save), player: controlledTennisPlayer(save) };
}
