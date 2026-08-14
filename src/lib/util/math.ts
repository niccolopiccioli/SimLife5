export const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number): number => (b === a ? 0 : (v - a) / (b - a));
export const remap = (v: number, inMin: number, inMax: number, outMin: number, outMax: number): number =>
  lerp(outMin, outMax, invLerp(inMin, inMax, v));

export const round = (v: number, d = 0): number => {
  const m = 10 ** d;
  return Math.round(v * m) / m;
};

export const sum = (arr: number[]): number => arr.reduce((a, b) => a + b, 0);
export const avg = (arr: number[]): number => (arr.length ? sum(arr) / arr.length : 0);

export const pick = <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0];

export const shuffle = <T>(arr: T[]): T[] => {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

export const groupBy = <T, K extends string | number>(
  arr: T[],
  key: (item: T) => K,
): Record<K, T[]> => {
  const out = {} as Record<K, T[]>;
  for (const item of arr) {
    (out[key(item)] ??= []).push(item);
  }
  return out;
};

export const unique = <T, K>(arr: T[], by: (i: T) => K): T[] => {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const i of arr) {
    const k = by(i);
    if (!seen.has(k)) { seen.add(k); out.push(i); }
  }
  return out;
};

export const sortBy = <T>(arr: T[], f: (i: T) => number | string, desc = false): T[] => {
  const out = arr.slice();
  out.sort((a, b) => {
    const av = f(a), bv = f(b);
    if (av < bv) return desc ? 1 : -1;
    if (av > bv) return desc ? -1 : 1;
    return 0;
  });
  return out;
};

export const chunk = <T>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};