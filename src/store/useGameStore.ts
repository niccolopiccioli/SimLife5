import { create } from 'zustand';
import { STORAGE_KEYS } from '@/config/constants';
import { defaultPreset } from '@/config/presets';
import type { DifficultyPreset, Save, SaveIndexEntry, NotificationItem } from '@/types';
import {
  listSaveIndex, loadSave, writeSave, deleteSave, duplicateSave,
} from '@/lib/storage/save';
import { uid } from '@/lib/util/id';

type DifficultyCache = ReturnType<typeof defaultPreset>;

interface AppSettings {
  difficulty: DifficultyPreset;
  autosave: boolean;
  reducedMotion: boolean;
  language: 'it';
}

interface AppState {
  /** Settings persisted across sessions. */
  settings: AppSettings;
  /** Index of saved careers for the home screen. */
  saveIndex: SaveIndexEntry[];
  /** Currently loaded save (in-memory). Null while on the home screen. */
  active: Save | null;
  /** Dirty flag — when true, the save has unsaved changes and should be flushed. */
  dirty: boolean;
  lastSavedAt: string | null;
  /** Transient flash message (e.g. autosaved). */
  toast: string | null;

  loadSettings: () => void;
  persistSettings: () => void;
  refreshSaveIndex: () => void;

  loadActive: (id: string) => Promise<void>;
  flushActive: () => Promise<void>;
  setActive: (save: Save) => void;
  updateActive: (mutator: (save: Save) => void) => void;
  /**
   * Fast path for high-frequency live sim ticks (autoplay).
   * Mutates the active save in place and only shallow-replaces the root
   * so React re-renders without structuredClone of the whole world.
   */
  updateActiveLive: (mutator: (save: Save) => void) => void;
  dismissToast: () => void;

  removeSave: (id: string) => void;
  duplicate: (id: string) => Promise<void>;

  pushNotification: (n: Omit<NotificationItem, 'id' | 'read' | 'date'>) => void;
  markAllRead: () => void;
  removeNotification: (id: string) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  difficulty: 'Normale',
  autosave: true,
  reducedMotion: false,
  language: 'it',
};

function loadPersistedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return DEFAULT_SETTINGS;
}

export const useGameStore = create<AppState>((set, get) => ({
  settings: loadPersistedSettings(),
  saveIndex: listSaveIndex(),
  active: null,
  dirty: false,
  lastSavedAt: null,
  toast: null,

  loadSettings: () => set({ settings: loadPersistedSettings() }),
  persistSettings: () => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(get().settings));
  },
  refreshSaveIndex: () => set({ saveIndex: listSaveIndex() }),

  loadActive: async (id) => {
    const save = await loadSave(id);
    if (!save) return;
    set({ active: save, dirty: false, lastSavedAt: new Date().toISOString() });
  },

  flushActive: async () => {
    const { active, dirty } = get();
    if (!active || !dirty) return;
    active.updatedAt = new Date().toISOString();
    await writeSave(active);
    set({ dirty: false, lastSavedAt: new Date().toISOString(), saveIndex: listSaveIndex(), toast: 'Carriera salvata' });
    setTimeout(() => get().dismissToast(), 2200);
  },

  setActive: (save) => set({ active: save, dirty: true }),

  updateActive: (mutator) => {
    const { active } = get();
    if (!active) return;
    // mutators operate on a draft clone we write back; keep refs stable enough for React
    const next = structuredCloneSafe(active);
    mutator(next);
    next.updatedAt = new Date().toISOString();
    set({ active: next, dirty: true });
  },

  updateActiveLive: (mutator) => {
    const { active } = get();
    if (!active) return;
    mutator(active);
    active.updatedAt = new Date().toISOString();
    // New root reference only — avoid cloning megabyte-scale world graphs every tick
    set({ active: { ...active }, dirty: true });
  },

  dismissToast: () => set({ toast: null }),

  removeSave: (id) => {
    deleteSave(id);
    set({ saveIndex: listSaveIndex() });
  },
  duplicate: async (id) => {
    await duplicateSave(id);
    set({ saveIndex: listSaveIndex() });
  },

  pushNotification: (n) => {
    get().updateActive((save) => {
      save.notifications.unshift({
        id: uid('n'), date: save.world.date, read: false, ...n,
      });
      if (save.notifications.length > 80) save.notifications.length = 80;
    });
  },
  markAllRead: () => {
    get().updateActive((save) => {
      for (const n of save.notifications) n.read = true;
    });
  },
  removeNotification: (id) => {
    get().updateActive((save) => {
      save.notifications = save.notifications.filter(n => n.id !== id);
    });
  },
}));

/** Avoid structuredClone pitfalls with serializable save; use JSON clone. */
function structuredCloneSafe<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export type { DifficultyCache };