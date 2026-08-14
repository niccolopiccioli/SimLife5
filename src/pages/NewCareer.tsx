import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import type {
  CareerSetup, CareerMode, DifficultyPreset, Sport,
  ControlledManager, FootPlayer, FootPosition, F1Driver, TennisPlayer,
} from '@/types';
import { Avatar } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import SelectionDetailModal from '@/components/ui/SelectionDetailModal';
import { Rng } from '@/lib/util/rng';
import { uid } from '@/lib/util/id';
import { avatarDataUri } from '@/lib/util/placeholder';
import { clamp } from '@/lib/util/math';
import { DEFAULT_SEASON_START } from '@/data/demo/football';
import { generateFootballWorld } from '@/data/demo/football';
import { generateF1World, F1_SEASON_START } from '@/data/demo/f1';
import { generateTennisWorld } from '@/data/demo/tennis';
import { createNewSave } from '@/lib/career/create';
import { writeSave } from '@/lib/storage/save';
import { useGameStore } from '@/store/useGameStore';
import { countryName } from '@/lib/util/format';
import StepProfilo, { profiloComplete } from '@/pages/careerWizard/StepProfilo';
import {
  buildControlledManager,
  buildF1Driver,
  buildFootPlayer,
  buildTennisPlayer,
  defaultPackageId,
} from '@/lib/career/identity';

const DIFFICULTIES: DifficultyPreset[] = ['Arcade', 'Normale', 'Realistico', 'Hardcore'];

const ARROW_ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAB4AAAAeCAYAAAA7MK6iAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAo0lEQVR4nO3VvQnCQBiH8Z+m0s4RnMElFPewdQIdJjM4RywttIulA9hIREghEhSNl1O4B/7l3QMv7weJRKKZHjIR2OKASdfiqs4Zyxjiqk6OYQxxhQLjGOIKJ0xfPZ7j+OSTT3PBqu78RsoA0vtsMHqnXN/Mrmneo4nLWKWeBZLfmmuNvgC0Gqc2/MwCyTEILfVwJBY6pMA+xlnMQnVtIvE/XAEIDb/TutBPsgAAAABJRU5ErkJggg==';

interface Draft {
  sport?: Sport;
  mode?: CareerMode;
  difficulty: DifficultyPreset;
  careerName: string;
  manager?: Partial<ControlledManager>;
  fpName?: string;
  fpLast?: string;
  fpShirtName?: string;
  fpNationality?: string;
  fpAge?: number;
  fpPosition?: FootPosition;
  fpSecondaryPos?: FootPosition;
  fpFoot?: 'L' | 'R';
  fpWeakFoot?: number;
  fpHeight?: number;
  fpWeight?: number;
  fpArchetype?: string;
  fpPlayStyles?: string[];
  fpAttrs?: Record<string, number>;
  fdName?: string;
  fdLast?: string;
  fdCode?: string;
  fdNumber?: number;
  fdNationality?: string;
  fdHelmet?: string;
  fdAcademy?: string;
  fdDrivingStyle?: string;
  fdAttrs?: Record<string, number>;
  tpName?: string;
  tpLast?: string;
  tpCircuit?: 'ATP' | 'WTA';
  tpNationality?: string;
  tpAge?: number;
  tpHand?: string;
  tpBackhand?: string;
  tpSurface?: string;
  tpPlayStyle?: string;
  tpAttrs?: Record<string, number>;
  fpConfirmed?: boolean;
  fdConfirmed?: boolean;
  tpConfirmed?: boolean;
  tcPlayerToCoachId?: string;
  clubId?: string;
  teamId?: string;
  /** F1 driver career: which seat of the chosen team to take over (0 or 1). */
  fdReplaceSeat?: 0 | 1;
  /** Identity package id from lib/career/identity */
  packageId?: string;
}

const MODES: Record<Sport, { id: CareerMode; label: string; description: string; icon: string; features: string[] }[]> = {
  football: [
    { id: 'football_manager', label: 'Allenatore', description: 'Gestisci tattiche, rosa, mercato e obiettivi societari.', icon: 'https://img.icons8.com/ios-filled/50/coach.png', features: ['Mercato', 'Tattiche', 'Rosa', 'Giovanili'] },
    { id: 'football_player', label: 'Giocatore', description: 'Sei un calciatore: allenati, firma, cresci, diventa leggenda.', icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png', features: ['Allenamento', 'Contratto', 'Gol', 'Trasferimenti'] },
  ],
  f1: [
    { id: 'f1_driver', label: 'Pilota', description: 'Vai in pista, lotta per il titolo piloti, gestisci gomme e risk.', icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png', features: ['Qualifica', 'Gare', 'Gomme', 'Sorpassi'] },
    { id: 'f1_team_principal', label: 'Team Principal', description: 'Sviluppa la monoposto, scegli strategie, costruisci la scuderia.', icon: 'https://img.icons8.com/ios-filled/50/engineering.png', features: ['R&D', 'Strategia', 'Budget', 'Piloti'] },
  ],
  tennis: [
    { id: 'tennis_player', label: 'Giocatore', description: 'Scala il ranking ATP, scegli tornei, allena il tuo stile.', icon: 'https://img.icons8.com/ios-filled/50/tennis.png', features: ['Ranking', 'Tornei', 'Stile', 'Rivalità'] },
    { id: 'tennis_coach', label: 'Coach', description: 'Metti a disposizione di un tennista le tue competenze gestionali.', icon: 'https://img.icons8.com/ios-filled/50/training.png', features: ['Preparazione', 'Tattica', 'Scouting', 'Analisi'] },
  ],
};

const SPORT_TONES: Record<Sport, { icon: string; name: string; tag: string; color: string; rgb: string }> = {
  football: { icon: 'https://img.icons8.com/ios-filled/50/football2--v1.png', name: 'Calcio', tag: 'Allenatore / Giocatore', color: '#34d399', rgb: '52 211 153' },
  f1: { icon: 'https://img.icons8.com/ios-filled/50/f1-race-car-side-view.png', name: 'Formula 1', tag: 'Pilota / Team Principal', color: '#ff4655', rgb: '255 70 85' },
  tennis: { icon: 'https://img.icons8.com/ios-filled/50/tennis.png', name: 'Tennis', tag: 'Giocatore / Coach', color: '#f2c14e', rgb: '242 193 78' },
};

const STARTER_ADVANCED = { goals: 0, assists: 0, appearances: 0, minutes: 0, avgRating: 0, yellows: 0, reds: 0, injuries: 0, cleanSheets: 0 };

export default function NewCareer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preSport = searchParams.get('sport') as Sport | null;
  const validSport = preSport === 'football' || preSport === 'f1' || preSport === 'tennis' ? preSport : null;
  const [step, setStep] = useState(validSport ? 2 : 1);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    difficulty: 'Normale',
    careerName: '',
    sport: validSport ?? undefined,
    mode: undefined,
    clubId: undefined,
    teamId: undefined,
    tcPlayerToCoachId: undefined,
  });
  const refreshIndex = useGameStore(s => s.refreshSaveIndex);

  const [demoWorlds, setDemoWorlds] = useState<{
    football?: ReturnType<typeof generateFootballWorld>;
    f1?: ReturnType<typeof generateF1World>;
    tennis?: ReturnType<typeof generateTennisWorld>;
  }>({});

  function buildDemoWorldsFor(sport: Sport) {
    setDemoWorlds(prev => {
      if (sport === 'football' && !prev.football) return { ...prev, football: generateFootballWorld(new Rng('preview:football'), DEFAULT_SEASON_START) };
      if (sport === 'f1' && !prev.f1) return { ...prev, f1: generateF1World(new Rng('preview:f1')) };
      if (sport === 'tennis' && !prev.tennis) return { ...prev, tennis: generateTennisWorld(new Rng('preview:tennis')) };
      return prev;
    });
  }

  useEffect(() => {
    if (validSport) buildDemoWorldsFor(validSport);
  }, [validSport]);

  async function finish() {
    if (!draft.sport || !draft.mode) return;
    setBusy(true);
    try {
      const setup = buildSetupFromDraft(draft);
      if (!setup) { setBusy(false); return; }
      const save = await createNewSave(setup);
      await writeSave(save);
      refreshIndex();
      useGameStore.setState({ active: save, dirty: false });
      navigate(`/career/${save.id}`);
    } catch (e: any) {
      console.error(e);
      const msg = e?.name === 'QuotaExceededError'
        ? 'Memoria browser piena. Prova a cancellare altre carriere salvate.'
        : 'Errore nella creazione della carriera. Vedi console.';
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  // F1 destination step uses full width — no side gutters
  const f1FullBleed = step === 4 && draft.sport === 'f1';

  // `scrollbar-gutter: stable` on html reserves a strip on the RIGHT only — remove it while full-bleed
  useEffect(() => {
    if (!f1FullBleed) return;
    const html = document.documentElement;
    const prev = html.style.scrollbarGutter;
    html.style.scrollbarGutter = 'auto';
    return () => { html.style.scrollbarGutter = prev; };
  }, [f1FullBleed]);

  return (
    <div className={clsx(
      'min-h-0 grid-pattern overflow-hidden',
      f1FullBleed ? 'fixed inset-0 z-40 w-screen max-w-[100vw]' : 'h-[calc(100vh-56px)] w-full',
    )}>
      <div className={clsx(
        'h-full flex flex-col min-h-0',
        f1FullBleed ? 'w-screen max-w-[100vw] px-0 py-0' : 'w-full px-3 sm:px-5 md:px-8 py-4 md:py-5',
      )}>
        <div className={clsx(
          'flex items-center justify-between gap-4 flex-wrap shrink-0',
          f1FullBleed ? 'px-3 sm:px-5 md:px-8 py-3 md:py-4 border-b border-line/50' : 'mb-4 md:mb-5',
        )}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => step > 1 ? setStep(step - 1) : navigate('/')}
              title="Indietro"
              aria-label="Indietro"
              className="h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center shrink-0"
            >
              <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
            </button>
            <h1 className="display uppercase text-3xl sm:text-4xl md:text-5xl font-bold leading-tight tracking-wide truncate">Nuova carriera</h1>
          </div>
          <Stepper step={step} total={totalStepsFor()} draft={draft} onJump={setStep} />
        </div>

        <div className={clsx(
          'flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden',
          f1FullBleed && 'w-full [scrollbar-width:thin]',
        )}>
          {step === 1 && <StepSport draft={draft} onPick={(sport) => {
            if (sport === draft.sport) { setStep(2); return; }
            setDraft({ ...draft, sport, mode: undefined, clubId: undefined, teamId: undefined, fdReplaceSeat: undefined, tcPlayerToCoachId: undefined });
            buildDemoWorldsFor(sport); setStep(2);
          }} />}
          {step === 2 && draft.sport && <StepMode sport={draft.sport} onPick={(mode) => {
            const pkg = defaultPackageId(mode);
            setDraft({ ...draft, mode, packageId: pkg });
            setStep(3);
          }} />}
          {step === 3 && draft.sport && draft.mode && (
            <StepProfilo
              draft={draft as any}
              tennisPlayers={demoWorlds.tennis?.players}
              onChange={(patch) => setDraft({ ...draft, ...(patch as Partial<Draft>) })}
              onNext={(patch) => {
                setDraft(prev => ({ ...prev, ...(patch as Partial<Draft>) }));
                setStep(4);
              }}
            />
          )}
          {step === 4 && draft.sport && draft.mode && (
            <StepFinal draft={draft} demoWorlds={demoWorlds} onChange={(patch) => setDraft({ ...draft, ...patch })} onFinish={finish} busy={busy} />
          )}
        </div>
      </div>
    </div>
  );
}

function totalStepsFor(): number { return 4; }

function Stepper({ step, total, draft, onJump }: { step: number; total: number; draft: Draft; onJump: (s: number) => void }) {
  const labels = ['Sport', 'Modalità', 'Profilo', 'Destino'];
  return (
    <div className="flex items-center gap-2 text-sm flex-wrap">
      {labels.slice(0, total).map((l, i) => {
        const idx = i + 1;
        const done = idx < step && stepComplete(idx, draft);
        const current = idx === step;
        const clickable = done;
        return (
          <button
            key={l}
            onClick={() => clickable && onJump(idx)}
            disabled={!clickable}
            title={clickable ? `Torna a ${l}` : undefined}
            className={clsx(
              'h-10 px-4 flex items-center gap-2 rounded-full border transition-all duration-200',
              current ? 'border-accent/50 text-accent bg-accent/10'
                : done ? 'border-ok/40 text-ok bg-ok/5 hover:bg-ok/10'
                : 'border-line text-ink-dim',
            )}
          >
            <span className={clsx(
              'h-5 w-5 flex items-center justify-center rounded-full text-[11px] font-bold transition-colors',
              current ? 'bg-accent text-bg' : done ? 'bg-ok text-bg' : 'bg-bg-elevated text-ink-dim',
            )}>
              {done ? '✓' : idx}
            </span>
            {l}
          </button>
        );
      })}
    </div>
  );
}

function stepComplete(idx: number, draft: Draft): boolean {
  switch (idx) {
    case 1: return !!draft.sport;
    case 2: return !!draft.mode;
    case 3: return profiloComplete(draft);
    case 4: return canFinish(draft);
    default: return false;
  }
}

function identityComplete(draft: Draft): boolean {
  return profiloComplete(draft);
}

const sportDescriptions: Record<Sport, string> = {
  football: "Il calcio ti immerge nel mondo del pallone professionistico. Gestisci una squadra con oltre 7.500 giocatori in 25 nazioni e 63 campionati, oppure vivi la carriera di un calciatore dalla gavetta alla gloria internazionale. Mercato, tattiche, giovanili, Champions League: ogni decisione plasma il tuo destino.",
  f1: "La Formula 1 ti mette al volante della massima competizione motoristica. Corri su 24 circuiti internazionali, gestisci gomme, strategie e sviluppo della monoposto. Sfida i migliori piloti del mondo per il titolo piloti e costruttori in una stagione avvincente.",
  tennis: "Il tennis ti porta sui campi di tutto il mondo, dagli Slam ai Master 1000. Allena il tuo stile di gioco su ogni superficie, scala il ranking ATP e costruisci la tua legacy contro i migliori tennisti del circuito internazionale.",
};

function StepSport({ draft, onPick }: { draft: Draft; onPick: (s: Sport) => void }) {
  const [modalSport, setModalSport] = useState<Sport | null>(null);
  const modalTone = modalSport ? SPORT_TONES[modalSport] : null;
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch flex-1 md:grid-rows-1">
        {(Object.keys(SPORT_TONES) as Sport[]).map((s, i) => (
          <SportCard
            key={s}
            sport={s}
            tone={SPORT_TONES[s]}
            modes={MODES[s]}
            index={i}
            selected={draft.sport === s}
            onPick={(sport) => {
              if (sport === draft.sport) { onPick(sport); return; }
              setModalSport(sport);
            }}
          />
        ))}
      </div>
      {modalSport && modalTone && (
        <SelectionDetailModal
          open={!!modalSport}
          onClose={() => setModalSport(null)}
          onConfirm={() => { setModalSport(null); onPick(modalSport); }}
          title={modalTone.name}
          subtitle={modalTone.tag}
          description={sportDescriptions[modalSport]}
          features={MODES[modalSport].map(m => m.label)}
          color={modalTone.color}
          icon={modalTone.icon}
        />
      )}
    </>
  );
}

function SportCard({ sport, tone, modes, index, selected, onPick }: {
  sport: Sport;
  tone: { icon: string; name: string; tag: string; color: string; rgb: string };
  modes: { id: CareerMode; label: string; description: string; icon: string; features: string[] }[];
  index: number;
  selected: boolean;
  onPick: (s: Sport) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState({ x: 50, y: 30, visible: false });
  return (
    <button
      ref={ref}
      onClick={() => onPick(sport)}
      onMouseMove={e => {
        const r = ref.current!.getBoundingClientRect();
        setSpot({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, visible: true });
      }}
      onMouseLeave={() => setSpot(p => ({ ...p, visible: false }))}
      className={clsx(
        'group relative h-full overflow-hidden rounded-2xl border bg-bg-card text-left transition-all duration-300 animate-rise cursor-pointer',
        'hover:-translate-y-1 hover:shadow-lg hover:border-[rgb(var(--sport)/0.5)] hover:shadow-[rgb(var(--sport)/0.12)]',
        selected ? 'border-accent/60 ring-2 ring-accent/40' : 'border-line',
      )}
      style={{ animationDelay: `${index * 110}ms`, '--sport': tone.rgb } as CSSProperties}
    >
      <div
        className={clsx('absolute inset-0 rounded-2xl overflow-hidden pointer-events-none', !selected && 'opacity-0 group-hover:opacity-100 transition-opacity duration-300')}
      >
        <div
          className="absolute inset-[-100%] animate-rotate-slow"
          style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${tone.color}4d 40deg, transparent 90deg, transparent 360deg)` }}
        />
      </div>
      <div className="absolute inset-[1px] rounded-[15px] bg-bg-card" />
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          opacity: spot.visible ? 1 : 0,
          background: `radial-gradient(300px circle at ${spot.x}% ${spot.y}%, ${tone.color}1f, transparent 65%)`,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `linear-gradient(180deg, ${tone.color}0d, transparent 55%)` }}
      />

      <span
        className="pointer-events-none absolute -bottom-7 -right-2 display font-bold text-[7.5rem] leading-none opacity-[0.05] transition-opacity duration-300 group-hover:opacity-[0.1] select-none"
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <div className="relative flex h-full flex-col justify-between p-6">
        <div className="flex items-start justify-between">
          <span
            className="display text-sm font-bold tabular-nums tracking-wider"
            style={{ color: tone.color }}
          >
            {String(index + 1).padStart(2, '0')}
          </span>
          {selected && (
            <span className="h-6 w-6 rounded-full bg-accent text-bg grid place-items-center text-xs font-bold">✓</span>
          )}
        </div>

        <div className="flex flex-col items-center gap-6 text-center">
          <div className="relative grid place-items-center">
            <span
              className="absolute h-20 w-20 rounded-full blur-2xl"
              style={{ background: tone.color, opacity: 0.14 }}
            />
            <span
              className="absolute h-24 w-24 rounded-full animate-pulse-ring"
              style={{ boxShadow: `0 0 0 2px ${tone.color}40` }}
            />
            <span
              className="relative h-20 w-20 rounded-2xl grid place-items-center border transition-transform duration-500 group-hover:scale-110 group-hover:-translate-y-1"
              style={{ backgroundColor: `${tone.color}12`, borderColor: `${tone.color}40`, boxShadow: `0 14px 34px -14px ${tone.color}66` }}
            >
              <img src={tone.icon} alt={tone.name} className="w-10 h-10 brightness-0 invert" />
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="display text-2xl font-semibold tracking-tight">{tone.name}</h3>
            <p className="text-xs text-slate-300 mt-1">{tone.tag}</p>

            <div className="mt-4 flex flex-wrap gap-1.5 justify-center">
              {modes.map(m => (
                <span
                  key={m.id}
                  className="text-[11px] font-medium rounded-full px-2.5 py-1 text-slate-200"
                  style={{ backgroundColor: `${tone.color}12`, border: `1px solid ${tone.color}2e` }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        <span
          className={clsx(
            'w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all duration-300',
            selected
              ? 'bg-accent text-bg border-accent shadow-acc-glow'
              : 'border-white/10 text-slate-300 group-hover:border-[rgb(var(--sport)/0.6)] group-hover:bg-[rgb(var(--sport)/0.14)] group-hover:text-[rgb(var(--sport))]',
          )}
        >
          Seleziona {tone.name}
          <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
        </span>
      </div>
    </button>
  );
}

function StepMode({ sport, onPick }: { sport: Sport; onPick: (m: CareerMode) => void }) {
  const tone = SPORT_TONES[sport];
  const modes = MODES[sport];
  const [modalMode, setModalMode] = useState<(typeof modes)[number] | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1 md:grid-rows-1">
        {modes.map((m, i) => (
          <button
            key={m.id}
            onClick={() => setModalMode(m)}
            className="group relative h-full overflow-hidden rounded-2xl border border-line bg-bg-card text-left transition-all duration-300 animate-rise hover:-translate-y-1 hover:border-[rgb(var(--sport)/0.5)] hover:shadow-lg hover:shadow-[rgb(var(--sport)/0.12)] cursor-pointer"
            style={{ animationDelay: `${i * 130}ms`, '--sport': tone.rgb } as CSSProperties}
          >
          <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className="absolute inset-[-100%] animate-rotate-slow"
              style={{ background: `conic-gradient(from 0deg, transparent 0deg, ${tone.color}4d 40deg, transparent 90deg, transparent 360deg)` }}
            />
          </div>
          <div className="absolute inset-[1px] rounded-[15px] bg-bg-card" />
          <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            style={{ background: `linear-gradient(180deg, ${tone.color}0d, transparent 55%)` }} />

          <span className="pointer-events-none absolute -bottom-8 -right-4 display font-bold text-[8rem] leading-none opacity-[0.04] group-hover:opacity-[0.08] transition-opacity select-none">
            {String(i + 1).padStart(2, '0')}
          </span>

          <div className="relative flex h-full flex-col p-7">
            <span className="display text-sm font-bold tabular-nums tracking-wider" style={{ color: tone.color }}>
              {String(i + 1).padStart(2, '0')}
            </span>

            <div className="flex flex-col items-center justify-center text-center flex-1">
              <div className="relative grid place-items-center">
                <span className="absolute h-20 w-20 rounded-full blur-2xl" style={{ background: tone.color, opacity: 0.1 }} />
                <span className="relative h-20 w-20 rounded-2xl grid place-items-center border transition-transform duration-500 group-hover:scale-105"
                  style={{ backgroundColor: `${tone.color}10`, borderColor: `${tone.color}30`, boxShadow: `0 12px 30px -12px ${tone.color}55` }}
                >
                  <img src={m.icon} alt={m.label} className="w-10 h-10 brightness-0 invert opacity-80" />
                </span>
              </div>

              <h3 className="display text-2xl font-bold tracking-tight mt-6">{m.label}</h3>
              <p className="text-sm text-slate-300 mt-2 max-w-sm">{m.description}</p>

              <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                {m.features.map(f => (
                  <span key={f} className="text-[11px] font-medium rounded-full px-2.5 py-1 text-slate-200"
                    style={{ backgroundColor: `${tone.color}12`, border: `1px solid ${tone.color}22` }}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <span className="w-full mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-all duration-300 group-hover:border-[rgb(var(--sport)/0.6)] group-hover:bg-[rgb(var(--sport)/0.14)] group-hover:text-[rgb(var(--sport))]">
              Seleziona {m.label}
              <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
            </span>
          </div>
          </button>
        ))}
      </div>
      {modalMode && (
        <SelectionDetailModal
          open={!!modalMode}
          onClose={() => setModalMode(null)}
          onConfirm={() => { setModalMode(null); onPick(modalMode.id); }}
          title={modalMode.label}
          subtitle={tone.name}
          description={modeDescriptions[modalMode.id]}
          features={modalMode.features}
          color={tone.color}
          icon={modalMode.icon}
          confirmLabel={`Conferma ${modalMode.label}`}
        />
      )}
    </>
  );
}

const modeDescriptions: Record<CareerMode, string> = {
  football_manager: "Prendi il controllo totale di un club: scegli la formazione, allena la rosa, opera sul mercato, sviluppa i giovani del vivaio e gestisci le finanze. Ogni partita è una battaglia tattica dove le tue decisioni determinano vittorie e sconfitte. Obiettivo: portare il club ai vertici nazionali e internazionali.",
  football_player: "Sei il protagonista in campo. Parti dal basso, allena le tue abilità, firma contratti sempre più prestigiosi e diventa la stella che ogni tifoso sogna. Gol, assist, trofei: scrivi la tua storia personale nel mondo del calcio.",
  f1_driver: "Sali in monoposto e domina la pista. Gestisci gomme, sorpassi e strategie di gara. Affronta qualifiche, gare sotto la pioggia e circuiti cittadini. Lotta per il titolo piloti contro avversari spietati.",
  f1_team_principal: "Costruisci la scuderia perfetta. Sviluppa la monoposto con R&D avanzato, scegli i piloti, gestisci il budget milionario e prendi decisioni strategiche che influenzano l'intera stagione. Il tuo nome nell'albo d'oro dei costruttori.",
  tennis_player: "Diventa un campione del tennis mondiale. Scegli i tornei, allena il tuo stile su terra, erba e cemento, gestisci la fatica tra una trasferta e l'altra. Scala il ranking ATP e punta ai quattro Slam.",
  tennis_coach: "Metti la tua esperienza al servizio di un talento. Scegli un tennista promettente e guidalo verso il successo: prepara la strategia per ogni avversario, gestisci il calendario tornei e sviluppa le sue abilità tecniche e mentali.",
};

const DIFFICULTY_META: Record<DifficultyPreset, {
  color: string; rgb: string; hint: string; tag: string;
  mods: { icon: string; label: string; text: string }[];
  params: { label: string; value: number }[]; who: string;
  attrPoints: number; growthMultiplier: string;
}> = {
  Arcade: {
    color: '#10b981', rgb: '16 185 129', hint: 'Infortuni rari · IA semplice · Mercato attivo', tag: '🟢 ESPERIENZA CASUAL', who: 'Principianti e partite veloci',
    attrPoints: 35, growthMultiplier: '1.5x',
    mods: [
      { icon: 'https://img.icons8.com/ios-filled/50/lightning-bolt.png', label: 'Crescita Giocatori:', text: '+50% velocità di sviluppo e forma al top (1.5x EXP)' },
      { icon: 'https://img.icons8.com/ios-filled/50/money-bag.png', label: 'Mercato Trasferimenti:', text: 'Trattative facili, flessibili e veloci' },
      { icon: 'https://img.icons8.com/ios-filled/50/bandage.png', label: 'Infortuni:', text: 'Rari e di breve durata, recupero immediato' },
      { icon: 'https://img.icons8.com/ios-filled/50/target.png', label: 'IA Avversaria:', text: 'Permissiva, con errori difensivi frequenti' },
      { icon: 'https://img.icons8.com/ios-filled/50/happy.png', label: 'Morale Squadra:', text: 'Rischio crisi di spogliatoio ridotto al minimo' },
      { icon: 'https://img.icons8.com/ios-filled/50/trophy.png', label: 'Obiettivi Dirigenza:', text: 'Pazienza alta, esonero quasi impossibile' },
    ],
    params: [{ label: 'Infortuni', value: 1 }, { label: 'IA', value: 1 }, { label: 'Finanze', value: 1 }, { label: 'Crescita', value: 5 }],
  },
  Normale: {
    color: '#3b82f6', rgb: '59 130 246', hint: 'Equilibrio · IA media · Infortuni standard', tag: '🟡 BILANCIATO', who: 'Esperienza equilibrata',
    attrPoints: 25, growthMultiplier: '1.0x',
    mods: [
      { icon: 'https://img.icons8.com/ios-filled/50/scale.png', label: 'Crescita Giocatori:', text: 'Tasso di crescita standard e naturale (1.0x EXP)' },
      { icon: 'https://img.icons8.com/ios-filled/50/handshake.png', label: 'Mercato Trasferimenti:', text: 'Prezzi di mercato reali e trattative equilibrate' },
      { icon: 'https://img.icons8.com/ios-filled/50/bandage.png', label: 'Infortuni:', text: 'Frequenza e gravità nella media' },
      { icon: 'https://img.icons8.com/ios-filled/50/brain.png', label: 'IA Avversaria:', text: 'Tatticamente competente, raramente ingenua' },
      { icon: 'https://img.icons8.com/ios-filled/50/bar-chart.png', label: 'Scouting:', text: 'Talenti con potenziale affidabile a prezzo giusto' },
      { icon: 'https://img.icons8.com/ios-filled/50/stadium.png', label: 'Tifoseria:', text: 'Reazioni equilibrate ai risultati' },
    ],
    params: [{ label: 'Infortuni', value: 3 }, { label: 'IA', value: 3 }, { label: 'Finanze', value: 3 }, { label: 'Crescita', value: 3 }],
  },
  Realistico: {
    color: '#f59e0b', rgb: '245 158 11', hint: 'Infortuni frequenti · IA forte · Finanze severe', tag: '🟠 SFIDA TATTICA', who: 'Giocatori navigati',
    attrPoints: 18, growthMultiplier: '0.75x',
    mods: [
      { icon: 'https://img.icons8.com/ios-filled/50/positive-dynamic.png', label: 'Crescita Giocatori:', text: 'Basata su prestazioni, età e minuti giocati (0.75x EXP)' },
      { icon: 'https://img.icons8.com/ios-filled/50/wallet.png', label: 'Finanze & Budget:', text: 'Rigide, con clausole e ingaggi complessi' },
      { icon: 'https://img.icons8.com/ios-filled/50/hospital-2.png', label: 'Infortuni:', text: 'Frequenti e con impatto sulla forma fisica' },
      { icon: 'https://img.icons8.com/ios-filled/50/pawn.png', label: 'IA Avversaria:', text: 'Si adatta ai tuoi moduli durante la partita' },
      { icon: 'https://img.icons8.com/ios-filled/50/news.png', label: 'Stampa & Media:', text: 'Critiche aspre dopo risultati negativi' },
      { icon: 'https://img.icons8.com/ios-filled/50/receipt.png', label: 'Contratti:', text: 'Rinnovi con controfferte e richieste dell\'entourage' },
    ],
    params: [{ label: 'Infortuni', value: 4 }, { label: 'IA', value: 4 }, { label: 'Finanze', value: 4 }, { label: 'Crescita', value: 2 }],
  },
  Hardcore: {
    color: '#ef4444', rgb: '239 68 68', hint: 'Infortuni critici · IA estrema · Realismo puro', tag: '🔴 SIMULAZIONE ESTREMA', who: 'Simulazione pura',
    attrPoints: 12, growthMultiplier: '0.5x',
    mods: [
      { icon: 'https://img.icons8.com/ios-filled/50/hourglass.png', label: 'Crescita Giocatori:', text: 'Molto lenta, degrado rapido dopo i 30 anni (0.5x EXP)' },
      { icon: 'https://img.icons8.com/ios-filled/50/no-entry.png', label: 'Mercato Trasferimenti:', text: 'Trattative spietate e ingaggi elevati' },
      { icon: 'https://img.icons8.com/ios-filled/50/high-priority.png', label: 'Esonero:', text: 'Tolleranza della dirigenza azzerata' },
      { icon: 'https://img.icons8.com/ios-filled/50/siren.png', label: 'Infortuni & Stanchezza:', text: 'Stop lunghi e turn-over obbligatorio' },
      { icon: 'https://img.icons8.com/ios-filled/50/sort-down.png', label: 'Economia Club:', text: 'Bilanci in rosso con sanzioni severe' },
      { icon: 'https://img.icons8.com/ios-filled/50/brain.png', label: 'Pressing Psicologico:', text: 'Le sconfitte lasciano strascichi profondi' },
    ],
    params: [{ label: 'Infortuni', value: 5 }, { label: 'IA', value: 5 }, { label: 'Finanze', value: 5 }, { label: 'Crescita', value: 1 }],
  },
};

function StepDifficulty({ draft, onChange, onNext }: { draft: Draft; onChange: (d: DifficultyPreset) => void; onNext: () => void }) {
  const [modal, setModal] = useState<DifficultyPreset | null>(null);

  return (
    <>
      <div className="flex-1 flex flex-col space-y-6">
        <div className="grid grid-cols-4 grid-rows-1 gap-4 flex-1">
          {DIFFICULTIES.map((d, i) => {
            const meta = DIFFICULTY_META[d];
            const selected = draft.difficulty === d;
            return (
              <button
                key={d}
                onClick={() => { onChange(d); setModal(d); }}
                className={clsx(
                  'group relative h-full overflow-hidden rounded-2xl border bg-bg-card text-left transition-all duration-300 animate-rise hover:-translate-y-0.5 flex flex-col justify-between h-full p-6',
                  selected ? 'border-[rgb(var(--diff)/0.6)] ring-1 ring-[rgb(var(--diff)/0.4)]' : 'border-line hover:border-[rgb(var(--diff)/0.3)]',
                )}
                style={{
                  '--diff': meta.rgb,
                  animationDelay: `${i * 100}ms`,
                  boxShadow: selected ? `0 0 45px -12px ${meta.color}66, inset 0 0 0 1px ${meta.color}55` : undefined,
                } as CSSProperties}
              >
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                  style={{ background: `linear-gradient(135deg, ${meta.color}12, transparent 55%)` }} />

                <div className="relative flex items-start gap-3">
                  <span
                    className="h-10 w-10 shrink-0 rounded-xl grid place-items-center text-sm font-black uppercase tracking-wider border"
                    style={{ color: meta.color, backgroundColor: `${meta.color}14`, borderColor: `${meta.color}33`, boxShadow: `0 6px 18px -8px ${meta.color}55` }}
                  >
                    {d[0]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base" style={{ color: meta.color }}>{d}</span>
                      {selected && (
                        <span className="h-5 w-5 rounded-full bg-[rgb(var(--diff))] text-bg grid place-items-center text-[10px] font-bold">✓</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{difficultyDescription(d)}</p>
                  </div>
                </div>

                <div className="relative flex-1 my-4 flex flex-col">
                  <span
                    className="inline-flex self-center items-center rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-[0.14em] mb-3"
                    style={{ color: meta.color, backgroundColor: `${meta.color}14`, border: `1px solid ${meta.color}33` }}
                  >
                    {meta.tag}
                  </span>
                  <div className="flex-1 rounded-xl bg-slate-950/50 border border-slate-800/80 p-5 flex flex-col justify-evenly text-[13px] leading-relaxed text-slate-300">
                    {meta.mods.map(m => (
                      <div key={m.label} className="flex items-start gap-2.5">
                        <img src={m.icon} alt="" className="w-4 h-4 shrink-0 brightness-0 invert opacity-80 mt-[3px]" />
                        <span className="leading-5">
                          <span className="font-semibold">{m.label}</span>{' '}
                          <span className="text-slate-400">{m.text}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="relative space-y-1.5">
                  {meta.params.map(p => (
                    <div key={p.label} className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-ink-dim w-14 text-right">{p.label}</span>
                      <div className="flex gap-0.5 flex-1">
                        {[1, 2, 3, 4, 5].map(seg => (
                          <span key={seg} className="h-1.5 flex-1 rounded-full transition-colors duration-300"
                            style={{ backgroundColor: seg <= p.value ? meta.color : `${meta.color}1a` }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  <p className="text-[10px] text-ink-dim pt-2 border-t border-line-soft" style={{ borderColor: `${meta.color}18` }}>
                    Ideale per: <span className="font-semibold" style={{ color: meta.color }}>{meta.who}</span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      {modal && (
        <SelectionDetailModal
          open={!!modal}
          onClose={() => setModal(null)}
          onConfirm={() => { setModal(null); onNext(); }}
          title={modal}
          description={difficultyLongDescriptions[modal]}
          features={DIFFICULTY_META[modal].hint.split(' · ')}
          color={DIFFICULTY_META[modal].color}
          confirmLabel={`Conferma ${modal}`}
        />
      )}
    </>
  );
}

function difficultyDescription(d: DifficultyPreset): string {
  switch (d) {
    case 'Arcade': return 'Risultati più spettacolari, crescita lampo, mercato attivo.';
    case 'Normale': return 'Equilibrio consigliato: casualità moderata, IA competente.';
    case 'Realistico': return 'Casualità bassa, IA forte, finanze e infortuni più severi.';
    case 'Hardcore': return 'Bilanciamento da simulazione pura: ogni errore si paga.';
  }
}

const difficultyLongDescriptions: Record<DifficultyPreset, string> = {
  Arcade: "Risultati spettacolari e azione frenetica. La crescita è rapida, il mercato è dinamico e gli infortuni sono rari. L'IA è accomodante: perfetto per imparare le meccaniche o per una partita veloce senza troppi pensieri.",
  Normale: "Il bilanciamento consigliato per la maggior parte dei giocatori. Casualità moderata, IA competente ma non spietata, infortuni e finanze nella media. L'esperienza più equilibrata per godersi la simulazione.",
  Realistico: "Simulazione fedele alla realtà. La casualità è ridotta al minimo, l'IA è forte e reattiva, le finanze sono severe e gli infortuni frequenti. Ogni scelta sbagliata ha conseguenze tangibili.",
  Hardcore: "Esperienza da simulazione pura per veri strateghi. IA estrema, infortuni critici, realismo implacabile. Nessuna rete di sicurezza: solo le decisioni migliori ti porteranno al successo. Per giocatori esperti.",
};

function StepIdentity({ draft, demoWorlds, onChange, onNext }: {
  draft: Draft;
  demoWorlds: { football?: any; f1?: any; tennis?: any };
  onChange: (patch: Partial<Draft>) => void;
  onNext: (patch: Partial<Draft>) => void;
}) {
  const m = draft.mode!;
  if (m === 'football_manager') return <FootballManagerForm draft={draft} onChange={onChange} onNext={onNext} />;
  if (m === 'football_player') return <FootballPlayerForm draft={draft} onChange={onChange} onNext={onNext} />;
  if (m === 'f1_driver') return <F1DriverForm draft={draft} onChange={onChange} onNext={onNext} />;
  if (m === 'f1_team_principal') return <F1TeamPrincipalForm draft={draft} onChange={onChange} onNext={onNext} world={demoWorlds.f1} />;
  if (m === 'tennis_player') return <TennisPlayerForm draft={draft} onChange={onChange} onNext={onNext} />;
  if (m === 'tennis_coach') return <TennisCoachForm draft={draft} world={demoWorlds.tennis} onChange={onChange} onNext={onNext} />;
  return null;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label text-slate-300">{label}</span>{children}</label>;
}

function IdentityLayout({ preview, children, onNext }: { preview: React.ReactNode; children: React.ReactNode; onNext?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise flex-1 lg:grid-rows-1">
      <div className="lg:col-span-3">
        <div className="rounded-2xl border border-line bg-bg-card p-6 h-full">
          <div className="space-y-4">
            {children}
          </div>
          {onNext && <div className="flex justify-end mt-6">{onNext}</div>}
        </div>
      </div>
      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-2xl border border-line bg-bg-card p-6 shadow-xl h-full">
          <div className="kicker mb-4">Anteprima profilo</div>
          {preview}
        </div>
      </div>
    </div>
  );
}

function FootballManagerForm({ draft, onChange, onNext }: any) {
  const manager = (draft.manager ?? {}) as Partial<ControlledManager>;
  const diffMeta = DIFFICULTY_META[draft.difficulty as DifficultyPreset] ?? DIFFICULTY_META.Normale;
  const maxAttrPoints = diffMeta.attrPoints;

  const [subStep, setSubStep] = useState(1);
  const [first, setFirst] = useState(manager.firstName || '');
  const [last, setLast] = useState(manager.lastName || '');
  const [nat, setNat] = useState(manager.nationality || 'IT');
  const [age, setAge] = useState(manager.age ?? 45);
  const [bgKey, setBgKey] = useState<string>(() => {
    const r = manager.reputation ?? 0;
    if (r >= 85) return 'legend';
    if (r >= 65) return 'pro';
    if (r >= 50) return 'psychologist';
    if (r >= 45) return 'academy';
    if (r >= 35) return 'analyst';
    if (r >= 25) return 'rookie';
    return 'academy';
  });
  const [style, setStyle] = useState<string>((manager.style as string) ?? 'balanced');
  const [traits, setTraits] = useState<string[]>(manager.traits ?? []);
  type Attrs = { tactics: number; management: number; youth: number; transfers: number; fitness: number };
  const [attrs, setAttrs] = useState<Attrs>(() => {
    const existing = manager.attributes;
    if (existing && existing.tactics !== undefined) return existing as Attrs;
    const per = Math.floor(maxAttrPoints / 5);
    const rem = maxAttrPoints - per * 5;
    return { tactics: per + (rem > 0 ? 1 : 0), management: per + (rem > 1 ? 1 : 0), youth: per + (rem > 2 ? 1 : 0), transfers: per, fitness: per };
  });

  const rep = MANAGER_BGS[bgKey]?.rep ?? 50;
  const remaining = maxAttrPoints - Object.values(attrs).reduce((a, b) => a + b, 0);
  const styleInfo = TACTICAL_STYLES_V2.find(s => s.engineStyle === style);
  const overall = useMemo(() => {
    const diffOverall = 70;
    const base = Math.round(rep * 0.35);
    const weighted = attrs.tactics * 2 + attrs.management * 1.5 + attrs.youth + attrs.transfers + attrs.fitness * 1.5;
    return clamp(diffOverall + base + Math.round(weighted / 5), 1, 99);
  }, [rep, attrs, diffMeta]);

  const emit = () => {
    onChange({
      manager: {
        ...manager, firstName: first, lastName: last, nationality: nat,
        age, style: style as any, reputation: rep, traits, attributes: attrs,
      },
    });
  };

  const toggleTrait = (t: string) => {
    let next: string[];
    if (traits.includes(t)) next = traits.filter(x => x !== t);
    else if (traits.length >= 3) next = [...traits.slice(1), t];
    else next = [...traits, t];
    setTraits(next);
    setTimeout(() => onChange({ manager: { ...manager, firstName: first, lastName: last, nationality: nat, age, style: style as any, reputation: rep, traits: next, attributes: attrs } }));
  };

  const adjustAttr = (key: keyof Attrs, delta: number) => {
    setAttrs((prev: Attrs) => {
      const val = prev[key] + delta;
      if (val < 0 || val > 20) return prev;
      if (remaining - delta < 0 && delta > 0) return prev;
      const next = { ...prev, [key]: val };
      setTimeout(() => onChange({ manager: { ...manager, firstName: first, lastName: last, nationality: nat, age, style: style as any, reputation: rep, traits, attributes: next } }));
      return next;
    });
  };

  const licenceId = useMemo(() => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    return `${nat.toUpperCase()}-2026-${chars[Math.floor(Math.random()*26)]}${chars[Math.floor(Math.random()*26)]}${chars[Math.floor(Math.random()*26)]}${chars[Math.floor(Math.random()*26)]}`;
  }, [nat]);

  const autoDistribute = () => {
    const per = Math.floor(maxAttrPoints / 5);
    const rem = maxAttrPoints - per * 5;
    setAttrs({ tactics: per + (rem > 0 ? 1 : 0), management: per + (rem > 1 ? 1 : 0), youth: per + (rem > 2 ? 1 : 0), transfers: per, fitness: per });
  };

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise lg:grid-rows-1">
      {/* --- LEFT: WIZARD --- */}
      <div className="lg:col-span-3 flex flex-col gap-6">
        {/* Step Indicator */}
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map(s => (
            <button
              key={s}
              onClick={() => setSubStep(s)}
              className={clsx(
                'flex-1 rounded-lg py-2 text-[9px] font-black uppercase tracking-[0.12em] transition-all duration-300',
                subStep === s
                  ? 'bg-accent/10 border border-accent/40 text-accent'
                  : 'bg-bg-card border border-line text-slate-500 hover:text-slate-300',
              )}
            >
              {['Anagrafica', 'Passato', 'Stile', 'Tratti', 'Attributi'][s - 1]}
            </button>
          ))}
        </div>

        {/* STEP 1 */}
        {subStep === 1 && (
          <div className="flex flex-col gap-6 animate-rise" key="s1">
            <div className="rounded-2xl border border-line bg-bg-card p-6">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-5">Dati Anagrafici</h3>
              <div className="grid grid-cols-2 gap-4">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Nome</span>
                  <input className="input" type="text" value={first} placeholder="Mario"
                    onChange={e => { setFirst(e.target.value); emit(); }} />
                </label>
                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Cognome</span>
                  <input className="input" type="text" value={last} placeholder="Bianchi"
                    onChange={e => { setLast(e.target.value); emit(); }} />
                </label>
                <label className="block col-span-2">
                  <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Nazionalità</span>
                  <ManagerNationalityPicker value={nat} onChange={v => { setNat(v); emit(); }} />
                </label>
                <label className="block col-span-2">
                  <span className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Età</span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold text-bg"
                      style={{ backgroundColor: age < 40 ? '#10b981' : age < 55 ? '#f59e0b' : '#ef4444' }}
                    >{age} anni</span>
                  </span>
                  <input type="range" min={28} max={75} value={age}
                    onChange={e => { setAge(Number(e.target.value)); emit(); }}
                    className="w-full h-2 rounded-full appearance-none cursor-pointer"
                    style={{ accentColor: '#34d399', background: 'linear-gradient(90deg, #34d399, #f59e0b, #ef4444)' }}
                  />
                  <div className="flex justify-between text-[10px] text-slate-600 mt-1">
                    <span>28</span><span>40</span><span>55</span><span>75</span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {subStep === 2 && (
          <div className="flex flex-col gap-6 animate-rise" key="s2">
            <div className="rounded-2xl border border-line bg-bg-card p-6">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-5">Passato del Manager</h3>
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(MANAGER_BGS).map(([k, b]) => (
                  <button
                    key={k}
                    onClick={() => { setBgKey(k); emit(); }}
                    className={clsx(
                      'group rounded-xl border p-3 text-center transition-all duration-200 hover:-translate-y-0.5',
                      bgKey === k
                        ? 'border-accent/50 bg-accent/6 shadow-[0_0_20px_-8px_rgb(var(--acc)/0.3)]'
                        : 'border-line bg-bg-card hover:border-slate-700',
                    )}
                  >
                    <span className="text-xl block mb-1.5">{b.icon}</span>
                    <span className="block font-bold text-[12px] text-slate-200 leading-tight">{b.label}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{b.hint}</span>
                    <span className="inline-block mt-2 text-[10px] font-black px-2 py-0.5 rounded-full"
                      style={{ backgroundColor: b.rep >= 70 ? '#22c55e22' : b.rep >= 50 ? '#eab30822' : '#f9731622', color: b.rep >= 70 ? '#22c55e' : b.rep >= 50 ? '#eab308' : '#f97316' }}
                    >OVR +{b.rep}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {subStep === 3 && (
          <div className="flex flex-col gap-6 animate-rise" key="s3">
            <div className="rounded-2xl border border-line bg-bg-card p-6">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-5">Stile di Gioco Principale</h3>
              <div className="grid grid-cols-2 gap-3">
                {TACTICAL_STYLES_V2.map(s => (
                  <button
                    key={s.id}
                    onClick={() => { setStyle(s.engineStyle); emit(); }}
                    className={clsx(
                      'group rounded-xl border p-3 text-left transition-all duration-200 hover:-translate-y-0.5',
                      style === s.engineStyle
                        ? 'border-[rgb(var(--acc)/0.5)] bg-[rgb(var(--acc)/0.06)] shadow-[0_0_20px_-8px_rgb(var(--acc)/0.3)]'
                        : 'border-line bg-bg-card hover:border-slate-700',
                    )}
                  >
                    <span className="text-xl block mb-1">{s.icon}</span>
                    <span className="block font-bold text-[13px] text-slate-200">{s.label}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">{s.sublabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {subStep === 4 && (
          <div className="flex flex-col gap-6 animate-rise" key="s4">
            <div className="rounded-2xl border border-line bg-bg-card p-6">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Tratti Gestionali</h3>
              <p className="text-[11px] text-slate-500 mb-4">Seleziona fino a 3 badge</p>
              <div className="grid grid-cols-2 gap-2">
                {MANAGER_TRAITS.map(t => {
                  const active = traits.includes(t.key);
                  return (
                    <button
                      key={t.key}
                      onClick={() => toggleTrait(t.key)}
                      className={clsx(
                        'rounded-xl border p-2.5 text-left transition-all duration-200',
                        active
                          ? 'border-accent/50 bg-accent/6'
                          : 'border-line bg-bg-card hover:border-slate-700',
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-lg">{t.icon}</span>
                        <span className="block">
                          <span className="block text-[12px] font-semibold text-slate-200">{t.label}</span>
                          <span className="block text-[10px] text-slate-500">{t.hint}</span>
                        </span>
                        {active && <span className="ml-auto text-accent text-xs">✓</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {subStep === 5 && (
          <div className="flex flex-col gap-6 animate-rise" key="s5">
            <div className="rounded-2xl border border-line bg-bg-card p-6">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Attributi Manager</h3>
                <span className={clsx(
                  'text-xs font-bold px-3 py-1 rounded-full',
                  remaining === 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400',
                )}>
                  Punti: {remaining} / {maxAttrPoints}
                </span>
              </div>
              <div className="space-y-3">
                {ATTRIBUTES_LIST.map(a => {
                  const val = attrs[a.key as keyof typeof attrs];
                  return (
                    <div key={a.key} className="flex items-center gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-[12px] font-semibold text-slate-200">{a.label}</span>
                          <span className="text-[10px] text-slate-500">{a.hint}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${(val / 20) * 100}%`,
                              background: `linear-gradient(90deg, ${a.color}, ${a.color}88)`,
                              boxShadow: `0 0 8px ${a.color}44`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => adjustAttr(a.key as keyof typeof attrs, -1)}
                          disabled={val <= 0}
                          className="w-7 h-7 rounded-lg border border-line bg-bg-elevated text-slate-400 hover:text-slate-200 hover:border-slate-600 disabled:opacity-30 grid place-items-center text-sm font-bold transition-all"
                        >−</button>
                        <span className="w-7 text-center text-sm font-bold text-slate-200 tabular-nums">{val}</span>
                        <button
                          onClick={() => adjustAttr(a.key as keyof typeof attrs, 1)}
                          disabled={remaining <= 0 || val >= 20}
                          className="w-7 h-7 rounded-lg border border-line bg-bg-elevated text-slate-400 hover:text-slate-200 hover:border-slate-600 disabled:opacity-30 grid place-items-center text-sm font-bold transition-all"
                        >+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                onClick={autoDistribute}
                className="mt-5 w-full text-center text-[11px] font-semibold text-slate-500 hover:text-slate-300 transition-colors py-2 rounded-lg border border-dashed border-slate-700/50 hover:border-slate-600"
              >
                Distribuzione Automatica
              </button>
            </div>
          </div>
        )}

        {/* NAVIGATION */}
        <div className="flex items-center justify-between">
          {subStep > 1 ? (
            <button
              onClick={() => setSubStep(s => s - 1)}
              className="h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center"
              title="Indietro"
            >
              <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
            </button>
          ) : <div className="w-10" />}
          {subStep < 5 ? (
            <button
              onClick={() => setSubStep(s => s + 1)}
              className="bg-accent/10 border border-accent/40 text-accent font-bold px-8 py-3 rounded-xl hover:bg-accent/20 transition-all duration-200"
            >
              AVANTI →
            </button>
          ) : (
            <button
              onClick={() => onNext({
                manager: {
                  id: uid('mgr'), firstName: first, lastName: last, nationality: nat,
                  age, reputation: rep, style: style as any, philosophy: '', experience: 0,
                  licences: 2, avatar: avatarDataUri(uid('mgr'), (first[0] || 'M') + (last[0] || 'B')),
                  traits, attributes: attrs,
                },
              })}
              disabled={first.trim() === '' || last.trim() === '' || remaining !== 0}
              className={clsx(
                'font-black px-10 py-4 rounded-xl shadow-[0_0_30px_rgba(52,211,153,0.4)] transition-all duration-200',
                first.trim() && last.trim() && remaining === 0
                  ? 'bg-emerald-400 text-slate-950 hover:shadow-[0_0_45px_rgba(52,211,153,0.6)] hover:brightness-105 active:scale-95'
                  : 'bg-slate-700 text-slate-500 cursor-not-allowed shadow-none',
              )}
            >
              RILASCIA LICENZA MANAGER E CONTINUA →
            </button>
          )}
        </div>
      </div>

      {/* --- RIGHT: UEFA PRO LICENSE CARD --- */}
      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-3xl bg-slate-900/90 border border-emerald-500/30 p-6 shadow-2xl relative flex flex-col overflow-hidden min-h-[580px]"
          style={{
            backgroundImage: 'radial-gradient(circle at 20% 0%, rgba(52,211,153,0.06) 0%, transparent 50%), radial-gradient(circle at 80% 100%, rgba(52,211,153,0.04) 0%, transparent 50%)',
          }}
        >
          <span className="absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-15"
            style={{ background: `radial-gradient(circle, ${rep >= 70 ? '#22c55e' : rep >= 50 ? '#eab308' : '#f97316'}, transparent 70%)` }} />

          {/* Overall Rating */}
          <div className="absolute top-5 right-5 flex flex-col items-center">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">OVR</span>
            <span className="text-4xl font-black tabular-nums"
              style={{ color: overall >= 80 ? '#22c55e' : overall >= 65 ? '#eab308' : '#f97316' }}
            >{overall}</span>
          </div>

          {/* Header */}
          <div className="mb-5">
            <p className="text-[8px] font-black uppercase tracking-[0.35em] text-emerald-500/60">UEFA PRO MANAGER LICENSE</p>
            <p className="text-[10px] font-mono text-slate-600 mt-0.5">ID: {licenceId}</p>
            <span className="inline-block mt-1.5 text-[9px] font-black uppercase tracking-[0.2em] px-2 py-0.5 rounded-full"
              style={{ backgroundColor: `${diffMeta.color}18`, color: diffMeta.color, border: `1px solid ${diffMeta.color}33` }}
            >MODE: {draft.difficulty?.toUpperCase()}</span>
          </div>

          {/* Avatar */}
          <div className="relative inline-flex mx-auto mb-4">
            <span className="absolute -inset-3 rounded-full blur-xl opacity-20"
              style={{ background: rep >= 70 ? '#22c55e' : rep >= 50 ? '#eab308' : '#f97316' }} />
            <span className="absolute h-24 w-24 rounded-full animate-pulse-ring"
              style={{ boxShadow: `0 0 0 2px ${rep >= 70 ? '#22c55e' : rep >= 50 ? '#eab308' : '#f97316'}40` }} />
            <span className="relative h-20 w-20 rounded-2xl grid place-items-center text-2xl font-black text-bg border border-emerald-500/20"
              style={{
                background: `linear-gradient(135deg, #1a2332, #0f172a)`,
                boxShadow: `0 14px 34px -14px ${rep >= 70 ? '#22c55e' : rep >= 50 ? '#eab308' : '#f97316'}66`,
              }}
            >
              {(first[0] || 'M').toUpperCase()}{(last[0] || 'B').toUpperCase()}
            </span>
          </div>

          {/* Name & Nation */}
          <div className="text-center">
            <div className="text-xl font-extrabold uppercase tracking-tight text-slate-100">
              {first || 'Mario'} {last || 'Bianchi'}
            </div>
            <div className="inline-flex items-center gap-2 mt-2 bg-slate-800/60 border border-slate-700/50 rounded-full px-3 py-1">
              <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="w-4 h-3 object-cover rounded-sm" />
              <span className="text-[11px] font-semibold text-slate-300">{countryName(nat)}</span>
              <span className="text-[10px] text-slate-500 ml-1">{age} anni</span>
            </div>
          </div>

          {/* Style Badge */}
          {styleInfo && (
            <div className="flex justify-center mt-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: styleInfo.color + '18',
                  color: styleInfo.color,
                  border: `1px solid ${styleInfo.color}33`,
                }}
              >
                {styleInfo.icon} {styleInfo.label}
              </span>
            </div>
          )}

          {/* Traits */}
          {traits.length > 0 && (
            <div className="flex justify-center flex-wrap gap-1.5 mt-3">
              {traits.map(t => {
                const info = MANAGER_TRAITS.find(x => x.key === t);
                return info ? (
                  <span key={t} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-800/60 border border-slate-700/50 text-slate-400">
                    {info.icon}
                  </span>
                ) : null;
              })}
            </div>
          )}

          {/* Attribute Bars */}
          <div className="mt-5 space-y-2.5 flex-1">
            {ATTRIBUTES_LIST.map(a => {
              const val = attrs[a.key as keyof typeof attrs] || 0;
              return (
                <div key={a.key}>
                  <div className="flex justify-between text-[9px] uppercase tracking-wider mb-0.5">
                    <span className="text-slate-500">{a.label}</span>
                    <span className="font-bold tabular-nums" style={{ color: a.color }}>{val}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(val / 20) * 100}%`,
                        background: `linear-gradient(90deg, ${a.color}, ${a.color}88)`,
                        boxShadow: `0 0 6px ${a.color}44`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-4 pt-3 border-t border-emerald-500/10 flex justify-between items-center">
            <span className="text-[8px] uppercase tracking-[0.25em] text-slate-600">LICENSE VALID</span>
            <span className="text-[8px] uppercase tracking-[0.25em] text-slate-500">{diffMeta.growthMultiplier} EXP</span>
            <span className="text-[8px] uppercase tracking-[0.25em] text-emerald-500/50">2126-12-31</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const MANAGER_BGS: Record<string, { rep: number; icon: string; label: string; hint: string }> = {
  legend: { rep: 85, icon: '🌟', label: 'Ex Leggenda', hint: '+20 Autorità Spogliatoio' },
  pro: { rep: 65, icon: '👔', label: 'Ex Professionista', hint: '+10 Relazioni Giocatori' },
  academy: { rep: 45, icon: '🎓', label: 'Manager Academy', hint: '+25 Sviluppo Giovani' },
  rookie: { rep: 25, icon: '💼', label: 'Dalla Gavetta', hint: '+15 Supporto Tifosi' },
  analyst: { rep: 35, icon: '📊', label: 'Match Analyst', hint: '+20 Tattica' },
  psychologist: { rep: 50, icon: '🧠', label: 'Psicologo Sport', hint: '+20 Morale' },
};

const TACTICAL_STYLES_V2: { id: string; engineStyle: string; label: string; sublabel: string; icon: string; color: string }[] = [
  { id: 'tiki', engineStyle: 'possession', label: 'Tiki-Taka', sublabel: '4-3-3 Possesso', icon: '⚽', color: '#34d399' },
  { id: 'gegen', engineStyle: 'pressing', label: 'Gegenpressing', sublabel: '4-2-3-1 Pressing', icon: '⚡', color: '#f87171' },
  { id: 'catena', engineStyle: 'counter', label: 'Catenaccio', sublabel: '5-3-2 Contropiede', icon: '🛡️', color: '#60a5fa' },
  { id: 'vertical', engineStyle: 'attacking', label: 'Vertical Tiki-Taka', sublabel: '4-3-3 Verticale', icon: '🚀', color: '#fbbf24' },
  { id: 'wings', engineStyle: 'balanced', label: 'Ali Spiegate', sublabel: '4-4-2 Sulle Fasce', icon: '🎯', color: '#a78bfa' },
  { id: 'bus', engineStyle: 'defensive', label: 'Bus Parking', sublabel: '5-4-1 Difesa Totale', icon: '🧱', color: '#94a3b8' },
  { id: 'total', engineStyle: 'balanced', label: 'Total Football', sublabel: 'Calcio Fluido Dinamico', icon: '🔄', color: '#fb923c' },
  { id: 'flex', engineStyle: 'balanced', label: 'Equilibrato', sublabel: 'Adattamento Flessibile', icon: '⚖️', color: '#c084fc' },
];

const MANAGER_TRAITS: { key: string; icon: string; label: string; hint: string }[] = [
  { key: 'motivator', icon: '🗣️', label: 'Motivatore d\'Élite', hint: 'Morale squadra sempre alto' },
  { key: 'scout', icon: '🔍', label: 'Fiuto da Gol', hint: 'Scopri talenti nascosti' },
  { key: 'analyst', icon: '📊', label: 'Analista Tattico', hint: 'Leggi le partite in anticipo' },
  { key: 'tough', icon: '🧱', label: 'Pugno di Ferro', hint: 'Disciplina e rispetto assoluti' },
  { key: 'negotiator', icon: '💰', label: 'Negoziatore Spietato', hint: 'Sconti su trasferimenti' },
  { key: 'fitness_guru', icon: '🩹', label: 'Guru Preparazione', hint: 'Meno infortuni, recupero rapido' },
  { key: 'youth', icon: '🌟', label: 'Lancia-Giovani', hint: 'Talenti crescono più in fretta' },
  { key: 'media', icon: '🎙️', label: 'Dominatore Media', hint: 'Controlli la narrativa' },
];

const ATTRIBUTES_LIST: { key: string; label: string; hint: string; color: string }[] = [
  { key: 'tactics', label: 'Tattica & Strategia', hint: 'Lettura partita', color: '#34d399' },
  { key: 'management', label: 'Gestione Umana', hint: 'Morale & coesione', color: '#f59e0b' },
  { key: 'youth', label: 'Lavoro Giovanile', hint: 'Crescita talenti', color: '#60a5fa' },
  { key: 'transfers', label: 'Trattative & Mercato', hint: 'Sconti trasferimenti', color: '#a78bfa' },
  { key: 'fitness', label: 'Preparazione Fisica', hint: 'Infortuni & recupero', color: '#f87171' },
];

function ManagerNationalityPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const opts = Object.entries(NATION_NAMES);
  const filtered = query ? opts.filter(([k, v]) => v.toLowerCase().includes(query.toLowerCase()) || k.toLowerCase().includes(query.toLowerCase())) : opts;
  const selectedName = countryName(value);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="input flex items-center gap-2 text-left w-full"
      >
        <img src={`https://flagcdn.com/w40/${value.toLowerCase()}.png`} alt="" className="w-5 h-3.5 object-cover rounded-sm shrink-0" />
        <span className="flex-1 truncate text-sm">{selectedName}</span>
        <svg className="w-4 h-4 text-slate-500 shrink-0 transition-transform" style={{ transform: open ? 'rotate(180deg)' : '' }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 max-h-64 overflow-hidden rounded-xl border border-line bg-bg-card shadow-2xl">
          <div className="p-2">
            <input
              type="text"
              placeholder="Cerca nazione..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg-elevated px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-accent/50"
              autoFocus
            />
          </div>
          <div className="max-h-48 overflow-y-auto px-1 pb-1">
            {filtered.map(([k, v]) => (
              <button
                key={k}
                type="button"
                onClick={() => { onChange(k); setOpen(false); setQuery(''); }}
                className={clsx(
                  'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                  k === value ? 'bg-accent/10 text-accent' : 'text-slate-300 hover:bg-bg-elevated',
                )}
              >
                <img src={`https://flagcdn.com/w40/${k.toLowerCase()}.png`} alt="" className="w-6 h-4 object-cover rounded-sm shrink-0" />
                <span className="truncate">{v}</span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-center text-xs text-slate-600 py-3">Nessuna nazione trovata</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Card({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-line bg-bg-card p-5"><h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-4">{label}</h3>{children}</div>;
}
function Input2({ label, value, set, emit, placeholder }: { label: string; value: string; set: (v: string) => void; emit: () => void; placeholder?: string }) {
  return <label className="block"><span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">{label}</span><input className="input" type="text" value={value} placeholder={placeholder} onChange={e => { set(e.target.value); emit(); }} /></label>;
}

const FP_PLAY_STYLES = [
  { key: 'finesse', icon: '🎯', label: 'Tiro A Giro', hint: 'Curva imparabile da fuori area' },
  { key: 'incisive_pass', icon: '↗️', label: 'Passaggio Incisivo', hint: 'Verticalizzazioni chirurgiche' },
  { key: 'relentless', icon: '🏃', label: 'Insuperabile', hint: 'Stamina inesauribile' },
  { key: 'quick_step', icon: '⚡', label: 'Scatto Bruciante', hint: 'Accelerazione esplosiva' },
  { key: 'trickster', icon: '🔄', label: 'Trickster', hint: 'Dribbling fantasiosi' },
  { key: 'anticipate', icon: '🧠', label: 'Incorreggibile', hint: 'Anticipo e lettura difensiva' },
];

function FootballPlayerForm({ draft, onChange, onNext }: { draft: Draft; onChange: (p: Partial<Draft>) => void; onNext: (p: Partial<Draft>) => void }) {
  const dm = DIFFICULTY_META[draft.difficulty] ?? DIFFICULTY_META.Normale;
  const [step, setStep] = useState(1);
  const [first, setFirst] = useState(draft.fpName || '');
  const [last, setLast] = useState(draft.fpLast || '');
  const [shirt, setShirt] = useState(draft.fpShirtName || '');
  const [nat, setNat] = useState(draft.fpNationality || 'IT');
  const [age, setAge] = useState(draft.fpAge ?? 18);
  const [foot, setFoot] = useState<'L' | 'R'>(draft.fpFoot ?? 'R');
  const [weakFoot, setWeakFoot] = useState(draft.fpWeakFoot ?? 3);
  const [height, setHeight] = useState(draft.fpHeight ?? 180);
  const [weight, setWeight] = useState(draft.fpWeight ?? 75);
  const [pos, setPos] = useState<FootPosition>((draft.fpPosition as FootPosition) ?? 'ST');
  const [pos2, setPos2] = useState<FootPosition | ''>(draft.fpSecondaryPos ?? '');
  const [archetype, setArchetype] = useState(draft.fpArchetype || 'speedster');
  const [playStyles, setPlayStyles] = useState<string[]>(draft.fpPlayStyles ?? []);
  const [attrs, setAttrs] = useState<Record<string, number>>(draft.fpAttrs ?? { pac: 5, sho: 5, pas: 5, dri: 5, def: 5, phy: 4 });

  const fpAttrs = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'] as const;
  const remaining = dm.attrPoints - fpAttrs.reduce((s, k) => s + (attrs[k] || 0), 0);
  const overall = useMemo(() => {
    const vals = fpAttrs.map(k => attrs[k] || 0);
    const avg = vals.reduce((a, b) => a + b, 0) / 6;
    return clamp(65 + Math.round(avg * 3.5), 50, 99);
  }, [attrs, dm]);

  const emit = () => onChange({ fpName: first, fpLast: last, fpShirtName: shirt, fpNationality: nat, fpAge: age, fpFoot: foot, fpWeakFoot: weakFoot, fpHeight: height, fpWeight: weight, fpPosition: pos, fpSecondaryPos: pos2 || undefined, fpArchetype: archetype, fpPlayStyles: playStyles, fpAttrs: attrs });

  const toggleStyle = (k: string) => {
    let next: string[];
    if (playStyles.includes(k)) next = playStyles.filter(x => x !== k);
    else if (playStyles.length >= 2) next = [...playStyles.slice(1), k];
    else next = [...playStyles, k];
    setPlayStyles(next);
    onChange({ ...draft, fpPlayStyles: next } as Partial<Draft>);
  };

  const adjAttr = (k: string, d: number) => setAttrs(prev => {
    const v = (prev[k] || 0) + d;
    if (v < 0 || v > 20 || remaining - d < 0 && d > 0) return prev;
    const n = { ...prev, [k]: v };
    setTimeout(() => onChange({ ...draft, fpAttrs: n } as Partial<Draft>));
    return n;
  });

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise lg:grid-rows-1">
      <div className="lg:col-span-3 flex flex-col gap-5">
        <div className="flex gap-1">{['Bio & Fisico', 'Ruolo', 'Attributi & Stili'].map((l, i) => (
          <button key={i} onClick={() => setStep(i+1)} className={clsx('flex-1 rounded-lg py-2 text-[9px] font-black uppercase tracking-[0.12em] transition-all', step === i+1 ? 'bg-accent/10 border border-accent/40 text-accent' : 'bg-bg-card border border-line text-slate-500 hover:text-slate-300')}>{l}</button>
        ))}</div>

        {step === 1 && <div className="flex flex-col gap-5 animate-rise" key="s1">
          <Card label="Anagrafica">
            <div className="grid grid-cols-3 gap-3">
              <Input2 label="Nome" value={first} set={setFirst} emit={emit} />
              <Input2 label="Cognome" value={last} set={setLast} emit={emit} />
              <Input2 label="Nome Maglia" value={shirt} set={setShirt} emit={emit} placeholder="es. RONALDO" />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Nazione</span><ManagerNationalityPicker value={nat} onChange={v => { setNat(v); emit(); }} /></label>
              <label className="block"><span className="label2">Età</span><input className="input" type="number" value={age} min={16} max={23} onChange={e => { setAge(+e.target.value); emit(); }} /></label>
            </div>
          </Card>
          <Card label="Fisico & Piede">
            <div className="grid grid-cols-2 gap-3">
              <div className="flex gap-2">{([['R','Destro'],['L','Mancino']] as const).map(([k, l]) => (
                <button key={k} onClick={() => { setFoot(k); emit(); }} className={clsx('flex-1 py-2 rounded-lg text-sm font-bold border transition-all', foot===k ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-slate-400 hover:border-slate-600')}>{l}</button>
              ))}</div>
              <label className="flex items-center gap-2">
                <span className="label2 shrink-0">Piede Debole</span>
                <div className="flex gap-0.5">{[1,2,3,4,5].map(s => <button key={s} onClick={() => { setWeakFoot(s); emit(); }} className={clsx('w-6 h-6 rounded text-xs font-bold', s <= weakFoot ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-slate-800 text-slate-600')}>★</button>)}</div>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Altezza: {height} cm</span><input type="range" min={160} max={205} value={height} onChange={e => { setHeight(+e.target.value); emit(); }} className="w-full h-1.5 accent-emerald-400 rounded" /></label>
              <label className="block"><span className="label2">Peso: {weight} kg</span><input type="range" min={55} max={100} value={weight} onChange={e => { setWeight(+e.target.value); emit(); }} className="w-full h-1.5 accent-amber-400 rounded" /></label>
            </div>
          </Card>
        </div>}

        {step === 2 && <div className="flex flex-col gap-5 animate-rise" key="s2">
          <Card label="Ruolo Principale">
            <div className="grid grid-cols-4 gap-2">
              {FP_POSITIONS.map(p => (
                <button key={p.key} onClick={() => { setPos(p.key); setPos2(''); emit(); }} className={clsx('rounded-xl border py-3 px-2 text-center transition-all hover:-translate-y-0.5', pos===p.key ? 'border-amber-500/50 bg-amber-500/6' : 'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="block text-lg">{p.icon}</span>
                  <span className="block text-[11px] font-bold text-slate-200 mt-1">{p.label}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card label="Ruolo Secondario & Archetipo">
            <div className="grid grid-cols-2 gap-3">
              <select className="input" value={pos2} onChange={e => { setPos2(e.target.value as FootPosition | ''); emit(); }}>
                <option value="">Nessuno</option>
                {FP_POSITIONS.filter(p => p.key !== pos).map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
              <select className="input" value={archetype} onChange={e => { setArchetype(e.target.value); emit(); }}>
                {FP_ARCHETYPES.map(a => <option key={a.key} value={a.key}>{a.label}</option>)}
              </select>
            </div>
          </Card>
        </div>}

        {step === 3 && <div className="flex flex-col gap-5 animate-rise" key="s3">
          <Card label={`Attributi (${remaining} / ${dm.attrPoints} pt)`}>
            <div className="space-y-3">
              {fpAttrs.map(k => {
                const v = attrs[k] || 0;
                const meta = FP_ATTR_META[k];
                return <div key={k} className="flex items-center gap-3">
                  <span className="w-14 text-[11px] font-bold text-slate-300">{meta.label}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${(v/20)*100}%`, background: meta.color, boxShadow: `0 0 6px ${meta.color}44` }} /></div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => adjAttr(k, -1)} disabled={v<=0} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">−</button>
                    <span className="w-5 text-center text-xs font-bold tabular-nums">{v}</span>
                    <button onClick={() => adjAttr(k, 1)} disabled={remaining<=0||v>=20} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">+</button>
                  </div>
                </div>;
              })}
            </div>
          </Card>
          <Card label="PlayStyles+ (max 2)">
            <div className="grid grid-cols-2 gap-2">
              {FP_PLAY_STYLES.map(s => {
                const active = playStyles.includes(s.key);
                return <button key={s.key} onClick={() => toggleStyle(s.key)} className={clsx('rounded-xl border p-2.5 text-left transition-all', active ? 'border-amber-500/50 bg-amber-500/6' : 'border-line hover:border-slate-700')}>
                  <span className="flex items-center gap-2"><span className="text-lg">{s.icon}</span><span className="block"><span className="block text-[12px] font-semibold text-slate-200">{s.label}</span><span className="block text-[10px] text-slate-500">{s.hint}</span></span>{active && <span className="ml-auto text-amber-400 text-xs">✓</span>}</span>
                </button>;
              })}
            </div>
          </Card>
        </div>}

        <div className="flex items-center justify-between">
          {step > 1 ? <button onClick={() => setStep(s => s-1)} className="h-10 w-10 rounded-full border border-line bg-bg-card grid place-items-center hover:border-accent/40 transition-all"><img src={ARROW_ICON} alt="" className="w-5 h-5 invert brightness-0 -scale-x-100" /></button> : <div className="w-10" />}
          {step < 3 ? <button onClick={() => setStep(s => s+1)} className="bg-accent/10 border border-accent/40 text-accent font-bold px-8 py-3 rounded-xl hover:bg-accent/20 transition-all">AVANTI →</button> : (
            <button onClick={() => onNext({ fpConfirmed: true, fpName: first, fpLast: last, fpShirtName: shirt, fpNationality: nat, fpAge: age, fpFoot: foot, fpWeakFoot: weakFoot, fpHeight: height, fpWeight: weight, fpPosition: pos, fpSecondaryPos: pos2 || undefined, fpArchetype: archetype, fpPlayStyles: playStyles, fpAttrs: attrs })} disabled={!first.trim() || !last.trim() || remaining !== 0}
              className={clsx('font-black px-10 py-4 rounded-xl shadow-[0_0_30px_rgba(245,158,11,0.4)] transition-all', first.trim() && last.trim() && remaining===0 ? 'bg-amber-400 text-slate-950 hover:shadow-[0_0_45px_rgba(245,158,11,0.6)] active:scale-95' : 'bg-slate-700 text-slate-500 cursor-not-allowed shadow-none')}
            >⚽ CREA GIOCATORE E INIZIA CARRIERA →</button>
          )}
        </div>
      </div>

      {/* FC 26 Card */}
      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-3xl bg-slate-900/95 border border-amber-500/40 p-5 shadow-2xl relative overflow-hidden min-h-[540px]" style={{ boxShadow: '0 0 40px rgba(245,158,11,0.15)' }}>
          <span className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-15 bg-amber-400" />
          <div className="absolute top-4 right-4 flex flex-col items-end"><span className="text-[9px] font-black tracking-[0.3em] text-amber-500/50">OVR</span><span className="text-5xl font-black tabular-nums text-amber-400">{overall}</span></div>
          <p className="text-[7px] font-black tracking-[0.4em] text-amber-500/40 mb-4">EA SPORTS FC · PLAYER CARD</p>
          <div className="text-center">
            <span className="inline-flex h-20 w-20 rounded-2xl mb-3 items-center justify-center text-2xl font-black text-bg bg-gradient-to-br from-amber-500 to-amber-700 shadow-[0_14px_34px_-14px_rgba(245,158,11,0.5)] border border-amber-500/30">{(first[0]||'M')}{(last[0]||'R')}</span>
            <div className="text-lg font-extrabold uppercase tracking-tight text-slate-100">{shirt || last || 'ROSSI'}</div>
            <div className="text-sm font-semibold text-slate-300">{first} {last}</div>
            <div className="inline-flex items-center gap-2 mt-2 bg-slate-800/60 border border-slate-700/50 rounded-full px-3 py-1">
              <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="w-4 h-3 object-cover rounded-sm" />
              <span className="text-[10px] text-slate-300">{countryName(nat)}</span>
              <span className="text-[10px] text-slate-500">· {age} anni · {foot==='R'?'Destro':'Mancino'}</span>
            </div>
            <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-1 rounded-full text-[10px] font-bold" style={{ backgroundColor: dm.color+'18', color: dm.color, border: '1px solid '+dm.color+'33' }}>{dm.tag}</div>
            <div className="flex justify-center gap-1.5 mt-2 flex-wrap">
              {FP_POSITIONS.filter(p => p.key===pos || p.key===pos2).map(p => <span key={p.key} className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">{p.label}</span>)}
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {fpAttrs.map(k => { const v=attrs[k]||0; const m=FP_ATTR_META[k]; return <div key={k}><div className="flex justify-between text-[9px] tracking-wider mb-0.5"><span className="text-slate-500">{m.label}</span><span className="font-bold" style={{color:m.color}}>{v}</span></div><div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div></div>;})}
          </div>
          <div className="flex gap-1.5 mt-3 flex-wrap">
            {playStyles.map(k => { const p = FP_PLAY_STYLES.find(x => x.key===k); return p ? <span key={k} className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">{p.icon} {p.label}</span> : null; })}
          </div>
          <div className="mt-3 pt-2 border-t border-amber-500/10 flex justify-between text-[7px] tracking-[0.25em]"><span className="text-slate-600">{archetype}</span><span className="text-amber-500/40">{dm.growthMultiplier} EXP</span></div>
        </div>
      </div>
    </div>
  );
}

const FP_POSITIONS: { key: FootPosition; label: string; icon: string }[] = [
  { key: 'GK', label: 'POR', icon: '🧤' }, { key: 'CB', label: 'DC', icon: '🧱' }, { key: 'LB', label: 'TS', icon: '⬅️' }, { key: 'RB', label: 'TD', icon: '➡️' },
  { key: 'CDM', label: 'CDC', icon: '🛡️' }, { key: 'CM', label: 'CC', icon: '🎯' }, { key: 'CAM', label: 'COC', icon: '🧠' },
  { key: 'LW', label: 'ASA', icon: '🌪️' }, { key: 'RW', label: 'ADA', icon: '💨' }, { key: 'ST', label: 'ATT', icon: '⚽' }, { key: 'CF', label: 'SP', icon: '🎭' },
];

const FP_ARCHETYPES = [
  { key: 'speedster', label: 'Velocista da Profondità' }, { key: 'finisher', label: 'Finalizzatore d\'Area' },
  { key: 'playmaker', label: 'Regista Creativo' }, { key: 'wall', label: 'Diga Difensiva' },
  { key: 'wingback', label: 'Terzino di Spinta' }, { key: 'bouncer', label: 'Bouncer Fisico' },
];

const FP_ATTR_META: Record<string, { label: string; color: string }> = {
  pac: { label: 'PAC', color: '#34d399' }, sho: { label: 'SHO', color: '#f87171' }, pas: { label: 'PAS', color: '#60a5fa' },
  dri: { label: 'DRI', color: '#fbbf24' }, def: { label: 'DEF', color: '#a78bfa' }, phy: { label: 'PHY', color: '#fb923c' },
};

const FD_DRIVING_STYLES = [
  { key: 'smooth', label: 'Gestore Gomme', icon: '🛞', hint: 'Degrado minimo, stint lunghi' },
  { key: 'qualifying', label: 'Qualifying Demon', icon: '⏱️', hint: 'Giro secco micidiale' },
  { key: 'rain', label: 'Rain Master', icon: '🌧️', hint: 'Imbattibile sul bagnato' },
  { key: 'late_braker', label: 'Late Braker', icon: '🔥', hint: 'Staccate al limite' },
];

function F1DriverForm({ draft, onChange, onNext }: { draft: Draft; onChange: (p: Partial<Draft>) => void; onNext: (p: Partial<Draft>) => void }) {
  const dm = DIFFICULTY_META[draft.difficulty] ?? DIFFICULTY_META.Normale;
  const [step, setStep] = useState(1);
  const [first, setFirst] = useState(draft.fdName || '');
  const [last, setLast] = useState(draft.fdLast || '');
  const [code, setCode] = useState(draft.fdCode || '');
  const [nat, setNat] = useState(draft.fdNationality || 'IT');
  const [num, setNum] = useState(draft.fdNumber ?? 33);
  const [helmet, setHelmet] = useState(draft.fdHelmet || 'classic');
  const [academy, setAcademy] = useState(draft.fdAcademy || 'ferrari');
  const [dStyle, setDStyle] = useState(draft.fdDrivingStyle || 'smooth');
  const [attrs, setAttrs] = useState<Record<string, number>>(draft.fdAttrs ?? { exp: 4, rac: 4, awa: 4, pac: 4 });
  const fdAttrs = ['exp', 'rac', 'awa', 'pac'] as const;
  const remaining = dm.attrPoints - fdAttrs.reduce((s, k) => s + (attrs[k]||0), 0);
  const overall = useMemo(() => clamp(68 + Math.round(fdAttrs.reduce((s,k) => s+(attrs[k]||0), 0) / 4 * 2.5), 50, 99), [attrs]);

  const emit = () => onChange({ fdName: first, fdLast: last, fdCode: code, fdNationality: nat, fdNumber: num, fdHelmet: helmet, fdAcademy: academy, fdDrivingStyle: dStyle, fdAttrs: attrs } as Partial<Draft>);
  const adjAttr = (k: string, d: number) => setAttrs(prev => { const v = (prev[k]||0) + d; if (v<0||v>20||remaining-d<0&&d>0) return prev; const n = {...prev,[k]:v}; setTimeout(() => onChange({...draft,fdAttrs:n} as Partial<Draft>)); return n; });

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise lg:grid-rows-1">
      <div className="lg:col-span-3 flex flex-col gap-5">
        <div className="flex gap-1">{['Biografia', 'Academy', 'Attributi'].map((l,i) => <button key={i} onClick={()=>setStep(i+1)} className={clsx('flex-1 rounded-lg py-2 text-[9px] font-black uppercase tracking-[0.12em] transition-all', step===i+1?'bg-accent/10 border border-accent/40 text-accent':'bg-bg-card border border-line text-slate-500 hover:text-slate-300')}>{l}</button>)}</div>

        {step === 1 && <div className="flex flex-col gap-5 animate-rise" key="s1">
          <Card label="Dati Pilota">
            <div className="grid grid-cols-3 gap-3">
              <Input2 label="Nome" value={first} set={setFirst} emit={emit} />
              <Input2 label="Cognome" value={last} set={setLast} emit={emit} />
              <Input2 label="Sigla TV (3 lettere)" value={code} set={setCode} emit={emit} placeholder="VER" />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Nazione</span><ManagerNationalityPicker value={nat} onChange={v=>{setNat(v);emit();}} /></label>
              <label className="block"><span className="label2">Numero Gara</span><input className="input" type="number" value={num} min={2} max={99} onChange={e=>{setNum(+e.target.value);emit();}} /></label>
            </div>
          </Card>
          <Card label="Livrea Casco">
            <div className="grid grid-cols-2 gap-2">
              {FD_HELMETS.map(h => (
                <button key={h.key} onClick={()=>{setHelmet(h.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', helmet===h.key?'border-red-500/50 bg-red-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{h.icon}</span><span className="text-[12px] font-semibold text-slate-200">{h.label}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>}

        {step === 2 && <div className="flex flex-col gap-5 animate-rise" key="s2">
          <Card label="Driver Academy">
            <div className="grid grid-cols-2 gap-2">
              {FD_ACADEMIES.map(a => (
                <button key={a.key} onClick={()=>{setAcademy(a.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', academy===a.key?'border-accent/50 bg-accent/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{a.icon}</span><span className="text-[12px] font-semibold text-slate-200">{a.label}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card label="Stile di Guida">
            <div className="grid grid-cols-2 gap-2">
              {FD_DRIVING_STYLES.map(s => (
                <button key={s.key} onClick={()=>{setDStyle(s.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', dStyle===s.key?'border-accent/50 bg-accent/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{s.icon}</span><span className="text-[12px] font-semibold text-slate-200">{s.label}</span><span className="block text-[10px] text-slate-500 mt-0.5">{s.hint}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>}

        {step === 3 && <Card label={`Statistiche Pilota (${remaining} / ${dm.attrPoints} pt)`}>
          <div className="space-y-3">
            {fdAttrs.map(k=>{const v=attrs[k]||0;const m=FD_ATTR_META[k];return <div key={k} className="flex items-center gap-3">
              <span className="w-12 text-[11px] font-bold text-slate-300">{m.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div>
              <div className="flex items-center gap-1"><button onClick={()=>adjAttr(k,-1)} disabled={v<=0} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">−</button><span className="w-5 text-center text-xs font-bold tabular-nums">{v}</span><button onClick={()=>adjAttr(k,1)} disabled={remaining<=0||v>=20} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">+</button></div>
            </div>;})}
          </div>
        </Card>}

        <div className="flex items-center justify-between">
          {step>1?<button onClick={()=>setStep(s=>s-1)} className="h-10 w-10 rounded-full border border-line bg-bg-card grid place-items-center hover:border-accent/40"><img src={ARROW_ICON} alt="" className="w-5 h-5 invert brightness-0 -scale-x-100"/></button>:<div className="w-10"/>}
          {step<3?<button onClick={()=>setStep(s=>s+1)} className="bg-accent/10 border border-accent/40 text-accent font-bold px-8 py-3 rounded-xl hover:bg-accent/20">AVANTI →</button>:
            <button onClick={()=>onNext({fdConfirmed:true,fdName:first,fdLast:last,fdCode:code,fdNationality:nat,fdNumber:num,fdHelmet:helmet,fdAcademy:academy,fdDrivingStyle:dStyle,fdAttrs:attrs})} disabled={!first.trim()||!last.trim()||remaining!==0}
              className={clsx('font-black px-10 py-4 rounded-xl shadow-[0_0_30px_rgba(220,38,38,0.4)] transition-all',first.trim()&&last.trim()&&remaining===0?'bg-red-500 text-slate-950 hover:shadow-[0_0_45px_rgba(220,38,38,0.6)] active:scale-95':'bg-slate-700 text-slate-500 cursor-not-allowed shadow-none')}
            >🏁 RILASCIA SUPER LICENZA E INIZIA STAGIONE →</button>}
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-3xl bg-slate-900/95 border border-red-600/50 p-5 shadow-2xl relative overflow-hidden min-h-[540px]" style={{boxShadow:'0 0 40px rgba(220,38,38,0.2)'}}>
          <span className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-10 bg-red-500"/>
          <div className="absolute top-4 right-4 flex flex-col items-end"><span className="text-[9px] font-black tracking-[0.3em] text-red-500/50">OVR</span><span className="text-5xl font-black tabular-nums text-red-400">{overall}</span></div>
          <p className="text-[7px] font-black tracking-[0.4em] text-red-500/40 mb-4">FIA · SUPER LICENSE</p>
          <span className="absolute top-2 left-0 right-0 text-[5rem] font-black text-red-500/[0.03] text-center pointer-events-none select-none">#{num}</span>
          <div className="text-center relative">
            <span className="inline-flex h-20 w-20 rounded-2xl mb-3 items-center justify-center text-2xl font-black text-bg bg-gradient-to-br from-red-600 to-red-900 shadow-[0_14px_34px_-14px_rgba(220,38,38,0.5)] border border-red-500/30">{(first[0]||'M')}{(last[0]||'R')}</span>
            <div className="text-2xl font-black tabular-nums text-red-400 tracking-widest">{code||'VER'}</div>
            <div className="text-sm font-semibold text-slate-300">{first} {last}</div>
            <div className="inline-flex items-center gap-2 mt-2 bg-slate-800/60 border border-slate-700/50 rounded-full px-3 py-1">
              <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="w-4 h-3 object-cover rounded-sm"/>
              <span className="text-[10px] text-slate-300">{countryName(nat)}</span>
            </div>
            <span className="inline-flex mt-2 px-3 py-1 rounded-full text-[10px] font-bold" style={{backgroundColor:dm.color+'18',color:dm.color,border:'1px solid '+dm.color+'33'}}>{dm.tag}</span>
          </div>
          <div className="mt-4 space-y-2">
            {fdAttrs.map(k=>{const v=attrs[k]||0;const m=FD_ATTR_META[k];return <div key={k}><div className="flex justify-between text-[9px] tracking-wider mb-0.5"><span className="text-slate-500">{m.label}</span><span className="font-bold" style={{color:m.color}}>{v}</span></div><div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div></div>;})}
          </div>
          <div className="mt-3 pt-2 border-t border-red-500/10 flex justify-between text-[7px] tracking-[0.25em]"><span className="text-slate-600">{academy}</span><span className="text-red-500/40">{dm.growthMultiplier} EXP</span></div>
        </div>
      </div>
    </div>
  );
}

const FD_HELMETS: { key: string; label: string; icon: string }[] = [
  { key: 'classic', label: 'Red Bull Matte', icon: '🏎️' }, { key: 'neon', label: 'Neon Cyber', icon: '💜' },
  { key: 'chrome', label: 'Classic Chrome', icon: '✨' }, { key: 'monaco', label: 'Monaco Special', icon: '👑' },
];

const FD_ACADEMIES: { key: string; label: string; icon: string }[] = [
  { key: 'ferrari', label: 'Ferrari Driver Academy', icon: '🐎' }, { key: 'redbull', label: 'Red Bull Junior Team', icon: '🐂' },
  { key: 'mercedes', label: 'Mercedes Young Driver', icon: '⭐' }, { key: 'privateer', label: 'Privateer / Unaffiliated', icon: '🛡️' },
];

const FD_ATTR_META: Record<string, { label: string; color: string }> = {
  exp: { label: 'EXP', color: '#34d399' }, rac: { label: 'RAC', color: '#f87171' },
  awa: { label: 'AWA', color: '#60a5fa' }, pac: { label: 'PAC', color: '#fbbf24' },
};

function F1TeamPrincipalForm({ draft, onChange, onNext, world }: { draft: Draft; onChange: (p: Partial<Draft>) => void; onNext: (p: Partial<Draft>) => void; world?: any }) {
  const dm = DIFFICULTY_META[draft.difficulty] ?? DIFFICULTY_META.Normale;
  const mgr = draft.manager ?? {};
  const [step, setStep] = useState(1);
  const [first, setFirst] = useState(mgr.firstName || '');
  const [last, setLast] = useState(mgr.lastName || '');
  const [nat, setNat] = useState(mgr.nationality || 'IT');
  const [age, setAge] = useState(mgr.age ?? 50);
  const [bg, setBg] = useState(mgr.philosophy || 'engineer');
  const [priority, setPriority] = useState('performance');
  const [mediaStyle, setMediaStyle] = useState('shield');
  const [attrs, setAttrs] = useState<Record<string, number>>((mgr as any).attributes ?? { leadership: 4, engineering: 4, finance: 4, strategy: 4, scouting: 4 });
  const tpAttrs = ['leadership', 'engineering', 'finance', 'strategy', 'scouting'] as const;
  const remaining = dm.attrPoints - tpAttrs.reduce((s, k) => s + (attrs[k]||0), 0);
  const overall = useMemo(() => clamp(65 + Math.round(tpAttrs.reduce((s,k)=>s+(attrs[k]||0),0) / 5 * 3), 50, 99), [attrs]);

  const emit = () => onChange({ manager: { ...mgr, firstName: first, lastName: last, nationality: nat, age, philosophy: bg, reputation: TP_BGS[bg]?.rep ?? 50, style: 'balanced' as any, experience: 0, licences: 1, attributes: attrs } as Partial<ControlledManager> });
  const adjAttr = (k: string, d: number) => setAttrs(prev => { const v = (prev[k]||0) + d; if (v<0||v>20||remaining-d<0&&d>0) return prev; const n = {...prev,[k]:v}; setTimeout(() => emit()); return n; });

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise lg:grid-rows-1">
      <div className="lg:col-span-3 flex flex-col gap-5">
        <div className="flex gap-1">{['Profilo', 'Filosofia', 'Competenze'].map((l,i) => <button key={i} onClick={()=>setStep(i+1)} className={clsx('flex-1 rounded-lg py-2 text-[9px] font-black uppercase tracking-[0.12em] transition-all', step===i+1?'bg-accent/10 border border-accent/40 text-accent':'bg-bg-card border border-line text-slate-500 hover:text-slate-300')}>{l}</button>)}</div>

        {step === 1 && <div className="flex flex-col gap-5 animate-rise" key="s1">
          <Card label="Profilo Corporate">
            <div className="grid grid-cols-2 gap-3">
              <Input2 label="Nome" value={first} set={setFirst} emit={emit} />
              <Input2 label="Cognome" value={last} set={setLast} emit={emit} />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Nazione</span><ManagerNationalityPicker value={nat} onChange={v=>{setNat(v);emit();}} /></label>
              <label className="block"><span className="label2">Età</span><input className="input" type="number" value={age} min={35} max={70} onChange={e=>{setAge(+e.target.value);emit();}} /></label>
            </div>
          </Card>
          <Card label="Background">
            <div className="grid grid-cols-2 gap-2">
              {TP_BG_LIST.map(b => (
                <button key={b.key} onClick={()=>{setBg(b.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', bg===b.key?'border-cyan-500/50 bg-cyan-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{b.icon}</span><span className="text-[12px] font-semibold text-slate-200">{b.label}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>}

        {step === 2 && <div className="flex flex-col gap-5 animate-rise" key="s2">
          <Card label="Priorità Sviluppo Team">
            <div className="grid grid-cols-2 gap-2">
              {TP_PRIORITIES.map(p => (
                <button key={p.key} onClick={()=>{setPriority(p.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', priority===p.key?'border-cyan-500/50 bg-cyan-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{p.icon}</span><span className="text-[12px] font-semibold text-slate-200">{p.label}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card label="Stile Comunicazione Media">
            <div className="grid grid-cols-2 gap-2">
              {TP_MEDIA_STYLES.map(m => (
                <button key={m.key} onClick={()=>{setMediaStyle(m.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', mediaStyle===m.key?'border-cyan-500/50 bg-cyan-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{m.icon}</span><span className="text-[12px] font-semibold text-slate-200">{m.label}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>}

        {step === 3 && <Card label={`Skill Tree (${remaining} / ${dm.attrPoints} pt)`}>
          <div className="space-y-3">
            {tpAttrs.map(k=>{const v=attrs[k]||0;const m=TP_ATTR_META[k];return <div key={k} className="flex items-center gap-3">
              <span className="w-24 text-[11px] font-bold text-slate-300">{m.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div>
              <div className="flex items-center gap-1"><button onClick={()=>adjAttr(k,-1)} disabled={v<=0} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">−</button><span className="w-5 text-center text-xs font-bold tabular-nums">{v}</span><button onClick={()=>adjAttr(k,1)} disabled={remaining<=0||v>=20} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">+</button></div>
            </div>;})}
          </div>
        </Card>}

        <div className="flex items-center justify-between">
          {step>1?<button onClick={()=>setStep(s=>s-1)} className="h-10 w-10 rounded-full border border-line bg-bg-card grid place-items-center hover:border-accent/40"><img src={ARROW_ICON} alt="" className="w-5 h-5 invert brightness-0 -scale-x-100"/></button>:<div className="w-10"/>}
          {step<3?<button onClick={()=>setStep(s=>s+1)} className="bg-accent/10 border border-accent/40 text-accent font-bold px-8 py-3 rounded-xl hover:bg-accent/20">AVANTI →</button>:
            <button onClick={()=>onNext({manager:{...mgr,id:uid('mgr'),firstName:first,lastName:last,nationality:nat,age,reputation:TP_BGS[bg]?.rep??50,style:'balanced'as any,philosophy:bg,experience:0,licences:1,avatar:avatarDataUri(uid('mgr'),(first[0]||'M')+(last[0]||'R')),attributes:attrs}})} disabled={!first.trim()||!last.trim()||remaining!==0}
              className={clsx('font-black px-10 py-4 rounded-xl shadow-[0_0_30px_rgba(6,182,212,0.4)] transition-all',first.trim()&&last.trim()&&remaining===0?'bg-cyan-500 text-slate-950 hover:shadow-[0_0_45px_rgba(6,182,212,0.6)] active:scale-95':'bg-slate-700 text-slate-500 cursor-not-allowed shadow-none')}
            >👔 ASSUMI IL COMANDO DEL TEAM →</button>}
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-3xl bg-slate-900/95 border border-cyan-500/30 p-5 shadow-2xl relative overflow-hidden min-h-[540px]" style={{boxShadow:'0 0 40px rgba(6,182,212,0.15)'}}>
          <span className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-10 bg-cyan-400"/>
          <div className="absolute top-4 right-4 flex flex-col items-end"><span className="text-[9px] font-black tracking-[0.3em] text-cyan-500/50">OVR</span><span className="text-5xl font-black tabular-nums text-cyan-400">{overall}</span></div>
          <p className="text-[7px] font-black tracking-[0.4em] text-cyan-500/40 mb-4">FOM · F1 PADDOCK ACCESS</p>
          <div className="absolute top-1 left-0 right-0 flex justify-center">
            <span className="h-0.5 bg-gradient-to-r from-transparent via-cyan-500/30 to-transparent" style={{width:'calc(100% - 4rem)'}}/>
          </div>
          <div className="text-center">
            <span className="inline-flex h-20 w-20 rounded-2xl mb-3 items-center justify-center text-2xl font-black text-bg bg-gradient-to-br from-cyan-600 to-blue-800 shadow-[0_14px_34px_-14px_rgba(6,182,212,0.4)] border border-cyan-500/20">{(first[0]||'M')}{(last[0]||'R')}</span>
            <div className="text-lg font-extrabold uppercase tracking-tight text-slate-100">{first} {last}</div>
            <p className="text-[10px] text-cyan-400/60 uppercase tracking-[0.2em] font-bold">Team Principal & CEO</p>
            <div className="inline-flex items-center gap-2 mt-2 bg-slate-800/60 border border-slate-700/50 rounded-full px-3 py-1">
              <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="w-4 h-3 object-cover rounded-sm"/>
              <span className="text-[10px] text-slate-300">{countryName(nat)} · {age} anni</span>
            </div>
            <span className="inline-flex mt-2 px-3 py-1 rounded-full text-[10px] font-bold" style={{backgroundColor:dm.color+'18',color:dm.color,border:'1px solid '+dm.color+'33'}}>{dm.tag}</span>
          </div>
          <div className="mt-4 space-y-2">
            {tpAttrs.map(k=>{const v=attrs[k]||0;const m=TP_ATTR_META[k];return <div key={k}><div className="flex justify-between text-[9px] tracking-wider mb-0.5"><span className="text-slate-500">{m.label}</span><span className="font-bold" style={{color:m.color}}>{v}</span></div><div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div></div>;})}
          </div>
          <div className="mt-3 pt-2 border-t border-cyan-500/10 flex justify-between text-[7px] tracking-[0.25em]"><span className="text-slate-600">{bg}</span><span className="text-cyan-500/40">{dm.growthMultiplier} EXP</span></div>
        </div>
      </div>
    </div>
  );
}

const TP_BGS: Record<string, { rep: number }> = { engineer: { rep: 60 }, finance: { rep: 55 }, expilot: { rep: 75 }, analyst: { rep: 50 } };
const TP_BG_LIST: { key: string; label: string; icon: string }[] = [
  { key: 'engineer', label: 'Ex Capo Ingegnere', icon: '⚙️' }, { key: 'finance', label: 'Finanza & Marketing', icon: '📊' },
  { key: 'expilot', label: 'Ex Pilota F1', icon: '🏎️' }, { key: 'analyst', label: 'Strategic Data Analyst', icon: '🔬' },
];
const TP_PRIORITIES: { key: string; label: string; icon: string }[] = [
  { key: 'performance', label: 'Performance a Tutti i Costi', icon: '🚀' }, { key: 'reliability', label: 'Affidabilità & Cost Efficiency', icon: '🔧' },
  { key: 'academy', label: 'Accademia Giovani Talent-Scout', icon: '🌟' },
];
const TP_MEDIA_STYLES: { key: string; label: string; icon: string }[] = [
  { key: 'shield', label: 'Scudo per la Squadra', icon: '🛡️' }, { key: 'results', label: 'Orientato ai Risultati', icon: '🎯' },
  { key: 'diplomatic', label: 'Diplomatico Politico', icon: '🤝' },
];
const TP_ATTR_META: Record<string, { label: string; color: string }> = {
  leadership: { label: 'Leadership & Morale', color: '#34d399' }, engineering: { label: 'Ingegneria & R&D', color: '#f87171' },
  finance: { label: 'Gestione Finanziaria', color: '#fbbf24' }, strategy: { label: 'Strategia Gara', color: '#60a5fa' },
  scouting: { label: 'Fiuto Mercato', color: '#a78bfa' },
};

const TN_PLAY_STYLES = [
  { key: 'baseline_aggressive', label: 'Basliner Aggressivo', icon: '🎯', hint: 'Colpi potenti da fondo campo' },
  { key: 'counter_puncher', label: 'Counter-Puncher', icon: '🛡️', hint: 'Difesa solida e ripartenze precise' },
  { key: 'serve_volley', label: 'Serve & Volleyer', icon: '🎾', hint: 'Discesa a rete dopo il servizio' },
  { key: 'all_court', label: 'All-Court Playmaker', icon: '🎭', hint: 'Completo su ogni superficie' },
];

function TennisPlayerForm({ draft, onChange, onNext }: { draft: Draft; onChange: (p: Partial<Draft>) => void; onNext: (p: Partial<Draft>) => void }) {
  const dm = DIFFICULTY_META[draft.difficulty] ?? DIFFICULTY_META.Normale;
  const [step, setStep] = useState(1);
  const [first, setFirst] = useState(draft.tpName || '');
  const [last, setLast] = useState(draft.tpLast || '');
  const [circuit, setCircuit] = useState<'ATP' | 'WTA'>(draft.tpCircuit ?? 'ATP');
  const [nat, setNat] = useState(draft.tpNationality || 'IT');
  const [age, setAge] = useState(draft.tpAge ?? 18);
  const [hand, setHand] = useState(draft.tpHand || 'R');
  const [bh, setBh] = useState(draft.tpBackhand || 'two');
  const [playStyle, setPlayStyle] = useState(draft.tpPlayStyle || 'baseline_aggressive');
  const [surface, setSurface] = useState(draft.tpSurface || 'hard');
  const [attrs, setAttrs] = useState<Record<string, number>>(draft.tpAttrs ?? { for: 4, bh: 4, srv: 4, vol: 4, spd: 4, stam: 4 });
  const tnAttrs = ['for', 'bh', 'srv', 'vol', 'spd', 'stam'] as const;
  const remaining = dm.attrPoints - tnAttrs.reduce((s, k) => s + (attrs[k]||0), 0);
  const overall = useMemo(() => clamp(62 + Math.round(tnAttrs.reduce((s,k)=>s+(attrs[k]||0),0) / 6 * 3), 40, 99), [attrs]);

  const emit = () => onChange({ tpName: first, tpLast: last, tpCircuit: circuit, tpNationality: nat, tpAge: age, tpHand: hand, tpBackhand: bh, tpPlayStyle: playStyle, tpSurface: surface, tpAttrs: attrs } as Partial<Draft>);
  const adjAttr = (k: string, d: number) => setAttrs(prev => { const v = (prev[k]||0) + d; if (v<0||v>20||remaining-d<0&&d>0) return prev; const n = {...prev,[k]:v}; setTimeout(() => onChange({...draft,tpAttrs:n} as Partial<Draft>)); return n; });

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 animate-rise lg:grid-rows-1">
      <div className="lg:col-span-3 flex flex-col gap-5">
        <div className="flex gap-1">{['Anagrafica', 'Stile', 'Attributi'].map((l,i) => <button key={i} onClick={()=>setStep(i+1)} className={clsx('flex-1 rounded-lg py-2 text-[9px] font-black uppercase tracking-[0.12em] transition-all', step===i+1?'bg-accent/10 border border-accent/40 text-accent':'bg-bg-card border border-line text-slate-500 hover:text-slate-300')}>{l}</button>)}</div>

        {step === 1 && <div className="flex flex-col gap-5 animate-rise" key="s1">
          <Card label="Dati Tennista">
            <div className="grid grid-cols-2 gap-3">
              <Input2 label="Nome" value={first} set={setFirst} emit={emit} />
              <Input2 label="Cognome" value={last} set={setLast} emit={emit} />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Circuito</span><div className="flex gap-2">{([['ATP','ATP (Maschile)'],['WTA','WTA (Femminile)']] as const).map(([k,l]) => <button key={k} onClick={()=>{setCircuit(k);emit();}} className={clsx('flex-1 py-2.5 rounded-lg text-sm font-bold border transition-all',circuit===k?'border-blue-500/50 bg-blue-500/10 text-blue-400':'border-line text-slate-400 hover:border-slate-600')}>{l}</button>)}</div></label>
              <label className="block"><span className="label2">Età</span><input className="input" type="number" value={age} min={17} max={22} onChange={e=>{setAge(+e.target.value);emit();}} /></label>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <label className="block"><span className="label2">Nazione</span><ManagerNationalityPicker value={nat} onChange={v=>{setNat(v);emit();}} /></label>
              <label className="block"><span className="label2">Mano Dominante</span><div className="flex gap-2">{([['R','Destro'],['L','Mancino']] as const).map(([k,l]) => <button key={k} onClick={()=>{setHand(k);emit();}} className={clsx('flex-1 py-2 rounded-lg text-sm font-bold border transition-all',hand===k?'border-accent/50 bg-accent/10 text-accent':'border-line text-slate-400 hover:border-slate-600')}>{l}</button>)}</div></label>
            </div>
            <div className="mt-3">
              <span className="label2 block mb-2">Rovescio</span>
              <div className="flex gap-2">{([['two','A Due Mani'],['one','Ad Una Mano']] as const).map(([k,l]) => <button key={k} onClick={()=>{setBh(k);emit();}} className={clsx('flex-1 py-2.5 rounded-lg text-sm font-bold border transition-all',bh===k?'border-accent/50 bg-accent/10 text-accent':'border-line text-slate-400 hover:border-slate-600')}>{l}</button>)}</div>
            </div>
          </Card>
        </div>}

        {step === 2 && <div className="flex flex-col gap-5 animate-rise" key="s2">
          <Card label="Stile di Gioco">
            <div className="grid grid-cols-2 gap-2">
              {TN_PLAY_STYLES.map(s => (
                <button key={s.key} onClick={()=>{setPlayStyle(s.key);emit();}} className={clsx('rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5', playStyle===s.key?'border-blue-500/50 bg-blue-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-lg block mb-1">{s.icon}</span><span className="text-[12px] font-semibold text-slate-200">{s.label}</span><span className="block text-[10px] text-slate-500 mt-0.5">{s.hint}</span>
                </button>
              ))}
            </div>
          </Card>
          <Card label="Superficie Preferita">
            <div className="grid grid-cols-3 gap-2">
              {TN_SURFACES.map(s => (
                <button key={s.key} onClick={()=>{setSurface(s.key);emit();}} className={clsx('rounded-xl border p-3 text-center transition-all hover:-translate-y-0.5', surface===s.key?'border-blue-500/50 bg-blue-500/6':'border-line bg-bg-card hover:border-slate-700')}>
                  <span className="text-xl block mb-1">{s.icon}</span><span className="text-[11px] font-semibold text-slate-200">{s.label}</span><span className="block text-[9px] text-slate-500 mt-0.5">{s.hint}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>}

        {step === 3 && <Card label={`Attributi (${remaining} / ${dm.attrPoints} pt)`}>
          <div className="space-y-3">
            {tnAttrs.map(k=>{const v=attrs[k]||0;const m=TN_ATTR_META[k];return <div key={k} className="flex items-center gap-3">
              <span className="w-14 text-[11px] font-bold text-slate-300">{m.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div>
              <div className="flex items-center gap-1"><button onClick={()=>adjAttr(k,-1)} disabled={v<=0} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">−</button><span className="w-5 text-center text-xs font-bold tabular-nums">{v}</span><button onClick={()=>adjAttr(k,1)} disabled={remaining<=0||v>=20} className="w-6 h-6 rounded border border-line text-xs font-bold disabled:opacity-30">+</button></div>
            </div>;})}
          </div>
        </Card>}

        <div className="flex items-center justify-between">
          {step>1?<button onClick={()=>setStep(s=>s-1)} className="h-10 w-10 rounded-full border border-line bg-bg-card grid place-items-center hover:border-accent/40"><img src={ARROW_ICON} alt="" className="w-5 h-5 invert brightness-0 -scale-x-100"/></button>:<div className="w-10"/>}
          {step<3?<button onClick={()=>setStep(s=>s+1)} className="bg-accent/10 border border-accent/40 text-accent font-bold px-8 py-3 rounded-xl hover:bg-accent/20">AVANTI →</button>:
            <button onClick={()=>onNext({tpConfirmed:true,tpName:first,tpLast:last,tpCircuit:circuit,tpNationality:nat,tpAge:age,tpHand:hand,tpBackhand:bh,tpPlayStyle:playStyle,tpSurface:surface,tpAttrs:attrs})} disabled={!first.trim()||!last.trim()||remaining!==0}
              className={clsx('font-black px-10 py-4 rounded-xl shadow-[0_0_30px_rgba(59,130,246,0.4)] transition-all',first.trim()&&last.trim()&&remaining===0?'bg-blue-500 text-slate-950 hover:shadow-[0_0_45px_rgba(59,130,246,0.6)] active:scale-95':'bg-slate-700 text-slate-500 cursor-not-allowed shadow-none')}
            >🎾 ENTRA NEL CIRCUITO {circuit} →</button>}
        </div>
      </div>

      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-3xl bg-slate-900/95 border border-blue-500/40 p-5 shadow-2xl relative overflow-hidden min-h-[540px]" style={{boxShadow:'0 0 40px rgba(59,130,246,0.15)'}}>
          <span className="absolute -top-10 -right-10 w-40 h-40 rounded-full blur-3xl opacity-10 bg-blue-400"/>
          <div className="absolute top-4 right-4 flex flex-col items-end"><span className="text-[9px] font-black tracking-[0.3em] text-blue-500/50">OVR</span><span className="text-5xl font-black tabular-nums text-blue-400">{overall}</span></div>
          <p className="text-[7px] font-black tracking-[0.4em] text-blue-500/40 mb-4">{circuit} · OFFICIAL PLAYER ID</p>
          <div className="text-center">
            <span className="inline-flex h-20 w-20 rounded-2xl mb-3 items-center justify-center text-2xl font-black text-bg bg-gradient-to-br from-blue-500 to-blue-800 shadow-[0_14px_34px_-14px_rgba(59,130,246,0.5)] border border-blue-500/30">{(first[0]||'M')}{(last[0]||'R')}</span>
            <div className="text-lg font-extrabold uppercase tracking-tight text-slate-100">{first} {last}</div>
            <p className="text-[10px] text-blue-400/60 uppercase tracking-[0.15em] font-bold">#{Math.floor(300 + Math.random() * 200)} {circuit}</p>
            <div className="inline-flex items-center gap-2 mt-2 bg-slate-800/60 border border-slate-700/50 rounded-full px-3 py-1">
              <img src={`https://flagcdn.com/w40/${nat.toLowerCase()}.png`} alt="" className="w-4 h-3 object-cover rounded-sm"/>
              <span className="text-[10px] text-slate-300">{countryName(nat)} · {age} anni · {hand==='R'?'Destro':'Mancino'} · {bh==='two'?'2M':'1M'}</span>
            </div>
            <span className="inline-flex mt-2 px-3 py-1 rounded-full text-[10px] font-bold" style={{backgroundColor:dm.color+'18',color:dm.color,border:'1px solid '+dm.color+'33'}}>{dm.tag}</span>
          </div>
          <div className="mt-4 space-y-2">
            {tnAttrs.map(k=>{const v=attrs[k]||0;const m=TN_ATTR_META[k];return <div key={k}><div className="flex justify-between text-[9px] tracking-wider mb-0.5"><span className="text-slate-500">{m.label}</span><span className="font-bold" style={{color:m.color}}>{v}</span></div><div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${(v/20)*100}%`,background:m.color,boxShadow:`0 0 5px ${m.color}44`}}/></div></div>;})}
          </div>
          <div className="mt-3 pt-2 border-t border-blue-500/10 flex justify-between text-[7px] tracking-[0.25em]"><span className="text-slate-600">{surface}</span><span className="text-blue-500/40">{dm.growthMultiplier} EXP</span></div>
        </div>
      </div>
    </div>
  );
}

const TN_SURFACES: { key: string; label: string; icon: string; hint: string }[] = [
  { key: 'clay', label: 'Terra Rossa', icon: '🟤', hint: '+Resistenza' },
  { key: 'grass', label: 'Erba', icon: '🟢', hint: '+Servizio/Slice' },
  { key: 'hard', label: 'Cemento', icon: '🔵', hint: 'Bilanciato' },
];

const TN_ATTR_META: Record<string, { label: string; color: string }> = {
  for: { label: 'DIR', color: '#34d399' }, bh: { label: 'ROV', color: '#f87171' },
  srv: { label: 'SRV', color: '#fbbf24' }, vol: { label: 'VOL', color: '#a78bfa' },
  spd: { label: 'VEL', color: '#60a5fa' }, stam: { label: 'RES', color: '#fb923c' },
};

function TennisCoachForm({ draft, world, onChange, onNext }: any) {
  const players = world?.players ?? [];
  const coach = draft.manager ?? {};
  const coachFirst = coach.firstName || 'Mario';
  const coachLast = coach.lastName || 'Rossi';
  const selectedPlayer = players.find((p: any) => p.id === draft.tcPlayerToCoachId) as any;
  return (
    <IdentityLayout
      preview={
        <div className="text-center">
          <span className="h-20 w-20 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 grid place-items-center display text-2xl font-black text-bg shadow-lg shadow-amber-400/25">
            {(coachFirst[0] || 'M').toUpperCase()}{(coachLast[0] || 'R').toUpperCase()}
          </span>
          <div className="mt-4 text-xl font-extrabold tracking-tight">{coachFirst} {coachLast}</div>
          <div className="chip-gold mt-2">Coach</div>
          {selectedPlayer && (
            <div className="mt-5 p-3 rounded-xl border border-gold/30 bg-gold/5 text-left">
              <div className="text-xs uppercase tracking-wider text-ink-dim font-semibold mb-1">Tennista</div>
              <div className="font-semibold">{selectedPlayer.firstName} {selectedPlayer.lastName}</div>
              <div className="text-xs text-slate-300 mt-0.5">#{selectedPlayer.ranking} ({countryName(selectedPlayer.nationality)})</div>
            </div>
          )}
        </div>
      }
      onNext={<Button variant="primary" onClick={() => onNext({ manager: { ...coach, id: uid('mgr'), age: 46, nationality: coach.nationality ?? 'IT', reputation: 50, philosophy: '', experience: 0, licences: 1, avatar: avatarDataUri(uid('mgr'), (coachFirst[0] ?? 'M') + (coachLast[0] ?? 'R')) } })}>Continua →</Button>}
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tuo nome"><input className="input" type="text" defaultValue={coachFirst} placeholder="Mario" onChange={e => onChange({ manager: { ...coach, firstName: e.target.value } })} /></Field>
        <Field label="Tuo cognome"><input className="input" type="text" defaultValue={coachLast} placeholder="Rossi" onChange={e => onChange({ manager: { ...coach, lastName: e.target.value } })} /></Field>
      </div>
      <Field label="Tennista da seguire">
        <select className="input" defaultValue={draft.tcPlayerToCoachId} onChange={e => onChange({ tcPlayerToCoachId: e.target.value })}>
          <option value="">Seleziona un tennista</option>
          {players.slice(0, 30).map((p: any) => (
            <option key={p.id} value={p.id}>#{p.ranking} · {p.firstName} {p.lastName} ({countryName(p.nationality)})</option>
          ))}
        </select>
      </Field>
    </IdentityLayout>
  );
}

function StepFinal({ draft, demoWorlds, onChange, onFinish, busy }: {
  draft: Draft;
  demoWorlds: { football?: ReturnType<typeof generateFootballWorld>; f1?: ReturnType<typeof generateF1World>; tennis?: ReturnType<typeof generateTennisWorld> };
  onChange: (patch: Partial<Draft>) => void;
  onFinish: () => void;
  busy: boolean;
}) {
  const sport = draft.sport!;
  const tone = SPORT_TONES[sport];
  const modes = MODES[sport];
  const modeInfo = modes.find(m => m.id === draft.mode)!;
  const clubTeams = (sport === 'football' ? demoWorlds.football?.clubs ?? [] : []) as any[];
  const f1Teams = (sport === 'f1' ? demoWorlds.f1?.teams ?? [] : []) as any[];
  const tennisPlayers = (sport === 'tennis' ? demoWorlds.tennis?.players ?? [] : []) as any[];
  const diffMeta = DIFFICULTY_META[draft.difficulty];
  const dossier = buildDossier(draft);
  const comps = (demoWorlds.football?.competitions ?? []) as any[];
  const compName = (leagueId: string) => comps.find((c: any) => c.id === leagueId)?.name ?? leagueId;

  const [filter, setFilter] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<string>('');

  if (sport === 'tennis') {
    return (
      <div className="flex-1 flex flex-col space-y-6 animate-rise">
        {draft.mode === 'tennis_player' && (
          <div className="rounded-2xl border border-line bg-bg-card p-6 shadow-xl text-center flex-1 flex items-center justify-center">
            <div><p className="text-lg font-semibold">Pronto a debuttare</p><p className="text-sm text-slate-300 mt-2">Il tennista esordirà come wild card, con ranking iniziale 256.</p></div>
          </div>
        )}
        {draft.mode === 'tennis_coach' && (
          <div className="rounded-2xl border border-line bg-bg-card p-6 shadow-xl flex-1">
            {(() => {
              const tp = tennisPlayers.find((p: any) => p.id === draft.tcPlayerToCoachId);
              return tp ? (
                <div className="text-center">
                  <p className="text-lg font-semibold">Coach di <span className="text-gold">{tp.firstName} {tp.lastName}</span></p>
                  <p className="text-sm text-slate-300 mt-1">Ranking #{tp.ranking} ({countryName(tp.nationality)})</p>
                </div>
              ) : <p className="text-sm text-slate-300 text-center">Seleziona un tennista al passo precedente.</p>;
            })()}
          </div>
        )}
        <div className="flex justify-end"><Button variant="primary" onClick={() => onFinish()} disabled={busy || !canFinish(draft)}>{busy ? 'Creazione in corso…' : 'Crea carriera →'}</Button></div>
      </div>
    );
  }

  if (sport === 'f1') {
    return (
      <div className="flex-1 min-h-0 flex flex-col">
        <StepFinalF1
          draft={draft}
          tone={tone}
          modeInfo={modeInfo}
          diffMeta={diffMeta}
          dossier={dossier}
          f1Teams={f1Teams}
          onChange={onChange}
          onFinish={onFinish}
          busy={busy}
        />
      </div>
    );
  }

  return <StepFinalFootball draft={draft} tone={tone} modeInfo={modeInfo} diffMeta={diffMeta} dossier={dossier} comps={comps} compName={compName} clubTeams={clubTeams} f1Teams={f1Teams} filter={filter} setFilter={setFilter} leagueFilter={leagueFilter} setLeagueFilter={setLeagueFilter} onChange={onChange} onFinish={onFinish} busy={busy} />;
}

const NATION_NAMES: Record<string, string> = {
  IT: 'Italia', GB: 'Inghilterra', ES: 'Spagna', DE: 'Germania', FR: 'Francia',
  NL: 'Paesi Bassi', PT: 'Portogallo', AR: 'Argentina', BR: 'Brasile',
  US: 'USA', AU: 'Australia', JP: 'Giappone', KR: 'Corea del Sud', CN: 'Cina',
  IN: 'India', RU: 'Russia', UA: 'Ucraina', TR: 'Turchia', GR: 'Grecia',
  PL: 'Polonia', CZ: 'Rep. Ceca', RS: 'Serbia', DK: 'Danimarca', SE: 'Svezia',
  NO: 'Norvegia', CH: 'Svizzera', AT: 'Austria', BE: 'Belgio', MX: 'Messico',
  CL: 'Cile', CO: 'Colombia', SA: 'Arabia', MC: 'Monaco',
};

function nationName(iso: string): string { return NATION_NAMES[iso] ?? iso; }

function NationFlag({ iso, size = 'lg' }: { iso: string; size?: 'sm' | 'lg' }) {
  const src = `https://flagcdn.com/w640/${iso.toLowerCase()}.png`;
  const aspect = size === 'sm' ? 'aspect-[3/2]' : 'aspect-[3/2]';
  return (
    <div className={clsx('w-full rounded-lg overflow-hidden bg-slate-800/40', aspect)}>
      <img src={src} alt={nationName(iso)} loading="lazy" className="w-full h-full object-contain p-2" />
    </div>
  );
}

function StepFinalF1({ draft, tone, modeInfo, diffMeta, dossier, f1Teams, onChange, onFinish, busy }: {
  draft: Draft;
  tone: { color: string; rgb: string; name: string };
  modeInfo: { label: string };
  diffMeta: { color: string };
  dossier: ReturnType<typeof buildDossier>;
  f1Teams: any[];
  onChange: (patch: Partial<Draft>) => void;
  onFinish: () => void;
  busy: boolean;
}) {
  const isDriver = draft.mode === 'f1_driver';
  const teams = useMemo(
    () => [...f1Teams].sort((a: any, b: any) => (b.reputation ?? 0) - (a.reputation ?? 0)),
    [f1Teams],
  );
  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const [carouselIdx, setCarouselIdx] = useState(0);

  // Keep carousel in sync with selected team
  useEffect(() => {
    if (!draft.teamId || teams.length === 0) return;
    const idx = teams.findIndex((t: any) => t.id === draft.teamId);
    if (idx >= 0 && idx !== carouselIdx) setCarouselIdx(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.teamId, teams]);

  const selectedTeam = (teams.find((t: any) => t.id === draft.teamId) ?? teams[carouselIdx]) as any | undefined;
  const centerTeam = teams[carouselIdx] as any | undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (subStep !== 1 || teams.length === 0) return;
      if (e.key === 'ArrowLeft') setCarouselIdx(i => ((i - 1) + teams.length) % teams.length);
      if (e.key === 'ArrowRight') setCarouselIdx(i => (i + 1) % teams.length);
      if (e.key === 'Enter' && centerTeam) {
        onChange({ teamId: centerTeam.id, fdReplaceSeat: isDriver ? undefined : draft.fdReplaceSeat });
        setSubStep(isDriver ? 2 : 3);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subStep, carouselIdx, teams, centerTeam, isDriver, onChange, draft.fdReplaceSeat]);

  const selectCenterTeam = () => {
    if (!centerTeam) return;
    onChange({ teamId: centerTeam.id, ...(isDriver ? { fdReplaceSeat: undefined } : {}) });
    setSubStep(isDriver ? 2 : 3);
  };

  const seatDrivers: any[] = selectedTeam?.drivers?.length
    ? selectedTeam.drivers
    : (selectedTeam?.topDrivers ?? []).map((d: any) => ({
        id: d.id,
        firstName: String(d.name ?? '').split(' ')[0] ?? '—',
        lastName: String(d.name ?? '').split(' ').slice(1).join(' ') || '—',
        number: Number(String(d.position ?? '#0').replace('#', '')) || 0,
        overall: d.overall,
        nationality: d.nationality,
        skills: { pureSpeed: d.overall, qualifying: d.overall, race: d.overall },
      }));

  const driverOvr = (d: any) => {
    if (typeof d.overall === 'number') return d.overall;
    const s = d.skills;
    if (!s) return 70;
    return Math.round((s.pureSpeed + s.qualifying + s.race) / 3);
  };

  return (
    <div className={clsx('flex-1 flex flex-col min-h-0 w-full', subStep === 3 ? '' : 'overflow-hidden')}>
      {/* ============ SUB-STEP 1: TEAM 3D CAROUSEL ============ */}
      {subStep === 1 && (
        <div className="flex-1 flex flex-col items-center justify-start animate-rise pt-2 pb-8 relative">
          <div className="text-center z-10 relative shrink-0">
            <h2 className="display uppercase text-5xl md:text-6xl font-black tracking-wide" style={{ color: tone.color }}>
              Scegli la scuderia
            </h2>
            <p className="text-lg md:text-xl text-slate-300 mt-3">
              {isDriver
                ? 'Sfoglia il carosello e scegli il team con cui debuttare in Formula 1'
                : 'Sfoglia il carosello e prendi le redini di una scuderia'}
            </p>
          </div>

          <div className="flex-1 w-full flex items-center justify-center">
            <div
              className="relative w-full max-w-6xl mx-auto"
              style={{ height: 420, perspective: '1200px', perspectiveOrigin: '50% 45%' }}
            >
              {teams.map((t: any, i: number) => {
                const total = teams.length;
                let offset = i - carouselIdx;
                if (offset > total / 2) offset -= total;
                if (offset < -total / 2) offset += total;
                // Keep far cards mounted (invisible) so enter/exit can ease instead of popping
                if (Math.abs(offset) > 4) return null;

                const absOff = Math.abs(offset);
                const isCenter = offset === 0;
                const sign = offset === 0 ? 0 : Math.sign(offset);
                // Softer cover-flow curve
                const rotateY = sign * Math.min(16, absOff * 7);
                const translateY = absOff * absOff * 4;
                const translateZ = isCenter ? 48 : -absOff * 90;
                const scale = isCenter ? 1.06 : Math.max(0.68, 1 - absOff * 0.1);
                const opacity = absOff >= 4 ? 0 : isCenter ? 1 : Math.max(0.38, 1 - absOff * 0.22);
                const tx = offset * 268;
                const zi = isCenter ? 40 : 20 - absOff;
                const carPerf = t.car?.performance ?? t.ratings?.performance ?? t.reputation ?? 70;
                const driversPreview: any[] = t.drivers?.length ? t.drivers : (t.topDrivers ?? []);
                const brand = (t.color as string) || tone.color;
                const accent = (t.accent as string) || brand;
                const logoOnLight = !!t.logoOnLight;
                const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';

                return (
                  <button
                    key={t.id}
                    type="button"
                    tabIndex={absOff >= 4 ? -1 : 0}
                    aria-hidden={absOff >= 4}
                    onClick={() => {
                      if (absOff >= 4) return;
                      if (!isCenter) {
                        setCarouselIdx(i);
                        return;
                      }
                      onChange({ teamId: t.id, ...(isDriver ? { fdReplaceSeat: undefined } : {}) });
                      setSubStep(isDriver ? 2 : 3);
                    }}
                    className="absolute left-1/2 rounded-2xl border flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden will-change-transform"
                    style={{
                      width: 240, height: 348, marginLeft: -120, top: '50%', marginTop: -174,
                      transform: `translate3d(${tx}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                      transformStyle: 'preserve-3d' as any,
                      backfaceVisibility: 'hidden' as any,
                      opacity,
                      zIndex: zi,
                      pointerEvents: absOff >= 4 ? 'none' : 'auto',
                      transition: `transform 0.62s ${ease}, opacity 0.5s ${ease}, box-shadow 0.5s ${ease}, border-color 0.45s ${ease}`,
                      borderColor: isCenter ? `${brand}dd` : `${brand}40`,
                      background: `linear-gradient(165deg, ${brand}55 0%, ${brand}22 28%, #0a0d14 62%, #07090e 100%)`,
                      boxShadow: isCenter
                        ? `0 0 64px -14px ${brand}aa, 0 28px 50px -24px rgba(0,0,0,0.75), inset 0 1px 0 ${brand}55`
                        : `0 12px 28px -20px rgba(0,0,0,0.5), inset 0 1px 0 ${brand}18`,
                    } as CSSProperties}
                  >
                    {/* brand wash */}
                    <div
                      className="absolute inset-0 pointer-events-none opacity-80"
                      style={{
                        background: `
                          radial-gradient(120% 70% at 50% 0%, ${brand}66, transparent 55%),
                          radial-gradient(80% 50% at 100% 100%, ${accent}22, transparent 50%)
                        `,
                      }}
                    />
                    <div
                      className="absolute inset-x-0 top-0 h-1.5 z-[1]"
                      style={{ background: `linear-gradient(90deg, transparent, ${brand}, ${accent}, transparent)` }}
                    />

                    {/* logo plate — light for dark wordmarks, brand tint otherwise */}
                    <div
                      className="relative z-[1] mt-3 w-[88%] h-[100px] rounded-xl flex items-center justify-center"
                      style={{
                        background: logoOnLight
                          ? `linear-gradient(160deg, #f8fafc 0%, #e8edf5 55%, ${brand}33 100%)`
                          : `radial-gradient(ellipse at 50% 40%, ${brand}55 0%, ${brand}18 55%, transparent 75%)`,
                        border: `1px solid ${logoOnLight ? `${brand}55` : `${brand}44`}`,
                        boxShadow: logoOnLight
                          ? `0 8px 24px -12px ${brand}88, inset 0 1px 0 #fff`
                          : `0 0 28px -10px ${brand}aa`,
                      }}
                    >
                      <Avatar kind="team" seed={t.id} label={t.shortName} size={78} src={t.logo_url} />
                    </div>

                    <span className={clsx('relative z-[1] display text-sm font-bold mt-3 text-center px-3 leading-tight', isCenter ? 'text-slate-50' : 'text-slate-200/90')}>
                      {t.name}
                    </span>
                    <span
                      className="relative z-[1] text-[10px] font-black tracking-[0.18em] uppercase mt-1 px-2 py-0.5 rounded-full"
                      style={{
                        color: logoOnLight ? brand : '#fff',
                        backgroundColor: logoOnLight ? `${brand}22` : `${brand}44`,
                        border: `1px solid ${brand}66`,
                      }}
                    >
                      {t.shortName}
                    </span>
                    <div className="relative z-[1] mt-3 flex items-center gap-2 text-[10px]">
                      <span
                        className="font-bold rounded-full px-2 py-0.5 border"
                        style={{ color: '#fff', backgroundColor: `${brand}33`, borderColor: `${brand}55` }}
                      >
                        Auto {carPerf}
                      </span>
                      <span className="font-bold rounded-full px-2 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {t.budget ?? 0} M€
                      </span>
                    </div>
                    {driversPreview.length > 0 && (
                      <div className="relative z-[1] mt-2.5 w-full px-3 space-y-1">
                        {driversPreview.slice(0, 2).map((d: any) => {
                          const name = d.firstName ? `${d.firstName} ${d.lastName}` : d.name;
                          const num = d.number ?? String(d.position ?? '').replace('#', '');
                          return (
                            <div
                              key={d.id ?? name}
                              className="flex items-center justify-between text-[10px] rounded-lg px-2 py-1 border"
                              style={{ backgroundColor: `${brand}22`, borderColor: `${brand}40` }}
                            >
                              <span className="font-semibold truncate text-slate-100">#{num} {name}</span>
                              <span className="font-black tabular-nums ml-2 shrink-0" style={{ color: brand }}>{driverOvr(d)}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCarouselIdx(i => ((i - 1) + teams.length) % teams.length)}
            title="Scuderia precedente"
            aria-label="Scuderia precedente"
            className="absolute left-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full border border-line bg-bg-card/90 backdrop-blur-sm text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 hover:scale-105 active:scale-95 transition-all duration-300 ease-out grid place-items-center z-50 shadow-lg"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
          </button>
          <button
            type="button"
            onClick={() => setCarouselIdx(i => (i + 1) % teams.length)}
            title="Scuderia successiva"
            aria-label="Scuderia successiva"
            className="absolute right-6 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full border border-line bg-bg-card/90 backdrop-blur-sm text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 hover:scale-105 active:scale-95 transition-all duration-300 ease-out grid place-items-center z-50 shadow-lg"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0" />
          </button>

          <div className="mt-8 z-10 relative shrink-0 flex flex-col items-center gap-3">
            <p className="text-xs text-ink-dim">
              {centerTeam?.name ?? '—'} · freccia ← → per scorrere
            </p>
            <button
              type="button"
              onClick={selectCenterTeam}
              disabled={!centerTeam}
              className="px-10 py-4 rounded-2xl text-lg font-black uppercase tracking-wider transition-all duration-300 hover:scale-105 hover:shadow-2xl disabled:opacity-30"
              style={{ backgroundColor: tone.color, color: '#0a0a0f', boxShadow: `0 14px 45px -14px ${tone.color}88` }}
            >
              {isDriver ? `Scegli ${centerTeam?.shortName ?? 'team'} e prendi un sedile →` : `Dirigi ${centerTeam?.shortName ?? 'team'} →`}
            </button>
          </div>
        </div>
      )}

      {/* ============ SUB-STEP 2: REPLACE A DRIVER (viewport-fit, dense) ============ */}
      {subStep === 2 && isDriver && selectedTeam && (() => {
        const brand = (selectedTeam.color as string) || tone.color;
        const accent = (selectedTeam.accent as string) || brand;
        const logoOnLight = !!selectedTeam.logoOnLight;
        const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
        const carPerf = selectedTeam.car?.performance ?? selectedTeam.ratings?.performance ?? '—';

        return (
          <div className="relative flex-1 flex flex-col min-h-0 w-full overflow-hidden">
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              <div
                className="absolute -top-20 left-1/2 -translate-x-1/2 h-[360px] w-[900px] rounded-full blur-3xl opacity-40"
                style={{ background: `radial-gradient(ellipse, ${brand}99, transparent 68%)` }}
              />
              <div className="absolute bottom-0 inset-x-0 h-40 opacity-30" style={{ background: `linear-gradient(0deg, ${brand}33, transparent)` }} />
              <div className="absolute inset-0 opacity-[0.045] grid-pattern" />
            </div>

            <div className="relative z-10 flex-1 min-h-0 w-full px-3 sm:px-5 md:px-8 py-3 flex flex-col gap-3">
              {/* Hero bar — fuller */}
              <div
                className="shrink-0 relative overflow-hidden rounded-2xl border"
                style={{
                  borderColor: `${brand}55`,
                  background: `linear-gradient(115deg, ${brand}45 0%, ${brand}18 40%, #0a0d14 100%)`,
                  boxShadow: `0 20px 50px -30px ${brand}aa, inset 0 1px 0 ${brand}44`,
                }}
              >
                <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${brand}, ${accent})` }} />
                <div
                  className="absolute inset-0 opacity-70 pointer-events-none"
                  style={{ background: `radial-gradient(80% 120% at 0% 50%, ${brand}40, transparent 55%)` }}
                />
                <div className="relative flex items-center gap-3 sm:gap-5 px-3 sm:px-5 py-3 sm:py-4">
                  <button
                    type="button"
                    onClick={() => setSubStep(1)}
                    title="Cambia scuderia"
                    className="shrink-0 h-10 w-10 rounded-full border border-line bg-bg-card/90 grid place-items-center hover:border-accent/40 transition-all"
                  >
                    <img src={ARROW_ICON} alt="" className="w-4 h-4 invert brightness-0 -scale-x-100 opacity-80" />
                  </button>

                  <div
                    className="shrink-0 h-16 sm:h-[4.5rem] w-[120px] sm:w-[160px] rounded-xl flex items-center justify-center px-3"
                    style={{
                      background: `linear-gradient(160deg, #ffffff 0%, #f1f5f9 55%, ${brand}2a 100%)`,
                      border: `1px solid ${brand}66`,
                      boxShadow: `0 12px 28px -14px ${brand}aa`,
                    }}
                  >
                    {selectedTeam.logo_url ? (
                      <img src={selectedTeam.logo_url} alt={selectedTeam.name} className="max-h-12 sm:max-h-14 max-w-full object-contain" draggable={false} />
                    ) : (
                      <Avatar kind="team" seed={selectedTeam.id} label={selectedTeam.shortName} size={48} src={selectedTeam.logo_url} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[9px] font-black uppercase tracking-[0.18em] px-2 py-0.5 rounded-full" style={{ backgroundColor: brand, color: '#0a0a0f' }}>
                        {selectedTeam.shortName}
                      </span>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Offerta volante · Stagione 1</span>
                    </div>
                    <h2 className="display text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-slate-50 leading-none">
                      Chi sostituisci?
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1.5 line-clamp-2">
                      Prendi un sedile in <span className="font-bold text-white">{selectedTeam.name}</span>.
                      Il pilota uscente va free agent — l&apos;altro resta al tuo fianco.
                    </p>
                  </div>

                  <div className="hidden md:grid grid-cols-3 gap-2 shrink-0">
                    {[
                      { l: 'Auto', v: carPerf },
                      { l: 'Repu', v: selectedTeam.reputation ?? '—' },
                      { l: 'Budget', v: `${selectedTeam.budget ?? 0}M` },
                    ].map(k => (
                      <div key={k.l} className="rounded-xl border px-3 py-2 text-center min-w-[72px]" style={{ borderColor: `${brand}40`, backgroundColor: `${brand}18` }}>
                        <div className="text-[8px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
                        <div className="display text-lg font-black tabular-nums" style={{ color: brand }}>{k.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Seat cards — fill space with richer content */}
              <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {[0, 1].map((seat) => {
                  const d = seatDrivers[seat];
                  const selected = draft.fdReplaceSeat === seat;
                  const name = d
                    ? (d.firstName ? `${d.firstName} ${d.lastName}` : d.name)
                    : `Pilota ${seat + 1}`;
                  const first = d?.firstName ?? String(name).split(' ')[0] ?? 'P';
                  const last = d?.lastName ?? String(name).split(' ').slice(1).join(' ') ?? '';
                  const num = d?.number ?? seat + 1;
                  const ovr = d ? driverOvr(d) : '—';
                  const nat = d?.nationality;
                  const skills = [
                    { l: 'Velocità', v: d?.skills?.pureSpeed },
                    { l: 'Qualifica', v: d?.skills?.qualifying },
                    { l: 'Gara', v: d?.skills?.race },
                    { l: 'Sorpasso', v: d?.skills?.overtaking },
                    { l: 'Difesa', v: d?.skills?.defending },
                    { l: 'Pressione', v: d?.skills?.pressureHandling },
                  ].filter(s => s.v != null);

                  return (
                    <button
                      key={seat}
                      type="button"
                      onClick={() => onChange({ fdReplaceSeat: seat as 0 | 1 })}
                      className={clsx(
                        'group relative h-full min-h-0 text-left rounded-2xl border overflow-hidden transition-all duration-400 flex flex-col',
                        selected ? '' : 'hover:brightness-110',
                      )}
                      style={{
                        transitionTimingFunction: ease,
                        borderColor: selected ? `${brand}dd` : `${brand}38`,
                        background: selected
                          ? `linear-gradient(165deg, ${brand}44 0%, ${brand}16 32%, #0b0f18 100%)`
                          : `linear-gradient(165deg, ${brand}22 0%, #0c1018 48%, #090c12 100%)`,
                        boxShadow: selected
                          ? `0 0 0 1px ${brand}66, 0 24px 50px -22px ${brand}cc, inset 0 1px 0 ${brand}55`
                          : `0 14px 36px -24px rgba(0,0,0,0.65), inset 0 1px 0 ${brand}20`,
                      }}
                    >
                      <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${brand}, ${accent})`, opacity: selected ? 1 : 0.5 }} />
                      <div
                        className="pointer-events-none absolute -right-2 top-1 display text-[8rem] sm:text-[9rem] font-black leading-none select-none"
                        style={{ color: brand, opacity: selected ? 0.16 : 0.08 }}
                      >
                        {num}
                      </div>
                      <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${brand}aa, transparent)` }} />

                      <div className="relative flex-1 min-h-0 flex flex-col p-4 sm:p-5">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 shrink-0">
                          <div>
                            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-ink-dim">
                              Sedile {seat + 1}
                              {selected ? ' · il tuo posto' : ' · titolare'}
                            </div>
                            <div className="display text-4xl sm:text-5xl font-black tabular-nums leading-none mt-1" style={{ color: brand }}>
                              #{num}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            {selected && (
                              <span className="text-[9px] font-black uppercase tracking-[0.14em] px-2.5 py-1 rounded-md" style={{ backgroundColor: brand, color: '#0a0a0f' }}>
                                Selezionato
                              </span>
                            )}
                            <div
                              className="h-14 w-14 rounded-2xl grid place-items-center display text-lg font-black"
                              style={{
                                background: `linear-gradient(145deg, ${brand}60, ${brand}20)`,
                                border: `1px solid ${brand}66`,
                                color: '#fff',
                                boxShadow: selected ? `0 0 28px -6px ${brand}` : undefined,
                              }}
                            >
                              {String(first[0] ?? 'P')}{String(last[0] ?? '')}
                            </div>
                          </div>
                        </div>

                        {/* Identity block */}
                        <div className="min-w-0 mt-4 shrink-0">
                          <div className="font-black text-2xl sm:text-3xl text-slate-50 truncate leading-tight">{name}</div>
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
                            {nat && (
                              <span className="inline-flex items-center gap-1.5">
                                <img src={`https://flagcdn.com/w40/${String(nat).toLowerCase()}.png`} alt="" className="h-3.5 w-5 rounded-[2px] object-cover" />
                                {countryName(nat)}
                              </span>
                            )}
                            <span className="font-black tabular-nums text-base" style={{ color: brand }}>OVR {ovr}</span>
                            {d?.reputation != null && (
                              <span className="text-xs text-slate-500">Rep {d.reputation}</span>
                            )}
                          </div>
                        </div>

                        {/* Skills — grow to fill card */}
                        <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 sm:gap-3 py-4">
                          {(skills.length ? skills : [
                            { l: 'Velocità', v: 70 },
                            { l: 'Qualifica', v: 70 },
                            { l: 'Gara', v: 70 },
                          ]).map(s => (
                            <div key={s.l}>
                              <div className="flex items-center justify-between text-[10px] mb-1">
                                <span className="font-bold uppercase tracking-wider text-ink-dim">{s.l}</span>
                                <span className="font-black tabular-nums text-slate-100">{s.v ?? '—'}</span>
                              </div>
                              <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/5">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(6, Number(s.v) || 0))}%`,
                                    background: `linear-gradient(90deg, ${brand}77, ${brand})`,
                                    boxShadow: `0 0 14px ${brand}66`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        <div
                          className={clsx(
                            'shrink-0 text-center text-[11px] font-black uppercase tracking-[0.14em] rounded-xl py-3 border transition-colors',
                            selected ? 'text-[#0a0a0f] border-transparent' : 'text-slate-300 border-white/10 group-hover:text-white',
                          )}
                          style={selected
                            ? { background: `linear-gradient(135deg, ${brand}, ${accent})`, boxShadow: `0 12px 28px -14px ${brand}` }
                            : { backgroundColor: 'rgba(0,0,0,0.28)' }
                          }
                        >
                          {selected ? '✓ Sedile preso' : 'Sostituisci questo pilota'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* CTA */}
              <div
                className="shrink-0 flex items-center justify-between gap-3 rounded-xl border px-3 sm:px-4 py-2.5"
                style={{ borderColor: `${brand}33`, background: `linear-gradient(90deg, ${brand}14, transparent)` }}
              >
                <p className="text-xs text-slate-400 truncate min-w-0 flex-1">
                  {draft.fdReplaceSeat === undefined
                    ? 'Seleziona un sedile per continuare'
                    : `Prenderai il sedile ${draft.fdReplaceSeat + 1} · l'altro resta in ${selectedTeam.shortName}`}
                </p>
                <button
                  type="button"
                  onClick={() => draft.fdReplaceSeat !== undefined && setSubStep(3)}
                  disabled={draft.fdReplaceSeat === undefined}
                  className="shrink-0 px-7 sm:px-9 py-2.5 sm:py-3 rounded-xl text-sm font-black uppercase tracking-[0.1em] transition-all duration-300 hover:scale-[1.02] active:scale-[0.99] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
                  style={{
                    background: `linear-gradient(135deg, ${brand}, ${brand}cc)`,
                    color: '#0a0a0f',
                    boxShadow: `0 12px 32px -14px ${brand}bb`,
                  }}
                >
                  Conferma →
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ============ SUB-STEP 3: FINAL DOSSIER (scrollable long-form) ============ */}
      {subStep === 3 && selectedTeam && (() => {
        const teamColor = selectedTeam.color ?? tone.color;
        const car = selectedTeam.car as { performance?: number; engine?: number; aero?: number; chassis?: number; reliability?: number; tyre?: number } | undefined;
        const carBars = car ? [
          { l: 'Motore', v: car.engine },
          { l: 'Aero', v: car.aero },
          { l: 'Telaio', v: car.chassis },
          { l: 'Affid.', v: car.reliability },
          { l: 'Gomme', v: car.tyre },
        ].filter(b => typeof b.v === 'number') as { l: string; v: number }[] : [];
        const stars = Math.max(1, Math.min(5, Math.round((selectedTeam.reputation ?? 50) / 20)));
        const roleLabel = isDriver ? 'Pilota titolare' : 'Team Principal';
        const seatLabel = isDriver && draft.fdReplaceSeat !== undefined
          ? `Sedile ${draft.fdReplaceSeat + 1}`
          : isDriver ? 'Sedile da assegnare' : 'Direzione tecnica';
        // Always build two lineup seats from drivers[] or topDrivers fallback
        const rawDrivers: any[] = Array.isArray(selectedTeam.drivers) && selectedTeam.drivers.length > 0
          ? selectedTeam.drivers
          : (selectedTeam.topDrivers ?? []).map((d: any) => ({
              id: d.id,
              firstName: String(d.name ?? '').split(' ')[0] || '—',
              lastName: String(d.name ?? '').split(' ').slice(1).join(' ') || '',
              number: Number(String(d.position ?? '#0').replace(/\D/g, '')) || 0,
              overall: d.overall,
              nationality: d.nationality,
              skills: {
                pureSpeed: d.overall ?? 70,
                qualifying: d.overall ?? 70,
                race: d.overall ?? 70,
              },
            }));
        const lineupDrivers: any[] = [0, 1].map(i => rawDrivers[i] ?? {
          id: `seat-fallback-${i}`,
          firstName: 'Pilota',
          lastName: `${i + 1}`,
          number: i + 1,
          overall: 70,
          nationality: selectedTeam.country,
          skills: { pureSpeed: 70, qualifying: 70, race: 70 },
        });
        // Prefer bar average when stored performance looks like the old weighted-mean bug (~10–20)
        const storedPerf = car?.performance ?? selectedTeam.ratings?.performance;
        const barsAvg = carBars.length ? Math.round(carBars.reduce((s, b) => s + b.v, 0) / carBars.length) : null;
        const carOvr = (typeof storedPerf === 'number' && storedPerf >= 40)
          ? storedPerf
          : (barsAvg ?? selectedTeam.ratings?.overall ?? storedPerf ?? '—');
        const kpis = [
          { l: 'Budget', v: `${selectedTeam.budget ?? 0}`, u: 'M€', accent: '#34d399', hint: 'Cassa scuderia' },
          { l: 'Monoposto', v: `${carOvr}`, u: 'OVR', accent: teamColor, hint: 'Prestazione auto' },
          { l: 'Reputazione', v: `${selectedTeam.reputation ?? '—'}`, u: '/100', accent: '#f2c14e', hint: 'Prestigio team' },
          { l: 'Morale', v: `${selectedTeam.morale ?? 70}`, u: '/100', accent: '#60a5fa', hint: 'Spogliatoio' },
        ];

        return (
          <div
            className="relative w-full min-h-full max-w-none"
            style={{ '--sport': tone.rgb, '--team': teamColor } as CSSProperties}
          >
            {/* Ambient living background */}
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
              <div
                className="absolute -top-24 -left-20 h-[480px] w-[480px] rounded-full blur-3xl animate-glow-breathe"
                style={{ background: teamColor, opacity: 0.2 }}
              />
              <div
                className="absolute top-[28%] -right-16 h-[400px] w-[400px] rounded-full blur-3xl animate-glow-breathe"
                style={{ background: tone.color, opacity: 0.12, animationDelay: '1.2s' }}
              />
              <div
                className="absolute top-[62%] left-[20%] h-[360px] w-[360px] rounded-full blur-3xl animate-glow-breathe"
                style={{ background: teamColor, opacity: 0.1, animationDelay: '2s' }}
              />
              <div className="absolute inset-0 opacity-[0.045] grid-pattern" />
            </div>

            <div className="relative z-10 w-full">
              {/* Sticky mini toolbar */}
              <div className="sticky top-0 z-30 px-4 sm:px-6 md:px-8 py-3 backdrop-blur-md bg-bg/80 border-b border-white/5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSubStep(isDriver ? 2 : 1)}
                    className="group inline-flex items-center gap-2.5 h-11 pl-3 pr-4 rounded-full border border-line bg-bg-card/90 text-sm font-semibold text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 hover:-translate-x-0.5 active:scale-[0.98] transition-all duration-200"
                  >
                    <span className="h-7 w-7 rounded-full border border-line bg-bg grid place-items-center group-hover:border-accent/40 group-hover:bg-accent/10 transition-colors">
                      <img src={ARROW_ICON} alt="" className="w-3.5 h-3.5 invert brightness-0 -scale-x-100 opacity-70 group-hover:opacity-100" />
                    </span>
                    {isDriver ? 'Cambia sedile' : 'Cambia scuderia'}
                  </button>
                  <div className="flex items-center gap-2">
                    <span
                      className="hidden sm:inline-flex h-2 w-2 rounded-full animate-soft-pulse"
                      style={{ background: teamColor }}
                    />
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-dim">Dossier</span>
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] px-2 py-1 rounded-full border" style={{ color: teamColor, borderColor: `${teamColor}44`, backgroundColor: `${teamColor}12` }}>
                      {selectedTeam.shortName}
                    </span>
                  </div>
                </div>
              </div>

              {/* ===== HERO — full bleed ===== */}
              <section
                className="relative overflow-hidden border-b animate-rise"
                style={{
                  borderColor: `${teamColor}35`,
                  boxShadow: `0 40px 100px -48px ${teamColor}aa, inset 0 1px 0 rgba(255,255,255,0.06)`,
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background: `
                      radial-gradient(1000px 420px at 12% -10%, ${teamColor}40, transparent 55%),
                      radial-gradient(800px 360px at 90% 110%, ${tone.color}18, transparent 50%),
                      linear-gradient(160deg, #0c1018 0%, #090c12 50%, #07090e 100%)
                    `,
                  }}
                />
                <div className="absolute inset-0 opacity-[0.06] grid-pattern pointer-events-none" />
                <div
                  className="absolute -right-8 top-0 bottom-0 w-[42%] opacity-[0.14] pointer-events-none"
                  style={{ background: `repeating-linear-gradient(-16deg, transparent, transparent 16px, ${teamColor} 16px, ${teamColor} 17px)` }}
                />
                <div className="absolute left-0 top-0 bottom-0 w-1.5" style={{ background: `linear-gradient(180deg, ${teamColor}, ${teamColor}33)` }} />
                <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${teamColor}, transparent)` }} />

                <div className="relative px-4 md:px-8 py-10 md:py-14">
                  <div className="flex flex-col xl:flex-row xl:items-center gap-8 xl:gap-14">
                    <div className="flex items-start sm:items-center gap-6 min-w-0 flex-1">
                      <div className="relative shrink-0 animate-float">
                        <span className="absolute -inset-4 rounded-full blur-2xl animate-glow-breathe" style={{ background: teamColor, opacity: 0.45 }} />
                        <span className="absolute -inset-1 rounded-[1.35rem] animate-pulse-ring" style={{ border: `2px solid ${teamColor}`, opacity: 0.5 }} />
                        <div
                          className="relative rounded-[1.25rem] p-2 bg-black/40 border backdrop-blur-sm"
                          style={{ borderColor: `${teamColor}66`, boxShadow: `0 16px 50px -16px ${teamColor}` }}
                        >
                          <Avatar kind="team" seed={selectedTeam.id} label={selectedTeam.shortName} size={132} ring={teamColor} src={selectedTeam.logo_url} />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                          <span
                            className="text-[10px] font-black uppercase tracking-[0.22em] px-3 py-1.5 rounded-full border"
                            style={{ color: teamColor, borderColor: `${teamColor}55`, backgroundColor: `${teamColor}14` }}
                          >
                            Offerta ufficiale
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim px-2.5 py-1.5 rounded-full border border-line bg-bg/40">
                            {modeInfo.label}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1.5 rounded-full border" style={{ color: diffMeta.color, borderColor: `${diffMeta.color}40`, backgroundColor: `${diffMeta.color}12` }}>
                            {draft.difficulty}
                          </span>
                        </div>
                        <h2 className="display text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[0.98] text-slate-50">
                          {selectedTeam.name}
                        </h2>
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                          <span className="font-black tracking-[0.18em] text-base" style={{ color: teamColor }}>{selectedTeam.shortName}</span>
                          <span className="text-ink-dim">·</span>
                          <span className="text-slate-300 inline-flex items-center gap-2">
                            <img
                              src={`https://flagcdn.com/w40/${String(selectedTeam.country ?? 'gb').toLowerCase()}.png`}
                              alt=""
                              className="h-3.5 w-5 rounded-[2px] object-cover shadow-sm"
                            />
                            {countryName(selectedTeam.country)}
                          </span>
                          <span className="text-ink-dim">·</span>
                          <span className="text-amber-300 tracking-[0.2em] text-sm" title={`Reputazione ${selectedTeam.reputation}`}>
                            {'★'.repeat(stars)}{'☆'.repeat(5 - stars)}
                          </span>
                        </div>
                        <p className="mt-5 text-base text-slate-300/90 max-w-2xl leading-relaxed">
                          {isDriver
                            ? `La scuderia ti offre un volante da titolare. Prenderai il ${seatLabel.toLowerCase()} e correrai la stagione 1 con i colori ${selectedTeam.shortName}.`
                            : `La dirigenza ti nomina ${roleLabel}. Budget, R&D e strategia di gara passano sotto la tua responsabilità.`}
                        </p>
                      </div>
                    </div>

                    <div
                      className="xl:w-[300px] shrink-0 rounded-2xl border border-white/10 bg-black/40 backdrop-blur-md p-5 flex flex-col gap-4"
                      style={{ borderColor: `${teamColor}40` }}
                    >
                      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-dim">Ruolo assegnato</div>
                      <div>
                        <div className="display text-2xl font-black text-slate-50 leading-tight">{roleLabel}</div>
                        <div className="text-base font-bold mt-1.5" style={{ color: teamColor }}>{seatLabel}</div>
                      </div>
                      <div className="h-px w-full bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                      <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
                        <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-dim">Partenza stagione</div>
                        <div className="mt-1 display text-lg font-black tabular-nums text-slate-100 tracking-wide">
                          {F1_SEASON_START}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ===== KPI STRIP — edge to edge ===== */}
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
                    <div className="relative text-[10px] font-bold uppercase tracking-[0.18em] text-ink-dim">{k.l}</div>
                    <div className="relative flex items-baseline gap-1.5 flex-wrap">
                      <span className="display text-4xl md:text-5xl font-black tabular-nums leading-none" style={{ color: k.accent }}>{k.v}</span>
                      <span className="text-xs font-bold text-slate-500">{k.u}</span>
                    </div>
                    <div className="relative mt-auto pt-1 text-[12px] leading-snug text-slate-400">{k.hint}</div>
                  </div>
                ))}
              </section>

              {/* ===== LINE-UP ===== */}
              <section className="border-b border-line bg-bg-card/60 px-4 md:px-8 py-8 md:py-10">
                <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
                  <div className="min-w-0">
                    <div className="kicker">Line-up stagione 1</div>
                    <h3 className="display text-2xl md:text-3xl font-black mt-1.5">Formazione di gara</h3>
                    <p className="text-sm text-slate-400 mt-2 max-w-xl">I due sedili titolari della scuderia. Il tuo posto è evidenziato in livrea.</p>
                  </div>
                  {isDriver && (
                    <span className="shrink-0 text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-full border" style={{ color: teamColor, borderColor: `${teamColor}50`, backgroundColor: `${teamColor}14` }}>
                      1 sedile tuo
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 w-full">
                  {[0, 1].map((seat) => {
                    const replacing = isDriver && draft.fdReplaceSeat === seat;
                    const d = lineupDrivers[seat];
                    const name = replacing
                      ? `${draft.fdName || 'Tu'} ${draft.fdLast || ''}`.trim() || 'Il tuo pilota'
                      : d
                        ? (d.firstName ? `${d.firstName} ${d.lastName}` : (d.name ?? `Pilota ${seat + 1}`))
                        : `Sedile ${seat + 1}`;
                    const num = replacing ? (draft.fdNumber ?? 16) : (d?.number ?? seat + 1);
                    const ovr = replacing ? 71 : (d ? driverOvr(d) : '—');
                    const nat = replacing ? (draft.fdNationality ?? 'IT') : d?.nationality;
                    return (
                      <div
                        key={`seat-${seat}-${d?.id ?? 'empty'}`}
                        className={clsx(
                          'relative rounded-2xl border p-5 md:p-6 min-h-[168px] w-full',
                          replacing ? 'bg-gradient-to-br from-white/[0.07] to-bg/80' : 'bg-bg border-line-soft',
                        )}
                        style={replacing ? {
                          borderColor: `${teamColor}80`,
                          boxShadow: `0 24px 60px -28px ${teamColor}99, inset 0 0 0 1px ${teamColor}28`,
                        } : undefined}
                      >
                        <div className="absolute left-0 top-3 bottom-3 w-1 rounded-full" style={{ background: replacing ? teamColor : 'transparent' }} />
                        {replacing && (
                          <div
                            className="absolute top-4 right-4 text-[10px] font-black uppercase tracking-[0.14em] px-2.5 py-1 rounded-md z-10"
                            style={{ backgroundColor: teamColor, color: '#0a0a0f' }}
                          >
                            Il tuo sedile
                          </div>
                        )}
                        <div className="flex items-center gap-4 pr-16 sm:pr-0">
                          <div
                            className="h-16 w-16 md:h-[4.5rem] md:w-[4.5rem] rounded-2xl grid place-items-center display text-2xl font-black shrink-0"
                            style={{
                              background: `linear-gradient(145deg, ${teamColor}40, ${teamColor}12)`,
                              color: teamColor,
                              border: `1px solid ${teamColor}50`,
                            }}
                          >
                            #{num}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">
                              Pilota {seat + 1}{replacing ? ' · nuovo arrivo' : ' · titolare'}
                            </div>
                            <div className="font-black text-xl md:text-2xl truncate mt-1 text-slate-50">{name}</div>
                            <div className="flex items-center gap-2.5 mt-1.5 text-sm text-slate-400">
                              {nat && (
                                <img
                                  src={`https://flagcdn.com/w40/${String(nat).toLowerCase()}.png`}
                                  alt=""
                                  className="h-3.5 w-5 rounded-[2px] object-cover"
                                />
                              )}
                              <span className="font-black tabular-nums text-base" style={{ color: replacing ? teamColor : tone.color }}>
                                OVR {ovr}
                              </span>
                            </div>
                          </div>
                        </div>
                        {!replacing && d?.skills && (
                          <div className="mt-5 grid grid-cols-3 gap-2">
                            {[
                              { l: 'Velocità', v: d.skills.pureSpeed },
                              { l: 'Qualifica', v: d.skills.qualifying },
                              { l: 'Gara', v: d.skills.race },
                            ].map(s => (
                              <div key={s.l} className="rounded-xl bg-black/30 border border-white/5 px-2.5 py-2.5 text-center">
                                <div className="text-[9px] uppercase tracking-wider text-ink-dim">{s.l}</div>
                                <div className="text-lg font-black tabular-nums mt-0.5">{s.v ?? '—'}</div>
                              </div>
                            ))}
                          </div>
                        )}
                        {replacing && (
                          <div className="mt-5 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-slate-300 leading-relaxed">
                            Prendi il posto del titolare uscente. L&apos;altro pilota resta in scuderia; chi esce va nei free agent.
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* ===== CAR + BOARD — full bleed split ===== */}
              <div className="grid lg:grid-cols-5 border-b border-line">
                {carBars.length > 0 && (
                  <section className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-line bg-bg-card/40 px-4 md:px-8 py-8 md:py-10 animate-rise" style={{ animationDelay: '280ms' }}>
                    <div className="flex items-end justify-between gap-3 mb-6">
                      <div>
                        <div className="kicker">Monoposto</div>
                        <h3 className="display text-2xl font-black mt-1.5">Prestazioni tecniche</h3>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">Performance</div>
                        <div className="display text-3xl font-black tabular-nums" style={{ color: teamColor }}>{car?.performance ?? '—'}</div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      {carBars.map((b, i) => (
                        <div key={b.l} className="flex items-center gap-4">
                          <span className="w-16 text-[11px] font-bold uppercase tracking-wider text-ink-dim shrink-0">{b.l}</span>
                          <div className="flex-1 h-3 rounded-full bg-black/40 overflow-hidden border border-white/5">
                            <div
                              className="h-full rounded-full animate-bar-fill"
                              style={{
                                width: `${Math.min(100, Math.max(8, b.v))}%`,
                                background: `linear-gradient(90deg, ${teamColor}77, ${teamColor})`,
                                boxShadow: `0 0 16px ${teamColor}77`,
                                animationDelay: `${350 + i * 90}ms`,
                              }}
                            />
                          </div>
                          <span className="w-9 text-right text-sm font-black tabular-nums text-slate-100">{b.v}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {selectedTeam.boardExpectations && (
                  <section className={clsx('bg-bg-card/30 px-4 md:px-8 py-8 md:py-10 animate-rise', carBars.length > 0 ? 'lg:col-span-2' : 'lg:col-span-5')} style={{ animationDelay: '320ms' }}>
                    <div className="kicker mb-1">Dirigenza</div>
                    <h3 className="display text-2xl font-black mb-5">Obiettivi di stagione</h3>
                    <div className="space-y-3">
                      {[
                        { key: 'national', label: 'In pista', expect: selectedTeam.boardExpectations.national },
                        { key: 'financial', label: 'Finanze', expect: selectedTeam.boardExpectations.financial },
                        { key: 'youth', label: 'Accademia', expect: selectedTeam.boardExpectations.youth },
                      ].map((o, i) => {
                        const prio = o.expect.priority as string;
                        const prioMeta =
                          prio === 'CRITICAL' ? { t: 'Critica', c: '#f87171', bg: 'rgba(248,113,113,0.12)', b: 'rgba(248,113,113,0.35)' } :
                          prio === 'HIGH' ? { t: 'Alta', c: '#fbbf24', bg: 'rgba(251,191,36,0.12)', b: 'rgba(251,191,36,0.35)' } :
                          prio === 'MEDIUM' ? { t: 'Media', c: '#60a5fa', bg: 'rgba(96,165,250,0.12)', b: 'rgba(96,165,250,0.35)' } :
                          { t: 'Bassa', c: '#34d399', bg: 'rgba(52,211,153,0.12)', b: 'rgba(52,211,153,0.35)' };
                        return (
                          <div
                            key={o.key}
                            className="rounded-xl border border-line-soft bg-bg/70 p-4 hover:border-white/10 transition-colors animate-rise"
                            style={{ animationDelay: `${360 + i * 70}ms` }}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-dim">{o.label}</span>
                              <span
                                className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border"
                                style={{ color: prioMeta.c, backgroundColor: prioMeta.bg, borderColor: prioMeta.b }}
                              >
                                {prioMeta.t}
                              </span>
                            </div>
                            <div className="text-sm font-semibold text-slate-100 leading-snug">{o.expect.goal}</div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>

              {/* ===== SIGNATORY + CTA — full bleed footer ===== */}
              <section
                className="relative overflow-hidden animate-rise px-4 md:px-8 py-8 md:py-12"
                style={{
                  animationDelay: '380ms',
                  background: `linear-gradient(135deg, ${teamColor}14, transparent 45%), linear-gradient(180deg, rgba(12,16,24,0.98), rgba(8,10,16,1))`,
                  boxShadow: `inset 0 1px 0 ${teamColor}33`,
                }}
              >
                <div className="absolute inset-0 opacity-[0.05] grid-pattern pointer-events-none" />
                <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: `linear-gradient(180deg, ${teamColor}, transparent)` }} />
                <div className="relative grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
                  {dossier && (
                    <div className="space-y-5">
                      <div className="kicker">Firmatario</div>
                      <div className="flex items-center gap-4">
                        <span
                          className="h-16 w-16 rounded-2xl grid place-items-center display text-xl font-black shrink-0"
                          style={{
                            background: `linear-gradient(145deg, ${tone.color}40, ${tone.color}12)`,
                            color: tone.color,
                            border: `1px solid ${tone.color}50`,
                          }}
                        >
                          {dossier.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="font-black text-2xl truncate text-slate-50">{dossier.name}</div>
                          <div className="text-sm text-ink-dim mt-0.5">{dossier.subtitle} · {roleLabel}</div>
                          <div className="flex flex-wrap gap-1.5 mt-2.5">
                            <span className="text-[9px] font-semibold rounded-full px-2.5 py-1" style={{ color: tone.color, backgroundColor: `${tone.color}14`, border: `1px solid ${tone.color}30` }}>{tone.name}</span>
                            <span className="text-[9px] font-semibold rounded-full px-2.5 py-1" style={{ color: diffMeta.color, backgroundColor: `${diffMeta.color}14`, border: `1px solid ${diffMeta.color}30` }}>{draft.difficulty}</span>
                            <span className="text-[9px] font-semibold rounded-full px-2.5 py-1 border border-line text-ink-dim">{seatLabel}</span>
                          </div>
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-dim block mb-2">
                          Nome carriera
                        </label>
                        <input
                          className="input text-sm"
                          defaultValue={draft.careerName}
                          placeholder={suggestCareerName(draft)}
                          onChange={e => onChange({ careerName: e.target.value })}
                        />
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed max-w-md">
                        Firmando accetti il contratto con <span className="text-slate-200 font-semibold">{selectedTeam.shortName}</span>.
                        La carriera parte da {F1_SEASON_START}.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col items-stretch sm:items-end gap-4 lg:pl-6">
                    <div className="text-left sm:text-right w-full">
                      <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-dim">Pronto a firmare</div>
                      <div className="text-lg md:text-xl font-bold text-slate-100 mt-1">
                        {dossier?.name ?? 'Il tuo personaggio'}
                        <span className="text-ink-dim font-medium"> → </span>
                        <span style={{ color: teamColor }}>{selectedTeam.name}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onFinish()}
                      disabled={busy || !canFinish(draft)}
                      className="group relative overflow-hidden w-full sm:w-auto px-10 py-5 rounded-2xl text-lg md:text-xl font-black uppercase tracking-[0.12em] transition-all duration-300 hover:scale-[1.03] active:scale-[0.99] disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 animate-soft-pulse"
                      style={{
                        background: `linear-gradient(135deg, ${teamColor}, ${teamColor}cc)`,
                        color: '#0a0a0f',
                        boxShadow: `0 20px 56px -16px ${teamColor}bb`,
                      }}
                    >
                      <span className="pointer-events-none absolute inset-0 overflow-hidden">
                        <span
                          className="absolute inset-y-0 w-1/3 -skew-x-12 bg-white/30 animate-sheen"
                          style={{ left: 0 }}
                        />
                      </span>
                      <span className="relative">{busy ? 'Creazione in corso…' : 'Firma il contratto'}</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function StepFinalFootball({ draft, tone, modeInfo, diffMeta, dossier, comps, compName, clubTeams, f1Teams, filter, setFilter, leagueFilter, setLeagueFilter, onChange, onFinish, busy }: any) {
  const sport = draft.sport!;
  const isF1 = sport === 'f1';
  const items = isF1 ? f1Teams : clubTeams;
  const value = isF1 ? draft.teamId : draft.clubId;

  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const [animDir, setAnimDir] = useState<'forward' | 'back'>('forward');
  const [selectedNation, setSelectedNation] = useState('');
  const [carouselNationIdx, setCarouselNationIdx] = useState(0);

  const nations = useMemo(() => {
    const set = new Set<string>();
    (clubTeams as any[]).forEach((c: any) => set.add(c.country as string));
    return [...set].map(iso => ({ iso, name: nationName(iso) })).sort((a, b) => a.name.localeCompare(b.name));
  }, [clubTeams]);

  const nationClubs = useMemo(() => {
    if (!selectedNation) return [] as any[];
    return (clubTeams as any[]).filter((c: any) => c.country === selectedNation).sort((a: any, b: any) => b.reputation - a.reputation);
  }, [selectedNation, clubTeams]);

  const selectedItem = (items as any[]).find((c: any) => c.id === value) as any;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (subStep === 1) {
        if (e.key === 'ArrowLeft') setCarouselNationIdx(i => ((i - 1) + nations.length) % nations.length);
        if (e.key === 'ArrowRight') setCarouselNationIdx(i => (i + 1) % nations.length);
        if (e.key === 'Enter') { setSelectedNation(nations[carouselNationIdx]?.iso ?? ''); setAnimDir('forward'); setSubStep(2); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subStep, carouselNationIdx, nations]);

  const goForward = (next: 2 | 3) => { setAnimDir('forward'); setSubStep(next); };
  const goBack = () => { setAnimDir('back'); setSubStep(1); };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* ============ SUB-STEP 1: NATION CAROUSEL ============ */}
      {subStep === 1 && (
        <div className="flex-1 flex flex-col items-center justify-start animate-rise pt-2 pb-8 relative">
          <div className="text-center z-10 relative shrink-0">
            <h2 className="display uppercase text-6xl font-black tracking-wide" style={{ color: tone.color }}>Scegli la Nazione</h2>
            <p className="text-xl text-slate-300 mt-3">Sfoglia il carosello e seleziona il campionato da cui partire</p>
          </div>

          <div className="flex-1 w-full flex items-center justify-center">
            <div className="relative w-full max-w-6xl mx-auto" style={{ height: 380, perspective: 1000, transformStyle: 'preserve-3d' }}>
            {nations.map((n, i) => {
              const total = nations.length;
              let offset = i - carouselNationIdx;
              if (offset > total / 2) offset -= total;
              if (offset < -total / 2) offset += total;
              if (Math.abs(offset) > 3) return null;

              const absOff = Math.abs(offset);
              const isCenter = offset === 0;
              const rotateY = isCenter ? 0 : Math.sign(offset) * 10;
              const translateY = -absOff * 16;
              const translateZ = isCenter ? 0 : -absOff * 100;
              const scale = isCenter ? 1.15 : Math.max(0.55, 1 - absOff * 0.15);
              const opacity = isCenter ? 1 : Math.max(0.25, 1 - absOff * 0.35);
              const tx = offset * 360;
              const zi = isCenter ? 30 : 20 - absOff;

              return (
                <button
                  key={n.iso}
                  onClick={() => { if (!isCenter) setCarouselNationIdx(i); }}
                  className={clsx(
                    'absolute left-1/2 rounded-2xl border bg-bg-card flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden',
                    isCenter ? 'border-[rgb(var(--sport)/0.7)]' : 'border-line',
                  )}
                  style={{
                    width: 220, height: 300, marginLeft: -110, top: '50%', marginTop: -150,
                    transform: `perspective(1000px) translate3d(${tx}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    transformStyle: 'preserve-3d' as any,
                    opacity, zIndex: zi,
                    transition: 'transform 0.4s ease-out, opacity 0.4s ease-out',
                    '--sport': tone.rgb,
                    boxShadow: isCenter ? `0 0 70px -15px ${tone.color}55, 0 24px 60px -20px #000` : undefined,
                  } as CSSProperties}
                >
                  <div className="flex items-center justify-center w-full px-3 pt-4 pb-1">
                    <NationFlag iso={n.iso} />
                  </div>
                  <span className={clsx('display text-base font-bold mt-3 px-2 text-center', isCenter ? 'text-slate-100' : 'text-ink-dim')}>{n.name}</span>
                </button>
              );
            })}
          </div>
          </div>

          <button
            onClick={() => setCarouselNationIdx(i => ((i - 1) + nations.length) % nations.length)}
            title="Nazione precedente"
            aria-label="Nazione precedente"
            className="absolute left-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center z-50"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
          </button>
          <button
            onClick={() => setCarouselNationIdx(i => (i + 1) % nations.length)}
            title="Nazione successiva"
            aria-label="Nazione successiva"
            className="absolute right-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center z-50"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0" />
          </button>

          <div className="mt-12 z-10 relative shrink-0">
            <button
              onClick={() => { setSelectedNation(nations[carouselNationIdx]?.iso ?? ''); goForward(2); }}
              className="px-10 py-4 rounded-2xl text-lg font-black uppercase tracking-wider transition-all duration-300 hover:scale-105 hover:shadow-2xl"
              style={{ backgroundColor: tone.color, color: '#0a0a0f', boxShadow: `0 14px 45px -14px ${tone.color}88` }}
            >
              Seleziona {nations[carouselNationIdx]?.name} e sfoglia squadre →
            </button>
          </div>
        </div>
      )}

      {/* ============ SUB-STEP 2: CLUB CAROUSEL ============ */}
      {subStep === 2 && (
        <div className="flex-1 flex flex-col items-center justify-start animate-rise pt-0 pb-4 relative">
          <button onClick={goBack} className="absolute left-6 top-3 z-20 inline-flex items-center gap-2 pl-3 pr-4 py-2 rounded-full border border-line bg-bg-card text-sm text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all font-medium shrink-0">
            <img src={ARROW_ICON} alt="arrow" className="w-4 h-4 invert brightness-0 -scale-x-100" />
            {selectedNation && <img src={`https://flagcdn.com/w640/${selectedNation.toLowerCase()}.png`} alt={nationName(selectedNation)} loading="lazy" className="w-5 h-3.5 rounded-[3px] object-cover shadow-md" />}
            Cambia Nazione
          </button>

          <div className="text-center mb-6 z-10 relative shrink-0">
            <div className="w-24 mx-auto mb-2"><NationFlag iso={selectedNation} /></div>
            <h2 className="display uppercase text-2xl font-black tracking-wide" style={{ color: tone.color }}>Scegli il Club</h2>
            <p className="text-xs text-slate-300 mt-1">{nations.find(n => n.iso === selectedNation)?.name} — {nationClubs.length} squadre</p>
          </div>

          <div className="flex-1 w-full flex items-center justify-center">
            <div className="relative w-full max-w-6xl mx-auto" style={{ height: 360, perspective: 1000, transformStyle: 'preserve-3d' }}>
            {nationClubs.map((c: any, i: number) => {
              const total = nationClubs.length;
              const activeIdx = nationClubs.findIndex((x: any) => x.id === (value ?? nationClubs[0]?.id));
              const idx = activeIdx >= 0 ? activeIdx : 0;
              let offset = i - idx;
              if (offset > total / 2) offset -= total;
              if (offset < -total / 2) offset += total;
              if (Math.abs(offset) > 3) return null;

              const absOff = Math.abs(offset);
              const isCenter = offset === 0;
              const rotateY = isCenter ? 0 : Math.sign(offset) * 10;
              const translateY = -absOff * 16;
              const translateZ = isCenter ? 0 : -absOff * 100;
              const scale = isCenter ? 1.15 : Math.max(0.55, 1 - absOff * 0.15);
              const opacityVal = isCenter ? 1 : Math.max(0.25, 1 - absOff * 0.35);
              const tx = offset * 360;
              const zi = isCenter ? 30 : 20 - absOff;

              const selected = value === c.id;
              const rat = c.ratings as { attack: number; midfield: number; defense: number; overall: number } | undefined;

              return (
                <button
                  key={c.id}
                  onClick={() => onChange(isF1 ? { teamId: c.id } : { clubId: c.id })}
                  className={clsx(
                    'absolute left-1/2 rounded-2xl border bg-bg-card flex flex-col items-center justify-center cursor-pointer select-none',
                    isCenter ? (selected ? 'border-[rgb(var(--sport)/0.7)]' : 'border-line') : 'border-line',
                  )}
                  style={{
                    width: 220, height: 290, marginLeft: -110, top: '50%', marginTop: -145,
                    transform: `perspective(1000px) translate3d(${tx}px, ${translateY}px, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                    transformStyle: 'preserve-3d' as any,
                    opacity: opacityVal, zIndex: zi,
                    transition: 'transform 0.4s ease-out, opacity 0.4s ease-out',
                    '--sport': tone.rgb,
                    boxShadow: isCenter && selected ? `0 0 70px -15px ${tone.color}55, 0 24px 60px -20px #000` : undefined,
                  } as CSSProperties}
                >
                  <div className="drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
                    <Avatar kind={isF1 ? 'team' : 'club'} seed={c.id} label={c.shortName} size={56} ring={c.color} />
                  </div>
                  <span className={clsx('display text-sm font-bold mt-3 text-center px-2 leading-tight', isCenter ? 'text-slate-100' : 'text-ink-dim')}>{c.name}</span>
                  {rat && (
                    <div className="mt-2 flex items-center gap-2 text-[10px]">
                      <span className="font-bold text-red-400">{rat.attack}</span>
                      <span className="text-ink-dim">|</span>
                      <span className="font-bold text-blue-400">{rat.midfield}</span>
                      <span className="text-ink-dim">|</span>
                      <span className="font-bold text-green-400">{rat.defense}</span>
                    </div>
                  )}
                  <span className="text-[10px] font-bold rounded-full px-2.5 py-0.5 mt-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    {Math.round((c.budget ?? 0) / 1_000_000)} M€
                  </span>
                </button>
              );
            })}
          </div>
          </div>

          <button
            onClick={() => { const idx = nationClubs.findIndex((c: any) => c.id === value); const next = idx >= 0 ? ((idx - 1 + nationClubs.length) % nationClubs.length) : 0; onChange(isF1 ? { teamId: nationClubs[next]?.id } : { clubId: nationClubs[next]?.id }); }}
            title="Club precedente"
            aria-label="Club precedente"
            className="absolute left-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center z-50"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0 -scale-x-100" />
          </button>
          <button
            onClick={() => { const idx = nationClubs.findIndex((c: any) => c.id === value); const next = idx >= 0 ? ((idx + 1) % nationClubs.length) : 1; onChange(isF1 ? { teamId: nationClubs[next]?.id } : { clubId: nationClubs[next]?.id }); }}
            title="Club successivo"
            aria-label="Club successivo"
            className="absolute right-6 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full border border-line bg-bg-card text-ink-muted hover:text-ink hover:bg-bg-elevated hover:border-accent/40 transition-all grid place-items-center z-50"
          >
            <img src={ARROW_ICON} alt="arrow" className="w-5 h-5 invert brightness-0" />
          </button>

          <div className="mt-10 z-10 relative">
            <button
              onClick={() => value && goForward(3)}
              disabled={!value}
              className="px-10 py-4 rounded-2xl text-lg font-black uppercase tracking-wider transition-all duration-300 hover:scale-105 hover:shadow-2xl disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
              style={{ backgroundColor: tone.color, color: '#0a0a0f', boxShadow: `0 14px 45px -14px ${tone.color}88` }}
            >
              Vedi Dossier {selectedItem?.name ?? ''} →
            </button>
          </div>
        </div>
      )}

      {/* ============ SUB-STEP 3: FINAL DOSSIER ============ */}
      {subStep === 3 && (
        <div className="flex-1 flex flex-col items-center justify-center animate-rise overflow-y-auto py-4">
          <div className="w-full max-w-3xl space-y-5">
            {/* Header */}
            <div className="rounded-2xl border border-line bg-bg-card shadow-xl overflow-hidden">
              <div className="relative h-44 flex items-center justify-center overflow-hidden" style={{ background: `linear-gradient(135deg, ${tone.color}1a, transparent 60%)` }}>
                <span className="absolute inset-0 opacity-20" style={{ background: `radial-gradient(700px circle at 50% 40%, ${tone.color}33, transparent 70%)` }} />
                <div className="absolute bottom-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${tone.color}88, transparent)` }} />
                <div className="relative text-center">
                  <Avatar kind={isF1 ? 'team' : 'club'} seed={selectedItem?.id} label={selectedItem?.shortName} size={72} ring={selectedItem?.color} />
                  <div className="mt-4 text-2xl font-extrabold tracking-tight">{selectedItem?.name}</div>
                  <div className="flex items-center justify-center gap-2 mt-1.5">
                    <span className="text-xs text-amber-300 font-semibold">{'★'.repeat(Math.max(1, Math.min(5, Math.round((selectedItem?.reputation ?? 50) / 20))))}</span>
                    <span className="text-xs text-ink-dim">{selectedItem?.stadium ?? selectedItem?.country}</span>
                  </div>
                  <div className="flex items-center justify-center gap-3 mt-2">
                    <span className="text-[10px] font-bold rounded-full px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {Math.round((selectedItem?.budget ?? 0) / 1_000_000)} M€ budget
                    </span>
                    {selectedItem?.ratings && (
                      <span className="text-[10px] font-bold rounded-full px-2.5 py-0.5" style={{ backgroundColor: `${tone.color}14`, color: tone.color, border: `1px solid ${tone.color}30` }}>
                        OVR {(selectedItem.ratings as any).overall}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="p-6">
                {!isF1 && (selectedItem?.topPlayers ?? []).length > 0 && (
                  <div className="mb-5">
                    <div className="kicker mb-3">Giocatori chiave</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(selectedItem.topPlayers as any[]).slice(0, 3).map((p: any) => (
                        <div key={p.id} className="rounded-xl border border-line-soft bg-bg p-3 text-center">
                          <span className="h-8 w-8 mx-auto rounded-lg grid place-items-center text-[10px] font-bold" style={{ backgroundColor: `${tone.color}16`, color: tone.color }}>{p.position}</span>
                          <div className="text-xs font-semibold mt-1.5 truncate">{p.name}</div>
                          <div className="text-lg font-black tabular-nums mt-0.5" style={{ color: tone.color }}>{p.overall}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {isF1 && (selectedItem?.topDrivers ?? []).length > 0 && (
                  <div className="mb-5">
                    <div className="kicker mb-3">Piloti</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(selectedItem.topDrivers as any[]).slice(0, 2).map((p: any) => (
                        <div key={p.id} className="rounded-xl border border-line-soft bg-bg p-3 text-center">
                          <span className="h-8 w-8 mx-auto rounded-lg grid place-items-center text-[10px] font-bold" style={{ backgroundColor: `${tone.color}16`, color: tone.color }}>{p.position}</span>
                          <div className="text-xs font-semibold mt-1.5 truncate">{p.name}</div>
                          <div className="text-lg font-black tabular-nums mt-0.5" style={{ color: tone.color }}>{p.overall}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selectedItem?.boardExpectations && (
                  <div className="mb-5">
                    <div className="kicker mb-3">Obiettivi della dirigenza</div>
                    <div className="space-y-2">
                      {[{ key: 'national', label: 'Successo nazionale', expect: selectedItem.boardExpectations.national },{ key: 'financial', label: 'Gestione finanziaria', expect: selectedItem.boardExpectations.financial },{ key: 'youth', label: 'Settore giovanile', expect: selectedItem.boardExpectations.youth }].map(o => (
                        <div key={o.key} className="flex items-center gap-3 rounded-xl border border-line-soft bg-bg p-3">
                          <span className={clsx('h-2 w-2 rounded-full', o.expect.priority === 'CRITICAL' ? 'bg-red-500' : o.expect.priority === 'HIGH' ? 'bg-amber-500' : o.expect.priority === 'MEDIUM' ? 'bg-blue-500' : 'bg-emerald-500')} />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold">{o.label}</div>
                            <div className="text-[11px] text-slate-300 mt-0.5">{o.expect.goal}</div>
                          </div>
                          <span className={clsx('text-[9px] font-bold rounded-full px-2.5 py-1 border', o.expect.priority === 'CRITICAL' ? 'text-red-400 bg-red-500/10 border-red-500/30' : o.expect.priority === 'HIGH' ? 'text-amber-400 bg-amber-500/10 border-amber-500/30' : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30')}>
                            {o.expect.priority === 'CRITICAL' ? 'CRITICA' : o.expect.priority === 'HIGH' ? 'ALTA' : o.expect.priority === 'MEDIUM' ? 'MEDIA' : 'BASSA'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {dossier && (
                  <div className="pt-4 border-t border-line-soft">
                    <div className="flex items-center gap-3 mb-4">
                      <span className="h-12 w-12 rounded-xl grid place-items-center display text-lg font-black" style={{ backgroundColor: `${tone.color}16`, color: tone.color }}>{dossier.initials}</span>
                      <div>
                        <div className="font-bold">{dossier.name}</div>
                        <div className="text-[10px] text-ink-dim">{dossier.subtitle}</div>
                      </div>
                      <div className="flex-1" />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[9px] font-semibold rounded-full px-2 py-0.5" style={{ color: tone.color, backgroundColor: `${tone.color}14`, border: `1px solid ${tone.color}30` }}>{tone.name}</span>
                        <span className="text-[9px] font-semibold rounded-full px-2 py-0.5" style={{ color: tone.color, backgroundColor: `${tone.color}14`, border: `1px solid ${tone.color}30` }}>{modeInfo.label}</span>
                        <span className="text-[9px] font-semibold rounded-full px-2 py-0.5" style={{ color: diffMeta.color, backgroundColor: `${diffMeta.color}14`, border: `1px solid ${diffMeta.color}30` }}>{draft.difficulty}</span>
                      </div>
                    </div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-ink-dim block mb-1">Nome carriera</label>
                    <input className="input text-sm" defaultValue={draft.careerName} placeholder={suggestCareerName(draft)} onChange={e => onChange({ careerName: e.target.value })} />
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-between items-center">
              <button onClick={() => { setAnimDir('back'); setSubStep(2); }} className="text-xs text-slate-300 hover:text-ink transition-colors flex items-center gap-1">
                ← Torna alla scelta club
              </button>
              <button
                onClick={() => onFinish()}
                disabled={busy || !canFinish(draft)}
                className="px-10 py-4 rounded-2xl text-lg font-black uppercase tracking-wider transition-all duration-300 hover:scale-105 hover:shadow-2xl disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100"
                style={{ backgroundColor: '#22c55e', color: '#0a0a0f', boxShadow: '0 14px 44px -14px #22c55e88' }}
              >
                {busy ? 'Creazione in corso…' : '📝 Firma il contratto e inizia carriera'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function canFinish(draft: Draft): boolean {
  if (draft.sport === 'football' && !draft.clubId) return false;
  if (draft.sport === 'f1') {
    if (!draft.teamId) return false;
    if (draft.mode === 'f1_driver' && draft.fdReplaceSeat !== 0 && draft.fdReplaceSeat !== 1) return false;
  }
  if (draft.sport === 'tennis' && draft.mode === 'tennis_coach' && !draft.tcPlayerToCoachId) return false;
  return true;
}

function buildDossier(draft: Draft): { initials: string; name: string; subtitle: string; stats: { label: string; value: string }[] } | null {
  const m = draft.mode;
  if (!m) return null;
  if (m === 'football_manager' || m === 'f1_team_principal' || m === 'tennis_coach') {
    const mgr = draft.manager ?? {};
    const first = mgr.firstName || '—';
    const last = mgr.lastName || '—';
    const nat = mgr.nationality ?? 'IT';
    const rep = mgr.reputation ?? 40;
    if (m === 'tennis_coach') return {
      initials: `${first[0] ?? 'C'}${last[0] ?? 'C'}`.toUpperCase(),
      name: `${first} ${last}`,
      subtitle: 'Coach',
      stats: [{ label: 'Nazionalità', value: countryName(nat) }, { label: 'Reputazione', value: `${rep}/100` }],
    };
    const style = mgr.style as string ?? 'balanced';
    const styleLabels: Record<string, string> = { balanced: 'Equilibrato', possession: 'Possesso', pressing: 'Pressing', counter: 'Contropiede', defensive: 'Difensivo', attacking: 'Offensivo' };
    return {
      initials: `${first[0] ?? 'M'}${last[0] ?? 'B'}`.toUpperCase(),
      name: `${first} ${last}`,
      subtitle: m === 'f1_team_principal' ? 'Team Principal' : 'Allenatore',
      stats: [
        { label: 'Nazionalità', value: countryName(nat) },
        { label: 'Età', value: `${mgr.age ?? 45}` },
        { label: 'Reputazione', value: `${rep}/100` },
        { label: 'Stile', value: styleLabels[style] ?? style },
      ],
    };
  }
  if (m === 'football_player') {
    const first = draft.fpName || '—';
    const last = draft.fpLast || '—';
    const nat = draft.fpNationality ?? 'IT';
    const pos = draft.fpPosition ?? 'ST';
    const posLabels: Record<string, string> = { ST: 'Attaccante', CF: 'Seconda punta', LW: 'Ala sinistra', RW: 'Ala destra', CAM: 'Trequartista', CM: 'Centrocampista', CDM: 'Mediano', CB: 'Difensore', LB: 'Terzino sx', RB: 'Terzino dx', GK: 'Portiere' };
    return {
      initials: `${first[0] ?? 'M'}${last[0] ?? 'R'}`.toUpperCase(),
      name: `${first} ${last}`,
      subtitle: posLabels[pos] ?? pos,
      stats: [
        { label: 'Nazionalità', value: countryName(nat) },
        { label: 'Età', value: `${draft.fpAge ?? 18}` },
        { label: 'Overall', value: '65' },
        { label: 'Potenziale', value: '88' },
      ],
    };
  }
  if (m === 'f1_driver') {
    const first = draft.fdName || '—';
    const last = draft.fdLast || '—';
    const nat = draft.fdNationality ?? 'IT';
    return {
      initials: `${first[0] ?? 'M'}${last[0] ?? 'R'}`.toUpperCase(),
      name: `${first} ${last}`,
      subtitle: `#${draft.fdNumber ?? 16}`,
      stats: [
        { label: 'Nazionalità', value: countryName(nat) },
        { label: 'Numero', value: `#${draft.fdNumber ?? 16}` },
        { label: 'Skill media', value: '71' },
        { label: 'Velocità', value: '75' },
      ],
    };
  }
  if (m === 'tennis_player') {
    const first = draft.tpName || '—';
    const last = draft.tpLast || '—';
    const nat = draft.tpNationality ?? 'IT';
    const hand = (draft.tpHand || 'R') === 'R' ? 'Destro' : 'Mancino';
    return {
      initials: `${first[0] ?? 'M'}${last[0] ?? 'R'}`.toUpperCase(),
      name: `${first} ${last}`,
      subtitle: hand,
      stats: [
        { label: 'Nazionalità', value: countryName(nat) },
        { label: 'Età', value: `${draft.tpAge ?? 18}` },
        { label: 'Overall', value: '62' },
        { label: 'Potenziale', value: '86' },
        { label: 'Ranking', value: '#256' },
      ],
    };
  }
  return null;
}

function suggestCareerName(draft: Draft): string {
  const prefixes: Record<Sport, string> = { football: 'Calcio', f1: 'F1', tennis: 'Tennis' };
  const who =
    draft.mode === 'football_manager' ? `${draft.manager?.firstName ?? ''} ${draft.manager?.lastName ?? ''}`.trim() || 'Allenatore' :
    draft.mode === 'football_player' ? `${draft.fpName ?? ''} ${draft.fpLast ?? ''}`.trim() || 'Giocatore' :
    draft.mode === 'f1_driver' ? `${draft.fdName ?? ''} ${draft.fdLast ?? ''}`.trim() || 'Pilota' :
    draft.mode === 'f1_team_principal' ? `${draft.manager?.firstName ?? ''} ${draft.manager?.lastName ?? ''}`.trim() || 'Team Principal' :
    draft.mode === 'tennis_player' ? `${draft.tpName ?? ''} ${draft.tpLast ?? ''}`.trim() || 'Tennista' :
    draft.mode === 'tennis_coach' ? `Coach ${draft.manager?.firstName ?? ''}`.trim() || 'Coach' : 'Carriera';
  return `${prefixes[draft.sport!]} · ${who}`;
}

function NationalitySelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const opts = ['IT','ES','GB','FR','DE','NL','PT','AR','BR','US','AU','CA','JP','KR','CN','IN','RU','UA','SE','NO','DK','FI','PL','CZ','GR','TR','MC','HU','RS','RO'];
  return (
    <select className="input" value={value} onChange={e => onChange(e.target.value)}>
      {opts.map(o => <option key={o} value={o}>{countryName(o)}</option>)}
    </select>
  );
}

function buildSetupFromDraft(draft: Draft): CareerSetup | null {
  const name = draft.careerName.trim() || suggestCareerName(draft);
  const common = { name, difficulty: draft.difficulty };
  if (!draft.sport || !draft.mode) return null;
  const pkgId = draft.packageId || defaultPackageId(draft.mode);

  if (draft.sport === 'football' && draft.mode === 'football_manager' && draft.clubId) {
    const manager = buildControlledManager({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.manager?.firstName ?? 'Mario',
      lastName: draft.manager?.lastName ?? 'Rossi',
      nationality: draft.manager?.nationality,
      age: draft.manager?.age,
      attrs: draft.manager?.attributes,
    });
    return { sport: 'football', mode: 'football_manager', ...common, manager, clubId: draft.clubId };
  }
  if (draft.sport === 'football' && draft.mode === 'football_player' && draft.clubId) {
    const player = buildFootPlayer({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.fpName ?? 'Marco',
      lastName: draft.fpLast ?? 'Rossi',
      nationality: draft.fpNationality,
      age: draft.fpAge,
      position: draft.fpPosition,
      foot: draft.fpFoot,
      attrs: draft.fpAttrs,
    });
    return { sport: 'football', mode: 'football_player', ...common, player, clubId: draft.clubId };
  }
  if (draft.sport === 'f1' && draft.mode === 'f1_driver' && draft.teamId && (draft.fdReplaceSeat === 0 || draft.fdReplaceSeat === 1)) {
    const driver = buildF1Driver({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.fdName ?? 'Marco',
      lastName: draft.fdLast ?? 'Rossi',
      nationality: draft.fdNationality,
      number: draft.fdNumber,
      attrs: draft.fdAttrs,
    });
    return { sport: 'f1', mode: 'f1_driver', ...common, driver, teamId: draft.teamId, replaceSeat: draft.fdReplaceSeat };
  }
  if (draft.sport === 'f1' && draft.mode === 'f1_team_principal' && draft.teamId) {
    const manager = buildControlledManager({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.manager?.firstName ?? 'Toto',
      lastName: draft.manager?.lastName ?? 'Rossi',
      nationality: draft.manager?.nationality,
      age: draft.manager?.age,
      attrs: draft.manager?.attributes,
    });
    return { sport: 'f1', mode: 'f1_team_principal', ...common, manager, teamId: draft.teamId };
  }
  if (draft.sport === 'tennis' && draft.mode === 'tennis_player') {
    const player = buildTennisPlayer({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.tpName ?? 'Marco',
      lastName: draft.tpLast ?? 'Rossi',
      nationality: draft.tpNationality,
      age: draft.tpAge,
      hand: (draft.tpHand as 'L' | 'R') || 'R',
      attrs: draft.tpAttrs,
    });
    return { sport: 'tennis', mode: 'tennis_player', ...common, player };
  }
  if (draft.sport === 'tennis' && draft.mode === 'tennis_coach' && draft.tcPlayerToCoachId) {
    const manager = buildControlledManager({
      packageId: pkgId,
      difficulty: draft.difficulty,
      firstName: draft.manager?.firstName ?? 'Coach',
      lastName: draft.manager?.lastName ?? 'Rossi',
      nationality: draft.manager?.nationality,
      age: draft.manager?.age,
      attrs: draft.manager?.attributes,
    });
    return { sport: 'tennis', mode: 'tennis_coach', ...common, manager, playerToCoachId: draft.tcPlayerToCoachId };
  }
  return null;
}