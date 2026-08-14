import { useGameStore } from '@/store/useGameStore';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/ui/Button';
import type { CSSProperties } from 'react';
import { Badge, SportBadge } from '@/components/ui/Avatar';
import { dateLabel } from '@/lib/util/date';

const SPORTS = [
  {
    sport: 'football',
    label: 'Calcio',
    modes: ['Allenatore', 'Giocatore'],
    icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png',
    color: '#34d399',
    deep: '#10b981',
  },
  {
    sport: 'f1',
    label: 'Formula 1',
    modes: ['Pilota', 'Team Principal'],
    icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png',
    color: '#ff4655',
    deep: '#c7192a',
  },
  {
    sport: 'tennis',
    label: 'Tennis',
    modes: ['Giocatore', 'Coach'],
    icon: 'https://img.icons8.com/ios-filled/50/tennis.png',
    color: '#f2c14e',
    deep: '#c79628',
  },
];

const FEATURES = [
  { icon: '▶', title: 'Match & Race Day', body: 'Partite live a tempi, weekend F1 quali→gara, tennis set per set.' },
  { icon: '⚔', title: 'Rivalità & Stampa', body: 'Derby, duelli ranking e conferenze che muovono morale e board.' },
  { icon: '↔', title: 'Mercato vero', body: 'Bid club-to-club, controfferte, scouting con fog-of-war.' },
  { icon: '🏅', title: 'Premi & Record', body: 'Hall of fame, achievement e share card della carriera.' },
];

export default function Home() {
  const navigate = useNavigate();
  const saves = useGameStore(s => s.saveIndex);
  const loadActive = useGameStore(s => s.loadActive);
  const lastSave = saves[0];
  const recent = saves.slice(0, 4);

  return (
    <div className="min-h-full grid-pattern">
      <div className="max-w-5xl mx-auto px-5 py-8 md:py-16 space-y-14">
        <header className="text-center">
          <div className="kicker mb-2">Sports Career Simulator · v0.8.14</div>
          <h1 className="display page-title text-5xl md:text-[64px] font-black leading-[0.95] uppercase">
            Gestisci. Competi.<br />Vinci. <span className="text-gradient">Punto.</span>
          </h1>
          <p className="text-sm text-ink-muted mt-4 max-w-lg mx-auto">
            Simulatore gestionale di carriera per Calcio, Formula 1 e Tennis — sei modalità, mercato,
            motori di simulazione completi e salvataggi locali.
          </p>
          {lastSave && (
            <div className="flex justify-center gap-2 mt-6 flex-wrap">
              <Button
                variant="ghost"
                onClick={() => { loadActive(lastSave.id); navigate(`/career/${lastSave.id}`); }}
              >
                ▶ Continua: {lastSave.controlledEntityName || lastSave.name} · Stagione {lastSave.season}
              </Button>
              <Button variant="subtle" onClick={() => navigate('/saves')}>Tutte le carriere</Button>
            </div>
          )}
        </header>

        {recent.length > 0 && (
          <section>
            <h2 className="display text-lg font-extrabold tracking-wide uppercase mb-3 text-center">Ultime carriere</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recent.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { loadActive(s.id); navigate(`/career/${s.id}`); }}
                  className="text-left card-soft p-4 hover:border-accent/40 transition-colors border border-line"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold truncate">{s.name}</span>
                    <SportBadge sport={s.sport as 'football' | 'f1' | 'tennis'} />
                  </div>
                  <div className="text-xs text-ink-muted">
                    {s.controlledName} · {s.controlledEntityName} · S{s.season}
                  </div>
                  <div className="text-[10px] text-ink-dim mt-1">{s.dateLabel} · aggiornato {dateLabel(s.updatedAt.slice(0, 10))}</div>
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="display text-xl font-extrabold tracking-wide uppercase mb-1 text-center">Scegli uno sport</h2>
          <p className="text-xs text-ink-dim text-center mb-5">Ogni disciplina include due modalità di carriera</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SPORTS.map((s, i) => (
              <Link
                key={s.sport}
                to={`/new?sport=${s.sport}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-bg-card text-left transition-all duration-500 animate-rise hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-24px_var(--card-glow)] hover:border-transparent"
                style={{ '--card-glow': s.color, animationDelay: `${i * 110}ms` } as CSSProperties}
              >
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{ background: `radial-gradient(360px 190px at 50% -15%, ${s.color}26, transparent 70%)` }}
                />
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{ border: `1px solid ${s.color}55`, borderRadius: '1rem' }}
                />

                <div className="relative h-36 flex items-center justify-center overflow-hidden border-b border-line-soft">
                  <div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(165deg, ${s.color}16, transparent 62%)` }}
                  />
                  <div
                    className="absolute -top-14 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full blur-3xl opacity-20 group-hover:opacity-45 transition-opacity duration-500"
                    style={{ background: s.color }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span
                      className="absolute h-16 w-16 rounded-full animate-pulse-ring"
                      style={{ boxShadow: `0 0 0 2px ${s.color}55` }}
                    />
                    <img
                      src={s.icon}
                      alt={s.label}
                      className="relative z-10 w-14 h-14 brightness-0 invert drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)] transition-transform duration-500 group-hover:scale-110 animate-float"
                    />
                  </div>
                  <span
                    className="absolute top-3 right-3 z-10 text-[10px] font-bold uppercase tracking-[0.14em] rounded-full px-2 py-0.5 backdrop-blur-sm"
                    style={{ color: s.color, backgroundColor: `${s.color}12`, border: `1px solid ${s.color}33` }}
                  >
                    {i + 1}. Sport
                  </span>
                </div>

                <div className="relative p-5">
                  <h3 className="display text-lg font-semibold tracking-tight">{s.label}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">Due modalità di carriera</p>
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {s.modes.map(m => (
                      <span
                        key={m}
                        className="text-[11px] font-medium rounded-full px-2.5 py-1"
                        style={{ color: s.color, backgroundColor: `${s.color}12`, border: `1px solid ${s.color}2e` }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 pt-3.5 border-t border-line-soft flex items-center justify-between">
                    <span className="text-xs font-medium text-ink-dim transition-colors group-hover:text-ink">
                      Inizia carriera
                    </span>
                    <span
                      className="h-7 w-7 rounded-full grid place-items-center text-xs font-bold transition-all duration-300 group-hover:translate-x-1"
                      style={{ color: s.color, backgroundColor: `${s.color}14` }}
                    >
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 className="display text-lg font-extrabold tracking-wide uppercase mb-4 text-center">Cosa puoi fare</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FEATURES.map(f => (
              <div key={f.title} className="card-soft p-4 border border-line flex gap-3">
                <span className="text-xl opacity-80">{f.icon}</span>
                <div>
                  <div className="font-semibold text-sm">{f.title}</div>
                  <div className="text-xs text-ink-muted mt-0.5">{f.body}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-center gap-2 mt-6">
            <Badge tone="brand">Zero backend</Badge>
            <Badge tone="soft">Salvataggi locali</Badge>
            <Badge tone="soft">3 sport · 6 modalità</Badge>
          </div>
        </section>
      </div>
    </div>
  );
}
