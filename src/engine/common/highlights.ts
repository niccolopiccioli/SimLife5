/**
 * Career highlight vault — memorable goals, podiums, titles.
 */
import type { Save } from '@/types';
import { uid } from '@/lib/util/id';

export interface Highlight {
  id: string;
  date: string;
  season: number;
  sport: string;
  kind: 'goal' | 'win' | 'title' | 'podium' | 'transfer' | 'debut' | 'rivalry' | 'comeback';
  title: string;
  body: string;
  score?: string;
}

const FLAG = 'highlights_json';

export function getHighlights(save: Save): Highlight[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setHighlights(save: Save, list: Highlight[]): void {
  save.flags[FLAG] = JSON.stringify(list.slice(0, 80));
}

export function pushHighlight(save: Save, h: Omit<Highlight, 'id' | 'date' | 'season'> & { date?: string; season?: number }): void {
  const list = getHighlights(save);
  list.unshift({
    id: uid('hl'),
    date: h.date ?? save.world.date,
    season: h.season ?? save.world.season,
    sport: h.sport,
    kind: h.kind,
    title: h.title,
    body: h.body,
    score: h.score,
  });
  setHighlights(save, list);
}

export function captureFootballHighlight(
  save: Save,
  opts: { result: 'W' | 'D' | 'L'; score: string; opponent: string; isDerby?: boolean; goals?: number },
): void {
  if (opts.result === 'W' && (opts.goals ?? 0) >= 3) {
    pushHighlight(save, {
      sport: 'football',
      kind: 'goal',
      title: `Manita quasi: ${opts.score}`,
      body: `Grande prestazione contro ${opts.opponent}`,
      score: opts.score,
    });
  } else if (opts.result === 'W' && opts.isDerby) {
    pushHighlight(save, {
      sport: 'football',
      kind: 'rivalry',
      title: `Derby vinto ${opts.score}`,
      body: `Brividi contro ${opts.opponent}`,
      score: opts.score,
    });
  } else if (opts.result === 'W') {
    // sparse: only occasional
    if (Math.random() < 0.15) {
      pushHighlight(save, {
        sport: 'football',
        kind: 'win',
        title: `Successo ${opts.score}`,
        body: `vs ${opts.opponent}`,
        score: opts.score,
      });
    }
  } else if (opts.result === 'L' && opts.isDerby) {
    pushHighlight(save, {
      sport: 'football',
      kind: 'rivalry',
      title: `Derby amaro ${opts.score}`,
      body: `Sconfitta contro ${opts.opponent}`,
      score: opts.score,
    });
  }
}

export function captureF1Highlight(save: Save, pos: number, circuit: string): void {
  if (pos === 1) {
    pushHighlight(save, {
      sport: 'f1',
      kind: 'title',
      title: `Vittoria a ${circuit}`,
      body: 'Primo posto al traguardo',
    });
  } else if (pos <= 3) {
    pushHighlight(save, {
      sport: 'f1',
      kind: 'podium',
      title: `Podio P${pos} · ${circuit}`,
      body: 'Champagne al termine del GP',
    });
  }
}

export function captureTennisHighlight(save: Save, title: string, isSlam: boolean): void {
  pushHighlight(save, {
    sport: 'tennis',
    kind: isSlam ? 'title' : 'win',
    title: isSlam ? `Slam: ${title}` : `Titolo: ${title}`,
    body: isSlam ? 'Un torneo del Grande Slam in bacheca' : 'Trofeo sollevato',
  });
}

export function kindIcon(k: Highlight['kind']): string {
  return ({
    goal: '⚽', win: '✓', title: '🏆', podium: '🥇',
    transfer: '↔', debut: '✦', rivalry: '⚔', comeback: '📈',
  })[k] ?? '★';
}
