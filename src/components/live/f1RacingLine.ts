/**
 * Curvature → speed + out-in-out racing line from path samples.
 */
import { normalize01 } from '@/components/live/f1AnimMath';

export const PROFILE_N = 224;

export interface TrackProfile {
  n: number;
  cum: Float64Array;
  offset: Float64Array;
  speed: Float64Array;
}

function wrap(i: number, n: number): number {
  return ((i % n) + n) % n;
}

function smooth(src: Float64Array, passes: number): Float64Array {
  const n = src.length;
  const a = new Float64Array(src);
  const b = new Float64Array(n);
  let cur = a;
  let nxt = b;
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < n; i++) {
      nxt[i] = cur[wrap(i - 1, n)] * 0.25 + cur[i] * 0.5 + cur[wrap(i + 1, n)] * 0.25;
    }
    const tmp = cur;
    cur = nxt;
    nxt = tmp;
  }
  return new Float64Array(cur);
}

function signedCurvature(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const acx = c.x - a.x;
  const acy = c.y - a.y;
  const lab = Math.hypot(abx, aby);
  const lbc = Math.hypot(bcx, bcy);
  const lac = Math.hypot(acx, acy);
  const cross = abx * bcy - aby * bcx;
  const den = lab * lbc * lac;
  if (den < 1e-8) return 0;
  return (2 * cross) / den;
}

export function buildTrackProfile(pts: { x: number; y: number }[]): TrackProfile {
  const n = pts.length;
  const kappa = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    kappa[i] = signedCurvature(pts[wrap(i - 2, n)], pts[i], pts[wrap(i + 2, n)]);
  }
  const k = smooth(kappa, 3);

  const speed = new Float64Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const abs = Math.abs(k[i]);
    const raw = 1 / Math.sqrt(abs + 0.0045);
    speed[i] = raw;
    sum += raw;
  }
  const mean = sum / Math.max(1, n);
  for (let i = 0; i < n; i++) {
    speed[i] = Math.max(0.34, Math.min(1.62, speed[i] / mean));
  }
  const v = smooth(speed, 2);

  const look = 6;
  const offset = new Float64Array(n);
  const W = 7.1;
  for (let i = 0; i < n; i++) {
    const k0 = k[i];
    const kA = k[wrap(i + look, n)];
    const kB = k[wrap(i - look, n)];
    const scale = 18;
    const inside = Math.max(-1, Math.min(1, k0 * scale));
    const approach = Math.max(-1, Math.min(1, (kA - kB) * scale * 0.85));
    offset[i] = Math.max(-W, Math.min(W, -inside * 0.78 * W + approach * 0.62 * W));
  }
  const off = smooth(offset, 2);

  const cum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) {
    cum[i + 1] = cum[i] + 1 / Math.max(0.28, v[i]);
  }
  const total = cum[n] || 1;
  for (let i = 0; i <= n; i++) cum[i] /= total;

  return { n, cum, offset: off, speed: v };
}

export function timeToPathT(profile: TrackProfile, tau: number): number {
  const target = normalize01(tau);
  const { n, cum } = profile;
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const c0 = cum[lo];
  const c1 = cum[hi];
  const span = c1 - c0;
  const f = span > 1e-8 ? (target - c0) / span : 0;
  return normalize01((lo + f) / n);
}

export function sampleProfile(arr: Float64Array, t: number): number {
  const n = arr.length;
  const x = normalize01(t) * n;
  const i = Math.floor(x);
  const f = x - i;
  const a = arr[i % n];
  const b = arr[(i + 1) % n];
  return a * (1 - f) + b * f;
}
