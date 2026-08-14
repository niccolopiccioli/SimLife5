/**
 * Deterministic, seedable RNG (mulberry32). Used everywhere for reproducible
 * careers. Lightweight string -> seed gives stable casual per-entity noise.
 */
export class Rng {
  private state: number;
  constructor(seed: number | string = Date.now()) {
    this.state = typeof seed === 'string' ? hashStr(seed) >>> 0 : seed >>> 0;
  }
  next(): number {
    // mulberry32
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  float(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }
  bool(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  weighted<T>(items: readonly { item: T; w: number }[]): T {
    const total = items.reduce((s, x) => s + x.w, 0);
    let r = this.next() * total;
    for (const it of items) {
      r -= it.w;
      if (r <= 0) return it.item;
    }
    return items[items.length - 1].item;
  }
  /** Gaussian-ish via sum of uniform (Irwin-Hall). */
  normal(mean = 0, sd = 1): number {
    const n = (this.next() + this.next() + this.next() + this.next() - 2) / 2;
    return mean + n * sd;
  }
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

let _globalRng = new Rng();
/** Convenience pick/random for non-deterministic UI jitter. */
export const rng = _globalRng;
export function setGlobalSeed(seed: number | string) {
  _globalRng = new Rng(seed);
}