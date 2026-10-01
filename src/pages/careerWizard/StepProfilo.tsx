/**
 * Profilo split in 4 sotto-pagine: Identità · Difficoltà · Percorso d'origine · Distribuzione punti.
 * Packages and attr budgets drive real starting stats via lib/career/identity.
 */
import { useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import type { CareerMode, DifficultyPreset, F1DrivingStyle, FootPosition, Sport } from '@/types';
import { PageHeader } from '@/components/ui/Card';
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
  fpSecondaryPos?: string;
  fpFoot?: 'L' | 'R';
  fpWeakFoot?: number;
  fpShirtName?: string;
  fpArchetype?: string;
  fpAttrs?: Record<string, number>;
  fdName?: string;
  fdLast?: string;
  fdNationality?: string;
  fdNumber?: number;
  fdCode?: string;
  fdDrivingStyle?: F1DrivingStyle;
  fdAcademy?: string;
  fdAttrs?: Record<string, number>;
  tpName?: string;
  tpLast?: string;
  tpNationality?: string;
  tpAge?: number;
  tpHand?: 'L' | 'R';
  tpBackhand?: 'one' | 'two';
  tpNickname?: string;
  tpPlayStyle?: string;
  tpAttrs?: Record<string, number>;
  tcPlayerToCoachId?: string;
  fpConfirmed?: boolean;
  fdConfirmed?: boolean;
  tpConfirmed?: boolean;
}

const DIFFS: DifficultyPreset[] = ['Arcade', 'Normale', 'Realistico', 'Hardcore'];

const DIFF_TONE: Record<DifficultyPreset, { color: string; blurb: string; tag: string; long: string }> = {
  Arcade: { color: '#10b981', blurb: 'IA morbida, crescita rapida, zero stress', tag: '🟢 Casual', long: 'Risultati spettacolari e azione frenetica. Crescita rapida, mercato dinamico, infortuni rari. Perfetto per imparare o per partite veloci.' },
  Normale: { color: '#3b82f6', blurb: 'Il bilanciamento consigliato', tag: '🟡 Bilanciato', long: 'Casualità moderata, IA competente, infortuni e finanze nella media. L\u2019esperienza più equilibrata per godersi la simulazione.' },
  Realistico: { color: '#f59e0b', blurb: 'IA forte, finanze severe', tag: '🟠 Sfida tattica', long: 'Simulazione fedele alla realtà. Casualità ridotta, IA reattiva, finanze severe e infortuni frequenti. Ogni errore pesa.' },
  Hardcore: { color: '#ef4444', blurb: 'Budget minimo, zero sconti', tag: '🔴 Simulazione estrema', long: 'IA estrema, infortuni critici, realismo implacabile. Nessuna rete di sicurezza: solo per strateghi esperti.' },
};

const SPORT_COLOR: Record<Sport, string> = {
  football: '#34d399',
  f1: '#ff4655',
  tennis: '#f2c14e',
};

const SPORT_LABEL: Record<Sport, string> = {
  football: 'Calcio',
  f1: 'Formula 1',
  tennis: 'Tennis',
};

const MODE_LABEL: Record<CareerMode, string> = {
  football_manager: 'Allenatore',
  football_player: 'Giocatore',
  f1_driver: 'Pilota',
  f1_team_principal: 'Team Principal',
  tennis_player: 'Giocatore',
  tennis_coach: 'Coach',
};

const NATS: [string, string][] = [
  ['IT', 'Italia'], ['ES', 'Spagna'], ['GB', 'Regno Unito'], ['FR', 'Francia'],
  ['DE', 'Germania'], ['NL', 'Paesi Bassi'], ['BR', 'Brasile'], ['US', 'USA'],
  ['AU', 'Australia'], ['JP', 'Giappone'], ['MC', 'Monaco'], ['AR', 'Argentina'],
];

const FOOT_POSITIONS: { id: FootPosition; label: string }[] = [
  { id: 'GK', label: 'Portiere' },
  { id: 'RB', label: 'Terzino dx' },
  { id: 'CB', label: 'Centrale' },
  { id: 'LB', label: 'Terzino sx' },
  { id: 'LWB', label: 'Esterno sx' },
  { id: 'RWB', label: 'Esterno dx' },
  { id: 'CDM', label: 'Mediano' },
  { id: 'CM', label: 'Centrocampista' },
  { id: 'CAM', label: 'Trequartista' },
  { id: 'LM', label: 'Ala sx' },
  { id: 'RM', label: 'Ala dx' },
  { id: 'LW', label: 'Esterno off. sx' },
  { id: 'RW', label: 'Esterno off. dx' },
  { id: 'ST', label: 'Centravanti' },
  { id: 'CF', label: 'Seconda punta' },
];

const DRIVING_STYLES: { id: F1DrivingStyle; label: string; hint: string }[] = [
  { id: 'aggressive', label: 'Aggressivo', hint: 'Sorpassi + · gomme − · rischi +' },
  { id: 'balanced', label: 'Equilibrato', hint: 'Nessun bonus/malus' },
  { id: 'tyre_saver', label: 'Risparmia-gomme', hint: 'Degrado − · passo leggermente −' },
];

const SUBS = [
  { id: 'identita', label: 'Identità', title: 'Chi sei', sub: 'Nome, cognome e nazionalità del tuo alter ego.' },
  { id: 'difficolta', label: 'Difficoltà', title: 'Quanto sarà dura', sub: 'IA, infortuni, finanze — e quanti punti attributo avrai.' },
  { id: 'percorso', label: "Percorso d'origine", title: 'Da dove vieni', sub: 'Il passato che cambia reputazione e stats di partenza.' },
  { id: 'punti', label: 'Distribuzione punti', title: 'Costruisci il profilo', sub: 'Assegna tutti i punti. Max 20 per attributo.' },
] as const;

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

function attrTier(v: number): { label: string; color: string } {
  if (v >= 18) return { label: 'Elite', color: '#f2c14e' };
  if (v >= 15) return { label: 'Eccellente', color: '#34d399' };
  if (v >= 10) return { label: 'Forte', color: '#38bdf8' };
  if (v >= 5) return { label: 'Solido', color: '#94a3b8' };
  if (v >= 1) return { label: 'Base', color: '#64748b' };
  return { label: 'Zero', color: '#475569' };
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

  const [sub, setSub] = useState(0);
  const [packageId, setPackageId] = useState(() => draft.packageId || defaultPackageId(mode));
  const [attrs, setAttrs] = useState<Record<string, number>>(() => {
    const existing = readAttrs(draft, mode);
    if (sumAttrs(existing) > 0) return { ...existing };
    return defaultAttrs(keys.map(k => k.key), budget);
  });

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
  const [shirt, setShirt] = useState(draft.fpShirtName ?? '');
  const [foot, setFoot] = useState<'L' | 'R'>(draft.fpFoot ?? 'R');
  const [weakFoot, setWeakFoot] = useState(draft.fpWeakFoot ?? 3);
  const [position, setPosition] = useState(draft.fpPosition ?? packageById(draft.packageId || defaultPackageId(mode))?.position ?? 'ST');
  const [secondaryPos, setSecondaryPos] = useState(draft.fpSecondaryPos ?? '');
  const [code, setCode] = useState(draft.fdCode ?? '');
  const [drivingStyle, setDrivingStyle] = useState<F1DrivingStyle>(draft.fdDrivingStyle ?? 'balanced');
  const [hand, setHand] = useState<'L' | 'R'>(draft.tpHand ?? 'R');
  const [backhand, setBackhand] = useState<'one' | 'two'>(draft.tpBackhand ?? 'two');
  const [nickname, setNickname] = useState(draft.tpNickname ?? '');

  function selectPackage(id: string) {
    setPackageId(prev => {
      const oldPos = packageById(prev)?.position;
      const nextPos = packageById(id)?.position;
      if (mode === 'football_player' && nextPos && position === oldPos) setPosition(nextPos);
      return id;
    });
  }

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
    const base: Partial<ProfiloDraftSlice> = { packageId, difficulty: draft.difficulty };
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
        fpPosition: position,
        fpSecondaryPos: secondaryPos || undefined,
        fpFoot: foot,
        fpWeakFoot: weakFoot,
        fpShirtName: (shirt.trim() || last.trim()).toUpperCase().slice(0, 12),
      };
    }
    if (mode === 'f1_driver') {
      return {
        ...base,
        fdName: first,
        fdLast: last,
        fdNationality: nat,
        fdNumber: number,
        fdCode: (code.replace(/[^A-Za-z]/g, '').slice(0, 3) || undefined)?.toUpperCase(),
        fdDrivingStyle: drivingStyle,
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
      tpHand: hand,
      tpBackhand: backhand,
      tpNickname: nickname.trim() || undefined,
    };
  }

  function emitManagerMerge(next: Partial<ProfiloDraftSlice>) {
    if (!isManager) { onNext(next as any); return; }
    onNext({
      ...next,
      manager: {
        ...draft.manager,
        ...next.manager,
        attributes: attrs,
        firstName: first,
        lastName: last,
        nationality: nat,
        philosophy: packageId,
        reputation: preview.reputation,
        id: draft.manager?.id,
      },
      packageId,
    } as any);
  }

  const identOk = first.trim().length > 0 && last.trim().length > 0 && (mode !== 'tennis_coach' || !!coachId);
  const puntiOk = remaining === 0;
  const canContinueFinal = identOk && puntiOk && !!packageId;

  const subBlocked = [false, !identOk, !identOk, !identOk || puntiOk === false && false];
  const canGo: boolean[] = [identOk || sub !== 0 ? true : false, true, !!packageId, true];
  void canGo;
  void subBlocked;

  const blockReason =
    sub === 0 && !identOk
      ? (!first.trim() || !last.trim()
        ? 'Inserisci nome e cognome per proseguire'
        : 'Scegli un tennista da allenare')
      : sub === 3 && !puntiOk
        ? `Assegna tutti i ${budget} punti (ne restano ${remaining})`
        : null;

  const meta = SUBS[sub];
  const displayName = `${first.trim() || '—'} ${last.trim() || ''}`.trim();

  return (
    <div className="w-full flex-1 min-h-0 flex flex-col" data-sport={sport}>
      <PageHeader
        kicker={`Profilo · ${sub + 1} di 4 — ${SPORT_LABEL[sport]} / ${MODE_LABEL[mode]}`}
        title={meta.title}
        subtitle={meta.sub}
        stats={[
          { label: 'Budget', value: <span><span style={{ color: remaining === 0 && sub === 3 ? '#34d399' : accent }}>{spent}</span><span className="text-ink-dim text-sm"> / {budget}</span></span>, sub: draft.difficulty },
          { label: isManager ? 'Reputazione' : 'Overall', value: preview.overall, accent: 'brand' },
          { label: 'Percorso', value: <span className="text-sm">{pkg?.label ?? '—'}</span>, sub: pkg ? `Rep ${pkg.reputation}` : undefined },
        ]}
      />

      <div className="flex items-center gap-2 mt-3 flex-wrap shrink-0">
        {SUBS.map((s, i) => {
          const done = i < sub && (i === 0 ? identOk : true);
          const current = i === sub;
          const reachable = i <= sub || (i === sub + 1 && (sub === 0 ? identOk : true));
          return (
            <button
              key={s.id}
              type="button"
              disabled={!reachable && !done}
              onClick={() => { if (i < sub || (i === sub + 1 && (sub === 0 ? identOk : true))) setSub(i); }}
              className={clsx(
                'h-10 px-4 flex items-center gap-2 rounded-full border transition-all duration-200',
                current ? 'border-accent/50 text-accent bg-accent/10'
                  : done ? 'border-ok/40 text-ok bg-ok/5 hover:bg-ok/10'
                  : 'border-line text-ink-dim',
                (!reachable && !done) && 'opacity-40 cursor-not-allowed',
              )}
            >
              <span className={clsx(
                'h-5 w-5 flex items-center justify-center rounded-full text-[13px] font-bold transition-colors',
                current ? 'bg-accent text-bg' : done ? 'bg-ok text-bg' : 'bg-bg-elevated text-ink-dim',
              )}>
                {done ? '✓' : i + 1}
              </span>
              {s.label}
            </button>
          );
        })}
        <div className="flex-1 min-w-4" />
        <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink-dim tabular-nums">{sub + 1} / 4</span>
      </div>
      <div className="mt-2 h-1 rounded-full bg-black/40 overflow-hidden border border-white/5 shrink-0">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${((sub + 1) / 4) * 100}%`, background: `linear-gradient(90deg, ${accent}88, ${accent})`, boxShadow: `0 0 12px ${accent}66` }}
        />
      </div>

      <div className="flex-1 min-h-0 mt-3 grid grid-cols-1 xl:grid-cols-4 gap-3 overflow-y-auto xl:overflow-visible">
        <div key={sub} className="xl:col-span-3 min-h-0 xl:overflow-y-auto overflow-x-hidden pb-2 animate-rise">
        {sub === 0 && (
          <section className="card overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/5 flex flex-wrap items-center gap-4" style={{ background: `linear-gradient(90deg, ${accent}14, transparent 60%)` }}>
              <div
                className="h-16 w-16 rounded-2xl grid place-items-center display text-xl font-black shrink-0"
                style={{ background: `linear-gradient(145deg, ${accent}55, ${accent}18)`, border: `1px solid ${accent}55`, color: '#fff', boxShadow: `0 8px 24px -12px ${accent}` }}
              >
                {(first[0] || '?').toUpperCase()}{(last[0] || '').toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="kicker">Identità</div>
                <div className="display text-xl font-black text-slate-50 truncate">{displayName || 'Senza nome'}</div>
                <div className="text-[13px] text-slate-400 mt-0.5">
                  {MODE_LABEL[mode]} · {SPORT_LABEL[sport]} · {nat}
                  {mode === 'football_player' && ` · ${position}${secondaryPos ? ` (+${secondaryPos})` : ''} · ${foot === 'L' ? 'Mancino' : 'Destro'}`}
                  {mode === 'f1_driver' && ` · #${number} · ${(code || last).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '···'} · ${DRIVING_STYLES.find(d => d.id === drivingStyle)?.label}`}
                  {mode === 'tennis_player' && ` · ${hand === 'L' ? 'Mancino' : 'Destro'} · Rovescio a ${backhand === 'one' ? 'una mano' : 'due mani'}${nickname.trim() ? ` · “${nickname.trim()}”` : ''}`}
                </div>
              </div>
              <div className="flex-1" />
              {mode === 'f1_driver' && (
                <div className="rounded-xl bg-black/30 border border-white/8 px-4 py-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-ink-dim">Numero · Sigla</div>
                  <div className="display text-2xl font-black tabular-nums" style={{ color: accent }}>#{number} · {(code || last).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '···'}</div>
                </div>
              )}
            </div>
            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block min-w-0">
                <span className="label">Nome</span>
                <input
                  className="input"
                  value={first}
                  onChange={e => setFirst(e.target.value)}
                  placeholder={mode === 'f1_driver' ? 'es. Charles' : mode === 'tennis_player' ? 'es. Carlos' : 'es. Antonio'}
                  autoComplete="given-name"
                />
              </label>
              <label className="block min-w-0">
                <span className="label">Cognome</span>
                <input
                  className="input"
                  value={last}
                  onChange={e => setLast(e.target.value)}
                  placeholder={mode === 'f1_driver' ? 'es. Leclerc' : mode === 'tennis_player' ? 'es. Alcaraz' : 'es. Conte'}
                  autoComplete="family-name"
                />
              </label>
              <label className="block min-w-0">
                <span className="label">Nazionalità</span>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center">
                    <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="h-3.5 w-5 rounded-[2px] object-cover shadow-sm" />
                  </span>
                  <select className="input pl-11 appearance-none" value={nat} onChange={e => setNat(e.target.value)}>
                    {NATS.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                  </select>
                </div>
              </label>
              {mode === 'f1_driver' ? (
                <>
                  <label className="block min-w-0">
                    <span className="label">Numero di gara</span>
                    <input className="input" type="number" min={1} max={99} value={number} onChange={e => setNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} />
                  </label>
                  <label className="block min-w-0">
                    <span className="label">Sigla TV · 3 lettere</span>
                    <input
                      className="input uppercase font-black tracking-[0.2em]"
                      value={code}
                      maxLength={3}
                      onChange={e => setCode(e.target.value.replace(/[^A-Za-z]/g, '').slice(0, 3))}
                      placeholder={(last || 'LEC').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'LEC'}
                    />
                  </label>
                </>
              ) : mode === 'tennis_coach' ? (
                <label className="block min-w-0">
                  <span className="label">Tennista da allenare</span>
                  <select className="input" value={coachId} onChange={e => setCoachId(e.target.value)}>
                    <option value="">— scegli un tennista —</option>
                    {(tennisPlayers ?? []).slice(0, 40).map(p => (
                      <option key={p.id} value={p.id}>#{p.ranking} {p.firstName} {p.lastName} ({p.nationality})</option>
                    ))}
                  </select>
                </label>
              ) : isManager ? (
                <div className="rounded-xl border border-white/8 bg-black/25 p-3.5 text-[13px] leading-relaxed text-slate-300">
                  <span className="font-bold text-slate-100">Perché conta. </span>
                  Nome e nazionalità alimentano telecronaca, stampa e rivalità. Potrai cambiare club più avanti — il nome resta per sempre.
                </div>
              ) : null}
              {mode === 'football_player' && (
                <>
                  <label className="block min-w-0">
                    <span className="label">Nome maglia</span>
                    <input
                      className="input uppercase font-bold tracking-wider"
                      value={shirt}
                      maxLength={12}
                      onChange={e => setShirt(e.target.value.toUpperCase().slice(0, 12))}
                      placeholder={(last || 'ROSSI').toUpperCase()}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block min-w-0">
                      <span className="label">Ruolo principale</span>
                      <select className="input appearance-none" value={position} onChange={e => { setPosition(e.target.value); if (e.target.value === secondaryPos) setSecondaryPos(''); }}>
                        {FOOT_POSITIONS.map(p => <option key={p.id} value={p.id}>{p.id} · {p.label}</option>)}
                      </select>
                    </label>
                    <label className="block min-w-0">
                      <span className="label">Ruolo secondario</span>
                      <select className="input appearance-none" value={secondaryPos} onChange={e => setSecondaryPos(e.target.value)}>
                        <option value="">— nessuno —</option>
                        {FOOT_POSITIONS.filter(p => p.id !== position).map(p => <option key={p.id} value={p.id}>{p.id} · {p.label}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/8 bg-black/25 p-3">
                      <div className="label !mb-2">Piede dominante</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['R', 'L'] as const).map(f => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFoot(f)}
                            className="h-10 rounded-lg border text-sm font-black transition-all"
                            style={foot === f
                              ? { borderColor: `${accent}bb`, background: `${accent}22`, color: accent }
                              : { borderColor: 'rgba(255,255,255,0.08)', color: '#cbd5e1' }}
                          >
                            {f === 'R' ? 'Destro' : 'Mancino'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/8 bg-black/25 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="label !mb-0">Piede debole</span>
                        <span className="display text-lg font-black tabular-nums" style={{ color: accent }}>{weakFoot}/5</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label="Riduci piede debole"
                          disabled={weakFoot <= 1}
                          onClick={() => setWeakFoot(w => Math.max(1, w - 1))}
                          className="flex-1 h-10 rounded-lg border border-line text-base font-black text-slate-200 hover:bg-white/5 disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          aria-label="Aumenta piede debole"
                          disabled={weakFoot >= 5}
                          onClick={() => setWeakFoot(w => Math.min(5, w + 1))}
                          className="flex-1 h-10 rounded-lg border text-base font-black transition-colors"
                          style={{ borderColor: `${accent}66`, background: `${accent}22`, color: accent }}
                        >
                          +
                        </button>
                      </div>
                      <p className="text-[12px] text-slate-400 mt-2 leading-snug">
                        {weakFoot <= 2 ? 'Finalizzazione penalizzata quando calci col piede debole.' : weakFoot === 3 ? 'Nella media: nessuna penalità rilevante.' : 'Quasi ambidestro: bonus in finalizzazione.'}
                      </p>
                    </div>
                  </div>
                </>
              )}
              {mode === 'f1_driver' && (
                <div className="sm:col-span-2 rounded-xl border border-white/8 bg-black/25 p-3">
                  <div className="label !mb-2">Stile di guida</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    {DRIVING_STYLES.map(s => {
                      const selected = drivingStyle === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setDrivingStyle(s.id)}
                          className="rounded-lg border p-2.5 text-left transition-all"
                          style={selected
                            ? { borderColor: `${accent}bb`, background: `${accent}18`, boxShadow: `0 0 0 1px ${accent}44` }
                            : { borderColor: 'rgba(255,255,255,0.08)', background: 'rgba(0,0,0,0.2)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-black text-slate-100">{s.label}</span>
                            {selected && <span className="h-4 w-4 rounded-full grid place-items-center text-[10px] font-bold" style={{ background: accent, color: '#0a0a0f' }}>✓</span>}
                          </div>
                          <div className="text-[12px] text-slate-400 mt-0.5">{s.hint}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {mode === 'tennis_player' && (
                <>
                  <label className="block min-w-0 sm:col-span-2">
                    <span className="label">Soprannome <span className="text-ink-dim font-normal">(facoltativo — telecronaca e stampa)</span></span>
                    <input
                      className="input"
                      value={nickname}
                      maxLength={18}
                      onChange={e => setNickname(e.target.value.slice(0, 18))}
                      placeholder="es. El Toro"
                    />
                  </label>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/8 bg-black/25 p-3">
                      <div className="label !mb-2">Mano dominante</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['R', 'L'] as const).map(h => (
                          <button
                            key={h}
                            type="button"
                            onClick={() => setHand(h)}
                            className="h-10 rounded-lg border text-sm font-black transition-all"
                            style={hand === h
                              ? { borderColor: `${accent}bb`, background: `${accent}22`, color: accent }
                              : { borderColor: 'rgba(255,255,255,0.08)', color: '#cbd5e1' }}
                          >
                            {h === 'R' ? 'Destro' : 'Mancino'}
                          </button>
                        ))}
                      </div>
                      <p className="text-[12px] text-slate-400 mt-2 leading-snug">I mancini aprono angoli scomodi ai destri: piccolo vantaggio nei punti.</p>
                    </div>
                    <div className="rounded-xl border border-white/8 bg-black/25 p-3">
                      <div className="label !mb-2">Rovescio</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['two', 'one'] as const).map(b => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setBackhand(b)}
                            className="h-10 rounded-lg border text-sm font-black transition-all"
                            style={backhand === b
                              ? { borderColor: `${accent}bb`, background: `${accent}22`, color: accent }
                              : { borderColor: 'rgba(255,255,255,0.08)', color: '#cbd5e1' }}
                          >
                            {b === 'two' ? 'Due mani' : 'Una mano'}
                          </button>
                        ))}
                      </div>
                      <p className="text-[12px] text-slate-400 mt-2 leading-snug">Una mano: +eleganza su erba/terra, −solidità sul cemento. Due mani: il contrario.</p>
                    </div>
                  </div>
                </>
              )}
              {mode === 'tennis_coach' && (
                <div className="sm:col-span-2 rounded-xl border border-white/8 bg-black/25 p-3.5 text-[13px] leading-relaxed text-slate-300">
                  <span className="font-bold text-slate-100">Ruolo coach. </span>
                  Allenerai il tennista scelto per tutta la stagione: calendario, preparazione e tattica passano da te.
                </div>
              )}
            </div>
          </section>
        )}

        {sub === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-3">
            {DIFFS.map((d, i) => {
              const tone = DIFF_TONE[d];
              const selected = draft.difficulty === d;
              const pts = attrBudgetFor(d);
              const m = difficultyMechanics(d);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChange({ difficulty: d })}
                  className={clsx(
                    'group relative overflow-hidden rounded-2xl border bg-bg-card text-left transition-all duration-300 animate-rise hover:-translate-y-0.5 flex flex-col p-5',
                    selected ? 'scale-[1.01]' : 'border-line',
                  )}
                  style={{
                    animationDelay: `${i * 90}ms`,
                    borderColor: selected ? `${tone.color}cc` : undefined,
                    boxShadow: selected ? `0 0 45px -12px ${tone.color}66, inset 0 0 0 1px ${tone.color}55` : undefined,
                  } as CSSProperties}
                >
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{ background: `linear-gradient(135deg, ${tone.color}12, transparent 55%)` }} />
                  <div className="relative flex items-center gap-3">
                    <span
                      className="h-11 w-11 shrink-0 rounded-xl grid place-items-center text-base font-black border"
                      style={{ color: tone.color, backgroundColor: `${tone.color}14`, borderColor: `${tone.color}33`, boxShadow: `0 6px 18px -8px ${tone.color}55` }}
                    >
                      {d[0]}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-[17px]" style={{ color: tone.color }}>{d}</span>
                        {selected && <span className="h-5 w-5 rounded-full grid place-items-center text-[12px] font-bold text-bg" style={{ background: tone.color }}>✓</span>}
                      </div>
                      <div className="text-[12px] text-slate-400 truncate">{tone.blurb}</div>
                    </div>
                  </div>
                  <span
                    className="relative inline-flex self-start items-center rounded-full px-2.5 py-1 text-[12px] font-black uppercase tracking-[0.12em] mt-4"
                    style={{ color: tone.color, backgroundColor: `${tone.color}14`, border: `1px solid ${tone.color}33` }}
                  >
                    {tone.tag} · {pts} pt
                  </span>
                  <p className="relative text-[13px] leading-relaxed text-slate-300 mt-3 flex-1">{tone.long}</p>
                  <div className="relative mt-4 space-y-1.5">
                    {m.bullets.slice(0, 4).map(b => (
                      <div key={b.label} className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-ink-dim w-24 truncate">{b.label}</span>
                        <div className="h-1.5 flex-1 rounded-full bg-black/50 overflow-hidden border border-white/5">
                          <div className="h-full rounded-full" style={{ width: `${Math.min(100, b.value)}%`, background: tone.color }} />
                        </div>
                        <span className="text-[12px] font-black tabular-nums text-slate-200 w-10 text-right">{b.value}{b.unit === '%' ? '%' : ''}</span>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {sub === 2 && (
          <div>
            <div className="rounded-xl border border-white/8 bg-black/25 px-4 py-3 text-[13px] text-slate-300 mb-3" style={{ boxShadow: `inset 2px 0 0 ${accent}` }}>
              <span className="font-bold text-slate-100">{pkg?.label ?? 'Scegli un percorso'}. </span>
              {pkg?.effect ?? 'Ogni percorso cambia reputazione iniziale, bias skill e ruolo di partenza.'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {packages.map(p => {
                const selected = packageId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectPackage(p.id)}
                    className="rounded-xl border p-4 text-left transition-all hover:-translate-y-0.5"
                    style={{
                      borderColor: selected ? `${accent}bb` : 'rgba(255,255,255,0.08)',
                      background: selected ? `${accent}18` : 'rgba(0,0,0,0.22)',
                      boxShadow: selected ? `0 0 0 1px ${accent}44, 0 14px 30px -20px ${accent}` : undefined,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[15px] font-black text-slate-50">{p.label}</div>
                      {selected && (
                        <span className="h-5 w-5 rounded-full grid place-items-center text-[12px] font-bold shrink-0" style={{ background: accent, color: '#0a0a0f' }}>✓</span>
                      )}
                    </div>
                    <div className="text-[12px] text-slate-400 mt-0.5">{p.tagline}</div>
                    <div className="text-[13px] mt-2 font-semibold leading-snug" style={{ color: accent }}>{p.effect}</div>
                    <div className="mt-3 flex gap-1.5">
                      <span className="chip-soft">Rep {p.reputation}</span>
                      <span className="chip-soft">Bias {p.skillBias >= 0 ? '+' : ''}{p.skillBias}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {sub === 3 && (
            <section className="card p-4 sm:p-5">
              <div className="rounded-xl border border-white/8 overflow-hidden mb-4" style={{ background: `linear-gradient(120deg, ${accent}24, transparent 55%)` }}>
                <div className="p-4 flex flex-wrap items-center gap-4">
                  <div className="relative h-20 w-20 shrink-0">
                    <svg viewBox="0 0 48 48" className="h-20 w-20 -rotate-90">
                      <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
                      <circle
                        cx="24" cy="24" r="20" fill="none"
                        stroke={remaining === 0 ? '#34d399' : accent}
                        strokeWidth="5" strokeLinecap="round"
                        strokeDasharray={`${(spent / Math.max(1, budget)) * 125.6} 125.6`}
                        className="transition-all duration-300"
                      />
                    </svg>
                    <div className="absolute inset-0 grid place-items-center text-center">
                      <div>
                        <div className="display text-xl font-black tabular-nums leading-none" style={{ color: remaining === 0 ? '#34d399' : accent }}>{spent}</div>
                        <div className="text-[10px] text-ink-dim tabular-nums">/ {budget}</div>
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="text-[12px] font-black uppercase tracking-[0.16em] text-ink-dim">Distribuzione punti</div>
                    <p className="text-[13px] text-slate-400 mt-0.5">Assegna tutti i <span className="font-bold text-slate-200">{budget}</span> punti · max 20 per attributo</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className={clsx(
                        'text-[12px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border',
                        remaining === 0 ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' : 'text-amber-300 border-amber-500/40 bg-amber-500/10',
                      )}>
                        {remaining === 0 ? 'Pronto' : `${remaining} pt`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttrs(defaultAttrs(keys.map(k => k.key), budget))}
                        className="text-[12px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-line text-slate-300 hover:text-ink hover:border-white/20 bg-black/20 transition-colors"
                      >
                        Bilancia
                      </button>
                      <button
                        type="button"
                        onClick={() => { const z: Record<string, number> = {}; for (const { key } of keys) z[key] = 0; setAttrs(z); }}
                        className="text-[12px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-lg border border-line text-slate-400 hover:text-ink hover:border-white/20 bg-black/20 transition-colors"
                      >
                        Azzera
                      </button>
                    </div>
                  </div>
                  <div className="text-center px-2 shrink-0">
                    <div className="text-[10px] uppercase tracking-wider text-ink-dim">{isManager ? 'Reputazione' : 'Overall live'}</div>
                    <div className="display text-4xl font-black tabular-nums leading-none mt-1" style={{ color: accent, textShadow: `0 0 24px ${accent}55` }}>{preview.overall}</div>
                  </div>
                </div>
              </div>
              <div className={clsx('grid gap-2.5', keys.length <= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3')}>
                {keys.map(({ key, label }) => {
                  const v = attrs[key] || 0;
                  const canMinus = v > 0;
                  const canPlus = remaining > 0 && v < 20;
                  const tier = attrTier(v);
                  return (
                    <div
                      key={key}
                      className="rounded-xl border bg-black/30 p-3 flex flex-col gap-2 transition-all hover:-translate-y-0.5"
                      style={{
                        borderColor: v >= 15 ? `${accent}66` : 'rgba(255,255,255,0.08)',
                        boxShadow: v >= 15 ? `0 10px 26px -16px ${accent}` : undefined,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-slate-200 leading-tight">{label}</span>
                        <span
                          className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full border"
                          style={{ color: tier.color, borderColor: `${tier.color}44`, background: `${tier.color}14` }}
                        >
                          {tier.label}
                        </span>
                      </div>
                      <div
                        className="display text-4xl font-black tabular-nums leading-none transition-all"
                        style={{ color: v > 0 ? accent : '#475569', textShadow: v >= 15 ? `0 0 18px ${accent}66` : undefined }}
                      >
                        {v}
                      </div>
                      <div className="flex gap-[3px]">
                        {Array.from({ length: 20 }, (_, i) => (
                          <span
                            key={i}
                            className="h-3 flex-1 rounded-[3px] transition-all duration-150"
                            style={i < v
                              ? { background: `linear-gradient(180deg, ${accent}, ${accent}88)`, boxShadow: `0 0 6px ${accent}44` }
                              : { background: 'rgba(255,255,255,0.06)' }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <button type="button" aria-label={`Diminuisci ${label}`} disabled={!canMinus} onClick={() => adj(key, -1)} className="flex-1 h-9 rounded-lg border border-line text-base font-black text-slate-200 hover:bg-white/5 disabled:opacity-25 disabled:cursor-not-allowed transition-colors">−</button>
                        <button
                          type="button"
                          aria-label={`Aumenta ${label}`}
                          disabled={!canPlus}
                          onClick={() => adj(key, 1)}
                          className="flex-1 h-9 rounded-lg border text-base font-black disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
                          style={{ borderColor: canPlus ? `${accent}66` : undefined, background: canPlus ? `${accent}22` : undefined, color: canPlus ? accent : undefined }}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {mech.bullets.map(b => (
                  <div key={b.label} className="rounded-lg bg-black/30 border border-white/5 px-2 py-1.5 text-center">
                    <div className="text-[9px] uppercase tracking-wider text-ink-dim truncate">{b.label}</div>
                    <div className="text-xs font-black tabular-nums text-slate-100">{b.value}{b.unit === '%' ? '%' : ''}<span className="text-[10px] text-ink-dim">{b.unit === 'pt' ? ' pt' : ''}</span></div>
                  </div>
                ))}
              </div>
            </section>
        )}
        </div>
        <aside className="xl:col-span-1 min-h-0 xl:overflow-y-auto overflow-x-hidden pb-2">
              <div
                className="rounded-2xl border p-4"
                style={{ borderColor: `${accent}55`, background: `linear-gradient(165deg, ${accent}22 0%, #0c1018 50%, #090c12 100%)`, boxShadow: `0 24px 50px -30px ${accent}88` } as CSSProperties}
              >
                <div className="kicker mb-2">Anteprima decisioni</div>
                <div className="flex items-center gap-3">
                  <div
                    className="h-12 w-12 rounded-xl grid place-items-center display text-base font-black shrink-0"
                    style={{ background: `linear-gradient(145deg, ${accent}55, ${accent}18)`, border: `1px solid ${accent}55`, color: '#fff' }}
                  >
                    {(first[0] || '?').toUpperCase()}{(last[0] || '').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="display text-lg font-black text-slate-50 truncate leading-tight">{displayName || 'Senza nome'}</div>
                    <div className="text-[12px] text-slate-400 truncate">{MODE_LABEL[mode]} · {nat}</div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="chip-soft">{draft.difficulty}</span>
                  {pkg && <span className="chip-soft">{pkg.label}</span>}
                  {mode === 'football_player' && <span className="chip-soft">{position}{secondaryPos ? ` +${secondaryPos}` : ''}</span>}
                  {mode === 'football_player' && <span className="chip-soft">{foot === 'L' ? 'Mancino' : 'Destro'} · {weakFoot}/5</span>}
                  {mode === 'f1_driver' && <span className="chip-soft">#{number} {(code || last).replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || '···'}</span>}
                  {mode === 'f1_driver' && <span className="chip-soft">{DRIVING_STYLES.find(d => d.id === drivingStyle)?.label}</span>}
                  {mode === 'tennis_player' && <span className="chip-soft">{hand === 'L' ? 'Mancino' : 'Destro'} · {backhand === 'one' ? '1 mano' : '2 mani'}</span>}
                  {mode === 'tennis_player' && nickname.trim() && <span className="chip-soft">“{nickname.trim()}”</span>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-ink-dim">{isManager ? 'Reputazione' : 'Overall'}</div>
                    <div className="display text-2xl font-black tabular-nums" style={{ color: accent }}>{preview.overall}</div>
                  </div>
                  <div className="rounded-xl bg-black/35 border border-white/5 p-2.5 text-center">
                    <div className="text-[10px] uppercase tracking-wider text-ink-dim">Rep</div>
                    <div className="display text-2xl font-black tabular-nums text-slate-100">{preview.reputation}</div>
                  </div>
                  {preview.potential != null && (
                    <div className="rounded-xl bg-black/35 border border-white/5 p-2.5 text-center col-span-2">
                      <div className="text-[10px] uppercase tracking-wider text-ink-dim">Potenziale</div>
                      <div className="display text-xl font-black tabular-nums" style={{ color: accent }}>{preview.potential}</div>
                    </div>
                  )}
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-bold uppercase tracking-wider text-ink-dim">Budget punti</span>
                    <span className="font-black tabular-nums" style={{ color: remaining === 0 ? '#34d399' : accent }}>{spent} / {budget}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/50 overflow-hidden border border-white/5">
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, (spent / Math.max(1, budget)) * 100)}%`, background: remaining === 0 ? '#34d399' : accent }} />
                  </div>
                </div>
                {pkg?.effect && <div className="mt-3 text-[12px] text-slate-400 leading-relaxed">{pkg.effect}</div>}
              </div>
            </aside>
      </div>

      <div className="shrink-0 mt-5 pt-4 border-t border-white/5 flex items-center gap-2 flex-wrap">
        <button
          type="button"
          disabled={sub === 0}
          onClick={() => setSub(s => Math.max(0, s - 1))}
          className="btn-ghost disabled:opacity-35"
        >
          ← Indietro
        </button>
        <div className="flex-1" />
        {blockReason && <p className="text-[12px] text-amber-300/90 order-first w-full sm:order-none sm:w-auto">{blockReason}</p>}
        {sub < 3 ? (
          <button
            type="button"
            disabled={sub === 0 && !identOk}
            onClick={() => setSub(s => Math.min(3, s + 1))}
            className="btn-primary disabled:opacity-35"
            style={{ background: accent, boxShadow: `0 14px 36px -14px ${accent}aa` } as CSSProperties}
          >
            Continua →
          </button>
        ) : (
          <button
            type="button"
            disabled={!canContinueFinal}
            onClick={() => emitManagerMerge(emitPatch())}
            className="btn-primary disabled:opacity-35"
            style={{ background: accent, color: '#0a0a0f', boxShadow: `0 14px 36px -14px ${accent}aa` } as CSSProperties}
          >
            Continua → scegli destinazione
          </button>
        )}
      </div>
    </div>
  );
}

export function profiloComplete(draft: ProfiloDraftSlice): boolean {
  if (!draft.mode || !draft.packageId) return false;
  const mode = draft.mode;
  const budget = attrBudgetFor(draft.difficulty);
  const attrs = readAttrs(draft, mode);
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
