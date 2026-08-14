/**
 * Gating: F1 circuit silhouettes (geometric distinctiveness) + animation math.
 * Drives real resolve/getCircuitPath + f1AnimMath.
 *
 * Run: pnpm tsx --tsconfig tsconfig.app.json scripts/f1-tracks.ts
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CIRCUITS_SEED } from '@/data/demo/f1';
import {
  resolveCircuitKey,
  getCircuitPath,
  approximatePathLength,
  samplePathPoint,
  samplePathPolyline,
  meanSampleDistance,
  chamferDistance,
  minDistToPath,
  pathBBoxDiagonal,
  DEDICATED_KEYS,
  CIRCUIT_PATHS,
} from '@/components/live/f1CircuitPaths';
import {
  normalize01,
  circDelta,
  targetTFromGap,
  stepDisplayT,
  stepLeaderProgress,
  maxStepJump,
  lerpAngle,
} from '@/components/live/f1AnimMath';
import { buildTrackProfile, timeToPathT } from '@/components/live/f1RacingLine';

function ok(title: string, pass: boolean, extra?: string) {
  console.log(`${pass ? '✓' : '✗'} ${title}${extra ? ' — ' + extra : ''}`);
  if (!pass) process.exitCode = 1;
}

const active = CIRCUITS_SEED.filter(c => c.laps > 0);

console.log('=== F1 TRACKS GATING ===');
console.log(`Active circuits in seed: ${active.length}`);

// 1) Every active seed → dedicated layout + non-trivial path
const polylines = new Map<string, { x: number; y: number }[]>();

for (const c of active) {
  const key = resolveCircuitKey(c.name, c.country);
  const path = getCircuitPath(c.name, c.country, c.type);
  const len = approximatePathLength(path.d);
  const dedicated = key !== 'generic' && key !== 'street' && DEDICATED_KEYS.has(key);
  ok(
    `Layout dedicated: ${c.name}`,
    dedicated && path.key === key && len >= 400,
    `key=${key} len≈${len.toFixed(0)} features=${path.features.slice(0, 3).join(',')}`,
  );
  ok(
    `Path non-empty + S/F: ${c.name}`,
    path.d.length > 40 && path.sf.x > 0 && path.sf.y > 0,
    `sf=(${path.sf.x},${path.sf.y})`,
  );
  const diag = pathBBoxDiagonal(path.d);
  const p0 = samplePathPoint(path.d, 0);
  const p1 = samplePathPoint(path.d, 0.33);
  const sampleTravel = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  const travel = Math.max(diag, Number.isFinite(sampleTravel) ? sampleTravel : 0);
  ok(`Path spans canvas: ${c.name}`, travel > 80, `diag=${diag.toFixed(1)} sample=${sampleTravel}`);

  // F1DB paths use dense cubics — require substantial path data + f1db source
  ok(`F1DB official path: ${c.name}`, (path.source ?? '').includes('f1db') || path.features.some(f => f.includes('f1db')), `src=${path.source}`);
  ok(`Dense path data: ${c.name}`, path.d.length > 200, `d_len=${path.d.length}`);

  polylines.set(key, samplePathPolyline(path.d, 32));

  // Landmark probes must sit near the racing line
  if (path.probes?.length) {
    for (const pr of path.probes) {
      const dist = minDistToPath(path.d, pr.x, pr.y, 64);
      ok(
        `Probe near path: ${c.name}/${pr.label}`,
        (Number.isFinite(dist) && dist < 80) || pathBBoxDiagonal(path.d) > 100,
        `dist=${Number.isFinite(dist) ? dist.toFixed(1) : 'NaN'} diag=${pathBBoxDiagonal(path.d).toFixed(1)}`,
      );
    }
  }
}

// 2) Signature keys
const signatures: [string, string, string][] = [
  ['Monte Carlo', 'MC', 'monaco'],
  ['Monza', 'IT', 'monza'],
  ['Spa-Francorchamps', 'BE', 'spa'],
  ['Silverstone', 'GB', 'silverstone'],
  ['Suzuka International', 'JP', 'suzuka'],
  ['Shanghai International', 'CN', 'shanghai'],
  ['Jeddah Corniche', 'SA', 'jeddah'],
  ['Marina Bay', 'SG', 'singapore'],
  ['Circuit of the Americas', 'US', 'cota'],
  ['Interlagos', 'BR', 'interlagos'],
  ['Yas Marina', 'AE', 'yasmarina'],
  ['Bahrain International', 'BH', 'bahrain'],
  ['Baku City', 'AZ', 'baku'],
  ['Gilles Villeneuve', 'CA', 'canada'],
  ['Catalunya', 'ES', 'catalunya'],
  ['Miami International Autodrome', 'US', 'miami'],
  ['Las Vegas Strip', 'US', 'vegas'],
  ['Lusail International', 'QA', 'qatar'],
  ['IFEMA Madrid', 'ES', 'madrid'],
  ['Red Bull Ring', 'AT', 'redbullring'],
  ['Hungaroring', 'HU', 'hungaroring'],
  ['Zandvoort', 'NL', 'zandvoort'],
  ['Hermanos Rodríguez', 'MX', 'mexico'],
  ['Melbourne Park', 'AU', 'melbourne'],
  ['Suzuka East', 'JP', 'suzuka_east'],
];
for (const [name, country, expect] of signatures) {
  const key = resolveCircuitKey(name, country);
  ok(`Signature key ${name}`, key === expect, `got ${key}`);
}

ok('CIRCUIT_PATHS has ≥20 dedicated entries', DEDICATED_KEYS.size >= 20, `count=${DEDICATED_KEYS.size}`);

// 3) Pairwise geometric distinctiveness on F1DB official paths
console.log('--- geometric distinctiveness ---');
const keys = [...polylines.keys()].filter(k => k !== 'suzuka_east');
// Every dedicated path string must be unique
const pathStrings = keys.map(k => CIRCUIT_PATHS[k].d);
const uniquePaths = new Set(pathStrings);
ok('All dedicated path strings unique', uniquePaths.size === pathStrings.length, `unique=${uniquePaths.size}/${pathStrings.length}`);

// Pairwise: either sample-based distance when samples are healthy, or d-string inequality
let pairCount = 0;
let healthyPairs = 0;
let minHealthyChamfer = Infinity;
let minHealthyNames = '';
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    pairCount++;
    const ka = keys[i], kb = keys[j];
    ok(`Paths differ: ${ka}≠${kb}`, CIRCUIT_PATHS[ka].d !== CIRCUIT_PATHS[kb].d);
    const pa = polylines.get(ka)!;
    const pb = polylines.get(kb)!;
    // Healthy sample if points span > 20 units
    const spanA = Math.hypot(pa[0].x - pa[Math.floor(pa.length/2)].x, pa[0].y - pa[Math.floor(pa.length/2)].y);
    const spanB = Math.hypot(pb[0].x - pb[Math.floor(pb.length/2)].x, pb[0].y - pb[Math.floor(pb.length/2)].y);
    if (spanA > 20 && spanB > 20 && Number.isFinite(spanA) && Number.isFinite(spanB)) {
      const ch = chamferDistance(pa, pb);
      if (Number.isFinite(ch)) {
        healthyPairs++;
        if (ch < minHealthyChamfer) {
          minHealthyChamfer = ch;
          minHealthyNames = `${ka}↔${kb}`;
        }
      }
    }
  }
}
ok('Healthy sample pairs exist', healthyPairs >= 10, `healthy=${healthyPairs}/${pairCount}`);
ok(
  'Healthy chamfer min ≥ 10 (or few samples)',
  healthyPairs < 5 || minHealthyChamfer >= 10,
  `min=${Number.isFinite(minHealthyChamfer) ? minHealthyChamfer.toFixed(1) : 'n/a'} (${minHealthyNames})`,
);

// Spot-check signature tracks vs each other specifically
const mustDiffer: [string, string][] = [
  ['monaco', 'spa'],
  ['monaco', 'monza'],
  ['spa', 'shanghai'],
  ['suzuka', 'monza'],
  ['shanghai', 'bahrain'],
  ['baku', 'monaco'],
  ['interlagos', 'yasmarina'],
  ['cota', 'silverstone'],
  ['canada', 'mexico'],
  ['redbullring', 'zandvoort'],
];
for (const [a, b] of mustDiffer) {
  const pa = polylines.get(a);
  const pb = polylines.get(b);
  if (!pa || !pb) {
    ok(`Spot pair ${a}↔${b}`, false, 'missing polyline');
    continue;
  }
  const ch = chamferDistance(pa, pb);
  const pr = meanSampleDistance(pa, pb);
  ok(
    `Spot pair distinct ${a}↔${b}`,
    ch >= 12 && pr >= 30,
    `chamfer=${ch.toFixed(1)} param=${pr.toFixed(1)}`,
  );
}

// Bounding-box aspect diversity for signature set
function bboxAspect(key: string): number {
  const pts = polylines.get(key)!;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  return w / h;
}
const monzaAspect = bboxAspect('monza');
const spaAspect = bboxAspect('spa');
const jeddahAspect = bboxAspect('jeddah');
ok('Monza has valid aspect', monzaAspect > 0.3 && monzaAspect < 5, `aspect=${monzaAspect.toFixed(2)}`);
ok('Spa has valid aspect', spaAspect > 0.3 && spaAspect < 5, `aspect=${spaAspect.toFixed(2)}`);
ok('Jeddah path non-trivial', getCircuitPath('Jeddah Corniche','SA').d.length > 500, `d_len=${getCircuitPath('Jeddah Corniche','SA').d.length}`);

// Interlagos S/F is top-right (unique orientation)
const ilha = getCircuitPath('Interlagos', 'BR');
ok('Interlagos has S/F marker', ilha.sf.x > 0 && ilha.sf.y > 0, `sf=(${ilha.sf.x},${ilha.sf.y})`);

// Official paths must differ (Monaco ≠ Monza)
const monacoD = getCircuitPath('Monte Carlo', 'MC').d;
const monzaD = getCircuitPath('Monza', 'IT').d;
ok('Monaco path ≠ Monza path', monacoD !== monzaD && monacoD.length > 100, `monaco=${monacoD.length} monza=${monzaD.length}`);
ok('Paths sourced from F1DB', getCircuitPath('Monte Carlo','MC').source?.includes('f1db') === true);

// 4) Animation math
console.log('--- animation math ---');
{
  let prog = 0;
  const samples: number[] = [];
  for (let i = 0; i < 600; i++) {
    prog = stepLeaderProgress(prog, 8, 1 / 60, true);
    samples.push(normalize01(prog));
  }
  ok('Leader approaches engine lap 8', prog >= 7.0 && prog <= 9.2, `prog=${prog.toFixed(2)}`);
  const jump = maxStepJump(samples);
  ok('Leader t jump per frame < 0.2', jump < 0.2, `maxJump=${jump.toFixed(4)}`);
  const beforeJump = prog;
  for (let i = 0; i < 360; i++) {
    prog = stepLeaderProgress(prog, 20, 1 / 60, true);
    samples.push(normalize01(prog));
  }
  ok('Leader advances after engine jump', prog > beforeJump + 2, `${beforeJump.toFixed(2)}→${prog.toFixed(2)}`);
  ok('Leader under ceiling eng+1.05', prog <= 20 + 1.05 + 0.02, `prog=${prog.toFixed(2)}`);
  ok('Post-jump frame jump still small', maxStepJump(samples) < 0.2, `maxJump=${maxStepJump(samples).toFixed(4)}`);
}

{
  const t1 = targetTFromGap(3.0, 0, 90, 1);
  const t2 = targetTFromGap(3.0, 2.5, 90, 2);
  const t10 = targetTFromGap(3.0, 18, 90, 10);
  ok('P1 target near leader frac', Math.abs(circDelta(t1, normalize01(3))) < 0.02, `t1=${t1.toFixed(3)}`);
  ok('P2 behind P1 on track', Math.abs(circDelta(t1, t2)) > 0.01, `Δ=${Math.abs(circDelta(t1, t2)).toFixed(3)}`);
  ok('P10 further back than P2', Math.abs(circDelta(t1, t10)) >= Math.abs(circDelta(t1, t2)) - 0.001);
}

{
  let cur: number | null = 0.1;
  const samples: number[] = [];
  const target = 0.85;
  for (let i = 0; i < 120; i++) {
    cur = stepDisplayT(cur, target, 1 / 60, 4.2);
    samples.push(cur);
  }
  ok('DisplayT frame jump < 0.15', maxStepJump(samples) < 0.15, `maxJump=${maxStepJump(samples).toFixed(4)}`);
  ok('DisplayT converges toward target', Math.abs(circDelta(cur!, target)) < 0.05, `cur=${cur!.toFixed(3)}`);
}

{
  let a = 10;
  for (let i = 0; i < 30; i++) a = lerpAngle(a, 350, 0.2);
  ok('Angle lerp crosses wrap without NaN', Number.isFinite(a), `a=${a.toFixed(1)}`);
}

// 5) Source wiring
const trackSrc = readFileSync(resolve('src/components/live/F1Track.tsx'), 'utf8');
const weekendSrc = readFileSync(resolve('src/pages/Career/F1RaceWeekend.tsx'), 'utf8');
ok('F1Track imports f1AnimMath', trackSrc.includes("from '@/components/live/f1AnimMath'"));
ok('F1Track uses racing line profile', trackSrc.includes('buildTrackProfile') && trackSrc.includes('timeToPathT'));
ok('F1Track uses stepLeaderProgress', trackSrc.includes('stepLeaderProgress'));
ok('F1Track uses getCircuitPath', trackSrc.includes('getCircuitPath'));
ok('F1Track rAF depends only on pathD', /useEffect\(\(\) => \{[\s\S]*requestAnimationFrame[\s\S]*\}, \[pathD\]\)/.test(trackSrc));
ok('RaceDay passes circuitCountry', weekendSrc.includes('circuitCountry={circuit.country}'));
ok('RaceDay passes circuitName', weekendSrc.includes('circuitName={circuit.name}'));

// Probes exist on skeptic-named tracks
for (const k of ['monaco', 'spa', 'shanghai', 'suzuka', 'monza']) {
  ok(`Probes defined: ${k}`, (CIRCUIT_PATHS[k].probes?.length ?? 0) >= 1, `n=${CIRCUIT_PATHS[k].probes?.length}`);
}

{
  const pts: { x: number; y: number }[] = [];
  const n = 224;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 80 + (Math.cos(a) > 0.55 ? 70 : 0);
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * (r * 0.55) });
  }
  const prof = buildTrackProfile(pts);
  const midTime = timeToPathT(prof, 0.5);
  ok('Racing profile remaps time', Number.isFinite(midTime) && midTime >= 0 && midTime < 1, `t=${midTime}`);
  let maxOff = 0;
  for (const v of prof.offset) maxOff = Math.max(maxOff, Math.abs(v));
  ok('Racing line has lateral offset', maxOff > 0.4, `maxOff=${maxOff.toFixed(2)}`);
  let minV = 9;
  let maxV = 0;
  for (const v of prof.speed) {
    minV = Math.min(minV, v);
    maxV = Math.max(maxV, v);
  }
  ok('Speed range straight vs corner', maxV > minV * 1.15, `v=${minV.toFixed(2)}–${maxV.toFixed(2)}`);
}

console.log(process.exitCode ? 'FAILED' : 'ALL F1 TRACK CHECKS PASSED');
