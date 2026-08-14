import type { DifficultyPreset } from '@/types';

/**
 * Global configuration constants. Tune gameplay centrally instead of spreading
 * magic numbers across engines. Persisted as default for new careers; careers
 * snapshot their own copy so changing presets later doesn't alter them.
 */

export const STORAGE_KEYS = {
  settings: 'scs.settings.v1',
  saves: 'scs.saves.index.v1',
  savePrefix: 'scs.save.',
  f1StartLine: 'scs.f1.startline.v1',
  f1TrackDir: 'scs.f1.trackdir.v1',
} as const;

export const VERSION = '0.8.19';

export const SPORTS = ['football', 'f1', 'tennis'] as const;

export const DAYS_PER_SEASON_FOOTBALL = 300;
export const DAYS_PER_SEASON_F1 = 240;
export const DAYS_PER_SEASON_TENNIS = 320;

export interface DifficultyConfig {
  randomness: number;       // 0..1 weight of stochastic noise in sim
  aiSkill: number;          // 0..1 how well AI manages other entities
  simSpeed: number;         // ms per simulated event when animating
  injuryFrequency: number;  // multiplier on base injury chance
  financialRealism: number; // 0..1 limits runaway budgets
  youthGrowth: number;      // multiplier on youth development
  transferFrequency: number;// multiplier on transfer activity
}

export const DIFFICULTY_PRESETS: Record<DifficultyPreset, DifficultyConfig> = {
  Arcade: { randomness: 0.45, aiSkill: 0.4, simSpeed: 80, injuryFrequency: 0.6, financialRealism: 0.3, youthGrowth: 1.6, transferFrequency: 1.8 },
  Normale: { randomness: 0.28, aiSkill: 0.65, simSpeed: 120, injuryFrequency: 1.0, financialRealism: 0.65, youthGrowth: 1.0, transferFrequency: 1.0 },
  Realistico: { randomness: 0.18, aiSkill: 0.8, simSpeed: 160, injuryFrequency: 1.15, financialRealism: 0.85, youthGrowth: 0.85, transferFrequency: 0.8 },
  Hardcore: { randomness: 0.12, aiSkill: 0.95, simSpeed: 200, injuryFrequency: 1.35, financialRealism: 1.0, youthGrowth: 0.7, transferFrequency: 0.6 },
};

/** Base annual probabilities used by the injury / event engines. */
export const BASE_INJURY_CHANCE = 0.012;   // per player per match
export const BASE_TRAINING_INJURY = 0.003; // per player per training session
export const MAX_OVERALL = 99;
export const MIN_OVERALL = 30;
export const STARTING_REPUTATION = 40;

/** Reputation deltas used across engines. Keep here for central tuning. */
export const REP = {
  win: 2.4, draw: 0.6, loss: -1.8, bigWin: 4, bigLoss: -4,
  titleWon: 8, podium: 3, dnf: -1.5, pole: 1.5, fastLap: 0.5,
  signing: 1, transfer: 0.4, sacking: -12, retirement: 0, youthPromoted: 1.5,
};