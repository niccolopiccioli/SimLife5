/**
 * Match-day weather: influences tempo, fatigue and chance conversion.
 */
import type { Save, Weather } from '@/types';
import { Rng } from '@/lib/util/rng';

export interface MatchWeather {
  weather: Weather;
  label: string;
  tempoMod: number;       // multiplier on tempo effect
  fatigueMod: number;     // extra fatigue per half
  shotAccuracy: number;   // 0.85..1.1
  injuryRisk: number;     // multiplier
}

const LABELS: Record<Weather, string> = {
  dry: 'Sereno',
  cloudy: 'Nuvoloso',
  wet: 'Bagnato',
  light_rain: 'Pioggia leggera',
  heavy_rain: 'Temporale',
};

export function rollMatchWeather(rng: Rng, month?: number): MatchWeather {
  const m = month ?? new Date().getMonth() + 1;
  const winter = m <= 2 || m >= 11;
  const table: { w: Weather; p: number }[] = winter
    ? [
      { w: 'cloudy', p: 0.35 }, { w: 'wet', p: 0.2 }, { w: 'light_rain', p: 0.2 },
      { w: 'heavy_rain', p: 0.1 }, { w: 'dry', p: 0.15 },
    ]
    : [
      { w: 'dry', p: 0.45 }, { w: 'cloudy', p: 0.3 }, { w: 'wet', p: 0.1 },
      { w: 'light_rain', p: 0.1 }, { w: 'heavy_rain', p: 0.05 },
    ];
  let r = rng.next();
  let weather: Weather = 'dry';
  for (const t of table) {
    r -= t.p;
    if (r <= 0) { weather = t.w; break; }
  }
  return describeWeather(weather);
}

export function describeWeather(weather: Weather): MatchWeather {
  switch (weather) {
    case 'dry':
      return { weather, label: LABELS.dry, tempoMod: 1.05, fatigueMod: 0.9, shotAccuracy: 1.05, injuryRisk: 0.9 };
    case 'cloudy':
      return { weather, label: LABELS.cloudy, tempoMod: 1, fatigueMod: 1, shotAccuracy: 1, injuryRisk: 1 };
    case 'wet':
      return { weather, label: LABELS.wet, tempoMod: 0.95, fatigueMod: 1.1, shotAccuracy: 0.94, injuryRisk: 1.15 };
    case 'light_rain':
      return { weather, label: LABELS.light_rain, tempoMod: 0.9, fatigueMod: 1.15, shotAccuracy: 0.9, injuryRisk: 1.25 };
    case 'heavy_rain':
      return { weather, label: LABELS.heavy_rain, tempoMod: 0.82, fatigueMod: 1.3, shotAccuracy: 0.82, injuryRisk: 1.4 };
  }
}

const FLAG = 'fixture_weather_json';

export function getFixtureWeather(save: Save, matchId: string): MatchWeather | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw !== 'string') return null;
    const map = JSON.parse(raw) as Record<string, Weather>;
    const w = map[matchId];
    return w ? describeWeather(w) : null;
  } catch { return null; }
}

export function ensureFixtureWeather(save: Save, matchId: string, rng: Rng): MatchWeather {
  const existing = getFixtureWeather(save, matchId);
  if (existing) return existing;
  const month = Number(save.world.date.slice(5, 7));
  const mw = rollMatchWeather(rng, month);
  try {
    const raw = save.flags[FLAG];
    const map = typeof raw === 'string' ? JSON.parse(raw) as Record<string, Weather> : {};
    map[matchId] = mw.weather;
    // prune
    const keys = Object.keys(map);
    if (keys.length > 80) {
      for (const k of keys.slice(0, keys.length - 60)) delete map[k];
    }
    save.flags[FLAG] = JSON.stringify(map);
  } catch { /* ignore */ }
  return mw;
}

export function weatherIcon(w: Weather): string {
  return ({ dry: '☀️', cloudy: '⛅', wet: '💧', light_rain: '🌧', heavy_rain: '⛈' })[w];
}
