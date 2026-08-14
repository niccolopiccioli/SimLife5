/**
 * Fan sentiment & boardroom pressure — drives matchday income and sacking risk.
 */
import type { Save } from '@/types';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { uid } from '@/lib/util/id';

export interface FanState {
  sentiment: number;      // 0..100
  attendanceRate: number; // 0.4..1.05 of capacity
  chants: string;
  boardMood: number;      // 0..100 mirrors/extends boardConfidence
  streakNote: string;
}

const FLAG = 'fan_state_json';

export function getFanState(save: Save): FanState {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  const conf = Number(save.flags.boardConfidence ?? 65);
  return {
    sentiment: conf,
    attendanceRate: 0.78,
    chants: 'In attesa del primo coro…',
    boardMood: conf,
    streakNote: 'Stagione in corso',
  };
}

function saveFans(save: Save, f: FanState): void {
  save.flags[FLAG] = JSON.stringify(f);
  save.flags.boardConfidence = f.boardMood;
}

export function tickFansAfterMatch(
  save: Save,
  result: 'W' | 'D' | 'L',
  isDerby: boolean,
  goalsFor: number,
  goalsAgainst: number,
): FanState {
  const f = getFanState(save);
  let d = result === 'W' ? 4 : result === 'D' ? 0.5 : -5;
  if (isDerby) d *= 1.6;
  if (result === 'W' && goalsFor - goalsAgainst >= 3) d += 2;
  if (result === 'L' && goalsAgainst - goalsFor >= 3) d -= 2;
  f.sentiment = clamp(f.sentiment + d, 0, 100);
  f.boardMood = clamp(f.boardMood + d * 0.85, 0, 100);
  f.attendanceRate = clamp(0.45 + f.sentiment / 140, 0.4, 1.05);
  f.chants = f.sentiment >= 75
    ? 'Lo stadio canta il tuo nome'
    : f.sentiment >= 50
      ? 'Tifo paziente ma presente'
      : f.sentiment >= 30
        ? 'Fischi sparsi, pressione alta'
        : 'Contestazione aperta';
  f.streakNote = result === 'W' ? 'Vibes positive dopo la vittoria' : result === 'L' ? 'Malumore post-ko' : 'Pareggio che non scalda';
  saveFans(save, f);

  if (f.boardMood < 25 && save.mode === 'football_manager' && !save.decisions.some(d => d.kind === 'sacking')) {
    save.decisions.push({
      id: uid('dec'),
      kind: 'sacking',
      title: 'Crisi di fiducia della dirigenza',
      body: `La fiducia è al ${Math.round(f.boardMood)}%. La società valuta il tuo futuro.`,
      options: [
        { id: 'fight', label: 'Chiedi tempo', hint: 'Prometti risultati' },
        { id: 'resign', label: 'Dimissioni', hint: 'Chiudi la carriera qui' },
      ],
      payload: { kind: 'board_crisis' },
    });
    emitNews(save, 'Allarme panchina', `Fiducia dirigenza al ${Math.round(f.boardMood)}%.`, 'important');
  }
  return f;
}

export function applyFanMatchdayBonus(save: Save): number {
  if (save.sport !== 'football' || !save.clubId || !save.football) return 0;
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) return 0;
  const f = getFanState(save);
  const base = Math.round(club.stadiumCapacity * 18 * (club.reputation / 70));
  return Math.round(base * f.attendanceRate);
}

export function fanMoodLabel(s: number): string {
  if (s >= 80) return 'Euforia';
  if (s >= 65) return 'Soddisfatti';
  if (s >= 50) return 'Neutri';
  if (s >= 35) return 'Irrequieti';
  if (s >= 20) return 'Arrabbiati';
  return 'Rivolta';
}
