/**
 * Pure animation math for F1 track live map — no DOM.
 * Tuned for continuous motion under autoplay (engine lag catch-up is soft).
 */

export function normalize01(t: number): number {
  return ((t % 1) + 1) % 1;
}

/** Shortest delta on unit circle in (-0.5, 0.5]. */
export function circDelta(from: number, to: number): number {
  let d = normalize01(to) - normalize01(from);
  if (d > 0.5) d -= 1;
  if (d <= -0.5) d += 1;
  return d;
}

export function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return a + d * t;
}

export function expGain(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}

/**
 * Target track parameter for a car from leader progress + gap.
 * Caps lag so the pack stays readable on screen.
 */
export function targetTFromGap(
  leaderProgressLaps: number,
  gapSec: number,
  avgLapSec: number,
  pos: number,
): number {
  const lapTime = avgLapSec > 40 ? avgLapSec : 88;
  const gap = gapSec >= 0 ? gapSec : Math.max(0, (pos - 1) * 1.15);
  // Visual pack: max ~35% of a lap behind for P20 readability
  const lagFrac = Math.min(0.35, gap / lapTime);
  return normalize01(leaderProgressLaps - lagFrac);
}

export function stepDisplayT(current: number | null, target: number, dt: number, rate = 3.2): number {
  if (current == null) return normalize01(target);
  const d = circDelta(current, target);
  const g = expGain(rate, dt);
  return normalize01(current + d * g);
}

/**
 * Continuous leader progress for autoplay.
 * `cruise` is laps/second — keep it at 1 / secondsPerVisualLap so one board
 * tick equals one smooth circuit of the map.
 */
export function stepLeaderProgress(
  leaderProgress: number,
  engineLap: number,
  dt: number,
  animating: boolean,
  opts?: { underSC?: boolean; cruise?: number },
): number {
  if (!animating) return leaderProgress;
  const underSC = opts?.underSC ?? false;
  const cruise = (opts?.cruise ?? 1.0) * (underSC ? 0.85 : 1);

  const engine = Math.max(engineLap, 0);
  const softTarget = engine + 0.92;
  const err = softTarget - leaderProgress;

  let speed = cruise;
  if (err > 0.1) speed = cruise + Math.min(cruise * 0.9, err * cruise * 0.65);
  if (err > 1.2) speed = Math.max(speed, Math.min(1.55, cruise + 0.9));
  if (err < 0) speed = Math.max(cruise * 0.18, cruise + err * Math.max(0.75, cruise));
  if (err < -0.4) speed = cruise * 0.08;

  const maxSpeed = underSC ? Math.max(0.38, cruise * 1.8) : Math.max(1.55, cruise * 2.4);
  speed = Math.min(maxSpeed, Math.max(0, speed));

  let next = leaderProgress + speed * dt;
  const ceiling = engine + 1.05;
  if (next > ceiling) next = ceiling;
  if (next < 0) next = 0;
  // Soft floor when lagging the board — rate-limited so we never teleport
  const floor = Math.max(0, engine - 0.15);
  if (next < floor && engine > 0) {
    const catchUp = Math.min(floor - next, maxSpeed * dt * 1.4);
    next += catchUp;
  }
  return next;
}

export function maxStepJump(samples: number[]): number {
  let m = 0;
  for (let i = 1; i < samples.length; i++) {
    m = Math.max(m, Math.abs(circDelta(samples[i - 1], samples[i])));
  }
  return m;
}
