import { DIFFICULTY_PRESETS } from './constants';
import type { DifficultyConfig, DifficultyPreset } from '@/types';

export function defaultPreset(preset: DifficultyPreset = 'Normale'): DifficultyConfig {
  return { ...DIFFICULTY_PRESETS[preset] };
}

export { DIFFICULTY_PRESETS };