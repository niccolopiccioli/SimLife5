import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import BackButton from '@/components/ui/BackButton';
import { Card, EmptyState } from '@/components/ui/Card';
import { Avatar, Badge, SportBadge } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { dateLabel } from '@/lib/util/date';
import { importSaveFromFile } from '@/lib/storage/save';
import { useGameStore } from '@/store/useGameStore';

const ACC = '#34d399';

const modeLabel = (m: string) =>
  m === 'football_manager' ? 'Allenatore' :
  m === 'football_player' ? 'Giocatore' :
  m === 'f1_driver' ? 'Pilota' :
  m === 'f1_team_principal' ? 'Team Principal' :
  m === 'tennis_player' ? 'Giocatore' :
  m === 'tennis_coach' ? 'Coach' : m;

const sportColor: Record<string, string> = { football: '#34d399', f1: '#ff4655', tennis: '#f2c14e' };
const SPORT_FILTERS = [
  { value: '', label: 'Tutti', color: '#94a3b8' },
  { value: 'football', label: 'Calcio', color: '#34d399' },
  { value: 'f1', label: 'Formula 1', color: '#ff4655' },
  { value: 'tennis', label: 'Tennis', color: '#f2c14e' },
] as const;

export default function Saves() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const saves = useGameStore(s => s.saveIndex);
  const refresh = useGameStore(s => s.refreshSaveIndex);
  const removeSave = useGameStore(s => s.removeSave);
  const duplicate = useGameStore(s => s.duplicate);
  const loadActive = useGameStore(s => s.loadActive);

  const [sportFilter, setSportFilter] = useState('');
  const [query, setQuery] = useState('');

  const filtered = saves
    .filter(s => !sportFilter || s.sport === sportFilter)
    .filter(s => !query || s.name.toLowerCase().includes(query.toLowerCase()));

  const countBy = (sp: string) => saves.filter(s => s.sport === sp).length;
  const activeModes = new Set(saves.map(s => s.mode));
  const lastUpdate = saves.length > 0 ? dateLabel(saves[0].updatedAt.slice(0, 10)) : '—';

  const kpis = [
    { l: 'Calcio', v: `${countBy('football')}`, u: 'carr.', accent: '#34d399', hint: 'Allenatore · Giocatore' },
    { l: 'Formula 1', v: `${countBy('f1')}`, u: 'carr.', accent: '#ff4655', hint: 'Pilota · Team Principal' },
    { l: 'Tennis', v: `${countBy('tennis')}`, u: 'carr.', accent: '#f2c14e', hint: 'Giocatore · Coach' },
    { l: 'Totale', v: `${saves.length}`, u: 'carr.', accent: '#94a3b8', hint: 'Salvataggi locali' },
  ];

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importSaveFromFile(file);
      refresh();
    } catch {
      alert('File non valido o danneggiato.');
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="h-dvh overflow-y-auto grid-pattern flex flex-col" style={{ '--sport': '52 211 153' } as CSSProperties}>
      {/* Sticky mini toolbar */}
      <div className="sticky top-0 z-30 px-4 sm:px-6 md:px-8 py-3 backdrop-blur-md bg-bg/80 border-b border-white/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BackButton to="/" />
            <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">Gestione salvataggi</span>
          </div>
          <span className="text-[12px] font-black uppercase tracking-[0.14em] px-2 py-1 rounded-full border tabular-nums" style={{ color: ACC, borderColor: `${ACC}44`, backgroundColor: `${ACC}12` }}>
            {filtered.length}/{saves.length}
          </span>
        </div>
      </div>

      {/* HERO */}
      <section
        className="relative overflow-hidden border-b animate-rise"
        style={{ borderColor: `${ACC}35`, boxShadow: `0 40px 100px -48px ${ACC}aa, inset 0 1px 0 rgba(255,255,255,0.06)` }}
      >
        <div className="absolute inset-0" style={{ background: `radial-gradient(1000px 420px at 12% -10%, ${ACC}40, transparent 55%), radial-gradient(800px 360px at 90% 110%, ${ACC}18, transparent 50%), linear-gradient(160deg, #0c1018 0%, #090c12 50%, #07090e 100%)` }} />
        <div className="absolute inset-0 opacity-[0.06] grid-pattern pointer-events-none" />
        <div className="absolute -right-8 top-0 bottom-0 w-[42%] opacity-[0.14] pointer-events-none" style={{ background: `repeating-linear-gradient(-16deg, transparent, transparent 16px, ${ACC} 16px, ${ACC} 17px)` }} />
        <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${ACC}, ${ACC}33)` }} />
        <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${ACC}, transparent)` }} />

        <div className="relative px-4 md:px-8 py-10 md:py-14">
          <div className="flex flex-col xl:flex-row xl:items-center gap-8 xl:gap-14">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-[12px] font-black uppercase tracking-[0.22em] px-3 py-1.5 rounded-full border" style={{ color: ACC, borderColor: `${ACC}55`, backgroundColor: `${ACC}14` }}>
                  Archivio locale
                </span>
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-dim px-2.5 py-1.5 rounded-full border border-line bg-bg/40">
                  {activeModes.size} modalità
                </span>
              </div>
              <h2 className="display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[0.98] text-slate-50">
                Le tue carriere
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <span className="text-slate-300">Continua, duplica, importa o elimina i salvataggi.</span>
                <span className="text-ink-dim">·</span>
                <span className="text-slate-400 text-xs">Ultimo aggiornamento {lastUpdate}</span>
              </div>
              <div className="mt-6 flex gap-2.5 flex-wrap">
                <Button variant="primary" onClick={() => navigate('/new')}>+ Nuova carriera</Button>
                <Button variant="ghost" onClick={() => fileRef.current?.click()}>📥 Importa JSON</Button>
              </div>
              <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
            </div>

            <div className="xl:w-[300px] shrink-0 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md p-5 flex flex-col gap-4" style={{ borderColor: `${ACC}40` }}>
              <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-ink-dim">Salvataggi</div>
              <div>
                <div className="display text-5xl font-black tabular-nums text-slate-50 leading-none">{saves.length}</div>
                <div className="text-base font-bold mt-1.5" style={{ color: ACC }}>carriere totali</div>
              </div>
              <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
                <div className="text-[12px] font-bold uppercase tracking-[0.16em] text-ink-dim">Spazio</div>
                <div className="mt-1 text-sm font-bold text-slate-100">Locale · JSON con chunking</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-b border-line">
        {kpis.map((k, i) => (
          <div
            key={k.l}
            className={clsx(
              'group relative flex flex-col gap-2 bg-bg-card/90 px-5 py-6 md:px-7 md:py-7 min-h-[132px] hover:bg-bg-elevated/50 transition-colors duration-300 border-line',
              'border-b lg:border-b-0',
              i % 2 === 0 ? 'border-r' : '',
              i < 3 ? 'lg:border-r' : 'lg:border-r-0',
            )}
          >
            <div className="absolute inset-x-0 top-0 h-[2px] pointer-events-none" style={{ background: `linear-gradient(90deg, transparent, ${k.accent}, transparent)` }} />
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl opacity-25 pointer-events-none group-hover:opacity-40 transition-opacity" style={{ background: k.accent }} />
            <div className="relative text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">{k.l}</div>
            <div className="relative flex items-baseline gap-1.5 flex-wrap">
              <span className="display text-4xl md:text-5xl font-black tabular-nums leading-none" style={{ color: k.accent }}>{k.v}</span>
              <span className="text-xs font-bold text-slate-500">{k.u}</span>
            </div>
            <div className="relative mt-auto pt-1 text-[13px] leading-snug text-slate-400">{k.hint}</div>
          </div>
        ))}
      </section>

      {/* CONTENUTO */}
      <div className="px-4 md:px-8 py-8 md:py-10 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {SPORT_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setSportFilter(f.value)}
                className={clsx(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-bold border transition-colors duration-150',
                  sportFilter === f.value
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : 'border-line text-ink-muted hover:text-ink hover:bg-bg-elevated',
                )}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: f.color }} />
                {f.label}
              </button>
            ))}
          </div>
          <input
            className="input max-w-[220px] py-2 text-xs"
            placeholder="Cerca per nome…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>

        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              title={saves.length === 0 ? 'Nessuna carriera' : 'Nessun risultato'}
              hint={saves.length === 0 ? 'Inizia con «Nuova carriera».' : 'Prova a cambiare filtro o ricerca.'}
              action={saves.length === 0 ? <Button onClick={() => navigate('/new')}>Crea carriera</Button> : undefined}
            />
          </Card>
        ) : (
          <div>
            <div className="kicker mb-3">Risultati · {filtered.length}</div>
            <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
              {filtered.map(s => {
                const c = sportColor[s.sport] ?? '#94a3b8';
                return (
                  <li key={s.id} className="group relative flex flex-col gap-3 p-4 md:p-5 rounded-2xl border border-line-soft bg-bg-card overflow-hidden hover:border-white/15 hover:-translate-y-0.5 transition-all duration-150">
                    <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: `linear-gradient(90deg, transparent, ${c}88, transparent)` }} />
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar kind="club" seed={s.id} label={s.name.slice(0, 2).toUpperCase()} size={48} ring={s.thumbnailColor} />
                      <div className="flex-1 min-w-0">
                        <div className="font-black text-lg truncate group-hover:text-accent transition-colors">{s.name}</div>
                        <div className="text-xs text-ink-muted mt-0.5 truncate tabular-nums">
                          {s.controlledName} · Stagione {s.season} · {dateLabel(s.dateLabel)}
                        </div>
                      </div>
                      <SportBadge sport={s.sport as 'football' | 'f1' | 'tennis'} />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Badge tone="soft">{modeLabel(s.mode)}</Badge>
                      {s.controlledEntityName && <Badge tone="brand">{s.controlledEntityName}</Badge>}
                    </div>
                    <div className="flex items-center gap-2 pt-3 border-t border-line-soft">
                      <Button sport={s.sport as 'football' | 'f1' | 'tennis'} variant="primary" onClick={() => { loadActive(s.id); navigate(`/career/${s.id}`); }}>
                        Continua →
                      </Button>
                      <span className="flex-1" />
                      <Button variant="subtle" onClick={() => duplicate(s.id)}>Duplica</Button>
                      <Button variant="danger" onClick={() => {
                        if (window.confirm(`Eliminare definitivamente la carriera "${s.name}"?`)) {
                          removeSave(s.id);
                        }
                      }}>Elimina</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
