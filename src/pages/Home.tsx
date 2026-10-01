import { Link, useNavigate } from 'react-router-dom';
import type { CSSProperties } from 'react';
import { useGameStore } from '@/store/useGameStore';
import Button from '@/components/ui/Button';
import { Badge, SportBadge } from '@/components/ui/Avatar';
import { VERSION } from '@/config/constants';

/**
 * Home in un'unica schermata (no scroll su desktop):
 * hero brand + payoff a sinistra, menu rapido a icone a destra,
 * quick-start sport in basso.
 */

const SPORTS = [
  {
    sport: 'football',
    label: 'Calcio',
    modes: 'Allenatore · Giocatore',
    icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png',
    color: '#34d399',
  },
  {
    sport: 'f1',
    label: 'Formula 1',
    modes: 'Pilota · Team Principal',
    icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png',
    color: '#ff4655',
  },
  {
    sport: 'tennis',
    label: 'Tennis',
    modes: 'Giocatore · Coach',
    icon: 'https://img.icons8.com/ios-filled/50/tennis.png',
    color: '#f2c14e',
  },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5.5v13l11-6.5z',
  db: 'M12 3c4.4 0 8 1.1 8 2.5S16.4 8 12 8 4 6.9 4 5.5 7.6 3 12 3zM4 5.5V12c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5.5M4 12v6.5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V12',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
};

function Monogram({ size = 64 }: { size?: number }) {
  return (
    <span
      className="relative grid shrink-0 place-items-center rounded-2xl border border-accent/40 display font-black"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: 'linear-gradient(145deg, rgb(var(--acc) / 0.35), rgb(var(--acc) / 0.08))',
        boxShadow: '0 16px 44px -16px rgb(var(--acc) / 0.55), inset 0 1px 0 rgba(255,255,255,0.12)',
        color: '#fff',
      }}
    >
      SC
      <span className="absolute -inset-1 rounded-[1.1rem] animate-pulse-ring pointer-events-none" style={{ border: '1px solid rgb(var(--acc) / 0.5)' }} />
    </span>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const saves = useGameStore(s => s.saveIndex);
  const loadActive = useGameStore(s => s.loadActive);
  const lastSave = saves[0];
  const activeSports = (['football', 'f1', 'tennis'] as const).filter(sp => saves.some(s => s.sport === sp));
  const lastSportColor = SPORTS.find(s => s.sport === lastSave?.sport)?.color ?? 'rgb(var(--acc))';

  const tiles = [
    { id: 'new', to: '/new', icon: ICONS.plus, label: 'Nuova carriera', sub: 'Sport · modalità · profilo', color: 'rgb(var(--acc))' },
    { id: 'db', to: '/database', icon: ICONS.db, label: 'Database', sub: 'Club · piloti · ranking', color: '#c084fc' },
    { id: 'settings', to: '/settings', icon: ICONS.gear, label: 'Impostazioni', sub: 'Autosave · dati', color: '#94a3b8' },
    { id: 'how', to: '/guida', icon: ICONS.spark, label: 'Come funziona', sub: 'Motori · mercato · live', color: '#f2c14e' },
  ];

  return (
    <div className="h-dvh overflow-y-auto lg:overflow-hidden grid-pattern flex flex-col">
      <div className="w-full flex-1 min-h-0 px-6 md:px-10 py-6 flex flex-col justify-center gap-6 md:gap-8">
        {/* ============ HERO: brand a sinistra, menu a icone a destra ============ */}
        <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 items-center min-h-0 lg:overflow-hidden">
          <div className="min-w-0 min-h-0">
            <div className="flex items-center gap-4">
              <Monogram />
              <div className="kicker">Sports Career Simulator · v{VERSION}</div>
            </div>
            <h1 className="display page-title text-4xl md:text-6xl xl:text-[clamp(3.75rem,4vw+4vh,6rem)] font-black leading-[0.95] uppercase mt-5">
              Gestisci. Competi.<br />Vinci. <span className="text-gradient">Punto.</span>
            </h1>
            <p className="text-sm text-ink-muted mt-4 max-w-xl leading-relaxed">
              Simulatore gestionale di carriera per Calcio, Formula 1 e Tennis — sei modalità, mercato,
              motori di simulazione completi e salvataggi locali.
            </p>
            <div className="flex gap-2.5 mt-6 flex-wrap">
              {lastSave && (
                <Button
                  sport={lastSave.sport as 'football' | 'f1' | 'tennis'}
                  variant="primary"
                  onClick={() => { loadActive(lastSave.id); navigate(`/career/${lastSave.id}`); }}
                >
                  ▶ Continua: {lastSave.controlledEntityName || lastSave.name} · S{lastSave.season}
                </Button>
              )}
              {!lastSave && (
                <Button variant="primary" onClick={() => navigate('/new')}>
                  + Nuova carriera
                </Button>
              )}
            </div>
            {saves.length > 0 && (
              <div className="flex gap-2 mt-5 flex-wrap items-center">
                <Badge tone="soft">{saves.length} carriera{saves.length === 1 ? '' : 'e'}</Badge>
                {activeSports.map(sp => (
                  <SportBadge key={sp} sport={sp} />
                ))}
              </div>
            )}
          </div>

          {/* Menu rapido a icone */}
          <nav aria-label="Accesso rapido" className="min-w-0 min-h-0 rounded-2xl border border-line bg-bg-card/80 backdrop-blur p-5" style={{ boxShadow: '0 24px 60px -30px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.05)' }}>
            <div className="flex items-center justify-between mb-3.5 px-1">
              <span className="kicker">Accesso rapido</span>
              <span className="h-2 w-2 rounded-full bg-ok animate-soft-pulse" title="Pronto" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {lastSave ? (
                <button
                  type="button"
                  onClick={() => { loadActive(lastSave.id); navigate(`/career/${lastSave.id}`); }}
                  className="group col-span-2 flex items-center gap-3 rounded-xl border p-4 text-left transition-all duration-150 hover:-translate-y-0.5"
                  style={{ borderColor: `${lastSportColor}55`, background: `linear-gradient(135deg, ${lastSportColor}1f, transparent 60%)` } as CSSProperties}
                >
                  <span className="h-12 w-12 shrink-0 rounded-xl grid place-items-center" style={{ color: lastSportColor, backgroundColor: `${lastSportColor}14`, border: `1px solid ${lastSportColor}40` }}>
                    <Icon d={ICONS.play} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-[15px]">Continua</span>
                    <span className="block text-[13px] text-ink-muted truncate mt-px">
                      {lastSave.controlledEntityName || lastSave.name} · Stagione {lastSave.season}
                    </span>
                  </span>
                  <span className="shrink-0 transition-transform duration-150 group-hover:translate-x-1" style={{ color: lastSportColor }}>→</span>
                </button>
              ) : (
                <div className="col-span-2 flex items-center gap-3 rounded-xl border border-dashed border-line p-4 opacity-70">
                  <span className="h-12 w-12 shrink-0 rounded-xl grid place-items-center bg-bg-elevated border border-line text-ink-dim">
                    <Icon d={ICONS.play} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-[15px]">Continua</span>
                    <span className="block text-xs text-ink-muted mt-px">Crea la prima carriera per iniziare</span>
                  </span>
                </div>
              )}
              {tiles.map(t => (
                <Link
                  key={t.id}
                  to={t.to}
                  className="group relative flex items-center gap-2.5 rounded-xl border border-line-soft bg-bg p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-white/15 overflow-hidden"
                >
                  <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: `linear-gradient(90deg, transparent, ${t.color}88, transparent)` }} />
                  <span className="h-11 w-11 shrink-0 rounded-lg grid place-items-center" style={{ color: t.color, backgroundColor: `${t.color}12`, border: `1px solid ${t.color}30` }}>
                    <Icon d={t.icon} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-sm leading-tight truncate">{t.label}</span>
                    <span className="block text-[13px] text-ink-muted truncate mt-px">{t.sub}</span>
                  </span>
                </Link>
              ))}
              {/* Sesta cella: tutte le carriere */}
              <Link
                to="/saves"
                className="group relative flex items-center gap-2.5 rounded-xl border border-line-soft bg-bg p-3.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-white/15 overflow-hidden"
              >
                <span className="absolute inset-x-0 top-0 h-px opacity-0 group-hover:opacity-100 transition-opacity" style={{ background: 'linear-gradient(90deg, transparent, rgba(52,211,153,0.53), transparent)' }} />
                <span
                  className="h-11 w-11 shrink-0 rounded-lg grid place-items-center border"
                  style={{
                    color: '#34d399',
                    backgroundColor: '#34d39912',
                    borderColor: '#34d39930',
                  }}
                >
                  <Icon d="M4 6h16M4 12h16M4 18h10" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-sm leading-tight truncate">Tutte le carriere</span>
                  <span className="block text-[13px] text-ink-muted truncate mt-px">Elenco completo</span>
                </span>
              </Link>
            </div>
          </nav>
        </section>

        {/* ============ SPORT QUICK START COMPATTO ============ */}
        <section className="shrink-0">
          <div className="flex items-baseline gap-3 mb-3">
            <span className="kicker">Nuova carriera</span>
            <span className="text-xs text-ink-dim">Parti da uno sport</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SPORTS.map(s => (
              <Link
                key={s.sport}
                to={`/new?sport=${s.sport}`}
                className="group relative overflow-hidden rounded-xl border border-line bg-bg-card transition-all duration-200 hover:-translate-y-0.5"
              >
                <div className="absolute inset-x-0 top-0 h-[2px] opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${s.color}, transparent)` }} />
                <div className="flex items-center gap-4 p-6">
                  <span className="relative grid place-items-center shrink-0">
                    <span className="absolute h-16 w-16 rounded-full blur-xl" style={{ background: s.color, opacity: 0.22 }} />
                    <span className="relative h-16 w-16 rounded-2xl grid place-items-center border transition-transform duration-200 group-hover:scale-105" style={{ backgroundColor: `${s.color}12`, borderColor: `${s.color}40` }}>
                      <img src={s.icon} alt={s.label} className="w-9 h-9 brightness-0 invert" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="display text-2xl font-bold tracking-tight block leading-tight">{s.label}</span>
                    <span className="block text-sm text-ink-muted truncate mt-1">{s.modes}</span>
                  </span>
                  <span className="shrink-0 h-10 w-10 rounded-full grid place-items-center text-sm font-bold transition-all duration-200 group-hover:translate-x-1" style={{ color: s.color, backgroundColor: `${s.color}14` }}>
                    →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
