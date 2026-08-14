/**
 * Merged difficulty + identity step for new career.
 * Packages and attr budgets drive real starting stats via lib/career/identity.
 */
import { useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import type { CareerMode, DifficultyPreset, Sport } from '@/types';
import {
  attrBudgetFor,
  defaultAttrs,
  defaultPackageId,
  difficultyMechanics,
  packagesForMode,
  packageById,
  previewIdentityStats,
  sumAttrs,
} from '@/lib/career/identity';

export interface ProfiloDraftSlice {
  sport?: Sport;
  mode?: CareerMode;
  difficulty: DifficultyPreset;
  packageId?: string;
  // names
  manager?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    nationality?: string;
    age?: number;
    attributes?: Record<string, number>;
    philosophy?: string;
    reputation?: number;
  };
  fpName?: string;
  fpLast?: string;
  fpNationality?: string;
  fpAge?: number;
  fpPosition?: string;
  fpArchetype?: string;
  fpAttrs?: Record<string, number>;
  fdName?: string;
  fdLast?: string;
  fdNationality?: string;
  fdNumber?: number;
  fdAcademy?: string;
  fdAttrs?: Record<string, number>;
  tpName?: string;
  tpLast?: string;
  tpNationality?: string;
  tpAge?: number;
  tpPlayStyle?: string;
  tpAttrs?: Record<string, number>;
  tcPlayerToCoachId?: string;
  fpConfirmed?: boolean;
  fdConfirmed?: boolean;
  tpConfirmed?: boolean;
}

const DIFFS: DifficultyPreset[] = ['Arcade', 'Normale', 'Realistico', 'Hardcore'];

const DIFF_TONE: Record<DifficultyPreset, { color: string; blurb: string }> = {
  Arcade: { color: '#10b981', blurb: 'Più punti attributo, IA morbida, crescita rapida' },
  Normale: { color: '#3b82f6', blurb: 'Bilanciamento consigliato' },
  Realistico: { color: '#f59e0b', blurb: 'Meno punti, IA forte, finanze severe' },
  Hardcore: { color: '#ef4444', blurb: 'Budget attributi minimo, zero sconti' },
};

const SPORT_COLOR: Record<Sport, string> = {
  football: '#34d399',
  f1: '#ff4655',
  tennis: '#f2c14e',
};

function attrKeysForMode(mode: CareerMode): { key: string; label: string }[] {
  switch (mode) {
    case 'football_player':
      return [
        { key: 'pac', label: 'Velocità' },
        { key: 'sho', label: 'Tiro' },
        { key: 'pas', label: 'Passaggio' },
        { key: 'dri', label: 'Dribbling' },
        { key: 'def', label: 'Difesa' },
        { key: 'phy', label: 'Fisico' },
      ];
    case 'f1_driver':
      return [
        { key: 'exp', label: 'Esperienza' },
        { key: 'rac', label: 'Gara' },
        { key: 'awa', label: 'Consapevolezza' },
        { key: 'pac', label: 'Puro speed' },
      ];
    case 'tennis_player':
      return [
        { key: 'for', label: 'Dritto' },
        { key: 'bh', label: 'Rovescio' },
        { key: 'srv', label: 'Servizio' },
        { key: 'vol', label: 'Volo' },
        { key: 'spd', label: 'Velocità' },
        { key: 'stam', label: 'Resistenza' },
      ];
    case 'f1_team_principal':
      return [
        { key: 'leadership', label: 'Leadership' },
        { key: 'engineering', label: 'Engineering' },
        { key: 'finance', label: 'Finanze' },
        { key: 'strategy', label: 'Strategia' },
        { key: 'scouting', label: 'Scouting' },
      ];
    case 'tennis_coach':
      return [
        { key: 'mental', label: 'Mentale' },
        { key: 'tactical', label: 'Tattico' },
        { key: 'physical', label: 'Fisico' },
        { key: 'scouting', label: 'Scouting' },
        { key: 'media', label: 'Media' },
      ];
    case 'football_manager':
    default:
      return [
        { key: 'tactics', label: 'Tattica' },
        { key: 'management', label: 'Gestione' },
        { key: 'youth', label: 'Giovanili' },
        { key: 'transfers', label: 'Mercato' },
        { key: 'fitness', label: 'Preparazione' },
      ];
  }
}

function readAttrs(draft: ProfiloDraftSlice, mode: CareerMode): Record<string, number> {
  if (mode === 'football_player') return draft.fpAttrs ?? {};
  if (mode === 'f1_driver') return draft.fdAttrs ?? {};
  if (mode === 'tennis_player') return draft.tpAttrs ?? {};
  return draft.manager?.attributes ?? {};
}

function writeAttrsPatch(mode: CareerMode, attrs: Record<string, number>): Partial<ProfiloDraftSlice> {
  if (mode === 'football_player') return { fpAttrs: attrs };
  if (mode === 'f1_driver') return { fdAttrs: attrs };
  if (mode === 'tennis_player') return { tpAttrs: attrs };
  return { manager: { ...(undefined as any), attributes: attrs } };
}

export default function StepProfilo({
  draft,
  tennisPlayers,
  onChange,
  onNext,
}: {
  draft: ProfiloDraftSlice;
  tennisPlayers?: { id: string; firstName: string; lastName: string; ranking: number; nationality: string }[];
  onChange: (patch: Partial<ProfiloDraftSlice>) => void;
  onNext: (patch: Partial<ProfiloDraftSlice>) => void;
}) {
  const mode = draft.mode!;
  const sport = draft.sport ?? 'football';
  const accent = SPORT_COLOR[sport];
  const packages = packagesForMode(mode);
  const budget = attrBudgetFor(draft.difficulty);
  const keys = attrKeysForMode(mode);

  const [packageId, setPackageId] = useState(() => draft.packageId || defaultPackageId(mode));
  const [attrs, setAttrs] = useState<Record<string, number>>(() => {
    const existing = readAttrs(draft, mode);
    if (sumAttrs(existing) > 0) return { ...existing };
    return defaultAttrs(keys.map(k => k.key), budget);
  });

  // name fields
  const isManager = mode === 'football_manager' || mode === 'f1_team_principal' || mode === 'tennis_coach';
  const [first, setFirst] = useState(() =>
    isManager ? (draft.manager?.firstName ?? '') : mode === 'football_player' ? (draft.fpName ?? '') : mode === 'f1_driver' ? (draft.fdName ?? '') : (draft.tpName ?? ''),
  );
  const [last, setLast] = useState(() =>
    isManager ? (draft.manager?.lastName ?? '') : mode === 'football_player' ? (draft.fpLast ?? '') : mode === 'f1_driver' ? (draft.fdLast ?? '') : (draft.tpLast ?? ''),
  );
  const [nat, setNat] = useState(() =>
    isManager ? (draft.manager?.nationality ?? 'IT') : mode === 'football_player' ? (draft.fpNationality ?? 'IT') : mode === 'f1_driver' ? (draft.fdNationality ?? 'IT') : (draft.tpNationality ?? 'IT'),
  );
  const [number, setNumber] = useState(draft.fdNumber ?? 33);
  const [coachId, setCoachId] = useState(draft.tcPlayerToCoachId ?? '');

  // Re-seed attrs when difficulty changes (rebalance to new budget)
  useEffect(() => {
    setAttrs(prev => {
      const spent = sumAttrs(prev);
      if (spent === 0) return defaultAttrs(keys.map(k => k.key), budget);
      if (spent <= budget) return prev;
      const scale = budget / spent;
      const next: Record<string, number> = {};
      for (const k of Object.keys(prev)) next[k] = Math.max(0, Math.round(prev[k] * scale));
      return next;
    });
  }, [draft.difficulty]); // eslint-disable-line react-hooks/exhaustive-deps

  const spent = sumAttrs(attrs);
  const remaining = budget - spent;
  const preview = useMemo(
    () => previewIdentityStats(mode, packageId, draft.difficulty, attrs),
    [mode, packageId, draft.difficulty, attrs],
  );
  const pkg = packageById(packageId);
  const mech = difficultyMechanics(draft.difficulty);

  function adj(key: string, delta: number) {
    setAttrs(prev => {
      const cur = prev[key] || 0;
      const next = cur + delta;
      if (next < 0 || next > 20) return prev;
      if (delta > 0 && remaining <= 0) return prev;
      return { ...prev, [key]: next };
    });
  }

  function emitPatch(): Partial<ProfiloDraftSlice> {
    const base: Partial<ProfiloDraftSlice> = {
      packageId,
      difficulty: draft.difficulty,
    };
    if (mode === 'football_manager' || mode === 'f1_team_principal' || mode === 'tennis_coach') {
      return {
        ...base,
        manager: {
          ...draft.manager,
          firstName: first,
          lastName: last,
          nationality: nat,
          attributes: attrs,
          philosophy: packageId,
          reputation: preview.reputation,
        },
        tcPlayerToCoachId: mode === 'tennis_coach' ? coachId : draft.tcPlayerToCoachId,
      };
    }
    if (mode === 'football_player') {
      return {
        ...base,
        fpName: first,
        fpLast: last,
        fpNationality: nat,
        fpAttrs: attrs,
        fpArchetype: packageId,
        fpConfirmed: true,
        fpPosition: pkg?.position,
      };
    }
    if (mode === 'f1_driver') {
      return {
        ...base,
        fdName: first,
        fdLast: last,
        fdNationality: nat,
        fdNumber: number,
        fdAttrs: attrs,
        fdAcademy: packageId,
        fdConfirmed: true,
      };
    }
    return {
      ...base,
      tpName: first,
      tpLast: last,
      tpNationality: nat,
      tpAttrs: attrs,
      tpPlayStyle: packageId,
      tpConfirmed: true,
    };
  }

  const canContinue =
    first.trim().length > 0
    && last.trim().length > 0
    && remaining === 0
    && !!packageId
    && (mode !== 'tennis_coach' || !!coachId);

  const needsName = mode !== 'tennis_coach' || true;

  return (
    <div className="w-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 min-h-0">
        {/* LEFT: difficulty + package + identity */}
        <div className="xl:col-span-8 flex flex-col gap-3 min-w-0">
          {/* Difficulty strip */}
          <section className="rounded-2xl border border-line bg-bg-card/80 p-3 sm:p-4 shrink-0">
            <div className="flex items-end justify-between gap-2 mb-3">
              <div>
                <div className="kicker">Difficoltà</div>
                <h3 className="display text-lg font-black">Quanto sarà dura la carriera</h3>
              </div>
              <span className="text-[10px] font-bold text-ink-dim">Impatta punti attributo + motori di sim</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {DIFFS.map(d => {
                const tone = DIFF_TONE[d];
                const selected = draft.difficulty === d;
                const pts = attrBudgetFor(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onChange({ difficulty: d })}
                    className={clsx(
                      'relative rounded-xl border p-3 text-left transition-all',
                      selected ? 'scale-[1.02]' : 'hover:border-white/20',
                    )}
                    style={{
                      borderColor: selected ? `${tone.color}cc` : 'rgba(255,255,255,0.08)',
                      background: selected
                        ? `linear-gradient(160deg, ${tone.color}33, transparent 70%)`
                        : 'rgba(0,0,0,0.2)',
                      boxShadow: selected ? `0 12px 32px -18px ${tone.color}` : undefined,
                    }}
                  >
                    <div className="text-sm font-black" style={{ color: selected ? tone.color : '#e2e8f0' }}>{d}</div>
                    <div className="text-[10px] text-slate-400 mt-1 leading-snug">{tone.blurb}</div>
                    <div className="mt-2 text-[11px] font-black tabular-nums" style={{ color: tone.color }}>{pts} pt attributo</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {mech.bullets.map(b => (
                <div key={b.label} className="rounded-lg bg-black/30 border border-white/5 px-2 py-1.5 text-center">
                  <div className="text-[8px] uppercase tracking-wider text-ink-dim truncate">{b.label}</div>
                  <div className="text-xs font-black tabular-nums text-slate-100">{b.value}{b.unit === 'pt' ? '' : b.unit === '%' ? '%' : ''}<span className="text-[9px] text-ink-dim">{b.unit === 'pt' ? ' pt' : ''}</span></div>
                </div>
              ))}
            </div>
          </section>

          {/* Packages */}
          <section className="rounded-2xl border border-line bg-bg-card/80 p-3 sm:p-4 shrink-0">
            <div className="kicker mb-1">Percorso d&apos;origine</div>
            <h3 className="display text-lg font-black mb-3">Pacchetto identità (cambia le stats di partenza)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {packages.map(p => {
                const selected = packageId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPackageId(p.id)}
                    className="rounded-xl border p-3 text-left transition-all"
                    style={{
                      borderColor: selected ? `${accent}bb` : 'rgba(255,255,255,0.08)',
                      background: selected ? `${accent}18` : 'rgba(0,0,0,0.22)',
                      boxShadow: selected ? `0 0 0 1px ${accent}44` : undefined,
                    }}
                  >
                    <div className="text-sm font-black text-slate-50">{p.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{p.tagline}</div>
                    <div className="text-[10px] mt-2 font-semibold leading-snug" style={{ color: accent }}>{p.effect}</div>
                    <div className="mt-2 flex gap-2 text-[9px] text-ink-dim">
                      <span>Rep {p.reputation}</span>
                      <span>·</span>
                      <span>Bias {p.skillBias >= 0 ? '+' : ''}{p.skillBias}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Name + attrs — redesigned */}
          <section className="rounded-2xl border border-line bg-bg-card/80 overflow-hidden flex flex-col">
            <div
              className="px-4 sm:px-5 py-3.5 border-b border-white/5 flex flex-wrap items-center justify-between gap-3"
              style={{ background: `linear-gradient(90deg, ${accent}14, transparent 55%)` }}
            >
              <div>
                <div className="kicker">Identità</div>
                <h3 className="display text-lg font-black leading-tight">Anagrafica & attributi</h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex flex-col items-end mr-1">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-ink-dim">Budget</span>
                  <span className="text-xs font-black tabular-nums text-slate-200">
                    <span style={{ color: remaining === 0 ? '#34d399' : accent }}>{spent}</span>
                    <span className="text-ink-dim"> / {budget}</span>
                  </span>
                </div>
                <div className="w-28 h-2 rounded-full bg-black/40 overflow-hidden border border-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (spent / Math.max(1, budget)) * 100)}%`,
                      background: remaining === 0 ? '#34d399' : accent,
                    }}
                  />
                </div>
                <span
                  className={clsx(
                    'text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border',
                    remaining === 0
                      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
                      : 'text-amber-300 border-amber-500/40 bg-amber-500/10',
                  )}
                >
                  {remaining === 0 ? 'Pronto' : `${remaining} pt`}
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex flex-col gap-5">
              {/* Anagrafica card */}
              <div className="rounded-xl border border-white/8 bg-black/25 p-3.5 sm:p-4">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div
                    className="shrink-0 h-14 w-14 sm:h-16 sm:w-16 rounded-2xl grid place-items-center display text-lg sm:text-xl font-black"
                    style={{
                      background: `linear-gradient(145deg, ${accent}55, ${accent}18)`,
                      border: `1px solid ${accent}55`,
                      color: '#fff',
                      boxShadow: `0 8px 24px -12px ${accent}`,
                    }}
                  >
                    {(first[0] || '?').toUpperCase()}{(last[0] || '').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Nome</span>
                      <input
                        className="mt-1 w-full rounded-xl bg-bg border border-line px-3 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40"
                        value={first}
                        onChange={e => setFirst(e.target.value)}
                        placeholder="es. Charles"
                        autoComplete="given-name"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Cognome</span>
                      <input
                        className="mt-1 w-full rounded-xl bg-bg border border-line px-3 py-2.5 text-sm text-ink placeholder:text-ink-dim focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40"
                        value={last}
                        onChange={e => setLast(e.target.value)}
                        placeholder="es. Leclerc"
                        autoComplete="family-name"
                      />
                    </label>
                    <label className="block min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Nazionalità</span>
                      <div className="mt-1 relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 flex items-center">
                          <img
                            src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`}
                            alt=""
                            className="h-3.5 w-5 rounded-[2px] object-cover shadow-sm"
                          />
                        </span>
                        <select
                          className="w-full rounded-xl bg-bg border border-line pl-10 pr-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40 appearance-none"
                          value={nat}
                          onChange={e => setNat(e.target.value)}
                        >
                          {[
                            ['IT', 'Italia'], ['ES', 'Spagna'], ['GB', 'Regno Unito'], ['FR', 'Francia'],
                            ['DE', 'Germania'], ['NL', 'Paesi Bassi'], ['BR', 'Brasile'], ['US', 'USA'],
                            ['AU', 'Australia'], ['JP', 'Giappone'], ['MC', 'Monaco'], ['AR', 'Argentina'],
                          ].map(([code, name]) => (
                            <option key={code} value={code}>{name}</option>
                          ))}
                        </select>
                      </div>
                    </label>
                    {mode === 'f1_driver' && (
                      <label className="block min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Numero gara</span>
                        <input
                          className="mt-1 w-full rounded-xl bg-bg border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40"
                          type="number"
                          min={1}
                          max={99}
                          value={number}
                          onChange={e => setNumber(Number(e.target.value) || 1)}
                        />
                      </label>
                    )}
                    {mode === 'tennis_coach' && (
                      <label className="block min-w-0 sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Tennista da allenare</span>
                        <select
                          className="mt-1 w-full rounded-xl bg-bg border border-line px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40"
                          value={coachId}
                          onChange={e => setCoachId(e.target.value)}
                        >
                          <option value="">— scegli un tennista —</option>
                          {(tennisPlayers ?? []).slice(0, 40).map(p => (
                            <option key={p.id} value={p.id}>#{p.ranking} {p.firstName} {p.lastName} ({p.nationality})</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Attributes grid */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.16em] text-ink-dim">Distribuzione punti</div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Assegna tutti i <span className="font-bold text-slate-200">{budget}</span> punti (max 20 per attributo)
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAttrs(defaultAttrs(keys.map(k => k.key), budget))}
                      className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-line text-slate-300 hover:text-ink hover:border-white/20 bg-black/20 transition-colors"
                    >
                      Bilancia
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const z: Record<string, number> = {};
                        for (const { key } of keys) z[key] = 0;
                        setAttrs(z);
                      }}
                      className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-line text-slate-400 hover:text-ink hover:border-white/20 bg-black/20 transition-colors"
                    >
                      Azzera
                    </button>
                  </div>
                </div>

                <div className={clsx(
                  'grid gap-2.5',
                  keys.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3',
                )}>
                  {keys.map(({ key, label }) => {
                    const v = attrs[key] || 0;
                    const canMinus = v > 0;
                    const canPlus = remaining > 0 && v < 20;
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-white/8 bg-black/30 p-3 flex flex-col gap-2.5"
                        style={{
                          boxShadow: v > 0 ? `inset 0 0 0 1px ${accent}22` : undefined,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-300 leading-tight">{label}</span>
                          <span className="display text-xl font-black tabular-nums leading-none" style={{ color: accent }}>{v}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-black/50 overflow-hidden border border-white/5">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${(v / 20) * 100}%`,
                              background: `linear-gradient(90deg, ${accent}99, ${accent})`,
                              boxShadow: v > 0 ? `0 0 10px ${accent}55` : undefined,
                            }}
                          />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Diminuisci ${label}`}
                            disabled={!canMinus}
                            onClick={() => adj(key, -1)}
                            className="flex-1 h-9 rounded-lg border border-line text-base font-black text-slate-200 hover:bg-white/5 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                          >
                            −
                          </button>
                          <button
                            type="button"
                            aria-label={`Aumenta ${label}`}
                            disabled={!canPlus}
                            onClick={() => adj(key, 1)}
                            className="flex-1 h-9 rounded-lg border text-base font-black disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                            style={{
                              borderColor: canPlus ? `${accent}66` : undefined,
                              background: canPlus ? `${accent}22` : undefined,
                              color: canPlus ? accent : undefined,
                            }}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT: live preview */}
        <aside className="xl:col-span-4 flex flex-col gap-3 min-w-0 xl:sticky xl:top-0 xl:self-start">
          <div
            className="rounded-2xl border p-4 sm:p-5"
            style={{
              borderColor: `${accent}55`,
              background: `linear-gradient(165deg, ${accent}22 0%, #0c1018 50%, #090c12 100%)`,
              boxShadow: `0 24px 50px -30px ${accent}88`,
            } as CSSProperties}
          >
            <div className="kicker mb-2">Anteprima di partenza</div>
            <div className="display text-2xl font-black text-slate-50 truncate">
              {first || '—'} {last || ''}
            </div>
            <div className="text-xs text-slate-400 mt-1">{pkg?.label ?? 'Nessun pacchetto'} · {draft.difficulty}</div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center">
                <div className="text-[9px] uppercase tracking-wider text-ink-dim">
                  {isManager ? 'Reputazione' : 'Overall'}
                </div>
                <div className="display text-3xl font-black tabular-nums" style={{ color: accent }}>{preview.overall}</div>
              </div>
              <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center">
                <div className="text-[9px] uppercase tracking-wider text-ink-dim">Rep</div>
                <div className="display text-3xl font-black tabular-nums text-slate-100">{preview.reputation}</div>
              </div>
              {preview.potential != null && (
                <div className="rounded-xl bg-black/35 border border-white/5 p-3 text-center col-span-2">
                  <div className="text-[9px] uppercase tracking-wider text-ink-dim">Potenziale</div>
                  <div className="display text-2xl font-black tabular-nums" style={{ color: accent }}>{preview.potential}</div>
                </div>
              )}
            </div>

            <div className="mt-4 text-[11px] text-slate-400 leading-relaxed">
              {pkg?.effect}
            </div>
            <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3 text-[11px] text-slate-300 space-y-1">
              <div className="font-bold text-slate-200">Cosa cambia davvero</div>
              <div>· Difficoltà → cfg sim (IA, infortuni, finanze, growth) + {budget} pt attributo</div>
              <div>· Pacchetto → rep, bias skill, ruolo/stile di partenza</div>
              <div>· Attributi → overall/skills numerici nel save</div>
            </div>
          </div>

          <button
            type="button"
            disabled={!canContinue}
            onClick={() => {
              const patch = emitPatch();
              // merge manager carefully
              if (isManager) {
                onNext({
                  ...patch,
                  manager: {
                    ...draft.manager,
                    ...patch.manager,
                    attributes: attrs,
                    firstName: first,
                    lastName: last,
                    nationality: nat,
                    philosophy: packageId,
                    reputation: preview.reputation,
                    id: draft.manager?.id,
                  },
                  packageId,
                  ...(mode === 'football_manager' || mode === 'f1_team_principal' || mode === 'tennis_coach'
                    ? {}
                    : {}),
                } as any);
              } else {
                onNext(patch as any);
              }
            }}
            className="shrink-0 w-full py-3.5 rounded-xl text-sm font-black uppercase tracking-[0.12em] disabled:opacity-35 disabled:cursor-not-allowed transition-all hover:scale-[1.01] active:scale-[0.99]"
            style={{ background: accent, color: '#0a0a0f', boxShadow: `0 14px 36px -14px ${accent}aa` }}
          >
            Continua → scegli destinazione
          </button>
          {!canContinue && (
            <p className="text-[10px] text-center text-amber-300/90">
              {!first.trim() || !last.trim()
                ? 'Inserisci nome e cognome'
                : remaining !== 0
                  ? `Assegna tutti i ${budget} punti attributo (ne restano ${remaining})`
                  : mode === 'tennis_coach' && !coachId
                    ? 'Scegli un tennista da allenare'
                    : 'Completa il profilo'}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

export function profiloComplete(draft: ProfiloDraftSlice): boolean {
  if (!draft.mode || !draft.packageId) return false;
  const mode = draft.mode;
  const budget = attrBudgetFor(draft.difficulty);
  const attrs = readAttrs(draft, mode);
  if (sumAttrs(attrs) !== budget && sumAttrs(attrs) > 0) {
    // allow if spent equals budget
  }
  const spent = sumAttrs(attrs);
  if (spent !== budget) return false;
  if (mode === 'football_manager' || mode === 'f1_team_principal' || mode === 'tennis_coach') {
    if (!draft.manager?.firstName || !draft.manager?.lastName) return false;
    if (mode === 'tennis_coach' && !draft.tcPlayerToCoachId) return false;
    return true;
  }
  if (mode === 'football_player') return !!(draft.fpConfirmed && draft.fpName && draft.fpLast);
  if (mode === 'f1_driver') return !!(draft.fdConfirmed && draft.fdName && draft.fdLast);
  if (mode === 'tennis_player') return !!(draft.tpConfirmed && draft.tpName && draft.tpLast);
  return false;
}
