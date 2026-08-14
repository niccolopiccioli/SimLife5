/**
 * Summer / winter transfer windows — gate bidding outside open periods.
 */
import type { Save } from '@/types';

export type WindowPhase = 'summer' | 'winter' | 'closed';

export interface WindowStatus {
  phase: WindowPhase;
  open: boolean;
  label: string;
  daysHint: string;
}

/** Approximate windows from calendar month (ISO date). */
export function getTransferWindow(save: Save): WindowStatus {
  const month = Number(save.world.date.slice(5, 7));
  const day = Number(save.world.date.slice(8, 10));
  // Summer: Jun 1 – Aug 31
  if (month >= 6 && month <= 8) {
    return {
      phase: 'summer',
      open: true,
      label: 'Sessione estiva aperta',
      daysHint: month === 8 && day > 25 ? 'Chiusura imminente' : 'Mercato estivo in corso',
    };
  }
  // Winter: Jan 1 – Jan 31
  if (month === 1) {
    return {
      phase: 'winter',
      open: true,
      label: 'Sessione invernale aperta',
      daysHint: day > 25 ? 'Chiusura imminente' : 'Mercato di riparazione',
    };
  }
  // Soft open for early career demos: Sep still half-open for free agents only
  if (month === 9 && day <= 7) {
    return {
      phase: 'summer',
      open: true,
      label: 'Coda sessione estiva',
      daysHint: 'Solo affari urgenti',
    };
  }
  return {
    phase: 'closed',
    open: false,
    label: 'Mercato chiuso',
    daysHint: month < 6 ? 'Prossima finestra: giugno' : 'Prossima finestra: gennaio',
  };
}

export function assertWindowOpen(save: Save, opts?: { freeAgent?: boolean }): { ok: boolean; message: string } {
  const w = getTransferWindow(save);
  if (w.open) return { ok: true, message: w.label };
  if (opts?.freeAgent) {
    // free agents can sign anytime with small friction
    return { ok: true, message: 'Fuori sessione: free agent consentito' };
  }
  // Difficulty arcade allows always
  if (save.settings.difficulty === 'Arcade') {
    return { ok: true, message: 'Arcade: mercato sempre aperto' };
  }
  return { ok: false, message: `${w.label}. ${w.daysHint}.` };
}
