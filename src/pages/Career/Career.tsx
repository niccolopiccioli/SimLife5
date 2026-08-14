import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGameStore } from '@/store/useGameStore';
import { CareerShell, TopBar } from '@/components/layout/CareerShell';
import { menuFor } from '@/pages/Career/menu';
import { advanceTime, advanceToNextEvent, simulateSeason, resolveDecision, type AdvanceOutcome } from '@/engine/common/time';
import { Modal } from '@/components/ui/Tabs';
import Button from '@/components/ui/Button';
import { dateLabel } from '@/lib/util/date';
import { F1Recap } from '@/components/live/F1Recap';
import type { F1WeekendRecap } from '@/engine/f1/raceWeekend';
import { renderSection } from '@/pages/Career/sections';
import { Rng } from '@/lib/util/rng';
import { ensureNationalCups } from '@/engine/football/calendar';
import { ensureAtpCalendar } from '@/data/demo/tennis';

export default function Career() {
  const { id } = useParams<{ id: string }>();
  const active = useGameStore(s => s.active);
  const loadActive = useGameStore(s => s.loadActive);
  const updateActive = useGameStore(s => s.updateActive);
  const flushActive = useGameStore(s => s.flushActive);
  const dirty = useGameStore(s => s.dirty);
  const autosave = useGameStore(s => s.settings.autosave);

  const [tab, setTab] = useState('dashboard');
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

  const menu = useMemo(() => (active ? menuFor(active.mode) : []), [active]);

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
    setBusy(true);
    let captured: AdvanceOutcome = { days: 0, headlines: [] };
    updateActive((save) => { captured = advanceToNextEvent(save); });
    setBusy(false);
    flushActive();
    if (captured.f1Recap) setTab('raceday');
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
      menu={menu}
      activeTab={tab}
      onChange={setTab}
      controlledName={controlledName}
      sport={active.sport}
      roleLabel={roleLabel}
    >
      <TopBar
        currentDate={active.world.date}
        season={active.world.season}
        onNextDay={() => handleAdvance(1)}
        onNextWeek={() => handleAdvance(7)}
        onNextEvent={handleEvent}
        onSimSeason={() => setConfirmSeason(true)}
        busy={busy}
        onOpenNotifications={() => setTab('notifications')}
      />
      <main className="flex-1 overflow-y-auto p-4 lg:p-7">
        {renderSection(tab, active, updateActive, setTab)}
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