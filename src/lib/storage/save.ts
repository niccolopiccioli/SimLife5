import { STORAGE_KEYS, VERSION } from '@/config/constants';
import type { Save, SaveIndexEntry } from '@/types';

const CHUNK_WATERMARK = 1_600_000;

export function listSaveIndex(): SaveIndexEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.saves);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveIndexEntry[];
    return parsed.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  } catch (e) {
    console.error('save index corrupted', e);
    return [];
  }
}

export function writeSaveIndex(entries: SaveIndexEntry[]): void {
  localStorage.setItem(STORAGE_KEYS.saves, JSON.stringify(entries));
}

export function clearSaveChunks(id: string): void {
  const prefix = STORAGE_KEYS.savePrefix + id;
  for (let i = 0; i < 32; i++) localStorage.removeItem(prefix + '#' + i);
}

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
  return data;
}

async function compressText(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const cs = new CompressionStream('gzip');
  const w = cs.writable.getWriter();
  w.write(data);
  w.close();
  const r = cs.readable.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await r.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return bytesToB64(out);
}

async function decompressText(b64: string): Promise<string> {
  const ds = new DecompressionStream('gzip');
  const w = ds.writable.getWriter();
  w.write(b64ToBytes(b64));
  w.close();
  const r = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await r.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return new TextDecoder().decode(out);
}

function chunkedWrite(key: string, raw: string): void {
  if (raw.length > CHUNK_WATERMARK) {
    const parts = Math.ceil(raw.length / CHUNK_WATERMARK);
    for (let i = 0; i < parts; i++) {
      localStorage.setItem(key + '#' + i, raw.slice(i * CHUNK_WATERMARK, (i + 1) * CHUNK_WATERMARK));
    }
    localStorage.setItem(key, JSON.stringify({ compressed: false, chunks: parts }));
  } else {
    localStorage.setItem(key + '#0', raw);
    localStorage.setItem(key, JSON.stringify({ compressed: false, chunks: 1 }));
  }
}

function chunkedRead(key: string): string | null {
  const head = localStorage.getItem(key);
  if (!head) return null;
  try {
    const meta = JSON.parse(head);
    if (!meta.chunks) return null;
    let body = '';
    for (let i = 0; i < meta.chunks; i++) {
      body += localStorage.getItem(key + '#' + i) ?? '';
    }
    return body || null;
  } catch {
    return null;
  }
}

export async function loadSave(id: string): Promise<Save | null> {
  try {
    const key = STORAGE_KEYS.savePrefix + id;
    let body = chunkedRead(key);
    if (!body) return null;

    const head = JSON.parse(localStorage.getItem(key) ?? '{}');
    if (head.compressed && body) {
      body = await decompressText(body);
    }

    return JSON.parse(body) as Save;
  } catch (e) {
    console.error('failed to load save', id, e);
    return null;
  }
}

export function purgeOrphanedSaves(): number {
  const live = listSaveIndex().map(e => STORAGE_KEYS.savePrefix + e.id);
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(STORAGE_KEYS.savePrefix)) continue;
    const owned = live.some(p => key === p || key.startsWith(p + '#'));
    if (!owned) toRemove.push(key);
  }
  for (const k of toRemove) localStorage.removeItem(k);
  return toRemove.length;
}

async function persistChunks(prefix: string, stored: string, compressed: boolean): Promise<void> {
  if (stored.length > CHUNK_WATERMARK) {
    const parts = Math.ceil(stored.length / CHUNK_WATERMARK);
    for (let i = 0; i < parts; i++) {
      localStorage.setItem(prefix + '#' + i, stored.slice(i * CHUNK_WATERMARK, (i + 1) * CHUNK_WATERMARK));
    }
    localStorage.setItem(prefix, JSON.stringify({ compressed, chunks: parts }));
  } else {
    localStorage.setItem(prefix + '#0', stored);
    localStorage.setItem(prefix, JSON.stringify({ compressed, chunks: 1 }));
  }
}

export async function writeSave(save: Save): Promise<SaveIndexEntry> {
  const raw = JSON.stringify(save);
  const prefix = STORAGE_KEYS.savePrefix + save.id;
  clearSaveChunks(save.id);

  let stored: string;
  let compressed = false;
  try {
    stored = await compressText(raw);
    compressed = true;
  } catch {
    stored = raw;
  }

  try {
    await persistChunks(prefix, stored, compressed);
  } catch (e: any) {
    if (e?.name === 'QuotaExceededError') {
      const freed = purgeOrphanedSaves();
      console.warn(`quota exceeded: purged ${freed} orphaned keys, retrying`);
      await persistChunks(prefix, stored, compressed);
    } else {
      throw e;
    }
  }

  const entry = toIndexEntry(save);
  const idx = listSaveIndex().filter(e => e.id !== save.id);
  idx.unshift(entry);
  writeSaveIndex(idx);
  return entry;
}

export function deleteSave(id: string): void {
  clearSaveChunks(id);
  localStorage.removeItem(STORAGE_KEYS.savePrefix + id);
  writeSaveIndex(listSaveIndex().filter(e => e.id !== id));
}

/* =========================================================
 *  SAVE INDEX HELPERS
 * ========================================================= */

function toIndexEntry(save: Save): SaveIndexEntry {
  return {
    id: save.id,
    name: save.name,
    sport: save.sport,
    mode: save.mode,
    version: VERSION,
    createdAt: save.createdAt,
    updatedAt: typeof save.updatedAt === 'number' ? new Date(save.updatedAt).toISOString() : (save.updatedAt ?? new Date().toISOString()),
    season: (save.world as any)?.date?.season ?? save.world?.season ?? 1,
    dateLabel: (save.world as any)?.date?.label ?? (save.world as any)?.date ?? 'Day 1',
    controlledName: controlledNameLabel(save),
    controlledEntityName: controlledEntityLabel(save),
    thumbnailColor: sportColor(save.sport),
  };
}

function controlledNameLabel(save: Save): string {
  const m = save.controlledManager;
  if (m) return `${m.firstName} ${m.lastName}`;
  const aid = save.controlledAthleteId;
  if (save.sport === 'football' && aid && save.football) {
    const p = save.football.clubs.flatMap(c => c.players).find(x => x.id === aid)
      ?? save.football.freeAgents.find(x => x.id === aid);
    if (p) return `${p.firstName} ${p.lastName}`;
  }
  if (save.sport === 'f1' && aid && save.f1) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === aid)
      ?? save.f1.freeAgentDrivers.find(x => x.id === aid);
    if (d) return `${d.firstName} ${d.lastName}`;
  }
  if (save.sport === 'tennis' && aid && save.tennis) {
    const t = save.tennis.players.find(x => x.id === aid);
    if (t) return `${t.firstName} ${t.lastName}`;
  }
  return 'Carriera';
}

function controlledEntityLabel(save: Save): string {
  if (save.sport === 'football' && save.clubId) {
    const c = (save as any).football?.clubs?.find((x: any) => x.id === save.clubId);
    return c?.name ?? 'Club';
  }
  if (save.sport === 'f1' && save.teamId) {
    const t = (save as any).f1?.teams?.find((x: any) => x.id === save.teamId);
    return t?.name ?? 'Team';
  }
  if (save.sport === 'tennis') return 'Tennista';
  return '';
}

function sportColor(sport: string): string {
  switch (sport) {
    case 'football': return '#34d399';
    case 'f1': return '#ff4655';
    case 'tennis': return '#f2c14e';
    default: return '#64748b';
  }
}

export async function duplicateSave(id: string): Promise<SaveIndexEntry | null> {
  const source = await loadSave(id);
  if (!source) return null;
  const newId = `${source.id}_copy_${Date.now()}`;
  const copy: Save = {
    ...JSON.parse(JSON.stringify(source)),
    id: newId,
    name: `${source.name} (copia)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  return await writeSave(copy);
}

export async function importSaveFromFile(file: File): Promise<SaveIndexEntry | null> {
  try {
    const text = await file.text();
    const save = JSON.parse(text) as Save;
    if (!save.id || !save.name) throw new Error('Invalid save');
    // Avoid id collisions with existing careers
    if (listSaveIndex().some(e => e.id === save.id)) {
      save.id = `${save.id}_imp_${Date.now()}`;
      save.name = `${save.name} (import)`;
    }
    save.updatedAt = new Date().toISOString();
    return await writeSave(save);
  } catch (e) {
    console.error('import failed', e);
    return null;
  }
}

/** Download a save as a JSON file in the browser. */
export function exportSaveToFile(save: Save): void {
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${save.name.replace(/[^\w\-]+/g, '_')}_${save.id.slice(0, 8)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* =========================================================
 *  AUTOSAVE + DIRTY FLAG
 * ========================================================= */

let _autosaveTimer: ReturnType<typeof setTimeout> | null = null;
let _autosaveEnabled = true;

export function initAutoSave(): void {
  try {
    _autosaveEnabled = localStorage.getItem(STORAGE_KEYS.settings) !== null
      ? (JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)!).autosave ?? true) as boolean
      : true;
  } catch { _autosaveEnabled = true; }
}

export function setAutoSave(on: boolean): void {
  _autosaveEnabled = on;
}

export async function scheduleAutoSave(save: Save): Promise<void> {
  if (!_autosaveEnabled) return;
  if (_autosaveTimer) clearTimeout(_autosaveTimer);
  _autosaveTimer = setTimeout(async () => {
    const s = { ...save, updatedAt: new Date().toISOString() };
    try { await writeSave(s); } catch (e) { console.warn('autosave failed', e); }
  }, 800);
}
