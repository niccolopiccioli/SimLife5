import type { F1Driver, F1QualiResult, F1Circuit, DifficultyConfig, Weather } from '@/types';
import { Rng } from '@/lib/util/rng';
import { round } from '@/lib/util/math';
import { circuitPace } from '@/engine/f1/pace';

/**
 * Estimate one qualifying lap (seconds). Bonds the car performance with the
 * driver's qualifying skill and pure-speed values, scaled by circuit profile.
 *
 * Time model: basePace = baseLap(L) + (100 - skillGap)/constant
 *
 * The result is a positive lap time; lower is better.
 */
export function estimateQualiLap(driver: F1Driver, circuit: F1Circuit, weather: Weather, rng: Rng): number {
  const car = driver.carSpec!;
  const carPoints = car.aero * (circuit.overtaking > 60 ? 0.18 : 0.28) + car.engine * 0.22 + car.chassis * 0.22 + car.suspension * 0.14 + car.tyre * 0.14;
  const driverPoints = driver.skills.qualifying * 0.45 + driver.skills.pureSpeed * 0.35 + driver.skills.concentration * 0.2;

  // wet weather: weighted by car/tyre inter and driver skill (lesser impact)
  const wetFactor = weather === 'wet' ? 1.08 : weather === 'heavy_rain' ? 1.18 : weather === 'light_rain' ? 1.035 : 1.0;
  const pace = circuitPace(circuit);
  const talentGap = 100 - ((carPoints + driverPoints) / 2);
  const baseLap = pace.quali + (48 - carPoints / 5) * 0.028 + talentGap * 0.038;
  const jitter = rng.normal(0, 0.18);
  const fatPenalty = driver.fatigue / 80;
  return round((baseLap + fatPenalty + jitter) * wetFactor, 3);
}

export function rollWeather(rng: Rng, circuit: F1Circuit): Weather {
  // Slight per-region bias: tropical circuits wetter
  const wet = ['SG', 'MY', 'BR', 'MX'].includes(circuit.country);
  const p = wet ? 0.25 : 0.12;
  const r = rng.next();
  if (r < p * 0.45) return 'heavy_rain';
  if (r < p) return 'light_rain';
  if (r < p + 0.18) return 'wet';
  if (r < p + 0.55) return 'cloudy';
  return 'dry';
}

export function qualiSessionSizes(n: number): { q1Out: number; q2Out: number; q3: number } {
  if (n <= 10) return { q1Out: 0, q2Out: 0, q3: n };
  if (n <= 15) return { q1Out: n - 10, q2Out: 0, q3: 10 };
  return { q1Out: n - 15, q2Out: 5, q3: 10 };
}

/**
 * Real knockout qualifying: Q1 (all) → drop slowest, Q2 → drop slowest, Q3 sets pole.
 * Eliminated drivers keep only the sessions they ran (later times stay 0).
 */
export function simulateQualifying(
  drivers: F1Driver[],
  circuit: F1Circuit,
  weather: Weather,
  rng: Rng,
  _cfg: DifficultyConfig,
): F1QualiResult[] {
  const field = drivers.filter(d => d.injured.length === 0 && d.carSpec);
  const { q1Out, q2Out, q3 } = qualiSessionSizes(field.length);
  const byId = new Map<string, F1QualiResult>();

  const timeFor = (d: F1Driver) => estimateQualiLap(d, circuit, weather, rng);

  const q1Order = field
    .map(d => {
      const q1 = timeFor(d);
      byId.set(d.id, { driverId: d.id, q1, q2: 0, q3: 0, gridPos: 0, bestLap: q1 });
      return d;
    })
    .sort((a, b) => byId.get(a.id)!.q1 - byId.get(b.id)!.q1);

  const q1Eliminated = q1Order.slice(q1Order.length - q1Out);
  q1Eliminated.forEach((d, i) => {
    const row = byId.get(d.id)!;
    row.gridPos = field.length - q1Out + 1 + i;
  });

  const q2Field = q1Order.slice(0, q1Order.length - q1Out);
  const q2Order = q2Field
    .map(d => {
      const q2 = timeFor(d);
      const row = byId.get(d.id)!;
      row.q2 = q2;
      row.bestLap = Math.min(row.bestLap, q2);
      return d;
    })
    .sort((a, b) => byId.get(a.id)!.q2 - byId.get(b.id)!.q2);

  const q2Eliminated = q2Order.slice(q2Order.length - q2Out);
  q2Eliminated.forEach((d, i) => {
    const row = byId.get(d.id)!;
    row.gridPos = 11 + i;
  });

  const q3Field = q2Order.slice(0, q3);
  const q3Order = q3Field
    .map(d => {
      const q3t = timeFor(d);
      const row = byId.get(d.id)!;
      row.q3 = q3t;
      row.bestLap = Math.min(row.bestLap, q3t);
      return d;
    })
    .sort((a, b) => byId.get(a.id)!.q3 - byId.get(b.id)!.q3);

  q3Order.forEach((d, i) => {
    byId.get(d.id)!.gridPos = i + 1;
  });

  return [...byId.values()].sort((a, b) => a.gridPos - b.gridPos);
}