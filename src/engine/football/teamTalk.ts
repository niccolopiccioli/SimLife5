/**
 * Pre-match team talk — tones shift morale, aggression and temporary form.
 */
import type { Save, FootClub } from '@/types';
import { clamp } from '@/lib/util/math';

export type TalkTone = 'calm' | 'motivational' | 'aggressive' | 'tactical' | 'fear';

export interface TeamTalkResult {
  tone: TalkTone;
  message: string;
  moraleDelta: number;
  formDelta: number;
  aggressionDelta: number;
}

const FLAG = 'last_team_talk';

export function getLastTeamTalk(save: Save): TeamTalkResult | null {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

const COPY: Record<TalkTone, string[]> = {
  calm: [
    'Rimanete lucidi. Giochiamo il nostro calcio, senza ansia.',
    'Controllo e pazienza: la partita è una maratona, non uno sprint.',
  ],
  motivational: [
    'Questo è il vostro momento. Credeteci fino all\'ultimo respiro!',
    'Lo stadio è con noi: uscite e scrivete la storia stasera.',
  ],
  aggressive: [
    'Voglio aggressività su ogni pallone. Nessun regalo.',
    'Pressing alto, duelli vinti, carattere. Andate a prenderla!',
  ],
  tactical: [
    'Rispettate le distanze e le coperture. Disciplina tattica prima di tutto.',
    'Chiudiamo le linee di passaggio e colpiamo in ripartenza.',
  ],
  fear: [
    'Un passo falso e la classifica ci punisce. Concentratevi.',
    'Niente errori da dilettanti: la dirigenza guarda.',
  ],
};

export function deliverTeamTalk(save: Save, tone: TalkTone): TeamTalkResult {
  if (!save.football || !save.clubId) {
    return { tone, message: 'N/A', moraleDelta: 0, formDelta: 0, aggressionDelta: 0 };
  }
  const club = save.football.clubs.find(c => c.id === save.clubId);
  if (!club) {
    return { tone, message: 'N/A', moraleDelta: 0, formDelta: 0, aggressionDelta: 0 };
  }

  let moraleDelta = 0;
  let formDelta = 0;
  let aggressionDelta = 0;

  switch (tone) {
    case 'calm':
      moraleDelta = 2; formDelta = 0.1; aggressionDelta = -8;
      break;
    case 'motivational':
      moraleDelta = 6; formDelta = 0.35; aggressionDelta = 5;
      break;
    case 'aggressive':
      moraleDelta = 3; formDelta = 0.2; aggressionDelta = 18;
      break;
    case 'tactical':
      moraleDelta = 1; formDelta = 0.15; aggressionDelta = -4;
      club.tactics.pressing = clamp(club.tactics.pressing + 4, 0, 100);
      break;
    case 'fear':
      moraleDelta = -2; formDelta = -0.05; aggressionDelta = 8;
      break;
  }

  applyToSquad(club, moraleDelta, formDelta);
  club.tactics.aggression = clamp(club.tactics.aggression + aggressionDelta, 0, 100);

  const lines = COPY[tone];
  const message = lines[Math.floor(Math.random() * lines.length)];
  const result: TeamTalkResult = { tone, message, moraleDelta, formDelta, aggressionDelta };
  save.flags[FLAG] = JSON.stringify(result);
  save.flags.team_talk_match = save.flags.live_match_json ? 1 : 1;
  return result;
}

function applyToSquad(club: FootClub, moraleDelta: number, formDelta: number): void {
  const ids = new Set([...club.tactics.starting11, ...club.tactics.bench].filter(Boolean));
  for (const p of club.players) {
    if (!ids.has(p.id) && ids.size > 0) continue;
    p.morale = clamp(p.morale + moraleDelta, 0, 100);
    p.form = clamp(p.form + formDelta, -3, 3);
  }
}

export function talkToneLabel(t: TalkTone): string {
  return ({
    calm: 'Calmo',
    motivational: 'Motivazionale',
    aggressive: 'Aggressivo',
    tactical: 'Tattico',
    fear: 'Pressing mentale',
  })[t];
}
