import { customAlphabet } from 'nanoid';

const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 10);

export function uid(prefix = ''): string {
  return prefix ? `${prefix}_${nano()}` : nano();
}

/** Deterministic slug id so wizard preview and save creation resolve the same entity. */
export function stableId(prefix: string, ...parts: string[]): string {
  const slug = parts
    .map(p => p
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ''))
    .filter(Boolean)
    .join('_')
    .slice(0, 56);
  return prefix ? `${prefix}_${slug}` : slug;
}

let counter = 0;
/** Monotonic fast id for hot loops. */
export function seqId(prefix = 'id'): string {
  counter += 1;
  return `${prefix}_${(counter + Date.now()).toString(36)}_${(Math.random() * 1e6 | 0).toString(36)}`;
}