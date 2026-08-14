/**
 * Dynamic narrative story arcs that evolve with form, board and rivalries.
 */
import type { Save } from '@/types';
import { uid } from '@/lib/util/id';
import { Rng } from '@/lib/util/rng';
import { emitNews } from '@/engine/common/news';

export interface StoryArc {
  id: string;
  title: string;
  stage: number; // 1..4
  maxStage: number;
  body: string;
  tone: 'ok' | 'warn' | 'bad' | 'brand' | 'info';
  active: boolean;
  startedSeason: number;
}

const FLAG = 'story_arcs_json';

export function getStoryArcs(save: Save): StoryArc[] {
  try {
    const raw = save.flags[FLAG];
    if (typeof raw === 'string') return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function setArcs(save: Save, arcs: StoryArc[]): void {
  save.flags[FLAG] = JSON.stringify(arcs.slice(0, 12));
}

export function tickStoryArcs(save: Save, rng: Rng): void {
  let arcs = getStoryArcs(save).filter(a => a.active);
  const conf = Number(save.flags.boardConfidence ?? 65);

  // Spawn arcs
  if (arcs.length < 2 && rng.bool(0.2)) {
    if (conf < 40 && !arcs.some(a => a.id.startsWith('crisis'))) {
      arcs.push({
        id: uid('arc'),
        title: 'Crisi di panchina',
        stage: 1,
        maxStage: 4,
        body: 'La dirigenza mormora. Servono punti immediati.',
        tone: 'bad',
        active: true,
        startedSeason: save.world.season,
      });
      emitNews(save, 'Arco narrativo: crisi di panchina', 'La pressione sale.', 'important');
    } else if (save.sport === 'football' && save.clubId && rng.bool(0.5)) {
      arcs.push({
        id: uid('arc'),
        title: 'Corsa europea',
        stage: 1,
        maxStage: 4,
        body: 'I tifosi sognano un posto in coppa. Ogni punto conta.',
        tone: 'brand',
        active: true,
        startedSeason: save.world.season,
      });
    } else if (save.sport === 'f1') {
      arcs.push({
        id: uid('arc'),
        title: 'Sviluppo monoposto',
        stage: 1,
        maxStage: 3,
        body: 'La factory spinge sull\'upgrade: ogni GP è un laboratorio.',
        tone: 'info',
        active: true,
        startedSeason: save.world.season,
      });
    } else if (save.sport === 'tennis') {
      arcs.push({
        id: uid('arc'),
        title: 'Caccia al ranking',
        stage: 1,
        maxStage: 4,
        body: 'Punti da difendere e da conquistare: la race è aperta.',
        tone: 'brand',
        active: true,
        startedSeason: save.world.season,
      });
    }
  }

  // Advance stages based on simple signals
  for (const arc of arcs) {
    if (arc.title.includes('Crisi')) {
      if (conf >= 55) {
        arc.stage = Math.min(arc.maxStage, arc.stage + 1);
        arc.body = arc.stage >= 3 ? 'La tempesta si placa. Fiducia in risalita.' : arc.body;
        arc.tone = arc.stage >= 3 ? 'ok' : 'warn';
        if (arc.stage >= arc.maxStage) arc.active = false;
      } else if (conf < 30) {
        arc.stage = Math.min(arc.maxStage, arc.stage + 1);
        arc.body = 'Ultime chance: un ko e potrebbe essere esonero.';
        arc.tone = 'bad';
      }
    } else if (arc.title.includes('europea') && save.football && save.clubId) {
      const league = save.football.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!));
      if (league) {
        const st = league.standings.slice().sort((a, b) => b.pts - a.pts);
        const pos = st.findIndex(s => s.clubId === save.clubId) + 1;
        if (pos > 0 && pos <= 4) {
          arc.stage = Math.min(arc.maxStage, arc.stage + 1);
          arc.body = `Sei ${pos}°: Europa a un passo.`;
          arc.tone = 'ok';
        } else if (pos > 6) {
          arc.body = `Attualmente ${pos}°: la caccia continua.`;
          arc.tone = 'warn';
        }
      }
    } else if (rng.bool(0.15)) {
      arc.stage = Math.min(arc.maxStage, arc.stage + 1);
      if (arc.stage >= arc.maxStage) {
        arc.active = false;
        arc.body = 'Capitolo chiuso.';
      }
    }
  }

  setArcs(save, arcs);
}

export function activeArcs(save: Save): StoryArc[] {
  return getStoryArcs(save).filter(a => a.active);
}
