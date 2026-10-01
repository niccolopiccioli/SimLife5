import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useGameStore } from '@/store/useGameStore';
import { CareerShell, TopBar } from '@/components/layout/CareerShell';
import { navFor } from '@/pages/Career/menu';
import { advanceTime, advanceToNextEvent, simulateSeason, resolveDecision, type AdvanceOutcome } from '@/engine/common/time';
import { getRaceWeekend, isWeekendLocked, isRacingLocked } from '@/engine/f1/raceWeekend';
import { Modal } from '@/components/ui/Tabs';
import Button from '@/components/ui/Button';
import { dateLabel } from '@/lib/util/date';
import { F1Recap } from '@/components/live/F1Recap';
import type { F1WeekendRecap } from '@/engine/f1/raceWeekend';
import { renderSection } from '@/pages/Career/sections';
import { Rng } from '@/lib/util/rng';
import { handleBack } from '@/lib/ui/backStack';
import { ensureNationalCups } from '@/engine/football/calendar';
import { ensureAtpCalendar } from '@/data/demo/tennis';

export default function Career() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') ?? 'dashboard';
  const active = useGameStore(s => s.active);
  const loadActive = useGameStore(s => s.loadActive);
  const updateActive = useGameStore(s => s.updateActive);
  const flushActive = useGameStore(s => s.flushActive);
  const dirty = useGameStore(s => s.dirty);
  const autosave = useGameStore(s => s.settings.autosave);

  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [confirmSeason, setConfirmSeason] = useState(false);
  const [summary, setSummary] = useState<{
    headlines: string[];
    seasonEnded: boolean;
    reachedEventDate?: string;
    f1Recap?: F1WeekendRecap;
  } | null>(null);

  useEffect(() => {
    if (id && (!active || active.id !== id)) loadActive(id);
  }, [id, active, loadActive]);

  useEffect(() => {
    if (!active || active.sport !== 'football' || active.flags.ncup_ensured) return;
    if (active.football?.competitions.some(c => c.cupType === 'national')) return;
    updateActive(s => { ensureNationalCups(s); });
  }, [active, updateActive]);

  useEffect(() => {
    if (!active || active.sport !== 'tennis') return;
    if (active.tennis?.tournaments.some(t => t.name === 'United Cup') && (active.tennis.calendar.length ?? 0) >= 60) return;
    updateActive(s => { ensureAtpCalendar(s); });
  }, [active, updateActive]);

  // Autosave: when the active save becomes dirty, flush after 1.5s when autosave is on
  useEffect(() => {
    if (!dirty || !autosave) return;
    const t = setTimeout(() => flushActive(), 1200);
    return () => clearTimeout(t);
  }, [dirty, autosave, flushActive]);

  // GAME-UI keyboard shortcuts (Rule 3/9): 1-7 → macro, Q/E → ciclo sezione, ESC → hub
  const nav = useMemo(() => (active ? navFor(active.mode) : []), [active]);
  const modalOpen = summary !== null || confirmSeason;
  const weekendLocked = !!active && active.sport === 'f1' && isWeekendLocked(active);
  const racingLocked = !!active && active.sport === 'f1' && isRacingLocked(active);

  // Weekend lock: force raceday during live race, block tab changes during parco chiuso
  useEffect(() => {
    if (!active || active.sport !== 'f1') return;
    if (racingLocked && tab !== 'raceday') setTab('raceday');
  }, [active, racingLocked]);

  const handleTabChange = (next: string) => {
    if (racingLocked && next !== 'raceday' && next !== 'dashboard' && active?.sport === 'f1') {
      const w = getRaceWeekend(active!);
      if (w?.phase === 'racing') {
        setSummary({ headlines: ['🏁 Gara in corso — guarda la diretta in Race Weekend.'], seasonEnded: false, f1Recap: undefined });
        setTab('raceday');
        return;
      }
    }
    if (weekendLocked && active?.sport === 'f1') {
      const w = getRaceWeekend(active!);
      if (w && w.phase !== 'race_done' && w.phase === 'racing' && next !== 'raceday') {
        setTab('raceday');
        return;
      }
    }
    setTab(next);
  };
  useEffect(() => {
    if (!active) return;
    const blocked = modalOpen || (active.decisions.length > 0);
    const fn = (e: KeyboardEvent) => {
      if (blocked) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      const idx = (key: string) => Number(key) - 1;
      if (e.key >= '1' && e.key <= '9') {
        const m = nav[idx(e.key)];
        if (m) { e.preventDefault(); setTab(m.id); }
        return;
      }
      if (e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') {
        const cur = nav.findIndex(m => m.id === tab || m.subs.some(s => s.id === tab));
        if (cur >= 0) {
          const delta = (e.key === 'q' || e.key === 'Q') ? -1 : 1;
          const m = nav[(cur + delta + nav.length) % nav.length];
          if (m) { e.preventDefault(); setTab(m.id); }
        }
        return;
      }
      if (e.key === 'Tab') {
        const cur = nav.findIndex(m => m.id === tab || m.subs.some(s => s.id === tab));
        if (cur >= 0) {
          const delta = e.shiftKey ? -1 : 1;
          const m = nav[(cur + delta + nav.length) % nav.length];
          if (m) { e.preventDefault(); setTab(m.id); }
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        handleBack(() => setTab('dashboard'));
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [active, modalOpen, nav, tab]);


  if (!active || (id && active.id !== id)) {
    return (
      <div className="min-h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-sm text-ink-muted">Caricamento carriera…</div>
        </div>
      </div>
    );
  }

  const controlledName = active.controlledManager
    ? `${active.controlledManager.firstName} ${active.controlledManager.lastName}`
    : controlledAthleteName(active);

  const roleLabel =
    active.mode === 'football_manager' ? 'Allenatore'
    : active.mode === 'football_player' ? 'Calciatore'
    : active.mode === 'f1_driver' ? 'Pilota'
    : active.mode === 'f1_team_principal' ? 'Team Principal'
    : active.mode === 'tennis_player' ? 'Tennista'
    : active.mode === 'tennis_coach' ? 'Coach'
    : 'Manager';

  function handleAdvance(days: number) {
    if (weekendLocked) {
      setSummary({ headlines: ['🏁 Weekend in corso: chiudi il weekend in Race Weekend prima di avanzare.'], seasonEnded: false });
      setTab('raceday');
      return;
    }
    setBusy(true);
    let captured: { headlines: string[]; seasonEnded?: boolean } = { headlines: [] };
    updateActive((save) => {
      const out = advanceTime(save, days);
      captured = out;
    });
    setBusy(false);
    flushActive();
    if (captured.headlines.length || captured.seasonEnded) {
      setSummary({ headlines: captured.headlines, seasonEnded: !!captured.seasonEnded });
    }
  }
  function handleEvent() {
    if (weekendLocked) {
      const w = active ? getRaceWeekend(active) : null;
      const msg = w ? `🏁 Weekend in corso — apri Race Weekend.` : 'Weekend in corso';
      setSummary({ headlines: [msg], seasonEnded: false, reachedEventDate: w?.date });
      setTab('raceday');
      return;
    }
    setBusy(true);
    let captured: AdvanceOutcome = { days: 0, headlines: [] };
    updateActive((save) => { captured = advanceToNextEvent(save); });
    setBusy(false);
    flushActive();
    if (captured.headlines.some(h => h.includes('Weekend pronto') || h.includes('Weekend in corso'))) setTab('raceday');
    else if (captured.f1Recap) setTab('raceday');
    setSummary({
      headlines: captured.headlines,
      seasonEnded: !!captured.seasonEnded,
      reachedEventDate: captured.reachedEventDate,
      f1Recap: captured.f1Recap,
    });
  }
  function handleSimSeason() {
    setBusy(true);
    let captured: { headlines: string[]; seasonEnded?: boolean } = { headlines: [] };
    updateActive((save) => { captured = simulateSeason(save); });
    setBusy(false);
    flushActive();
    setSummary({ headlines: captured.headlines.length ? captured.headlines : ['Stagione simulata'], seasonEnded: true });
  }

  return (
    <CareerShell
      nav={nav}
      activeTab={tab}
      onChange={handleTabChange}
      controlledName={controlledName}
      sport={active.sport}
      roleLabel={roleLabel}
      currentDate={active.world.date}
      season={active.world.season}
      hideNav={active.mode === 'f1_driver' && racingLocked ? false : active.mode === 'f1_driver'}
      onNextDay={() => handleAdvance(1)}
      onNextWeek={() => handleAdvance(7)}
      onNextEvent={handleEvent}
      onSimSeason={() => setConfirmSeason(true)}
      busy={busy}
      onOpenNotifications={() => setTab('notifications')}
      backLabel={active.sport === 'football' && ['matchday', 'prematch', 'briefing', 'teamtalk', 'training'].includes(tab) ? 'Partita' : undefined}
      onBack={active.sport === 'football' && ['matchday', 'prematch', 'briefing', 'teamtalk', 'training'].includes(tab) ? () => setTab('play') : undefined}
      showControls={tab === 'dashboard' || tab === 'f1_dashboard_detail'}
      weekendLocked={weekendLocked}
      racingLocked={racingLocked}
    >
      {racingLocked && tab !== 'raceday' && (
        <Modal open onClose={() => setTab('raceday')} title="Gara in corso — diretta obbligatoria" size="sm"
          footer={<Button variant="primary" onClick={() => setTab('raceday')}>Vai alla diretta</Button>}>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-black uppercase tracking-wider text-red-200">LIVE</span>
          </div>
          <p className="text-sm text-ink-muted">La gara è live: guarda la simulazione in Race Weekend fino alla bandiera a scacchi.</p>
        </Modal>
      )}
      {weekendLocked && !racingLocked && tab !== 'raceday' && (
        <Modal open onClose={() => setTab('raceday')} title="Weekend in corso — Parco chiuso" size="sm"
          footer={<Button variant="primary" onClick={() => setTab('raceday')}>Apri weekend</Button>}>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-sm font-black uppercase tracking-wider text-amber-200">Parco chiuso</span>
          </div>
          <p className="text-sm text-ink-muted">Conferma setup e strategie in Race Weekend per continuare il weekend. Sei in regime di parco chiuso.</p>
        </Modal>
      )}
      <main className={tab === 'raceday' && active.sport === 'f1' ? "flex-1 min-h-0 overflow-hidden p-2 pb-6 flex flex-col" : "flex-1 overflow-y-auto p-3 lg:p-5"}>
        <div className={tab === 'raceday' && active.sport === 'f1' ? "mx-auto w-full flex-1 min-h-0 flex flex-col" : "mx-auto w-full h-full min-h-0"}>
          {racingLocked && tab !== 'raceday' ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-4">
              <div className="h-16 w-16 rounded-2xl bg-red-500/15 border border-red-500/30 grid place-items-center text-2xl">🏁</div>
              <div className="text-lg font-black text-slate-100">Gara in corso</div>
              <div className="text-sm text-ink-muted max-w-md">La diretta è obbligatoria: non puoi navigare altrove mentre la gara è live. Guarda la pista fino alla bandiera a scacchi.</div>
              <Button variant="primary" onClick={() => setTab('raceday')}>Torna alla diretta</Button>
            </div>
          ) : (
            renderSection(tab, active, updateActive, setTab)
          )}
        </div>
      </main>

      {confirmSeason && (
        <Modal open onClose={() => setConfirmSeason(false)} title="Simulare l'intera stagione?"
          footer={
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setConfirmSeason(false)}>Annulla</Button>
              <Button variant="primary" onClick={() => { setConfirmSeason(false); handleSimSeason(); }}>Simula stagione</Button>
            </div>
          }
        >
          <p className="text-sm text-ink-muted">Salta Match Day, decisioni non critiche e il loop settimanale. Utile per test, non per giocare la carriera.</p>
        </Modal>
      )}

      {summary && (
        <Modal
          open
          onClose={() => setSummary(null)}
          title={summary.f1Recap ? 'GP · Recap' : 'Riepilogo simulazione'}
          footer={<Button onClick={() => setSummary(null)}>Continua</Button>}
          size="lg"
        >
          {summary.f1Recap ? (
            <div className="space-y-4">
              <F1Recap recap={summary.f1Recap} />
              {summary.reachedEventDate && (
                <div className="text-sm text-ink-muted">Prossimo evento il <strong className="text-ink">{dateLabel(summary.reachedEventDate)}</strong>.</div>
              )}
              {summary.seasonEnded && <div className="chip-gold">Stagione conclusa — inizia la successiva.</div>}
            </div>
          ) : (
            <div className="space-y-3">
              {summary.reachedEventDate && <div className="text-sm text-ink-muted">Prossimo evento il <strong className="text-ink">{dateLabel(summary.reachedEventDate)}</strong>.</div>}
              {summary.seasonEnded && <div className="chip-gold mb-2">Stagione conclusa — inizia la successiva.</div>}
              <ul className="space-y-2 text-sm">
                {summary.headlines.length === 0 && <li className="text-ink-muted">Nessun evento degno di nota.</li>}
                {summary.headlines.slice(0, 24).map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent mt-2"></span>
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Modal>
      )}

      {active.decisions.length > 0 && !summary && (
        <Modal open onClose={() => {}} title="Decisione richiesta"
          footer={null}
          size="lg"
        >
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">Devi risolvere queste decisioni prima di continuare a simulare.</p>
            {active.decisions.map(d => (
              <div key={d.id} className="rounded-xl border border-line p-3">
                <div className="font-semibold">{d.title}</div>
                <div className="text-sm text-ink-muted mt-1 mb-3">{d.body}</div>
                <div className="flex flex-wrap gap-2">
                  {d.options.map(o => (
                    <Button key={o.id} variant={o.id === 'accept' || o.id === 'fight' ? 'primary' : 'subtle'} onClick={() => {
                      updateActive(s => resolveDecision(s, d.id, o.id, new Rng(`${s.id}:ui:${d.id}`)));
                      flushActive();
                    }}>{o.label}</Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </CareerShell>
  );
}

function controlledAthleteName(save: ReturnType<typeof useGameStore.getState>['active']): string {
  if (!save) return '—';
  if (save.football) {
    const p = save.football.clubs.flatMap(c => c.players).find(x => x.id === save.controlledAthleteId);
    if (p) return `${p.firstName} ${p.lastName}`;
  }
  if (save.f1) {
    const d = save.f1.teams.flatMap(t => t.drivers).find(x => x.id === save.controlledAthleteId);
    if (d) return `${d.firstName} ${d.lastName}`;
  }
  if (save.tennis) {
    const p = save.tennis.players.find(x => x.id === save.controlledAthleteId);
    if (p) return `${p.firstName} ${p.lastName}`;
  }
  return save.name;
}