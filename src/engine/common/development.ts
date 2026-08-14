/**
 * Age / career-phase development curves for all sports.
 * Applied at season end and (lightly) during training.
 */
import type { CareerPhase, FootPlayer, F1Driver, TennisPlayer } from '@/types';
import { clamp } from '@/lib/util/math';
import type { Rng } from '@/lib/util/rng';

export function ageFromBirth(birthDate: string, today: string): number {
  const b = new Date(birthDate + 'T00:00:00Z');
  const t = new Date(today + 'T00:00:00Z');
  let age = t.getUTCFullYear() - b.getUTCFullYear();
  const m = t.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}

export function careerPhase(age: number, sport: 'football' | 'f1' | 'tennis'): CareerPhase {
  if (sport === 'football') {
    if (age < 18) return 'youth';
    if (age < 23) return 'rising';
    if (age < 29) return 'prime';
    if (age < 33) return 'late';
    return 'veteran';
  }
  if (sport === 'f1') {
    if (age < 20) return 'youth';
    if (age < 25) return 'rising';
    if (age < 32) return 'prime';
    if (age < 37) return 'late';
    return 'veteran';
  }
  if (age < 19) return 'youth';
  if (age < 24) return 'rising';
  if (age < 30) return 'prime';
  if (age < 34) return 'late';
  return 'veteran';
}

/** Expected overall delta per season by phase (base, before youthGrowth/rng). */
function phaseDelta(phase: CareerPhase): number {
  switch (phase) {
    case 'youth': return 2.4;
    case 'rising': return 1.6;
    case 'prime': return 0.3;
    case 'late': return -0.8;
    case 'veteran': return -1.8;
  }
}

export function developFootballPlayer(
  p: FootPlayer,
  age: number,
  youthGrowth: number,
  rng: Rng,
): void {
  const phase = careerPhase(age, 'football');
  let delta = phaseDelta(phase) * (phase === 'youth' || phase === 'rising' ? youthGrowth : 1);
  if (p.potential > p.overall && (phase === 'youth' || phase === 'rising' || phase === 'prime')) {
    delta += rng.float(0.2, 1.1) * youthGrowth;
  }
  if (p.form > 1) delta += 0.3;
  if (p.form < -1) delta -= 0.3;
  if (p.seasonStats.appearances > 25 && p.seasonStats.avgRating >= 7.2) delta += 0.4;
  if (p.seasonStats.appearances < 5 && age > 24) delta -= 0.5;

  const next = clamp(Math.round(p.overall + delta + rng.normal(0, 0.4)), 30, Math.max(p.potential, p.overall));
  const gain = next - p.overall;
  p.overall = next;
  if (gain > 0) {
    const keys = Object.keys(p.skills) as (keyof typeof p.skills)[];
    for (const k of keys) {
      p.skills[k] = clamp(p.skills[k] + (rng.bool(0.55) ? 1 : 0) * Math.sign(gain), 1, 99);
    }
  } else if (gain < 0) {
    // Physical decline first for veterans
    p.skills.pace = clamp(p.skills.pace + gain, 1, 99);
    p.skills.physical = clamp(p.skills.physical + Math.ceil(gain / 2), 1, 99);
  }
  p.value = Math.round(p.value * (1 + gain * 0.04));
  p.history.push({ season: 0, overall: p.overall, apps: p.seasonStats.appearances, goals: p.seasonStats.goals });
}

export function developF1Driver(d: F1Driver, age: number, youthGrowth: number, rng: Rng): void {
  const phase = careerPhase(age, 'f1');
  let delta = phaseDelta(phase) * (phase === 'youth' || phase === 'rising' ? youthGrowth : 1);
  if (d.seasonStats.wins > 0) delta += 0.6;
  if (d.seasonStats.podiums >= 5) delta += 0.4;
  if (d.seasonStats.dnfs > 6) delta -= 0.5;
  const skillKeys = Object.keys(d.skills) as (keyof typeof d.skills)[];
  for (const k of skillKeys) {
    const noise = rng.normal(0, 0.6);
    d.skills[k] = clamp(Math.round(d.skills[k] + delta * 0.35 + noise), 40, 99);
  }
  d.reputation = clamp(d.reputation + (d.seasonStats.wins * 1.5) + (d.seasonStats.podiums * 0.3) - d.seasonStats.dnfs * 0.2, 20, 99);
}

export function developTennisPlayer(p: TennisPlayer, age: number, youthGrowth: number, rng: Rng): void {
  const phase = careerPhase(age, 'tennis');
  let delta = phaseDelta(phase) * (phase === 'youth' || phase === 'rising' ? youthGrowth : 1);
  if (p.seasonStats.titles > 0) delta += 0.5 * p.seasonStats.titles;
  if (p.seasonStats.slams > 0) delta += 1.2 * p.seasonStats.slams;
  if (p.seasonStats.wins > p.seasonStats.losses) delta += 0.3;

  const apply = (obj: Record<string, number>, scale: number) => {
    for (const k of Object.keys(obj)) {
      obj[k] = clamp(Math.round(obj[k] + delta * scale + rng.normal(0, 0.5)), 25, 99);
    }
  };
  apply(p.technical as unknown as Record<string, number>, 0.4);
  apply(p.physical as unknown as Record<string, number>, phase === 'veteran' || phase === 'late' ? 0.7 : 0.35);
  apply(p.mental as unknown as Record<string, number>, 0.35);
  apply(p.surface as unknown as Record<string, number>, 0.25);

  const techAvg = Object.values(p.technical).reduce((a, b) => a + b, 0) / 9;
  const physAvg = Object.values(p.physical).reduce((a, b) => a + b, 0) / 5;
  const mentAvg = Object.values(p.mental).reduce((a, b) => a + b, 0) / 6;
  p.overall = clamp(Math.round(techAvg * 0.45 + physAvg * 0.3 + mentAvg * 0.25), 30, 99);
  if (p.overall > p.potential) p.potential = p.overall;
}
