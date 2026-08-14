/**
 * Clickable Simplemaps world outline. GP countries zoom in and reveal the circuit.
 * Source: https://simplemaps.com/resources/svg-world (MIT).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { officialGpName } from '@/engine/f1/gpNames';
import { countryName } from '@/lib/util/format';
import type { F1Circuit } from '@/types';

const CLASS_ISO: Record<string, string> = {
  Australia: 'AU',
  China: 'CN',
  Japan: 'JP',
  'United States': 'US',
  'United Kingdom': 'GB',
  Italy: 'IT',
  Canada: 'CA',
  Azerbaijan: 'AZ',
};

const TINY: { iso: string; x: number; y: number }[] = [
  { iso: 'MC', x: 1028, y: 233 },
  { iso: 'SG', x: 1618, y: 494 },
];

const WORLD = { x: 0, y: 0, w: 2000, h: 857 };
const ASPECT = WORLD.w / WORLD.h;

type Box = { x: number; y: number; w: number; h: number };
type WorldPath = { d: string; iso: string };

function parseWorldSvg(svg: string): WorldPath[] {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const out: WorldPath[] = [];
  for (const el of Array.from(doc.querySelectorAll('path'))) {
    const d = el.getAttribute('d');
    if (!d) continue;
    const id = el.getAttribute('id') ?? '';
    const cls = el.getAttribute('class') ?? '';
    const iso = /^[A-Z]{2}$/.test(id) ? id : (CLASS_ISO[cls] ?? (cls ? `_${cls}` : ''));
    if (!iso) continue;
    out.push({ d, iso });
  }
  return out;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function ease(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
}

function fitBox(b: Box, pad = 0.32): Box {
  const px = Math.max(18, b.w * pad);
  const py = Math.max(14, b.h * pad);
  let x = b.x - px;
  let y = b.y - py;
  let w = b.w + px * 2;
  let h = b.h + py * 2;
  if (w / h > ASPECT) {
    const nh = w / ASPECT;
    y -= (nh - h) / 2;
    h = nh;
  } else {
    const nw = h * ASPECT;
    x -= (nw - w) / 2;
    w = nw;
  }
  return { x, y, w, h };
}

function measureBoxes(paths: WorldPath[]): Map<string, Box> {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 2000 857');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.cssText = 'position:absolute;left:-9999px;visibility:hidden';
  document.body.appendChild(svg);
  const groups = new Map<string, Box[]>();
  for (const p of paths) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', p.d);
    svg.appendChild(el);
    const raw = el.getBBox();
    el.remove();
    if (!Number.isFinite(raw.width) || raw.width <= 0) continue;
    const list = groups.get(p.iso) ?? [];
    list.push({ x: raw.x, y: raw.y, w: raw.width, h: raw.height });
    groups.set(p.iso, list);
  }
  svg.remove();
  const map = new Map<string, Box>();
  for (const [iso, list] of groups) {
    map.set(iso, list.reduce((a, b) => (a.w * a.h >= b.w * b.h ? a : b)));
  }
  for (const d of TINY) map.set(d.iso, { x: d.x - 20, y: d.y - 16, w: 40, h: 32 });
  return map;
}

export function F1WorldMap({
  tracks,
  selected,
  onPick,
  onEnterGp,
  resumeWorld = 0,
}: {
  tracks: Omit<F1Circuit, 'id'>[];
  selected: number;
  onPick: (index: number) => void;
  onEnterGp: () => void;
  resumeWorld?: number;
}) {
  const [paths, setPaths] = useState<WorldPath[] | null>(null);
  const [boxes, setBoxes] = useState<Map<string, Box>>(new Map());
  const [hover, setHover] = useState<string | null>(null);
  const [vb, setVb] = useState<Box>(WORLD);
  const [zoomU, setZoomU] = useState(0);
  const [diving, setDiving] = useState(false);
  const vbRef = useRef(WORLD);
  const rafRef = useRef(0);
  const enterRef = useRef(onEnterGp);
  enterRef.current = onEnterGp;

  useEffect(() => {
    let live = true;
    fetch('/maps/world.svg')
      .then(r => {
        if (!r.ok) throw new Error('map');
        return r.text();
      })
      .then(svg => {
        if (!live) return;
        const parsed = parseWorldSvg(svg);
        setPaths(parsed);
        setBoxes(measureBoxes(parsed));
      })
      .catch(() => {
        if (live) setPaths([]);
      });
    return () => { live = false; };
  }, []);

  const byCountry = useMemo(() => {
    const map = new Map<string, number[]>();
    tracks.forEach((t, i) => {
      const list = map.get(t.country) ?? [];
      list.push(i);
      map.set(t.country, list);
    });
    return map;
  }, [tracks]);

  const selectedIso = tracks[selected]?.country;
  const hoverIso = hover;
  const focusIso = hoverIso ?? selectedIso;
  const focusIdxs = focusIso ? (byCountry.get(focusIso) ?? []) : [];

  function animateTo(to: Box, ms: number, onDone?: () => void) {
    const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = vbRef.current;
    window.cancelAnimationFrame(rafRef.current);
    if (reduce || ms < 20) {
      vbRef.current = to;
      setVb(to);
      setZoomU(1);
      onDone?.();
      return;
    }
    const t0 = performance.now();
    const step = (now: number) => {
      const u = ease(Math.min(1, (now - t0) / ms));
      const next = {
        x: lerp(from.x, to.x, u),
        y: lerp(from.y, to.y, u),
        w: lerp(from.w, to.w, u),
        h: lerp(from.h, to.h, u),
      };
      vbRef.current = next;
      setVb(next);
      setZoomU(u);
      if (u < 1) rafRef.current = window.requestAnimationFrame(step);
      else onDone?.();
    };
    rafRef.current = window.requestAnimationFrame(step);
  }

  function diveIn(iso: string) {
    const box = boxes.get(iso);
    if (!box || diving) return;
    setDiving(true);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const vanish = fitBox({ x: cx - 3, y: cy - 1.4, w: 6, h: 2.8 }, 0);
    animateTo(vanish, 880, () => enterRef.current());
  }

  useEffect(() => () => window.cancelAnimationFrame(rafRef.current), []);

  const lastResume = useRef(0);
  useEffect(() => {
    if (resumeWorld <= lastResume.current) return;
    lastResume.current = resumeWorld;
    setDiving(false);
    setZoomU(0);
    animateTo(WORLD, 920);
  }, [resumeWorld]);

  function pickCountry(iso: string) {
    const idxs = byCountry.get(iso);
    if (!idxs?.length || diving) return;
    const cur = idxs.indexOf(selected);
    onPick(cur === -1 ? idxs[0] : idxs[(cur + 1) % idxs.length]);
    diveIn(iso);
  }

  const sw = vb.w / WORLD.w;
  const fade = diving ? Math.max(0, 1 - zoomU * 1.08) : 1;

  return (
    <div className="f1-desk overflow-hidden" style={{ opacity: fade, pointerEvents: diving ? 'none' : undefined }}>
      <div className="f1-hud">
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-[0.18em] text-white/35">
            Mappa mondiale
          </div>
          <div className="display text-lg font-black text-white leading-none mt-1">
            {focusIso ? countryName(focusIso) : 'Clicca uno stato'}
          </div>
          <div className="mt-1 text-xs text-white/45">
            {focusIdxs.length
              ? focusIdxs.map(i => officialGpName(tracks[i])).join(' · ')
              : 'Solo gli stati con un GP del calendario sono cliccabili.'}
          </div>
        </div>
        <a
          href="https://simplemaps.com/resources/svg-world"
          target="_blank"
          rel="noreferrer"
          className="text-[10px] font-black uppercase tracking-[0.14em] text-white/30 hover:text-white/60 shrink-0"
        >
          Simplemaps
        </a>
      </div>

      <div className="relative bg-[#07080c] px-2 pb-2 pt-1">
        {!paths && (
          <div className="h-[300px] sm:h-[420px] grid place-items-center text-xs text-white/35">
            Carico mappa…
          </div>
        )}
        {paths && paths.length === 0 && (
          <div className="h-[160px] grid place-items-center text-xs text-white/40">
            Mappa non disponibile.
          </div>
        )}
        {paths && paths.length > 0 && (
          <svg
            viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
            className="w-full h-auto max-h-[min(62vh,560px)]"
            role="img"
            aria-label="Mappa mondiale dei Grand Prix"
          >
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#07080c" />
            {paths.map((p, i) => {
              const live = byCountry.has(p.iso);
              const on = p.iso === selectedIso;
              const hot = p.iso === hoverIso && live;
              return (
                <path
                  key={`${p.iso}-${i}`}
                  d={p.d}
                  fill={on ? 'rgb(var(--acc) / 0.55)' : live ? (hot ? 'rgb(var(--acc) / 0.34)' : 'rgb(var(--acc) / 0.18)') : '#16181f'}
                  stroke={on ? 'rgb(var(--acc))' : '#0b0c10'}
                  strokeWidth={(on ? 1.7 : 0.4) * sw}
                  className={live ? 'cursor-pointer' : undefined}
                  onMouseEnter={() => setHover(p.iso)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => pickCountry(p.iso)}
                >
                  {live && <title>{countryName(p.iso)}</title>}
                </path>
              );
            })}
            {TINY.filter(d => byCountry.has(d.iso)).map(d => {
              const on = d.iso === selectedIso;
              const hot = d.iso === hoverIso;
              return (
                <circle
                  key={d.iso}
                  cx={d.x}
                  cy={d.y}
                  r={(on ? 9 : 7) * Math.max(0.35, sw)}
                  fill={on ? 'rgb(var(--acc))' : hot ? 'rgb(var(--acc) / 0.7)' : 'rgb(var(--acc) / 0.45)'}
                  stroke="#07080c"
                  strokeWidth={1.4 * sw}
                  className="cursor-pointer"
                  onMouseEnter={() => setHover(d.iso)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => pickCountry(d.iso)}
                >
                  <title>{countryName(d.iso)}</title>
                </circle>
              );
            })}
          </svg>
        )}
      </div>

      {selectedIso && (byCountry.get(selectedIso)?.length ?? 0) > 1 && (
        <div className="flex flex-wrap gap-1.5 px-3 py-2 border-t border-white/5">
          {(byCountry.get(selectedIso) ?? []).map(i => (
            <button
              key={tracks[i].name}
              type="button"
              onClick={() => onPick(i)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${
                i === selected ? 'bg-accent text-white' : 'bg-white/5 text-white/60 hover:text-white'
              }`}
            >
              {officialGpName(tracks[i]).replace(/\s+Grand Prix$/i, '')}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
