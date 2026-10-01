/**
 * F1 live circuit map — F1DB racing lines, smooth cars, SC overlay, overtake flashes.
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { getCircuitPath, CIRCUIT_VIEWBOX } from '@/components/live/f1CircuitPaths';
import {
  normalize01,
  circDelta,
  lerpAngle,
  expGain,
  targetTFromGap,
  stepDisplayT,
  stepLeaderProgress,
} from '@/components/live/f1AnimMath';
import { getStartLineT } from '@/engine/f1/startLine';
import { isTrackReversed } from '@/engine/f1/trackDirection';
import {
  PROFILE_N,
  buildTrackProfile,
  timeToPathT,
  sampleProfile,
  type TrackProfile,
} from '@/components/live/f1RacingLine';

export interface F1TrackCar {
  id: string;
  pos: number;
  label: string;
  number?: number;
  color: string;
  status: 'racing' | 'dnf' | 'finished';
  isMine?: boolean;
  gap?: number;
  lastLap?: number;
  tyre?: string;
  posDelta?: number;
}

export interface F1OvertakeFlash {
  attackerId: string;
  victimId: string;
}

type CarPose = { x: number; y: number; angle: number };

const LANES = [-5.6, -2.8, 0, 2.8, 5.6];

function packLane(pos: number): number {
  return LANES[(Math.max(1, pos) - 1) % LANES.length] ?? 0;
}

function freeLane(t: number, avoidId: string, pack: { id: string; t: number; lane: number }[], pathLen: number): number {
  for (const slot of LANES) {
    const clash = pack.some(o => {
      if (o.id === avoidId) return false;
      const along = Math.abs(circDelta(t, o.t)) * pathLen;
      return along < 12 && Math.abs(slot - o.lane) < 5.8;
    });
    if (!clash) return slot;
  }
  return packLane(1);
}

function resolveSfT(
  path: SVGPathElement,
  defT: number | 'auto' | undefined,
  override: number | undefined,
  name?: string,
  country?: string,
): number {
  if (override != null && Number.isFinite(override)) return ((override % 1) + 1) % 1;
  const stored = getStartLineT(name, country);
  if (stored != null) return stored;
  if (defT === 'auto') return estimateSfT(path);
  if (typeof defT === 'number') return defT;
  return 0;
}

function estimateSfT(path: SVGPathElement): number {
  const len = Math.max(1, path.getTotalLength());
  const n = 160;
  const angs: number[] = [];
  for (let i = 0; i < n; i++) {
    const d = (i / n) * len;
    const p = path.getPointAtLength(d);
    const p2 = path.getPointAtLength((d + len * 0.01) % len);
    angs.push(Math.atan2(p2.y - p.y, p2.x - p.x));
  }
  let bestI = 0, bestRun = 0, run = 0, runI = 0;
  for (let i = 1; i < n; i++) {
    let da = Math.abs(angs[i] - angs[i - 1]);
    if (da > Math.PI) da = 2 * Math.PI - da;
    if (da < 0.14) run += 1;
    else {
      if (run > bestRun) { bestRun = run; bestI = runI; }
      run = 0;
      runI = i;
    }
  }
  if (run > bestRun) { bestRun = run; bestI = runI; }
  return ((bestI + Math.round(bestRun * 0.2)) % n) / n;
}

function easeInOut(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 2 * x * x : 1 - ((-2 * x + 2) ** 2) / 2;
}

function Wheel({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x={-1.15 * s} y={-0.15 * s} width={2.3 * s} height={1.35 * s} rx={0.25} fill="#07080c" />
      <ellipse cx="0" cy={-0.05 * s} rx={1.15 * s} ry={0.72 * s} fill="#14161c" stroke="#0a0a0c" strokeWidth="0.25" />
      <ellipse cx="0" cy={-0.18 * s} rx={0.62 * s} ry={0.38 * s} fill="#2a2e36" />
      <ellipse cx="0" cy={-0.22 * s} rx={0.28 * s} ry={0.16 * s} fill="#6b7280" />
    </g>
  );
}

function F1CarGlyph({
  color,
  mine,
  flashing,
  number,
  faded,
}: {
  color: string;
  mine?: boolean;
  flashing?: boolean;
  number?: number;
  faded?: boolean;
}) {
  const paint = flashing ? '#fb923c' : color;
  const side = flashing ? '#c2410c' : '#0c0e12';
  const s = mine ? 1.14 : 1;
  return (
    <g opacity={faded ? 0.4 : 1}>
      <ellipse cx="0.2" cy="2.6" rx={7.2 * s} ry="1.7" fill="rgba(0,0,0,0.42)" />
      <polygon
        points={`${-6.2 * s},${1.15 * s} ${4.4 * s},${1.15 * s} ${3.6 * s},${2.15 * s} ${-5.4 * s},${2.15 * s}`}
        fill={side}
      />
      <Wheel x={-4.55 * s} y={-1.85 * s} s={s} />
      <Wheel x={-4.55 * s} y={1.85 * s} s={s} />
      <Wheel x={3.55 * s} y={-1.7 * s} s={s * 0.92} />
      <Wheel x={3.55 * s} y={1.7 * s} s={s * 0.92} />
      <path
        d={`M${-5.6 * s},${-0.95 * s} L${3.2 * s},${-0.82 * s} L${5.15 * s},${-0.28 * s} L${5.15 * s},${0.28 * s} L${3.2 * s},${0.82 * s} L${-5.6 * s},${0.95 * s} L${-6.35 * s},${0.38 * s} L${-6.35 * s},${-0.38 * s} Z`}
        fill={paint}
        stroke={mine ? '#fff' : 'rgba(0,0,0,0.5)'}
        strokeWidth={mine ? 0.45 : 0.28}
      />
      <path
        d={`M${-5.5 * s},${-0.95 * s} L${3.1 * s},${-0.82 * s} L${3.1 * s},${-0.18 * s} L${-5.5 * s},${-0.18 * s} Z`}
        fill="#ffffff"
        opacity="0.1"
      />
      <polygon
        points={`${5.15 * s},0 ${7.35 * s},${-0.22 * s} ${7.35 * s},${0.22 * s}`}
        fill={paint}
      />
      <rect x={5.9 * s} y={-1.55 * s} width={1.85 * s} height={3.1 * s} rx="0.2" fill="#111318" />
      <rect x={6.15 * s} y={-1.35 * s} width={1.35 * s} height={2.7 * s} rx="0.15" fill={paint} />
      <rect x={-1.05 * s} y={-0.62 * s} width={2.5 * s} height={1.24 * s} rx={0.45 * s} fill="#08090c" />
      <rect x={-0.7 * s} y={-0.38 * s} width={1.7 * s} height={0.76 * s} rx={0.28 * s} fill="#cbd5e1" opacity="0.38" />
      <path
        d={`M${-0.15 * s},${-0.55 * s} Q${0.85 * s},${-1.55 * s} ${1.55 * s},${-0.2 * s}`}
        fill="none"
        stroke="#d1d5db"
        strokeWidth={0.28 * s}
      />
      <rect x={-6.85 * s} y={-2.05 * s} width={0.55 * s} height={4.1 * s} rx="0.08" fill="#0b0d12" />
      <rect x={-6.55 * s} y={-1.85 * s} width={1.55 * s} height={0.42 * s} rx="0.08" fill={paint} />
      <rect x={-6.55 * s} y={1.43 * s} width={1.55 * s} height={0.42 * s} rx="0.08" fill={paint} />
      <rect x={-6.95 * s} y={-1.55 * s} width={2.05 * s} height={3.1 * s} rx="0.12" fill="#111318" />
      <rect x={-6.7 * s} y={-1.32 * s} width={1.55 * s} height={2.64 * s} rx="0.1" fill={paint} />
      <g data-badge>
        <circle cy={mine ? -12.2 : -10.2} r={mine ? 5.4 : 4.5} fill={paint} stroke="#0a0c12" strokeWidth="0.85" />
        <text y={mine ? -9.6 : -7.7} textAnchor="middle" fontSize={mine ? 6 : 5} fontWeight="800" fill="#0a0c12">
          {number}
        </text>
      </g>
    </g>
  );
}

function pointOnPath(path: SVGPathElement, t: number): CarPose {
  const len = Math.max(1, path.getTotalLength());
  const d = normalize01(t) * len;
  const p = path.getPointAtLength(d);
  const look = Math.min(len * 0.012, 10);
  const p2 = path.getPointAtLength((d + look) % len);
  const angle = Math.atan2(p2.y - p.y, p2.x - p.x) * (180 / Math.PI);
  return { x: p.x, y: p.y, angle };
}

function travelT(sfT: number, progress: number, reversed: boolean): number {
  return normalize01(reversed ? sfT - progress : sfT + progress);
}

function poseAlong(path: SVGPathElement, sfT: number, progress: number, reversed: boolean): CarPose {
  const pose = pointOnPath(path, travelT(sfT, progress, reversed));
  if (reversed) pose.angle += 180;
  return pose;
}

function sampleTravelPoints(path: SVGPathElement, sfT: number, reversed: boolean): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < PROFILE_N; i++) {
    const p = poseAlong(path, sfT, i / PROFILE_N, reversed);
    pts.push({ x: p.x, y: p.y });
  }
  return pts;
}

function poseOnLine(
  path: SVGPathElement,
  sfT: number,
  travel: number,
  reversed: boolean,
  profile: TrackProfile | null,
  lane: number,
): CarPose {
  const a = poseAlong(path, sfT, travel, reversed);
  const off = (profile ? sampleProfile(profile.offset, travel) : 0) + lane;
  const rad = (a.angle * Math.PI) / 180;
  const x = a.x + Math.cos(rad + Math.PI / 2) * off;
  const y = a.y + Math.sin(rad + Math.PI / 2) * off;
  const b = poseAlong(path, sfT, normalize01(travel + 0.01), reversed);
  const off2 = (profile ? sampleProfile(profile.offset, normalize01(travel + 0.01)) : 0) + lane;
  const rad2 = (b.angle * Math.PI) / 180;
  const x2 = b.x + Math.cos(rad2 + Math.PI / 2) * off2;
  const y2 = b.y + Math.sin(rad2 + Math.PI / 2) * off2;
  return { x, y, angle: Math.atan2(y2 - y, x2 - x) * (180 / Math.PI) };
}

const THEME_BG: Record<string, { base: string; runoff: string; glow: string }> = {
  desert: { base: '#100c08', runoff: '#3a2a14', glow: 'rgba(212, 154, 62, 0.10)' },
  green: { base: '#060a08', runoff: '#14301c', glow: 'rgba(52, 140, 78, 0.10)' },
  street: { base: '#08090e', runoff: '#1a2030', glow: 'rgba(120, 140, 180, 0.08)' },
  night: { base: '#04050b', runoff: '#101830', glow: 'rgba(90, 130, 220, 0.10)' },
  coast: { base: '#060b10', runoff: '#123038', glow: 'rgba(56, 150, 168, 0.10)' },
};

export function F1Track({
  cars,
  currentLap,
  totalLaps,
  circuitName,
  circuitType,
  circuitCountry,
  animating = true,
  flag = 'green',
  overtakes = [],
  weather,
  chrome = 'full',
  paceSec = 90,
  session = 'race',
  focusLeaders = false,
  onContact,
  staticMap = false,
  sfT,
  reversed: reversedProp,
  showDirection = false,
}: {
  cars: F1TrackCar[];
  currentLap: number;
  totalLaps: number;
  circuitName?: string;
  circuitType?: string;
  circuitCountry?: string;
  animating?: boolean;
  flag?: 'green' | 'yellow' | 'sc' | 'vsc';
  overtakes?: F1OvertakeFlash[];
  weather?: 'dry' | 'cloudy' | 'wet' | 'light_rain' | 'heavy_rain';
  chrome?: 'full' | 'minimal';
  /** Seconds for the leader to complete one visual lap. */
  paceSec?: number;
  session?: 'race' | 'quali';
  focusLeaders?: boolean;
  onContact?: (aId: string, bId: string) => void;
  staticMap?: boolean;
  /** Explicit start/finish lap fraction. Overrides stored user tune and auto detect. */
  sfT?: number;
  /** Explicit racing direction. Overrides stored user tune. */
  reversed?: boolean;
  /** Direction chevrons — gallery only, never during a live session. */
  showDirection?: boolean;
}) {
  const def = useMemo(
    () => getCircuitPath(circuitName, circuitCountry, circuitType),
    [circuitName, circuitCountry, circuitType],
  );
  const pathD = useMemo(() => def.d.replace(/\s+/g, ' ').trim(), [def]);
  const reversed = reversedProp ?? isTrackReversed(circuitName, circuitCountry);
  const reversedRef = useRef(reversed);
  reversedRef.current = reversed;

  const pathRef = useRef<SVGPathElement | null>(null);
  const carsRef = useRef(cars);
  carsRef.current = cars;
  const flagRef = useRef(flag);
  flagRef.current = flag;
  const paceRef = useRef(paceSec);
  paceRef.current = Math.max(4, paceSec);

  const leaderProg = useRef(0);
  const lastLapProp = useRef(currentLap);
  const currentLapRef = useRef(currentLap);
  currentLapRef.current = currentLap;
  const animatingRef = useRef(animating);
  animatingRef.current = animating;
  const displayT = useRef<Record<string, number>>({});
  const displayAngle = useRef<Record<string, number>>({});
  const poseRef = useRef<Record<string, CarPose>>({});
  /** Direct DOM handles — avoid React setState every frame (main lag source). */
  const carElRef = useRef<Record<string, SVGGElement | null>>({});
  const scElRef = useRef<SVGGElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const sfLineRef = useRef<SVGGElement | null>(null);
  const sfTRef = useRef(typeof def.sfT === 'number' ? def.sfT : 0);
  const pathLenRef = useRef(0);
  const profileRef = useRef<TrackProfile | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const focusRef = useRef(focusLeaders);
  focusRef.current = focusLeaders;
  const onContactRef = useRef(onContact);
  onContactRef.current = onContact;
  const scT = useRef(0.08);
  const contactCd = useRef(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const world3dRef = useRef<HTMLDivElement | null>(null);
  const floorSvgRef = useRef<SVGSVGElement | null>(null);
  const wallSvgRef = useRef<SVGSVGElement | null>(null);
  const rafRef = useRef(0);
  const lightsOnRef = useRef(0);
  const pendingZoom = useRef<F1OvertakeFlash | null>(null);
  const cam = useRef({
    phase: 'idle' as 'idle' | 'in' | 'hold' | 'out',
    u: 1,
    hold: 0,
    x: 0,
    y: 0,
    s: CIRCUIT_VIEWBOX.w,
    from: { x: 0, y: 0, s: CIRCUIT_VIEWBOX.w },
    to: { x: 0, y: 0, s: CIRCUIT_VIEWBOX.w },
  });
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [lightsOn, setLightsOn] = useState(0);
  const [showVia, setShowVia] = useState(false);
  const [dirMarks, setDirMarks] = useState<CarPose[]>([]);

  useEffect(() => {
    lightsOnRef.current = lightsOn;
  }, [lightsOn]);

  useEffect(() => {
    if (session === 'quali' || currentLap > 0) {
      setLightsOn(6);
      return;
    }
    if (!animating) {
      setLightsOn(0);
      return;
    }
    setLightsOn(0);
    setShowVia(false);
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setLightsOn(n);
      if (n >= 6) {
        window.clearInterval(id);
        setShowVia(true);
        window.setTimeout(() => setShowVia(false), 1100);
      }
    }, 300);
    return () => window.clearInterval(id);
  }, [currentLap, animating, pathD, session]);

  useEffect(() => {
    if (!overtakes.length || currentLap <= 0) return;
    pendingZoom.current = overtakes[0];
    setFlashIds(new Set([overtakes[0].attackerId, overtakes[0].victimId]));
    const t = window.setTimeout(() => setFlashIds(new Set()), 1400);
    return () => clearTimeout(t);
  }, [overtakes, currentLap]);

  useEffect(() => {
    if (currentLap > lastLapProp.current) {
      const floor = Math.max(0, currentLap - 0.2);
      if (leaderProg.current < floor) leaderProg.current = floor;
    } else if (currentLap < lastLapProp.current) {
      leaderProg.current = 0;
      displayT.current = {};
      displayAngle.current = {};
    }
    lastLapProp.current = currentLap;
  }, [currentLap]);

  useEffect(() => {
    leaderProg.current = Math.max(0, currentLapRef.current - 0.05);
    displayT.current = {};
    displayAngle.current = {};
    poseRef.current = {};
    pathLenRef.current = 0;
    profileRef.current = null;
    cam.current = {
      phase: 'idle', u: 1, hold: 0,
      x: 0, y: 0, s: CIRCUIT_VIEWBOX.w,
      from: { x: 0, y: 0, s: CIRCUIT_VIEWBOX.w },
      to: { x: 0, y: 0, s: CIRCUIT_VIEWBOX.w },
    };
  }, [pathD, reversed]);

  useEffect(() => {
    const path = pathRef.current;
    const g = sfLineRef.current;
    if (!path || !g) return;
    const place = () => {
      const len = path.getTotalLength();
      if (len < 10) return false;
      const t = resolveSfT(path, def.sfT, sfT, circuitName, circuitCountry);
      sfTRef.current = t;
      const sf = poseAlong(path, t, 0, reversed);
      g.setAttribute('transform', `translate(${sf.x.toFixed(2)},${sf.y.toFixed(2)}) rotate(${sf.angle.toFixed(2)})`);
      if (showDirection) {
        setDirMarks([poseAlong(path, t, 0.026, reversed)]);
      } else {
        setDirMarks([]);
      }
      return true;
    };
    if (place()) return;
    const id = window.requestAnimationFrame(() => { place(); });
    return () => window.cancelAnimationFrame(id);
  }, [pathD, def.sfT, staticMap, sfT, circuitName, circuitCountry, reversed, showDirection]);

  useEffect(() => {
    if (staticMap) return;
    let last = performance.now();
    let running = true;

    const frame = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;

      const path = pathRef.current;
      if (!path) {
        rafRef.current = requestAnimationFrame(frame);
        return;
      }
      if (pathLenRef.current < 10) {
        pathLenRef.current = path.getTotalLength();
        if (pathLenRef.current < 10) {
          rafRef.current = requestAnimationFrame(frame);
          return;
        }
        sfTRef.current = resolveSfT(path, def.sfT, sfT, circuitName, circuitCountry);
        const sf = poseAlong(path, sfTRef.current, 0, reversedRef.current);
        if (sfLineRef.current) {
          sfLineRef.current.setAttribute('transform', `translate(${sf.x.toFixed(2)},${sf.y.toFixed(2)}) rotate(${sf.angle.toFixed(2)})`);
        }
        profileRef.current = buildTrackProfile(sampleTravelPoints(path, sfTRef.current, reversedRef.current));
      }
      if (!profileRef.current) {
        profileRef.current = buildTrackProfile(sampleTravelPoints(path, sfTRef.current, reversedRef.current));
      }

      const list = carsRef.current;
      const racing = list.filter(c => c.status !== 'dnf');
      const leader = racing.find(c => c.pos === 1) ?? racing[0];
      const avgLapSec = leader?.lastLap && leader.lastLap > 40 ? leader.lastLap : paceRef.current;
      const engLap = currentLapRef.current;
      const anim = animatingRef.current;
      const fl = flagRef.current;
      const underSC = fl === 'sc' || fl === 'vsc';
      const cruise = 1 / paceRef.current;
      const holdGrid = sessionRef.current === 'race' && engLap <= 0 && lightsOnRef.current < 6;

      if (holdGrid) {
        leaderProg.current = 0;
      } else {
        leaderProg.current = stepLeaderProgress(leaderProg.current, Math.max(engLap, 0), dt, anim, {
          underSC,
          cruise,
        });
      }

      const pack: { id: string; t: number; lane: number; dnf: boolean }[] = [];
      for (const c of list) {
        const dnf = c.status === 'dnf';
        if (dnf && carElRef.current[c.id]?.dataset.parked === '1') continue;
        let cur: number;
        let lane: number;
        if (holdGrid) {
          const row = Math.floor((Math.max(1, c.pos) - 1) / 2);
          cur = normalize01(-0.007 - row * 0.014);
          lane = c.pos % 2 === 0 ? 5.6 : -5.6;
        } else if (dnf) {
          cur = displayT.current[c.id] ?? targetTFromGap(leaderProg.current, c.gap ?? 8, avgLapSec, c.pos);
          lane = 14;
        } else {
          const gap = c.gap ?? Math.max(0, (c.pos - 1) * 1.35);
          const visualGap = underSC ? Math.min(gap * 0.28, 10) : Math.min(Math.max(gap, (c.pos - 1) * 0.85), 32);
          const targetT = targetTFromGap(leaderProg.current, visualGap, avgLapSec, c.pos);
          const follow = underSC ? 3.6 : Math.min(2.8, 0.85 + cruise * 8);
          cur = stepDisplayT(displayT.current[c.id] ?? null, targetT, dt, follow);
          lane = packLane(c.pos);
        }
        pack.push({ id: c.id, t: cur, lane, dnf });
      }

      const plen = pathLenRef.current;
      let contact: { a: string; b: string } | null = null;
      if (!holdGrid) {
        pack.sort((a, b) => a.t - b.t);
        for (let i = 0; i < pack.length; i++) {
          if (pack[i].dnf) continue;
          for (let j = i + 1; j < pack.length; j++) {
            if (pack[j].dnf) continue;
            const along = Math.abs(circDelta(pack[i].t, pack[j].t)) * plen;
            if (along > 14) break;
            if (Math.abs(pack[i].lane - pack[j].lane) >= 6.2) continue;
            const trail = circDelta(pack[i].t, pack[j].t) > 0 ? pack[i] : pack[j];
            const alt = freeLane(trail.t, trail.id, pack, plen);
            if (Math.abs(alt - trail.lane) > 0.2) {
              trail.lane = alt;
              continue;
            }
            const push = (14 - along) / plen;
            trail.t = normalize01(trail.t - push);
            if (along < 3.8) contact = { a: pack[i].id, b: pack[j].id };
          }
        }
      }

      if (contactCd.current > 0) contactCd.current -= dt;
      if (contact && !underSC && sessionRef.current === 'race' && contactCd.current <= 0) {
        contactCd.current = 2.8;
        onContactRef.current?.(contact.a, contact.b);
      }

      for (const p of pack) {
        const el = carElRef.current[p.id];
        if (!el) continue;
        displayT.current[p.id] = p.t;
        const prof = profileRef.current;
        const travel = !holdGrid && !p.dnf && prof ? timeToPathT(prof, p.t) : p.t;
        const raw = poseOnLine(path, sfTRef.current, travel, reversedRef.current, holdGrid || p.dnf ? null : prof, p.lane);
        const prevA = displayAngle.current[p.id];
        const ang = prevA == null ? raw.angle : lerpAngle(prevA, raw.angle, expGain(5.4, dt));
        displayAngle.current[p.id] = ang;
        const face = ang;
        poseRef.current[p.id] = { x: raw.x, y: raw.y, angle: face };
        el.setAttribute('transform', `translate(${raw.x.toFixed(2)},${raw.y.toFixed(2)}) rotate(${face.toFixed(2)})`);
        if (p.dnf) {
          el.dataset.parked = '1';
          el.style.opacity = '0.42';
        }
        const badge = el.querySelector('[data-badge]') as SVGGElement | null;
        if (badge) badge.setAttribute('transform', `rotate(${(-face).toFixed(2)})`);
      }

      const C = cam.current;
      const pending = pendingZoom.current;
      if (pending && C.phase === 'idle' && !holdGrid) {
        const a = poseRef.current[pending.attackerId];
        const v = poseRef.current[pending.victimId];
        if (a && v) {
          const mx = (a.x + v.x) / 2;
          const my = (a.y + v.y) / 2;
          const size = 210;
          C.from = { x: C.x, y: C.y, s: C.s };
          C.to = { x: mx - size / 2, y: my - size / 2, s: size };
          C.u = 0;
          C.phase = 'in';
          pendingZoom.current = null;
        }
      }
      if (C.phase === 'in') {
        C.u = Math.min(1, C.u + dt / 0.38);
        if (C.u >= 1) { C.phase = 'hold'; C.hold = 1.25; }
      } else if (C.phase === 'hold') {
        C.hold -= dt;
        if (C.hold <= 0) {
          C.from = { x: C.x, y: C.y, s: C.s };
          C.to = { x: 0, y: 0, s: CIRCUIT_VIEWBOX.w };
          C.u = 0;
          C.phase = 'out';
        }
      } else if (C.phase === 'out') {
        C.u = Math.min(1, C.u + dt / 0.55);
        if (C.u >= 1) C.phase = 'idle';
      } else if (C.phase === 'idle' && focusRef.current) {
        const leadId = (carsRef.current.find(c => c.pos === 1 && c.status !== 'dnf') ?? carsRef.current[0])?.id;
        const p1 = leadId ? poseRef.current[leadId] : undefined;
        if (p1) {
          const size = 200;
          const tx = p1.x - size / 2;
          const ty = p1.y - size / 2;
          C.x += (tx - C.x) * Math.min(1, 3.2 * dt);
          C.y += (ty - C.y) * Math.min(1, 3.2 * dt);
          C.s += (size - C.s) * Math.min(1, 3.2 * dt);
        }
      } else if (C.phase === 'idle' && !focusRef.current && (Math.abs(C.s - CIRCUIT_VIEWBOX.w) > 1 || Math.abs(C.x) > 1)) {
        C.x += (0 - C.x) * Math.min(1, 2.4 * dt);
        C.y += (0 - C.y) * Math.min(1, 2.4 * dt);
        C.s += (CIRCUIT_VIEWBOX.w - C.s) * Math.min(1, 2.4 * dt);
      }
      if (C.phase !== 'idle' || C.u < 1) {
        const e = easeInOut(C.u);
        C.x = C.from.x + (C.to.x - C.from.x) * e;
        C.y = C.from.y + (C.to.y - C.from.y) * e;
        C.s = C.from.s + (C.to.s - C.from.s) * e;
      }
      if (svgRef.current) {
        const vb = `${C.x.toFixed(1)} ${C.y.toFixed(1)} ${C.s.toFixed(1)} ${C.s.toFixed(1)}`;
        svgRef.current.setAttribute('viewBox', vb);
        floorSvgRef.current?.setAttribute('viewBox', vb);
        wallSvgRef.current?.setAttribute('viewBox', vb);
        const z = 1 - Math.min(1, C.s / CIRCUIT_VIEWBOX.w);
        const tilt = 12 + z * 28;
        const yaw = (C.x / CIRCUIT_VIEWBOX.w - 0.5) * z * -8;
        const fit = 0.78 - z * 0.04;
        if (world3dRef.current) {
          world3dRef.current.style.transform = `rotateX(${tilt.toFixed(2)}deg) rotateZ(${yaw.toFixed(2)}deg) scale(${fit.toFixed(3)})`;
        }
        if (stageRef.current) {
          stageRef.current.style.perspective = '900px';
        }
      }

      if (fl === 'sc' && scElRef.current) {
        const leadT = displayT.current[leader?.id ?? ''] ?? 0;
        const want = travelT(sfTRef.current, leadT + 0.045, reversedRef.current);
        scT.current = stepDisplayT(scT.current, want, dt, 4);
        const sp = pointOnPath(path, scT.current);
        const scAng = reversedRef.current ? sp.angle + 180 : sp.angle;
        scElRef.current.setAttribute('transform', `translate(${sp.x.toFixed(1)},${sp.y.toFixed(1)}) rotate(${scAng.toFixed(1)})`);
        scElRef.current.style.display = '';
      } else if (scElRef.current) {
        scElRef.current.style.display = 'none';
      }

      rafRef.current = requestAnimationFrame(frame);
    };

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      running = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [pathD, staticMap]);

  const ordered = useMemo(() => cars.slice().sort((a, b) => a.pos - b.pos), [cars]);
  const progressPct = totalLaps > 0 ? Math.min(100, Math.round((currentLap / totalLaps) * 100)) : 0;
  const theme = THEME_BG[def.theme ?? 'green'] ?? THEME_BG.green;
  const svgId = useId().replace(/:/g, '');
  const { w, h } = CIRCUIT_VIEWBOX;
  const scActive = flag === 'sc';
  const vscActive = flag === 'vsc';
  const yellow = scActive || vscActive || flag === 'yellow';
  const raining = weather === 'wet' || weather === 'light_rain' || weather === 'heavy_rain';
  const night = def.theme === 'night';
  const showChrome = chrome === 'full';

  return (
    <div
      className={clsx(
        'overflow-hidden relative transition-colors duration-500',
        showChrome && 'rounded-2xl border',
        showChrome && (yellow ? 'border-yellow-500/50' : 'border-line'),
      )}
      style={{ background: theme.base }}
    >
      {yellow && (
        <div
          className={clsx(
            'absolute inset-x-0 top-0 z-20 flex items-center justify-center gap-2 py-1.5 text-[13px] font-black uppercase tracking-[0.2em]',
            scActive ? 'bg-yellow-400 text-black animate-pulse' : 'bg-yellow-500/90 text-black',
          )}
        >
          {scActive ? 'Safety Car' : vscActive ? 'Virtual Safety Car' : 'Yellow Flag'}
        </div>
      )}

      {showChrome && (
        <div className={clsx('flex items-center justify-between gap-2 px-3 py-2 border-b border-white/5 text-xs', yellow && 'mt-7')}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {animating && !yellow && <span className="broadcast-live">LIVE</span>}
              <div className="font-bold text-slate-100 truncate">{circuitName ?? 'Circuito'}</div>
            </div>
            <div className="text-[12px] text-ink-dim uppercase tracking-wider">
              {circuitType ?? 'permanent'}
              {circuitCountry ? ` · ${circuitCountry}` : ''}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="display font-black tabular-nums text-accent text-base">
              Giro {currentLap}/{totalLaps}
            </div>
            <div className="h-1 w-24 rounded-full bg-white/10 overflow-hidden mt-0.5 ml-auto">
              <div
                className="h-full bg-accent transition-[width] duration-500 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div
        ref={stageRef}
        className="relative w-full max-h-[min(56vh,34rem)] mx-auto overflow-visible"
        style={{ aspectRatio: `${w} / ${h}`, perspective: '900px' }}
      >
        {yellow && (
          <div className="absolute inset-0 z-10 pointer-events-none bg-yellow-400/10" />
        )}

        <div
          ref={world3dRef}
          className="absolute inset-0"
          style={{
            transformStyle: 'preserve-3d',
            transformOrigin: '50% 50%',
            transform: staticMap ? 'rotateX(16deg) scale(0.78)' : 'rotateX(14deg) scale(0.78)',
          }}
        >
        <svg
          ref={floorSvgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid meet"
          style={{ transform: 'translateZ(0px)' }}
        >
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.46} ry={h * 0.42} fill={theme.glow} opacity="0.7" />
          <path d={pathD} fill="none" stroke="rgba(0,0,0,0.38)" strokeWidth="34" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <svg
          ref={wallSvgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="absolute inset-0 h-full w-full pointer-events-none"
          preserveAspectRatio="xMidYMid meet"
          style={{ transform: 'translateZ(6px)' }}
        >
          <path d={pathD} fill="none" stroke="#141820" strokeWidth="22" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pathD} fill="none" stroke="#2a1a14" strokeWidth="19" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${w} ${h}`}
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="xMidYMid meet"
          style={{ transform: 'translateZ(12px)' }}
        >
          <defs>
            <radialGradient id={`f1-wash-${svgId}`} cx="50%" cy="46%" r="58%">
              <stop offset="0%" stopColor={theme.runoff} stopOpacity="0.55" />
              <stop offset="70%" stopColor={theme.base} stopOpacity="0.2" />
              <stop offset="100%" stopColor={theme.base} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`f1-asp-${svgId}`} x1="12%" y1="8%" x2="88%" y2="92%">
              <stop offset="0%" stopColor="#3a4456" />
              <stop offset="42%" stopColor="#1c2430" />
              <stop offset="100%" stopColor="#10161e" />
            </linearGradient>
            <filter id={`f1-soft-${svgId}`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.2" />
            </filter>
            <filter id="f1-car-glow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="1.8" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="f1-overtake-flash">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {night && (
            <>
              <ellipse cx="92" cy="78" rx="110" ry="58" fill="rgba(255,236,190,0.045)" />
              <ellipse cx="390" cy="360" rx="96" ry="52" fill="rgba(150,180,255,0.05)" />
            </>
          )}

          <path d={pathD} fill="none" stroke="#c81e3a" strokeWidth="24.5" strokeDasharray="6.5 6.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pathD} fill="none" stroke="#f4f4f5" strokeWidth="24.5" strokeDasharray="6.5 6.5" strokeDashoffset="6.5" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pathD} fill="none" stroke={`url(#f1-asp-${svgId})`} strokeWidth="16.8" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pathD} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="17.7" strokeLinejoin="round" strokeLinecap="round" />
          <path d={pathD} fill="none" stroke={`url(#f1-asp-${svgId})`} strokeWidth="15.6" strokeLinejoin="round" strokeLinecap="round" />
          <path
            ref={pathRef}
            d={pathD}
            fill="none"
            stroke={yellow ? '#fde047' : 'rgba(226,232,240,0.38)'}
            strokeWidth="1.05"
            strokeDasharray="2.8 5.8"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {showDirection && dirMarks.map((m, i) => (
            <g
              key={`dir-${i}`}
              transform={`translate(${m.x.toFixed(1)},${m.y.toFixed(1)}) rotate(${m.angle.toFixed(1)})`}
              fill={reversed ? '#ff4655' : '#ffffff'}
            >
              <polygon points="8,0 -4.2,-5.1 -4.2,5.1" transform="translate(-13.6 0)" opacity="0.4" />
              <polygon points="8,0 -4.2,-5.1 -4.2,5.1" opacity="0.72" />
              <polygon points="8,0 -4.2,-5.1 -4.2,5.1" transform="translate(13.6 0)" />
            </g>
          ))}

          <g ref={sfLineRef}>
            <rect x="-3.1" y="-12.4" width="6.2" height="24.8" rx="0.6" fill="rgba(8,10,14,0.55)" />
            {[-3, -2, -1, 0, 1, 2, 3].map(i => (
              <rect
                key={i}
                x={-2.05}
                y={i * 3.2 - 1.6}
                width="4.1"
                height="3.2"
                fill={i % 2 === 0 ? '#f8fafc' : '#0a0c10'}
              />
            ))}
          </g>

          {(def.labels ?? []).map(l => (
            <text key={l.text} x={l.x} y={l.y} fill="rgba(148,163,184,0.4)" fontSize="9" fontWeight="600" textAnchor="middle">
              {l.text}
            </text>
          ))}

          {/* Safety car — position driven via DOM ref */}
          <g
            ref={scElRef}
            style={{ display: 'none' }}
          >
            <rect x={-10} y={-4} width={20} height={8} rx="2" fill="#facc15" stroke="#000" strokeWidth="1.2" />
            <text y={2.5} textAnchor="middle" fontSize="6" fontWeight="900" fill="#000">SC</text>
          </g>

          {[...ordered]
            .sort((a, b) => {
              const dnf = Number(b.status === 'dnf') - Number(a.status === 'dnf');
              if (dnf) return dnf;
              return Number(a.isMine) - Number(b.isMine);
            })
            .map(c => {
              const mine = !!c.isMine;
              const flashing = flashIds.has(c.id);
              const faded = c.status === 'dnf';
              return (
                <g
                  key={c.id}
                  ref={el => { carElRef.current[c.id] = el; }}
                  filter={flashing ? 'url(#f1-overtake-flash)' : mine ? 'url(#f1-car-glow)' : undefined}
                  style={{ willChange: 'transform' }}
                >
                  {flashing && (
                    <circle r="12" fill="none" stroke="#f97316" strokeWidth="1.6" opacity="0.8">
                      <animate attributeName="r" from="7" to="18" dur="0.65s" />
                      <animate attributeName="opacity" from="0.85" to="0" dur="0.65s" />
                    </circle>
                  )}
                  <F1CarGlyph
                    color={c.color}
                    mine={mine}
                    flashing={flashing}
                    number={c.number ?? c.pos}
                    faded={faded}
                  />
                </g>
              );
            })}
        </svg>
        </div>

        {session === 'race' && currentLap <= 0 && lightsOn < 6 && (
          <div className="absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 flex flex-col items-center gap-3 pointer-events-none">
            <div className="flex items-center gap-2 rounded-2xl bg-black/70 px-4 py-3 border border-white/10">
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className={clsx('f1-light', lightsOn > i && 'f1-light-on')} />
              ))}
            </div>
            <div className="display text-xs font-black uppercase tracking-[0.22em] text-white/70">
              {lightsOn === 0 ? 'Griglia' : lightsOn < 5 ? 'Luci' : 'Attesa'}
            </div>
          </div>
        )}
        {showVia && (
          <div className="absolute inset-x-0 top-1/2 z-20 -translate-y-1/2 text-center pointer-events-none">
            <div className="display text-4xl font-black text-white tracking-[0.2em] animate-rise">VIA</div>
          </div>
        )}
        {raining && (
          <div className={clsx('absolute inset-0 pointer-events-none z-10 rain-sheet', weather === 'heavy_rain' && 'opacity-90')} />
        )}
        {night && (
          <>
            <div className="floodlight floodlight-l" />
            <div className="floodlight floodlight-r" />
          </>
        )}
        {cars.some(c => c.status === 'dnf') && (
          <div className="absolute bottom-1.5 left-2 right-2 text-[10px] text-bad/90 font-semibold truncate z-10">
            DNF · {cars.filter(c => c.status === 'dnf').map(c => c.label).join(', ')}
          </div>
        )}
      </div>

      {showChrome && (
      <div className="flex gap-1 overflow-x-auto px-2 py-2 no-scrollbar border-t border-white/5">
        {ordered.map(c => (
          <div
            key={c.id}
            className={clsx(
              'shrink-0 rounded-lg px-2 py-1 text-[12px] font-bold border flex items-center gap-1 transition-all duration-300',
              c.isMine ? 'border-accent bg-accent/15 text-accent' : 'border-white/5 bg-black/40 text-slate-300',
              flashIds.has(c.id) && 'ring-1 ring-orange-400 scale-105',
              c.status === 'dnf' && 'opacity-40 line-through',
            )}
          >
            <span className="h-2 w-2 rounded-sm shrink-0" style={{ background: c.color }} />
            <span className="text-ink-dim tabular-nums">P{c.pos}</span>
            {c.label}
            {(c.posDelta ?? 0) > 0 && (
              <span className="text-ok text-[10px]">↑{c.posDelta}</span>
            )}
            {(c.posDelta ?? 0) < 0 && (
              <span className="text-bad text-[10px]">↓{Math.abs(c.posDelta!)}</span>
            )}
            {c.gap != null && c.pos > 1 && c.status !== 'dnf' && (
              <span className="text-ink-dim tabular-nums">+{c.gap.toFixed(1)}</span>
            )}
          </div>
        ))}
      </div>
      )}
    </div>
  );
}
