import { useGameStore } from '@/store/useGameStore';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/ui/Button';
import { Badge, SportBadge } from '@/components/ui/Avatar';
import { dateLabel } from '@/lib/util/date';
import { VERSION } from '@/config/constants';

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
  const activeSports = new Set(saves.map(s => s.sport));

  return (
    <div className="min-h-full grid-pattern">
      <div className="max-w-5xl mx-auto px-5 py-10 md:py-16 space-y-12">
        <header className="text-center">
          <div className="kicker mb-3">Sports Career Simulator · v{VERSION}</div>
          <h1 className="display page-title text-5xl md:text-[64px] font-black leading-[0.95] uppercase">
            Gestisci. Competi.<br />Vinci. <span className="text-gradient">Punto.</span>
          </h1>
          <p className="text-sm text-ink-muted mt-5 max-w-lg mx-auto">
            Simulatore gestionale di carriera per Calcio, Formula 1 e Tennis — sei modalità, mercato,
            motori di simulazione completi e salvataggi locali.
          </p>
          {lastSave && (
            <div className="flex justify-center gap-2.5 mt-7 flex-wrap">
              <Button
                sport={lastSave.sport as 'football' | 'f1' | 'tennis'}
                variant="primary"
                onClick={() => { loadActive(lastSave.id); navigate(`/career/${lastSave.id}`); }}
              >
                ▶ Continua: {lastSave.controlledEntityName || lastSave.name} · S{lastSave.season}
              </Button>
              <Button variant="ghost" onClick={() => navigate('/saves')}>Tutte le carriere</Button>
            </div>
          )}
          {saves.length > 0 && (
            <div className="flex justify-center gap-2 mt-6 flex-wrap">
              <Badge tone="soft">{saves.length} carriera{saves.length === 1 ? '' : 'e'}</Badge>
              {(['football', 'f1', 'tennis'] as const).filter(sp => activeSports.has(sp)).map(sp => (
                <SportBadge key={sp} sport={sp} />
              ))}
            </div>
          )}
        </header>

        {recent.length > 0 && (
          <section>
            <div className="flex items-end justify-between mb-4">
              <div>
                <div className="kicker mb-1">Riprendi da dove eri</div>
                <h2 className="display text-2xl font-black uppercase tracking-wide">Ultime carriere</h2>
              </div>
              <Link to="/saves" className="text-xs font-semibold text-ink-muted hover:text-ink transition-colors">
                Vedi tutte →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recent.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { loadActive(s.id); navigate(`/career/${s.id}`); }}
                  className="text-left card-soft p-4 hover:border-accent/40 transition-all duration-150 border border-line-soft hover:-translate-y-0.5 group"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <SportBadge sport={s.sport as 'football' | 'f1' | 'tennis'} />
                    <Badge tone="soft">S{s.season}</Badge>
                  </div>
                  <div className="font-semibold truncate group-hover:text-accent transition-colors">{s.name}</div>
                  <div className="text-xs text-ink-muted mt-0.5">
                    {s.controlledName} · {s.controlledEntityName}
                  </div>
                  <div className="text-[10px] text-ink-dim mt-2 flex items-center gap-1.5">
                    <span className="tabular-nums">{s.dateLabel}</span>
                    <span>·</span>
                    <span>aggiornato {dateLabel(s.updatedAt.slice(0, 10))}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <div className="mb-4">
            <div className="kicker mb-1">Nuova carriera</div>
            <h2 className="display text-2xl font-black uppercase tracking-wide">Scegli uno sport</h2>
            <p className="text-xs text-ink-dim mt-1">Ogni disciplina include due modalità di carriera</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SPORTS.map((s, i) => (
              <Link
                key={s.sport}
                to={`/new?sport=${s.sport}`}
                className="group relative overflow-hidden rounded-2xl border border-line bg-bg-card text-left transition-all duration-200 hover:-translate-y-1 hover:border-transparent"
                style={{ boxShadow: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 12px 32px -18px rgba(0,0,0,0.8)' }}
              >
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                  style={{ border: `1px solid ${s.color}66`, borderRadius: '1rem' }}
                />
                <div
                  className="relative h-32 flex items-center justify-center overflow-hidden border-b border-line-soft"
                  style={{ background: `linear-gradient(165deg, ${s.color}14, transparent 62%)` }}
                >
                  <img
                    src={s.icon}
                    alt={s.label}
                    className="relative z-10 w-12 h-12 brightness-0 invert transition-transform duration-200 group-hover:scale-105"
                  />
                  <span
                    className="absolute top-3 right-3 z-10 text-[10px] font-bold uppercase tracking-[0.14em] rounded-full px-2 py-0.5"
                    style={{ color: s.color, backgroundColor: `${s.color}0f`, border: `1px solid ${s.color}33` }}
                  >
                    {i + 1}. Sport
                  </span>
                </div>

                <div className="relative p-5">
                  <h3 className="display text-xl font-bold tracking-tight">{s.label}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">Due modalità di carriera</p>
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {s.modes.map(m => (
                      <span
                        key={m}
                        className="text-[11px] font-bold uppercase tracking-[0.05em] rounded-full px-2.5 py-1"
                        style={{ color: s.color, backgroundColor: `${s.color}0f`, border: `1px solid ${s.color}2e` }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                  <div className="mt-4 pt-3.5 border-t border-line-soft flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-muted transition-colors group-hover:text-ink">
                      Inizia carriera
                    </span>
                    <span
                      className="h-7 w-7 rounded-full grid place-items-center text-xs font-bold transition-all duration-200 group-hover:translate-x-1"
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
          <div className="mb-4">
            <div className="kicker mb-1">Il simulatore</div>
            <h2 className="display text-2xl font-black uppercase tracking-wide">Cosa puoi fare</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FEATURES.map(f => (
              <div key={f.title} className="card-soft p-4 flex gap-3 items-start">
                <span className="h-9 w-9 shrink-0 rounded-lg bg-bg-elevated border border-line grid place-items-center text-base">
                  {f.icon}
                </span>
                <div>
                  <div className="font-semibold text-sm">{f.title}</div>
                  <div className="text-xs text-ink-muted mt-0.5 leading-relaxed">{f.body}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mt-6">
            <Badge tone="brand">Zero backend</Badge>
            <Badge tone="soft">Salvataggi locali</Badge>
            <Badge tone="soft">3 sport · 6 modalità</Badge>
          </div>
        </section>
      </div>
    </div>
  );
}
