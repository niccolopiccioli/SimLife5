/**
 * Weekend car setup: downforce + balance vs circuit ideal.
 * Wrong package costs tenths; wet weather rewards high downforce.
 */
import type { F1Circuit, Save, Weather } from '@/types';
import { Rng } from '@/lib/util/rng';
import { clamp } from '@/lib/util/math';

export type F1Downforce = 'low' | 'medium' | 'high';
export type F1Balance = 'oversteer' | 'neutral' | 'understeer';

export interface F1CarSetup {
  downforce: F1Downforce;
  balance: F1Balance;
}

const SETUP_FLAG = 'f1_setup_json';

export function idealSetup(circuit: F1Circuit): F1CarSetup {
  if (circuit.type === 'street') return { downforce: 'high', balance: 'understeer' };
  if (circuit.overtaking >= 70 && circuit.lengthKm >= 5.2) return { downforce: 'low', balance: 'neutral' };
  if (circuit.tyreStress >= 75) return { downforce: 'medium', balance: 'understeer' };
  if (circuit.overtaking < 40) return { downforce: 'high', balance: 'neutral' };
  return { downforce: 'medium', balance: 'neutral' };
}

export function downforceLabel(d: F1Downforce): string {
  return ({ low: 'Basso', medium: 'Medio', high: 'Alto' } as const)[d];
}

export function balanceLabel(b: F1Balance): string {
  return ({ oversteer: 'Sovrasterzo', neutral: 'Neutro', understeer: 'Sottosterzo' } as const)[b];
}

function dfRank(d: F1Downforce): number {
  return d === 'low' ? 0 : d === 'medium' ? 1 : 2;
}

/** Seconds added to a lap (negative = faster). */
export function setupDeltaSeconds(setup: F1CarSetup, circuit: F1Circuit, weather?: Weather): number {
  const ideal = idealSetup(circuit);
  const dfMiss = Math.abs(dfRank(setup.downforce) - dfRank(ideal.downforce));
  let t = dfMiss * 0.13;
  if (setup.balance !== ideal.balance) {
    t += (setup.balance === 'oversteer' && ideal.balance === 'understeer')
      || (setup.balance === 'understeer' && ideal.balance === 'oversteer')
      ? 0.11
      : 0.06;
  }
  const wet = weather === 'wet' || weather === 'heavy_rain' || weather === 'light_rain';
  if (wet) {
    if (setup.downforce === 'high') t -= 0.09;
    if (setup.downforce === 'low') t += 0.14;
  }
  return clamp(t, -0.06, 0.48);
}

export function getPersistedSetup(save: Save): F1CarSetup | null {
  try {
    const raw = save.flags[SETUP_FLAG];
    if (typeof raw === 'string') return JSON.parse(raw) as F1CarSetup;
  } catch { /* ignore */ }
  return null;
}

export function persistSetup(save: Save, setup: F1CarSetup): void {
  save.flags[SETUP_FLAG] = JSON.stringify(setup);
}

export function defaultSetup(): F1CarSetup {
  return { downforce: 'medium', balance: 'neutral' };
}

export function aiSetup(circuit: F1Circuit, rng: Rng, aiSkill: number): F1CarSetup {
  const ideal = idealSetup(circuit);
  if (rng.bool(0.45 + aiSkill * 0.45)) return ideal;
  const dfs: F1Downforce[] = ['low', 'medium', 'high'];
  const bals: F1Balance[] = ['oversteer', 'neutral', 'understeer'];
  return {
    downforce: rng.bool(0.55) ? ideal.downforce : rng.pick(dfs),
    balance: rng.bool(0.6) ? ideal.balance : rng.pick(bals),
  };
}

export function userTeamId(save: Save): string | undefined {
  if (save.teamId) return save.teamId;
  if (save.controlledAthleteId && save.f1) {
    return save.f1.teams.find(t => t.drivers.some(d => d.id === save.controlledAthleteId))?.id;
  }
  return undefined;
}
