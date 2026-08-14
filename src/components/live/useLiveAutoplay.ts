/**
 * Smooth autoplay loop for live match/race UIs.
 * rAF-driven, stable cadence; speed multiplier updates without restarting the loop.
 */
import { useEffect, useRef } from 'react';

/**
 * @param active — autoplay on/off
 * @param tick — advance one step; return true for a short drama pause
 * @param baseIntervalMs — ms between ticks at 1× speed
 * @param speed — playback multiplier (0.5 … 10). Higher = faster ticks.
 * @param dramaBoostMs — extra wait after drama (scaled down at high speed)
 */
export function useLiveAutoplay(
  active: boolean,
  tick: () => boolean | void,
  baseIntervalMs: number,
  speed = 1,
  dramaBoostMs = 400,
): void {
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const baseRef = useRef(baseIntervalMs);
  baseRef.current = Math.max(80, baseIntervalMs);
  const speedRef = useRef(speed);
  speedRef.current = Math.max(0.25, Math.min(10, speed));
  const dramaRef = useRef(dramaBoostMs);
  dramaRef.current = dramaBoostMs;

  // Only restart when active flips — speed changes apply live via refs
  useEffect(() => {
    if (!active) return;

    let raf = 0;
    let last = performance.now();
    let acc = -120;
    let wait = baseRef.current / speedRef.current;

    const frame = (now: number) => {
      const dt = Math.min(64, Math.max(0, now - last));
      last = now;
      acc += dt;
      const sp = speedRef.current;
      if (acc >= wait) {
        // Carry overflow so high speed stays accurate
        acc -= wait;
        if (acc > wait) acc = 0;
        let drama = false;
        try {
          drama = !!tickRef.current();
        } catch { /* keep looping */ }
        const base = baseRef.current / sp;
        const boost = drama ? dramaRef.current / Math.max(1, sp * 0.85) : 0;
        wait = Math.max(50, base + boost);
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}
