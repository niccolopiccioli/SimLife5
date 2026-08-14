/**
 * Press conference system: post-match / weekly media choices affect morale & reputation.
 */
import type { Save, PendingDecision } from '@/types';
import { uid } from '@/lib/util/id';
import { clamp } from '@/lib/util/math';
import { emitNews } from '@/engine/common/news';
import { adjustReputation } from '@/engine/common/reputation';
import { Rng } from '@/lib/util/rng';

export interface PressTopic {
  id: string;
  question: string;
  options: { id: string; label: string; tone: 'confident' | 'humble' | 'fiery' | 'diplomatic'; moraleDelta: number; repDelta: number; boardDelta: number }[];
}

const TOPICS: PressTopic[] = [
  {
    id: 'form',
    question: 'Come giudica la condizione attuale della squadra?',
    options: [
      { id: 'conf', label: 'Siamo al top, puntiamo al massimo', tone: 'confident', moraleDelta: 4, repDelta: 1, boardDelta: 1 },
      { id: 'hum', label: 'C\'è da migliorare, lavoriamo giorno per giorno', tone: 'humble', moraleDelta: 2, repDelta: 0.5, boardDelta: 2 },
      { id: 'fire', label: 'Non bastano gli impegni, voglio di più', tone: 'fiery', moraleDelta: -2, repDelta: 1.5, boardDelta: -1 },
      { id: 'dip', label: 'Valutiamo partita per partita', tone: 'diplomatic', moraleDelta: 1, repDelta: 0, boardDelta: 1 },
    ],
  },
  {
    id: 'rival',
    question: 'Cosa pensa della rivalità con i diretti concorrenti?',
    options: [
      { id: 'conf', label: 'Li rispettiamo ma non li temiamo', tone: 'confident', moraleDelta: 3, repDelta: 1, boardDelta: 0 },
      { id: 'hum', label: 'Sono forti, dobbiamo essere perfetti', tone: 'humble', moraleDelta: 1, repDelta: 0.5, boardDelta: 1 },
      { id: 'fire', label: 'Vogliamo spazzarli via', tone: 'fiery', moraleDelta: 5, repDelta: 2, boardDelta: -2 },
      { id: 'dip', label: 'Il campionato è lungo', tone: 'diplomatic', moraleDelta: 0, repDelta: 0, boardDelta: 1 },
    ],
  },
  {
    id: 'board',
    question: 'Come è il rapporto con la dirigenza?',
    options: [
      { id: 'conf', label: 'Fiducia totale, progetti ambiziosi', tone: 'confident', moraleDelta: 2, repDelta: 1, boardDelta: 4 },
      { id: 'hum', label: 'Dialogo costante e costruttivo', tone: 'humble', moraleDelta: 1, repDelta: 0.5, boardDelta: 3 },
      { id: 'fire', label: 'Servono più investimenti, punto', tone: 'fiery', moraleDelta: 1, repDelta: 0, boardDelta: -5 },
      { id: 'dip', label: 'Lavoriamo insieme per gli obiettivi', tone: 'diplomatic', moraleDelta: 1, repDelta: 0, boardDelta: 2 },
    ],
  },
  {
    id: 'youth',
    question: 'Darà spazio ai giovani?',
    options: [
      { id: 'conf', label: 'I meritevoli giocheranno subito', tone: 'confident', moraleDelta: 2, repDelta: 1, boardDelta: 2 },
      { id: 'hum', label: 'Cresceranno con calma in un ambiente sereno', tone: 'humble', moraleDelta: 1, repDelta: 0.5, boardDelta: 1 },
      { id: 'fire', label: 'Niente regali: o sei pronto o resti fuori', tone: 'fiery', moraleDelta: -1, repDelta: 1, boardDelta: 0 },
      { id: 'dip', label: 'Valuteremo le occasioni giuste', tone: 'diplomatic', moraleDelta: 0, repDelta: 0, boardDelta: 1 },
    ],
  },
  {
    id: 'crisis',
    question: 'Dopo gli ultimi risultati, è preoccupato?',
    options: [
      { id: 'conf', label: 'Zero panico, invertiremo la rotta', tone: 'confident', moraleDelta: 5, repDelta: 1.5, boardDelta: 1 },
      { id: 'hum', label: 'Assumo le mie responsabilità', tone: 'humble', moraleDelta: 2, repDelta: 1, boardDelta: 3 },
      { id: 'fire', label: 'Chi non ci crede può andarsene', tone: 'fiery', moraleDelta: 3, repDelta: 2, boardDelta: -3 },
      { id: 'dip', label: 'Analizziamo e correggiamo', tone: 'diplomatic', moraleDelta: 1, repDelta: 0.5, boardDelta: 2 },
    ],
  },
];

const F1_TOPICS: PressTopic[] = [
  {
    id: 'car',
    question: 'La monoposto è competitiva questo weekend?',
    options: [
      { id: 'conf', label: 'Possiamo lottare per il podio', tone: 'confident', moraleDelta: 3, repDelta: 1, boardDelta: 1 },
      { id: 'hum', label: 'Puntiamo a massimizzare i punti', tone: 'humble', moraleDelta: 2, repDelta: 0.5, boardDelta: 2 },
      { id: 'fire', label: 'Voglio la vittoria, basta scuse', tone: 'fiery', moraleDelta: 4, repDelta: 2, boardDelta: -1 },
      { id: 'dip', label: 'Vedremo dopo le prove libere', tone: 'diplomatic', moraleDelta: 0, repDelta: 0, boardDelta: 0 },
    ],
  },
  {
    id: 'rival_f1',
    question: 'Il duello con i rivali in classifica?',
    options: [
      { id: 'conf', label: 'Sono pronto allo scontro', tone: 'confident', moraleDelta: 3, repDelta: 1.5, boardDelta: 0 },
      { id: 'hum', label: 'Rispetto, ma resto concentrato su di me', tone: 'humble', moraleDelta: 2, repDelta: 1, boardDelta: 1 },
      { id: 'fire', label: 'Li batteremo in pista, punto', tone: 'fiery', moraleDelta: 4, repDelta: 2, boardDelta: -1 },
      { id: 'dip', label: 'Il campionato è una maratona', tone: 'diplomatic', moraleDelta: 1, repDelta: 0, boardDelta: 1 },
    ],
  },
];

const TENNIS_TOPICS: PressTopic[] = [
  {
    id: 'draw',
    question: 'Com\'è il tabellone di questo torneo?',
    options: [
      { id: 'conf', label: 'Posso battere chiunque', tone: 'confident', moraleDelta: 4, repDelta: 1, boardDelta: 0 },
      { id: 'hum', label: 'Un match alla volta', tone: 'humble', moraleDelta: 2, repDelta: 0.5, boardDelta: 0 },
      { id: 'fire', label: 'Voglio il titolo, non accetto meno', tone: 'fiery', moraleDelta: 3, repDelta: 1.5, boardDelta: 0 },
      { id: 'dip', label: 'Mi alleno e vedo cosa succede', tone: 'diplomatic', moraleDelta: 1, repDelta: 0, boardDelta: 0 },
    ],
  },
];

export function pickPressTopic(save: Save, rng: Rng): PressTopic {
  const pool = save.sport === 'f1' ? F1_TOPICS : save.sport === 'tennis' ? TENNIS_TOPICS : TOPICS;
  // Bias crisis topic on poor form
  if (save.sport === 'football' && Number(save.flags.boardConfidence ?? 60) < 40 && rng.bool(0.5)) {
    return TOPICS.find(t => t.id === 'crisis') ?? rng.pick(pool);
  }
  return rng.pick(pool);
}

/** Queue a press conference decision (non-blocking optional — stored as board kind). */
export function queuePressConference(save: Save, rng: Rng): void {
  if (save.decisions.some(d => (d.payload as any)?.kind === 'press')) return;
  // Don't spam: at most every ~14 days
  const last = Number(save.flags._lastPressDay ?? -99);
  if (save.world.dayIndex - last < 12) return;

  const topic = pickPressTopic(save, rng);
  const decision: PendingDecision = {
    id: uid('dec'),
    kind: 'board',
    title: 'Conferenza stampa',
    body: topic.question,
    options: topic.options.map(o => ({ id: o.id, label: o.label, hint: toneHint(o.tone) })),
    payload: { kind: 'press', topicId: topic.id, options: topic.options },
  };
  // Store as notification first — press is optional via dedicated UI OR decision if crisis
  const conf = Number(save.flags.boardConfidence ?? 65);
  if (conf < 40 || rng.bool(0.35)) {
    save.decisions.push(decision);
  } else {
    save.flags._pendingPress = JSON.stringify({
      topicId: topic.id,
      question: topic.question,
      options: topic.options,
    });
    save.notifications.unshift({
      id: uid('n'), date: save.world.date, category: 'info',
      title: 'Conferenza stampa disponibile',
      body: topic.question,
      read: false, actionLabel: 'Rispondi',
    });
  }
  save.flags._lastPressDay = save.world.dayIndex;
}

function toneHint(t: string): string {
  return t === 'confident' ? 'Morale+' : t === 'fiery' ? 'Media+' : t === 'humble' ? 'Board+' : 'Equilibrio';
}

export function getPendingPress(save: Save): { topicId: string; question: string; options: PressTopic['options'] } | null {
  try {
    const raw = save.flags._pendingPress;
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

export function answerPress(
  save: Save,
  optionId: string,
  options: PressTopic['options'],
): void {
  const opt = options.find(o => o.id === optionId);
  if (!opt) return;
  applyPressEffect(save, opt);
  delete save.flags._pendingPress;
}

export function applyPressEffect(
  save: Save,
  opt: { tone: string; moraleDelta: number; repDelta: number; boardDelta: number; label: string },
): void {
  if (save.sport === 'football' && save.football && save.clubId) {
    const club = save.football.clubs.find(c => c.id === save.clubId);
    if (club) {
      for (const p of club.players) {
        p.morale = clamp(p.morale + opt.moraleDelta, 0, 100);
      }
    }
    if (save.controlledManager) {
      save.controlledManager.reputation = adjustReputation(save.controlledManager.reputation, opt.repDelta);
    }
    save.flags.boardConfidence = clamp(Number(save.flags.boardConfidence ?? 60) + opt.boardDelta, 0, 100);
  }
  if (save.sport === 'f1' && save.f1) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId)
      ?? save.f1.teams.find(t => t.id === save.teamId)?.drivers[0];
    if (d) {
      d.morale = clamp(d.morale + opt.moraleDelta, 0, 100);
      d.reputation = adjustReputation(d.reputation, opt.repDelta);
      d.confidence = clamp(d.confidence + opt.moraleDelta, 0, 100);
    }
  }
  if (save.sport === 'tennis' && save.tennis) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId || x.id === save.coachCareerId);
    if (p) {
      p.morale = clamp(p.morale + opt.moraleDelta, 0, 100);
      p.confidence = clamp(p.confidence + opt.moraleDelta * 1.2, 0, 100);
      p.reputation = adjustReputation(p.reputation, opt.repDelta);
    }
  }
  emitNews(save, `Conferenza stampa: «${opt.label}»`,
    `Tono ${opt.tone} · morale ${opt.moraleDelta >= 0 ? '+' : ''}${opt.moraleDelta}`, 'general');
}

/** Resolve press decision from the decision modal. */
export function resolvePressDecision(save: Save, decisionId: string, optionId: string): boolean {
  const dec = save.decisions.find(d => d.id === decisionId);
  if (!dec || (dec.payload as any)?.kind !== 'press') return false;
  const options = (dec.payload as any).options as PressTopic['options'];
  const opt = options?.find(o => o.id === optionId);
  if (!opt) return false;
  applyPressEffect(save, opt);
  save.decisions = save.decisions.filter(d => d.id !== decisionId);
  return true;
}
