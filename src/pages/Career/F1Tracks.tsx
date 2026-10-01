/**
 * Championship circuit gallery — every GP venue, even if the save calendar is older.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { CIRCUITS_SEED } from '@/data/demo/f1';
import { officialGpName } from '@/engine/f1/gpNames';
import { circuitPace } from '@/engine/f1/pace';
import { countryName, formatLapTime } from '@/lib/util/format';
import { F1Track } from '@/components/live/F1Track';
import { F1WorldMap } from '@/pages/Career/F1WorldMap';
import { GameList } from '@/components/ui/GameList';
import type { F1Circuit } from '@/types';

const TRACKS = CIRCUITS_SEED.filter(c => c.laps > 0);

export function F1TracksGallery() {
  const [sel, setSel] = useState(0);
  const [pane, setPane] = useState<'map' | 'gp'>('gp');
  const [resumeWorld, setResumeWorld] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const track = TRACKS[sel] ?? TRACKS[0];
  const pace = useMemo(() => circuitPace(track), [track]);
  const gp = officialGpName(track);

  function openWorld() {
    setPane('map');
    setResumeWorld(n => n + 1);
  }

  // "M" apre/chiude la mappa mondo (default: piste a sinistra + dettaglio GP a destra)
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setPane(p => (p === 'map' ? 'gp' : 'map'));
        if (pane !== 'map') setResumeWorld(n => n + 1);
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [pane]);

  // Riempi la viewport (stessa logica di GameList) così la griglia non deborda.
  useEffect(() => {
    const measure = () => {
      const main = document.querySelector('main');
      const el = rootRef.current;
      if (!main || !el) return;
      const top = el.getBoundingClientRect().top - main.getBoundingClientRect().top;
      el.style.height = `${Math.max(220, main.clientHeight - top - 24)}px`;
    };
    measure();
    const t = setTimeout(measure, 60);
    window.addEventListener('resize', measure);
    return () => { clearTimeout(t); window.removeEventListener('resize', measure); };
  }, []);

  return (
    <div ref={rootRef} className="flex gap-4 min-h-0 overflow-hidden">
      {/* LEFT: elenco piste (scrollabile, frecce) */}
      <div className="w-[19rem] shrink-0 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <span className="kicker">{TRACKS.length} piste</span>
          <button
            type="button"
            onClick={() => { if (pane !== 'map') setResumeWorld(n => n + 1); setPane(p => (p === 'map' ? 'gp' : 'map')); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[12px] font-black uppercase tracking-[0.14em] text-white/70 hover:text-white hover:border-white/25"
          >
            M Mappa
          </button>
        </div>
        <GameList
          className="flex-1 min-h-0"
          items={TRACKS}
          onActivate={(c, i) => { setSel(i); setPane('gp'); }}
          renderItem={(c, i) => {
            const headline = gpHeadline(c);
            return (
              <button
                type="button"
                onClick={() => { setSel(i); setPane('gp'); }}
                className={`w-full text-left px-3 py-2 border-b border-white/8 transition-colors ${i === sel ? 'bg-accent/10' : 'hover:bg-white/5'}`}
              >
                <div className="flex items-center gap-2">
                  <span className="display text-[13px] font-black tabular-nums text-white/40 shrink-0">R{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1 truncate font-bold text-white/90">{headline}</span>
                </div>
                <div className="text-[11px] text-white/40 mt-0.5 truncate">{countryName(c.country)} · {c.laps} giri · {c.lengthKm} km</div>
              </button>
            );
          }}
        />
      </div>

      {/* RIGHT: dettaglio GP oppure mappa mondo */}
      <div className="flex-1 min-w-0 relative">
        {pane === 'map' ? (
          <F1WorldMap
            tracks={TRACKS}
            selected={sel}
            onPick={setSel}
            onEnterGp={() => setPane('gp')}
            resumeWorld={resumeWorld}
          />
        ) : (
          <div className="f1-desk overflow-hidden gp-reveal h-full flex flex-col">
            <div className="f1-hud gp-reveal-hud">
              <div className="min-w-0">
                <div className="text-[12px] font-black uppercase tracking-[0.18em] text-white/35">
                  {TRACKS.length} piste · {countryName(track.country)}
                </div>
                <div className="display text-2xl sm:text-3xl font-black text-white leading-none mt-1">{gp}</div>
                <div className="mt-1 text-sm text-white/45">{track.name}</div>
              </div>
              <div className="flex items-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={openWorld}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[12px] font-black uppercase tracking-[0.14em] text-white/70 hover:text-white hover:border-white/25"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18" />
                    <path d="M12 3a14 14 0 0 1 0 18" />
                    <path d="M12 3a14 14 0 0 0 0 18" />
                  </svg>
                  Mondo
                </button>
                <div className="text-right">
                  <div className="text-[12px] font-black uppercase tracking-[0.16em] text-white/35">Pole ref</div>
                  <div className="display text-xl font-black tabular-nums text-white">{formatLapTime(pace.quali)}</div>
                </div>
              </div>
            </div>
            <div className="gp-reveal-track relative overflow-hidden flex-1 min-h-0">
              <F1Track
                key={track.name}
                cars={[]}
                currentLap={0}
                totalLaps={track.laps}
                circuitName={track.name}
                circuitType={track.type}
                circuitCountry={track.country}
                animating={false}
                chrome="minimal"
                session="quali"
                staticMap
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3">
              <Meta k="Giri" v={track.laps} />
              <Meta k="Lunghezza" v={`${track.lengthKm} km`} />
              <Meta k="Distanza" v={`${(track.laps * track.lengthKm).toFixed(1)} km`} />
              <Meta k="Gara ref" v={formatLapTime(pace.race)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Meta({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/30 px-3 py-2">
      <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/35">{k}</div>
      <div className="display text-lg font-black text-white tabular-nums">{v}</div>
    </div>
  );
}

const TYPE_IT: Record<F1Circuit['type'], string> = {
  street: 'Città',
  permanent: 'Pista',
  hybrid: 'Ibrido',
};

function gpHeadline(circuit: Pick<F1Circuit, 'name' | 'country' | 'gpName'>): string {
  return officialGpName(circuit).replace(/\s+Grand Prix$/i, '').trim();
}

function TrackPlate({
  circuit,
  round,
  active,
  tuned,
  inverted,
  onPick,
}: {
  circuit: Omit<F1Circuit, 'id'>;
  round: number;
  active: boolean;
  tuned: boolean;
  inverted: boolean;
  onPick: () => void;
}) {
  const pace = circuitPace(circuit);
  const headline = gpHeadline(circuit);
  const dist = (circuit.laps * circuit.lengthKm).toFixed(1);

  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={active}
      className={`group relative text-left overflow-hidden rounded-2xl border px-3.5 py-3 transition-colors ${
        active
          ? 'border-accent bg-accent/10'
          : 'border-white/8 bg-[#090b10] hover:border-white/18 hover:bg-white/[0.03]'
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background: active
            ? 'linear-gradient(165deg, rgb(var(--acc) / 0.16), transparent 42%)'
            : 'linear-gradient(165deg, rgba(255,255,255,0.04), transparent 38%)',
        }}
      />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <span className={`display text-[13px] font-black tabular-nums tracking-[0.18em] ${active ? 'text-accent' : 'text-white/40'}`}>
            R{String(round).padStart(2, '0')}
          </span>
          <span className="inline-flex h-6 min-w-[2.15rem] items-center justify-center rounded-md bg-black/40 px-1.5 display text-[12px] font-black tracking-[0.18em] text-white/80 ring-1 ring-white/10">
            {circuit.country}
          </span>
        </div>

        <div className="mt-2.5 display text-[1.35rem] font-black uppercase leading-[0.92] tracking-wide text-white line-clamp-2">
          {headline}
        </div>
        <div className="mt-1 text-[12px] font-black uppercase tracking-[0.22em] text-white/35">
          Grand Prix
        </div>
        <div className="mt-1.5 text-[14px] text-white/55 truncate">
          {circuit.name}
          <span className="text-white/30"> · {countryName(circuit.country)}</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-x-2 border-t border-white/8 pt-2.5">
          <PlateStat k="Giri" v={circuit.laps} />
          <PlateStat k="Km/giro" v={circuit.lengthKm.toFixed(3)} />
          <PlateStat k="Km gara" v={dist} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-x-2">
          <PlateStat k="Pole" v={formatLapTime(pace.quali)} />
          <PlateStat k="Gara" v={formatLapTime(pace.race)} />
          <PlateStat k="Tipo" v={TYPE_IT[circuit.type]} />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[12px] font-black uppercase tracking-[0.14em] text-white/30">
            Sorpassi {circuit.overtaking} · Gomme {circuit.tyreStress}
          </span>
          <span className="flex items-center gap-1.5">
            {inverted && (
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-accent">
                Inverso
              </span>
            )}
            {tuned && (
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-accent">
                S/F ok
              </span>
            )}
          </span>
        </div>
      </div>
    </button>
  );
}

function PlateStat({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/32">{k}</div>
      <div className="display mt-0.5 truncate text-[15px] font-black tabular-nums leading-none text-white">{v}</div>
    </div>
  );
}
