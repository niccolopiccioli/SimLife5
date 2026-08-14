/**
 * Career journal — auto diary entries from big moments.
 */
import type { Save } from '@/types';
import { uid } from '@/lib/util/id';
import { dateLabel } from '@/lib/util/date';

export interface JournalEntry {
  id: string;
  date: string;
  season: number;
  mood: 'high' | 'neutral' | 'low' | 'epic';
  title: string;
  body: string;
  tags: string[];
}

const FLAG = 'journal_json';

export function getJournal(save: Save): JournalEntry[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setJournal(save: Save, list: JournalEntry[]): void {
  save.flags[FLAG] = JSON.stringify(list.slice(0, 100));
}

export function addJournalEntry(
  save: Save,
  entry: Omit<JournalEntry, 'id' | 'date' | 'season'> & { date?: string; season?: number },
): void {
  const list = getJournal(save);
  // de-dupe similar titles same day
  if (list[0] && list[0].date === (entry.date ?? save.world.date) && list[0].title === entry.title) return;
  list.unshift({
    id: uid('jrn'),
    date: entry.date ?? save.world.date,
    season: entry.season ?? save.world.season,
    mood: entry.mood,
    title: entry.title,
    body: entry.body,
    tags: entry.tags,
  });
  setJournal(save, list);
}

export function journalFromMatch(
  save: Save,
  result: 'W' | 'D' | 'L',
  score: string,
  opponent: string,
  isDerby?: boolean,
): void {
  if (result === 'W' && isDerby) {
    addJournalEntry(save, {
      mood: 'epic',
      title: `Derby vinto ${score}`,
      body: `Serata da ricordare contro ${opponent}. Lo spogliatoio esplode di gioia.`,
      tags: ['derby', 'vittoria'],
    });
  } else if (result === 'W') {
    addJournalEntry(save, {
      mood: 'high',
      title: `Successo ${score} vs ${opponent}`,
      body: 'Punti in classifica e morale che sale.',
      tags: ['vittoria'],
    });
  } else if (result === 'L' && isDerby) {
    addJournalEntry(save, {
      mood: 'low',
      title: `Derby amaro ${score}`,
      body: `La città non perdona. Serve reazione immediata.`,
      tags: ['derby', 'sconfitta'],
    });
  } else if (result === 'L') {
    addJournalEntry(save, {
      mood: 'low',
      title: `Ko ${score} contro ${opponent}`,
      body: 'Analisi video e testa alta: si riparte.',
      tags: ['sconfitta'],
    });
  } else {
    addJournalEntry(save, {
      mood: 'neutral',
      title: `Pareggio ${score} con ${opponent}`,
      body: 'Un punto che può pesare a fine stagione.',
      tags: ['pareggio'],
    });
  }
}

export function journalSeasonStart(save: Save): void {
  addJournalEntry(save, {
    mood: 'neutral',
    title: `Inizia la stagione ${save.world.season}`,
    body: `Data ${dateLabel(save.world.date)}. Obiettivi fissati, rosa da forgiare.`,
    tags: ['stagione'],
  });
}

export function moodIcon(m: JournalEntry['mood']): string {
  return ({ high: '😊', neutral: '📝', low: '😞', epic: '🔥' })[m];
}
