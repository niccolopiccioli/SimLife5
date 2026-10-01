import type { DifficultyPreset } from '@/types';
import BackButton from '@/components/ui/BackButton';
import { useGameStore } from '@/store/useGameStore';
import { Card } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { VERSION } from '@/config/constants';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';

const DIFFICULTIES: { id: DifficultyPreset; sub: string; color: string }[] = [
  { id: 'Arcade', sub: 'Casual · crescita rapida', color: '#10b981' },
  { id: 'Normale', sub: 'Equilibrio consigliato', color: '#3b82f6' },
  { id: 'Realistico', sub: 'Sfida tattica severa', color: '#f59e0b' },
  { id: 'Hardcore', sub: 'Simulazione estrema', color: '#ef4444' },
];

export default function Settings() {
  const settings = useGameStore(s => s.settings);
  const persist = useGameStore(s => s.persistSettings);
  const savesCount = useGameStore(s => s.saveIndex.length);

  const diffColor = DIFFICULTIES.find(d => d.id === settings.difficulty)?.color ?? '#3b82f6';
  const ACC = diffColor;

  const kpis = [
    { l: 'Difficoltà', v: settings.difficulty, u: '', accent: diffColor, hint: 'Bilanciamento nuove carriere', small: true },
    { l: 'Autosave', v: settings.autosave ? 'ON' : 'OFF', u: '', accent: settings.autosave ? '#34d399' : '#64748b', hint: 'Dopo ogni azione', small: true },
    { l: 'Carriere', v: `${savesCount}`, u: '', accent: '#60a5fa', hint: 'Salvataggi locali', small: false },
    { l: 'Build', v: VERSION, u: '', accent: '#f2c14e', hint: 'Zero backend', small: true },
  ];

  return (
    <div className="h-dvh overflow-y-auto grid-pattern flex flex-col" style={{ '--sport': '59 130 246' } as CSSProperties}>
      {/* Sticky mini toolbar */}
      <div className="sticky top-0 z-30 px-4 sm:px-6 md:px-8 py-3 backdrop-blur-md bg-bg/80 border-b border-white/5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BackButton to="/" />
            <span className="text-[12px] font-bold uppercase tracking-[0.18em] text-ink-dim">Preferenze</span>
          </div>
          <span className="text-[12px] font-black uppercase tracking-[0.14em] px-2 py-1 rounded-full border" style={{ color: ACC, borderColor: `${ACC}44`, backgroundColor: `${ACC}12` }}>
            {settings.difficulty}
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
                  {settings.difficulty}
                </span>
                <span className="text-[12px] font-bold uppercase tracking-wider text-ink-dim px-2.5 py-1.5 rounded-full border border-line bg-bg/40">
                  Autosave {settings.autosave ? 'attivo' : 'spento'}
                </span>
              </div>
              <h2 className="display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[0.98] text-slate-50">
                Impostazioni
              </h2>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <span className="text-slate-300">Difficoltà, salvataggio automatico e dati di sistema.</span>
                <span className="text-ink-dim">·</span>
                <span className="text-slate-400 text-xs">Si applicano alle nuove carriere</span>
              </div>
            </div>

            <div className="xl:w-[300px] shrink-0 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md p-5 flex flex-col gap-4" style={{ borderColor: `${ACC}40` }}>
              <div className="text-[12px] font-bold uppercase tracking-[0.2em] text-ink-dim">Profilo attivo</div>
              <div>
                <div className="display text-3xl font-black text-slate-50 leading-tight" style={{ color: ACC }}>{settings.difficulty}</div>
                <div className="text-sm text-ink-dim mt-1">Autosave {settings.autosave ? 'attivo' : 'disattivato'}</div>
              </div>
              <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              <Button onClick={persist}>Salva impostazioni</Button>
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
              <span className={clsx('font-black tabular-nums leading-none', k.small ? 'display text-2xl md:text-3xl' : 'display text-4xl md:text-5xl')} style={{ color: k.accent }}>{k.v}</span>
              {k.u && <span className="text-xs font-bold text-slate-500">{k.u}</span>}
            </div>
            <div className="relative mt-auto pt-1 text-[13px] leading-snug text-slate-400">{k.hint}</div>
          </div>
        ))}
      </section>

      {/* CONTENUTO */}
      <div className="px-4 md:px-8 py-8 md:py-10">
        <div className="kicker mb-3">Configurazione</div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Difficoltà" subtitle="Bilanciamento di gioco">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DIFFICULTIES.map(d => {
                const active = settings.difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => useGameStore.setState(s => ({ settings: { ...s.settings, difficulty: d.id } }))}
                    className={clsx(
                      'group relative flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all duration-150 overflow-hidden hover:-translate-y-0.5',
                      active ? 'border-transparent' : 'border-line-soft bg-bg hover:border-white/15',
                    )}
                    style={active ? { borderColor: `${d.color}66`, background: `linear-gradient(135deg, ${d.color}1f, transparent 60%)`, boxShadow: `0 12px 32px -16px ${d.color}66` } : undefined}
                  >
                    <span className="h-11 w-11 shrink-0 rounded-lg grid place-items-center font-black" style={{ color: d.color, backgroundColor: `${d.color}12`, border: `1px solid ${d.color}30` }}>
                      {d.id[0]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-sm leading-tight">{d.id}</span>
                      <span className="block text-xs text-ink-muted truncate mt-0.5">{d.sub}</span>
                    </span>
                    {active && (
                      <span className="shrink-0 h-6 w-6 rounded-full grid place-items-center text-xs font-black" style={{ backgroundColor: d.color, color: '#0a0a0f' }}>✓</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between mt-3 p-3.5 rounded-xl border border-line-soft bg-bg">
              <div className="min-w-0">
                <div className="text-sm font-bold">Autosave</div>
                <div className="text-xs text-ink-muted mt-0.5">Salva automaticamente dopo ogni azione</div>
              </div>
              <Toggle value={settings.autosave} onChange={v => useGameStore.setState(s => ({ settings: { ...s.settings, autosave: v } }))} />
            </div>
          </Card>

          <Card title="Sistema" subtitle="Build e archiviazione">
            <div className="space-y-0.5">
              <InfoRow label="Build" value={VERSION} />
              <InfoRow label="Salvataggio" value="Locale · localStorage con chunking + gzip" />
              <InfoRow label="Import/Export" value="JSON da Salvataggi e Impostazioni carriera" />
              <InfoRow label="Dati demo" value="Fittizi · sostituibili con asset reali" />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)} className={clsx('h-6 w-11 rounded-full transition-colors relative shrink-0', value ? 'bg-accent' : 'bg-bg-elevated border border-line')}>
      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all', value ? 'left-[1.4rem]' : 'left-0.5')} />
    </button>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm py-2.5 px-2.5 rounded-lg border border-transparent hover:bg-bg-elevated/60 hover:border-line-soft transition-colors">
      <dt className="text-ink-muted shrink-0">{label}</dt>
      <dd className="text-ink text-right truncate">{value}</dd>
    </div>
  );
}
