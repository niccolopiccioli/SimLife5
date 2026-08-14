import { clamp } from '@/lib/util/math';
import { REP } from '@/config/constants';

/** Apply a clamped delta to a reputation score. */
export function adjustReputation(current: number, delta: number): number {
  return clamp(Math.round(current + delta), 1, 100);
}

export const ReputationEvents = REP;