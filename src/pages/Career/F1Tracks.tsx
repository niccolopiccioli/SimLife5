/**
 * Championship circuit gallery — every GP venue, even if the save calendar is older.
 */
import { useEffect, useMemo, useState } from 'react';
import { CIRCUITS_SEED } from '@/data/demo/f1';
import { officialGpName } from '@/engine/f1/gpNames';
import { circuitPace } from '@/engine/f1/pace';
import { clearStartLineT, getStartLineT, setStartLineT } from '@/engine/f1/startLine';
import { isTrackReversed, setTrackReversed } from '@/engine/f1/trackDirection';
import { countryName, formatLapTime } from '@/lib/util/format';
import { F1Track } from '@/components/live/F1Track';
import { F1WorldMap } from '@/pages/Career/F1WorldMap';
import Button from '@/components/ui/Button';
import type { F1Circuit } from '@/types';

const TRACKS = CIRCUITS_SEED.filter(c => c.laps > 0);

export function F1TracksGallery() {
  const [sel, setSel] = useState(0);
  const [rev, setRev] = useState(0);
  const [sfT, setSfT] = useState(0);
  const [tuned, setTuned] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [pane, setPane] = useState<'map' | 'gp'>('map');
  const [resumeWorld, setResumeWorld] = useState(0);
  const track = TRACKS[sel] ?? TRACKS[0];
  const pace = useMemo(() => circuitPace(track), [track]);
  const gp = officialGpName(track);

  useEffect(() => {
    const stored = getStartLineT(track.name, track.country);
    setTuned(stored != null);
    setSfT(stored ?? 0);
    setReversed(isTrackReversed(track.name, track.country));
  }, [track.name, track.country]);

  function apply(next: number) {
    const t = setStartLineT(track.name, track.country, next);
    setSfT(t);
    setTuned(true);
    setRev(n => n + 1);
  }

  function reset() {
    clearStartLineT(track.name, track.country);
    setTrackReversed(track.name, track.country, false);
    setTuned(false);
    setSfT(0);
    setReversed(false);
    setRev(n => n + 1);
  }

  function applyDir(next: boolean) {
    setTrackReversed(track.name, track.country, next);
    setReversed(next);
    setRev(n => n + 1);
  }

  function openWorld() {
    setPane('map');
    setResumeWorld(n => n + 1);
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <div className={pane === 'map' ? 'relative z-0' : 'absolute inset-0 z-0 overflow-hidden opacity-0 pointer-events-none'}>
          <F1WorldMap
            tracks={TRACKS}
            selected={sel}
            onPick={setSel}
            onEnterGp={() => setPane('gp')}
            resumeWorld={resumeWorld}
          />
        </div>

      {pane === 'gp' && (
      <div className="relative z-10 f1-desk overflow-hidden gp-reveal">
        <div className="f1-hud gp-reveal-hud">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-white/35">
              {TRACKS.length} piste · {countryName(track.country)}
            </div>
            <div className="display text-2xl sm:text-3xl font-black text-white leading-none mt-1">{gp}</div>
            <div className="mt-1 text-sm text-white/45">{track.name}</div>
          </div>
          <div className="flex items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={openWorld}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-white/70 hover:text-white hover:border-white/25"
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
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/35">Pole ref</div>
              <div className="display text-xl font-black tabular-nums text-white">{formatLapTime(pace.quali)}</div>
            </div>
          </div>
        </div>
        <div className="gp-reveal-track relative overflow-hidden">
        <F1Track
          key={`${track.name}-${rev}`}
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
          sfT={tuned ? sfT : undefined}
          reversed={reversed}
          showDirection
        />
        </div>
        <div className="p-3 border-t border-white/5 space-y-3 gp-reveal-tools">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/40">Riga di partenza</div>
              <div className="text-xs text-white/50">
                Sposta la fascia a scacchi su <strong className="text-white">questa</strong> pista.
                {tuned ? ' Salvata su questo browser.' : ' Default del tracciato.'}
              </div>
            </div>
            <div className="display text-lg font-black tabular-nums text-white">
              {(sfT * 100).toFixed(1)}%
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(sfT * 1000)}
            onChange={e => apply(Number(e.target.value) / 1000)}
            className="w-full accent-[rgb(var(--acc))]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="subtle" onClick={() => apply(sfT - 0.02)}>−2%</Button>
            <Button variant="subtle" onClick={() => apply(sfT - 0.005)}>−0.5%</Button>
            <Button variant="subtle" onClick={() => apply(sfT + 0.005)}>+0.5%</Button>
            <Button variant="subtle" onClick={() => apply(sfT + 0.02)}>+2%</Button>
            <Button variant="ghost" onClick={reset} disabled={!tuned && !reversed}>Reset</Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/40">Senso di marcia</div>
              <div className="text-xs text-white/50">
                Una {'>>>'} dopo la partenza indica il verso. Salvato su questa pista.
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant={reversed ? 'ghost' : 'subtle'} onClick={() => applyDir(false)}>
                Originale
              </Button>
              <Button variant={reversed ? 'subtle' : 'ghost'} onClick={() => applyDir(true)}>
                Inverso
              </Button>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 pt-0">
          <Meta k="Giri" v={track.laps} />
          <Meta k="Lunghezza" v={`${track.lengthKm} km`} />
          <Meta k="Distanza" v={`${(track.laps * track.lengthKm).toFixed(1)} km`} />
          <Meta k="Gara ref" v={formatLapTime(pace.race)} />
        </div>
      </div>
      )}
      </div>

      <div className="track-plates grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {TRACKS.map((c, i) => (
          <TrackPlate
            key={c.name}
            circuit={c}
            round={i + 1}
            active={i === sel}
            tuned={getStartLineT(c.name, c.country) != null}
            inverted={isTrackReversed(c.name, c.country)}
            onPick={() => { setSel(i); setPane('gp'); }}
          />
        ))}
      </div>
    </div>
  );
}

function Meta({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="rounded-xl border border-white/8 bg-black/30 px-3 py-2">
      <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/35">{k}</div>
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
          <span className={`display text-[11px] font-black tabular-nums tracking-[0.18em] ${active ? 'text-accent' : 'text-white/40'}`}>
            R{String(round).padStart(2, '0')}
          </span>
          <span className="inline-flex h-6 min-w-[2.15rem] items-center justify-center rounded-md bg-black/40 px-1.5 display text-[10px] font-black tracking-[0.18em] text-white/80 ring-1 ring-white/10">
            {circuit.country}
          </span>
        </div>

        <div className="mt-2.5 display text-[1.35rem] font-black uppercase leading-[0.92] tracking-wide text-white line-clamp-2">
          {headline}
        </div>
        <div className="mt-1 text-[10px] font-black uppercase tracking-[0.22em] text-white/35">
          Grand Prix
        </div>
        <div className="mt-1.5 text-[12px] text-white/55 truncate">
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
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-white/30">
            Sorpassi {circuit.overtaking} · Gomme {circuit.tyreStress}
          </span>
          <span className="flex items-center gap-1.5">
            {inverted && (
              <span className="text-[9px] font-black uppercase tracking-[0.16em] text-accent">
                Inverso
              </span>
            )}
            {tuned && (
              <span className="text-[9px] font-black uppercase tracking-[0.16em] text-accent">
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
      <div className="text-[8px] font-black uppercase tracking-[0.16em] text-white/32">{k}</div>
      <div className="display mt-0.5 truncate text-[13px] font-black tabular-nums leading-none text-white">{v}</div>
    </div>
  );
}
