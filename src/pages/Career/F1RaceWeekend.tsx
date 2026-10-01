/**
 * F1 Race Weekend — broadcast desk: track, timing tower, radio, pit wall.
 */
import { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import type { Save } from '@/types';
import { Badge } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Card';
import { F1Track } from '@/components/live/F1Track';
import {
  F1TimingTower,
  F1QualiSheet,
  F1LowerThird,
  F1RadioTicker,
  F1StartLights,
  F1SessionProgram,
  F1PitWall,
  TyrePip,
  type TowerRow,
} from '@/components/live/F1TimingTower';
import { useLiveAutoplay } from '@/components/live/useLiveAutoplay';
import { useGameStore } from '@/store/useGameStore';
import { dateLabel } from '@/lib/util/date';
import { countryName, formatLapTime } from '@/lib/util/format';
import { Rng } from '@/lib/util/rng';
import {
  getRaceWeekend, startRaceWeekend, runQualifying, runSprint, runRace, clearRaceWeekend, findNextRace,
  startLiveRace, advanceRaceLaps, setRaceWeekend, runPractice, setWeekendSetup, confirmWeekendSetup,
  hasRaceStrategy,
} from '@/engine/f1/raceWeekend';
import { Modal } from '@/components/ui/Tabs';
import {
  type F1CarSetup, type F1Downforce, type F1Balance,
  downforceLabel, balanceLabel, setupDeltaSeconds, idealSetup,
} from '@/engine/f1/setup';
import { circuitPace } from '@/engine/f1/pace';
import { officialGpName } from '@/engine/f1/gpNames';
import { applyLiveContact } from '@/engine/f1/race';

function weatherLabel(w: string): string {
  if (w === 'wet' || w === 'heavy_rain') return 'Bagnato';
  if (w === 'light_rain') return 'Pioggia';
  if (w === 'cloudy') return 'Nuvoloso';
  return 'Asciutto';
}

function eventTone(kind: string, text: string): 'goal' | 'warn' | 'bad' | 'ok' | 'accent' | 'muted' {
  if (kind === 'sc_deploy' || kind === 'vsc' || kind === 'yellow') return 'warn';
  if (kind === 'dnf' || text.includes('💥') || text.includes('🚨')) return 'bad';
  if (kind === 'overtake' || kind === 'battle' || text.includes('🏎️') || text.includes('🔥')) return 'accent';
  if (kind === 'fastest' || kind === 'finish' || kind === 'sc_in' || kind === 'green' || text.includes('🏁')) return 'ok';
  if (kind === 'pit' || text.includes('🔧')) return 'warn';
  return 'muted';
}

/** 1× = real lap time (leader last lap, else pole, else circuit estimate). */
function raceLapSeconds(
  live: ReturnType<typeof getRaceWeekend>,
  circuit?: { name: string; lengthKm: number },
): number {
  const board = live?.liveRace?.board ?? [];
  const fromRace = board.find(b => b.pos === 1 && b.status !== 'dnf' && b.lastLap > 40)?.lastLap
    ?? board.find(b => b.lastLap > 40)?.lastLap;
  if (fromRace && fromRace < 200) return fromRace;
  const pole = live?.quali.slice().sort((a, b) => a.gridPos - b.gridPos)[0];
  if (pole && pole.bestLap > 40 && pole.bestLap < 200) return pole.bestLap;
  if (circuit) return circuitPace(circuit).race;
  return 92;
}

export function F1RaceWeekend({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const [autoPlay, setAutoPlay] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState(1);
  const [qualiSess, setQualiSess] = useState<'off' | 'q1' | 'q2' | 'q3' | 'pole'>('off');
  const [qualiTick, setQualiTick] = useState(0);
  const [focusLeaders, setFocusLeaders] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showRaceStratModal, setShowRaceStratModal] = useState(false);
  const updateActiveLive = useGameStore(s => s.updateActiveLive);
  const live = save.sport === 'f1' && save.f1 ? getRaceWeekend(save) : null;
  const next = save.sport === 'f1' && save.f1 ? findNextRace(save) : null;
  const circuit = save.f1
    ? (live
      ? save.f1.circuits.find(c => c.id === live.circuitId)
      : next ? save.f1.circuits.find(c => c.id === next.circuitId) : undefined)
    : undefined;
  const canAuto = !!live && live.phase === 'racing' && !!live.liveRace && !live.liveRace.finished;
  const lapSec = raceLapSeconds(live, circuit);
  const lapMs = Math.round(lapSec * 1000);
  useEffect(() => {
    if (!canAuto) setAutoPlay(false);
  }, [canAuto, live?.phase, live?.liveRace?.finished]);

  useEffect(() => {
    if (qualiSess === 'off' || qualiSess === 'pole') return;
    const n = qualiSess === 'q1' ? 20 : qualiSess === 'q2' ? 15 : 10;
    const id = window.setInterval(() => {
      setQualiTick(t => {
        if (t + 1 >= n) {
          window.clearInterval(id);
          window.setTimeout(() => {
            setQualiSess(s => (s === 'q1' ? 'q2' : s === 'q2' ? 'q3' : 'pole'));
            setQualiTick(0);
          }, 750);
          return n;
        }
        return t + 1;
      });
    }, qualiSess === 'q3' ? 260 : 200);
    return () => window.clearInterval(id);
  }, [qualiSess]);

  useEffect(() => {
    if (qualiSess !== 'pole') return;
    const t = window.setTimeout(() => setQualiSess('off'), 1800);
    return () => window.clearTimeout(t);
  }, [qualiSess]);

  useLiveAutoplay(autoPlay && canAuto, () => {
    let drama = false;
    updateActiveLive(s => {
      const w = getRaceWeekend(s);
      if (!w || w.phase !== 'racing' || !w.liveRace || w.liveRace.finished) return;
      const before = w.liveRace.events.length;
      const flagBefore = w.liveRace.flag;
      advanceRaceLaps(s, new Rng(`${s.id}:autoLap:${w.round}:${w.liveRace.currentLap}:${performance.now()}`), 1);
      const after = getRaceWeekend(s)?.liveRace;
      if (!after) return;
      const newEv = after.events.slice(before);
      drama = after.flag !== flagBefore
        || newEv.some(e => e.kind === 'overtake' || e.kind === 'sc_deploy' || e.kind === 'dnf' || e.kind === 'finish' || e.kind === 'sc_in');
    });
    return drama;
  }, lapMs, autoSpeed, 2200);

  if (save.sport !== 'f1' || !save.f1) {
    return <EmptyState title="Solo Formula 1" />;
  }

  const allDrivers = save.f1.teams.flatMap(t => t.drivers.map(d => ({ d, team: t })));
  const lr = live?.liveRace;
  const flag = lr?.flag ?? 'green';

  const trackCars = (lr?.board ?? []).map(row => {
    const found = allDrivers.find(x => x.d.id === row.driverId);
    return {
      id: row.driverId,
      pos: row.pos,
      label: found?.d.lastName ?? '?',
      number: found?.d.number,
      color: found?.team.color ?? '#888',
      status: row.status,
      isMine: row.driverId === save.controlledAthleteId
        || (save.teamId != null && found?.team.id === save.teamId),
      gap: row.gap,
      lastLap: row.lastLap,
      tyre: row.tyre,
      posDelta: row.posDelta,
    };
  });

  const overtakes = (lr?.lastOvertakes ?? []).map(o => ({ attackerId: o.attackerId, victimId: o.victimId }));
  const latestDrama = lr?.events.slice().reverse().find(e =>
    e.kind === 'overtake' || e.kind === 'sc_deploy' || e.kind === 'sc_in' || e.kind === 'vsc' || e.kind === 'dnf' || e.kind === 'battle' || e.kind === 'finish',
  );

  const mineId = save.controlledAthleteId;
  const isMine = (id: string) => {
    if (id === mineId) return true;
    if (!save.teamId) return false;
    return allDrivers.find(x => x.d.id === id)?.team.id === save.teamId;
  };

  const liveRows: TowerRow[] = (lr?.board ?? []).map(row => {
    const found = allDrivers.find(x => x.d.id === row.driverId);
    return {
      id: row.driverId,
      pos: row.pos,
      lastName: found?.d.lastName ?? '?',
      code: found?.d.code,
      color: found?.team.color ?? '#888',
      gap: row.gap,
      interval: row.interval,
      lastLap: row.lastLap,
      tyre: row.tyre,
      tyreAge: row.tyreAge,
      status: row.status,
      isMine: isMine(row.driverId),
      posDelta: row.posDelta,
      pitstops: row.pitstops,
    };
  });

  const qualiRows = (live?.quali ?? []).slice().sort((a, b) => a.gridPos - b.gridPos).map(q => {
    const found = allDrivers.find(x => x.d.id === q.driverId);
    return {
      id: q.driverId,
      pos: q.gridPos,
      lastName: found?.d.lastName ?? '?',
      code: found?.d.code,
      color: found?.team.color ?? '#888',
      q1: q.q1,
      q2: q.q2,
      q3: q.q3,
      isMine: isMine(q.driverId),
    };
  });

  const resultRows: TowerRow[] = (live?.race?.finishers ?? []).map(f => {
    const found = allDrivers.find(x => x.d.id === f.driverId);
    return {
      id: f.driverId,
      pos: f.pos,
      lastName: found?.d.lastName ?? '?',
      code: found?.d.code,
      color: found?.team.color ?? '#888',
      status: f.status === 'dnf' ? 'dnf' : 'finished',
      isMine: isMine(f.driverId),
      points: f.points,
      extra: f.gap != null ? `+${f.gap.toFixed(1)}` : undefined,
    };
  });

  const sprintRows: TowerRow[] = (live?.sprint?.finishers ?? []).map(f => {
    const found = allDrivers.find(x => x.d.id === f.driverId);
    return {
      id: f.driverId,
      pos: f.pos,
      lastName: found?.d.lastName ?? '?',
      code: found?.d.code,
      color: found?.team.color ?? '#888',
      status: 'finished',
      isMine: isMine(f.driverId),
      points: f.points,
    };
  });

  const radioLines = (lr?.events ?? live?.commentary.map(t => ({ text: t, kind: 'radio' as const })) ?? []).map(e => {
    const text = 'text' in e ? e.text : String(e);
    const kind = 'kind' in e ? e.kind : '';
    return { text, tone: eventTone(kind, text) };
  });

  const sessionSteps = [
    {
      id: 'fp',
      label: 'Prove',
      detail: 'Setup · giro cronometrato',
      state: !live || live.phase === 'pre' ? 'now' as const : 'done' as const,
    },
    {
      id: 'q',
      label: 'Qualifiche',
      detail: 'Q1 · Q2 · Q3 knockout',
      state: live?.phase === 'practice_done' ? 'now' as const
        : live && live.phase !== 'pre' ? 'done' as const
          : 'next' as const,
    },
    ...(live?.isSprintWeekend || next?.sprint
      ? [{
        id: 's',
        label: 'Sprint',
        detail: 'Gara corta · punti 8→1',
        state: !live || live.phase === 'pre' || live.phase === 'practice_done' ? 'next' as const
          : live.phase === 'quali_done' ? 'now' as const
            : 'done' as const,
      }]
      : []),
    {
      id: 'gp',
      label: 'Gran Premio',
      detail: circuit ? `${circuit.laps} giri · ${circuit.lengthKm} km` : undefined,
      state: live?.phase === 'racing' || live?.phase === 'sprint_done' || (live?.phase === 'quali_done' && !live.isSprintWeekend)
        ? 'now' as const
        : live?.phase === 'race_done' ? 'done' as const
          : 'next' as const,
    },
  ];

  const flagWord = flag === 'sc' ? 'SC' : flag === 'vsc' ? 'VSC' : flag === 'yellow' ? 'GIALLO' : 'VERDE';
  const lapPct = lr && lr.totalLaps > 0 ? Math.min(100, Math.round((lr.currentLap / lr.totalLaps) * 100)) : 0;
  const myBoard = lr?.board.find(r => r.driverId === mineId) ?? lr?.board.find(r => isMine(r.driverId));
  const leader = trackCars.find(c => c.pos === 1);

  const dramaTone =
    latestDrama?.kind === 'sc_deploy' || latestDrama?.kind === 'vsc' ? 'sc' as const
      : latestDrama?.kind === 'overtake' || latestDrama?.kind === 'battle' ? 'overtake' as const
        : latestDrama?.kind === 'dnf' ? 'dnf' as const
          : latestDrama?.kind === 'finish' || latestDrama?.kind === 'sc_in' ? 'ok' as const
            : 'neutral' as const;

  const qualiAnimating = qualiSess === 'q1' || qualiSess === 'q2' || qualiSess === 'q3';
  const qualiField = (live?.quali ?? []).slice().sort((a, b) => {
    const ta = qualiSess === 'q3' ? (a.q3 || 999) : qualiSess === 'q2' ? (a.q2 || a.q1) : a.q1;
    const tb = qualiSess === 'q3' ? (b.q3 || 999) : qualiSess === 'q2' ? (b.q2 || b.q1) : b.q1;
    return ta - tb;
  }).filter(q => {
    if (qualiSess === 'q3') return q.q3 > 0;
    if (qualiSess === 'q2') return q.q2 > 0;
    return true;
  });
  const qualiCars = qualiField.map((q, i) => {
    const found = allDrivers.find(x => x.d.id === q.driverId);
    return {
      id: q.driverId,
      pos: i + 1,
      label: found?.d.lastName ?? '?',
      number: found?.d.number,
      color: found?.team.color ?? '#888',
      status: 'racing' as const,
      isMine: isMine(q.driverId),
      gap: i * 1.05,
      lastLap: q.bestLap || 90,
    };
  });
  const carsForTrack = live?.phase === 'racing' || live?.phase === 'race_done'
    ? trackCars
    : qualiAnimating ? qualiCars : [];

  function bumpAgro() {
    updateActive(s => {
      const id = s.controlledAthleteId ?? s.f1!.teams.find(t => t.id === s.teamId)?.drivers[0]?.id;
      if (!id) return;
      const raw = s.flags[`strategy_${id}`];
      let o: Record<string, number> = {};
      try { o = typeof raw === 'string' ? JSON.parse(raw) : {}; } catch { /* */ }
      o.aggressiveness = Math.min(100, (o.aggressiveness ?? 50) + 15);
      o.risk = Math.min(100, (o.risk ?? 40) + 10);
      s.flags[`strategy_${id}`] = JSON.stringify(o);
      const w = getRaceWeekend(s);
      if (w) { w.commentary.push('Strategia: più aggressività e rischio.'); setRaceWeekend(s, w); }
    });
  }

  if (!live && !next) {
    return <EmptyState title="Nessun GP in calendario" />;
  }

  if (!live && next && circuit) {
    return (
      <div className="f1-desk overflow-hidden flex flex-col flex-1 min-h-0 pb-2 mb-6 mx-1 xl:mx-2 rounded-2xl border border-white/5">
        <div className="relative flex-1 min-h-0 flex flex-col">
          <div className="absolute inset-0 opacity-80">
            <F1Track
              cars={[]}
              currentLap={0}
              totalLaps={circuit.laps}
              circuitName={circuit.name}
              circuitType={circuit.type}
              circuitCountry={circuit.country}
              animating={false}
              chrome="minimal"
              session="quali"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#07080c] via-[#07080c]/75 to-transparent" />
          <div className="relative p-6 sm:p-10 flex flex-col justify-end flex-1 min-h-[620px] xl:min-h-[700px] gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="broadcast-live">WEEKEND</span>
                {next.sprint && <Badge tone="warn">Sprint</Badge>}
                <span className="text-[12px] uppercase tracking-[0.18em] text-white/40 font-black">
                  Round {next.round} · {dateLabel(next.date)}
                </span>
              </div>
              <h2 className="display text-4xl sm:text-6xl font-black text-white leading-[0.84]">{officialGpName(circuit)}</h2>
              <p className="mt-3 text-sm text-white/50">
                {countryName(circuit.country)} · {circuit.laps} giri · {circuit.lengthKm} km · {circuit.type}
              </p>
            </div>
            <div className={`grid gap-3 items-center ${next.sprint ? 'grid-cols-1 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'}`}>
              <div className="rounded-2xl border border-white/10 bg-black/45 px-6 py-4 backdrop-blur-sm text-center flex flex-col items-center justify-center min-w-[180px]">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-accent text-center">Qualifiche</div>
                <div className="mt-1 display text-xl font-black text-white text-center">Q1 · Q2 · Q3</div>
                <div className="text-[13px] text-white/40 text-center">Knockout · pole</div>
              </div>
              {next.sprint && (
                <div className="rounded-2xl border border-white/10 bg-black/45 px-6 py-4 backdrop-blur-sm text-center flex flex-col items-center justify-center min-w-[180px]">
                  <div className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-300 text-center">Sprint</div>
                  <div className="mt-1 display text-xl font-black text-white text-center">Punti 8→1</div>
                  <div className="text-[13px] text-white/40 text-center">Gara corta</div>
                </div>
              )}
              <div className="rounded-2xl border border-white/10 bg-black/45 px-6 py-4 backdrop-blur-sm text-center flex flex-col items-center justify-center min-w-[180px]">
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-white/40 text-center">Gran Premio</div>
                <div className="mt-1 display text-xl font-black text-white text-center">{circuit.laps} giri</div>
                <div className="text-[13px] text-white/40 text-center">{circuit.lengthKm} km · {countryName(circuit.country)}</div>
              </div>
              <div className="flex sm:justify-end"><Button variant="primary" className="px-8 py-3.5 text-base font-black tracking-wide lg:px-10 lg:py-4 lg:text-lg" onClick={() => updateActive(s => { startRaceWeekend(s); })}>Apri weekend</Button></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!live || !circuit) return <EmptyState title="Weekend non disponibile" />;

  const racing = live.phase === 'racing';
  const showTrack = racing || live.phase === 'race_done' || live.phase === 'quali_done' || live.phase === 'sprint_done' || live.phase === 'pre' || live.phase === 'practice_done';

  return (
    <div className="flex flex-col xl:flex-row gap-2 flex-1 min-h-0 overflow-hidden pb-2 mb-6 mx-1 xl:mx-2">
      <div className="f1-desk flex flex-col flex-1 min-h-0 max-h-[88vh] xl:max-h-[82vh] overflow-hidden xl:overflow-hidden">
        <div className="f1-hud">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {((racing && autoPlay) || qualiAnimating) && <span className="broadcast-live">LIVE</span>}
              <Badge tone={flag === 'sc' || flag === 'vsc' ? 'warn' : live.phase === 'race_done' ? 'ok' : 'brand'}>
                {qualiSess === 'q1' ? 'Q1'
                  : qualiSess === 'q2' ? 'Q2'
                    : qualiSess === 'q3' ? 'Q3'
                      : qualiSess === 'pole' ? 'Pole'
                        : live.phase === 'pre' ? 'Prove libere'
                          : live.phase === 'practice_done' ? 'Post-prove'
                          : live.phase === 'quali_done' ? (live.isSprintWeekend ? 'Post-quali · Sprint' : 'Griglia')
                            : live.phase === 'sprint_done' ? 'Sprint chiusa'
                              : racing ? `GP · ${flagWord}`
                                : 'Bandiera a scacchi'}
              </Badge>
              <span className="text-[12px] uppercase tracking-[0.14em] text-white/35 font-bold">
                {weatherLabel(live.weather)}
                {live.myGrid ? ` · Griglia P${live.myGrid}` : ''}
                {live.myFinish ? ` · Arrivo P${live.myFinish}` : ''}
              </span>
            </div>
            <div className="display text-xl sm:text-2xl font-black text-white leading-none truncate">{officialGpName(circuit)}</div>
          </div>
          <div className="text-right shrink-0">
            {qualiAnimating ? (
              <div className="display text-2xl font-black text-white leading-none">
                {qualiSess.toUpperCase()}
              </div>
            ) : lr ? (
              <>
                <div className="display text-2xl sm:text-3xl font-black tabular-nums text-white leading-none">
                  {lr.currentLap}<span className="text-white/30 text-lg">/{lr.totalLaps}</span>
                </div>
                <div className="mt-1 h-1 w-28 rounded-full bg-white/10 overflow-hidden ml-auto">
                  <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${lapPct}%` }} />
                </div>
              </>
            ) : (
              <div className="text-[13px] uppercase tracking-[0.16em] text-white/35 font-black">
                Round {live.round}
              </div>
            )}
          </div>
        </div>

        {latestDrama && racing && (
          <F1LowerThird
            kicker={latestDrama.kind === 'overtake' ? 'SORPASSO' : latestDrama.kind === 'sc_deploy' ? 'SAFETY CAR' : latestDrama.kind === 'vsc' ? 'VSC' : latestDrama.kind === 'dnf' ? 'DNF' : latestDrama.kind === 'finish' ? 'FINE' : 'RADIO'}
            text={latestDrama.text}
            tone={dramaTone}
          />
        )}

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {showTrack && (
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          <F1Track
            cars={carsForTrack}
            currentLap={qualiAnimating ? 2 : (lr?.currentLap ?? 0)}
            totalLaps={lr?.totalLaps ?? circuit.laps}
            circuitName={circuit.name}
            circuitType={circuit.type}
            circuitCountry={circuit.country}
            animating={racing || autoPlay || qualiAnimating}
            flag={flag}
            overtakes={overtakes}
            weather={live.weather}
            chrome="minimal"
            paceSec={qualiAnimating ? 16 : lapSec / autoSpeed}
            session={qualiAnimating ? 'quali' : 'race'}
            focusLeaders={focusLeaders}
            onContact={(a, b) => {
              updateActiveLive(s => {
                const w = getRaceWeekend(s);
                if (!w?.liveRace) return;
                applyLiveContact(w.liveRace, a, b);
                setRaceWeekend(s, w);
              });
            }}
          />
          </div>
        )}


        {(live.phase === 'quali_done' || live.phase === 'sprint_done') && !hasRaceStrategy(save) && (
          <div className="mx-5 mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-black text-red-200">Strategia gara richiesta</div>
              <div className="text-xs text-red-200/70">Scegli piano pit, gomme di partenza e aggressività prima del via.</div>
            </div>
            <Button variant="primary" onClick={() => setShowRaceStratModal(true)}>Configura strategia</Button>
          </div>
        )}



        <div className="shrink-0 mb-4"><F1PitWall>
          {live.phase === 'pre' && (
            <>
              {!live.setupConfirmed ? (
                <>
                  <Button variant="primary" onClick={() => setShowSetupModal(true)}>Conferma setup</Button>
                  <span className="text-xs text-amber-200/70 hidden sm:inline">Obbligatorio prima delle prove</span>
                </>
              ) : (
                <Button variant="primary" onClick={() => updateActive(s => { runPractice(s, new Rng(`${s.id}:fp:${live.round}`)); })}>
                  Simula prove libere
                </Button>
              )}
              {!live.setupConfirmed && (
                <Button variant="ghost" disabled title="Conferma il setup prima">Salta alle quali</Button>
              )}
            </>
          )}
          {live.phase === 'practice_done' && (
            <Button variant="primary" onClick={() => {
              updateActive(s => { runQualifying(s, new Rng(`${s.id}:quali:${live.round}`)); });
              setQualiSess('q1');
              setQualiTick(0);
            }}>
              Guarda qualifiche (Q1→Q3 live)
            </Button>
          )}
          {live.phase === 'quali_done' && live.isSprintWeekend && (
            <>
              <Button variant="primary" onClick={() => updateActive(s => { runSprint(s, new Rng(`${s.id}:sprint:${live.round}`)); })}>
                Guarda Sprint live
              </Button>
              <span className="text-xs text-ink-muted hidden sm:inline">La gara partirà dopo lo Sprint</span>
            </>
          )}
          {((live.phase === 'quali_done' && !live.isSprintWeekend) || live.phase === 'sprint_done') && (
            <>
              {!hasRaceStrategy(save) ? (
                <>
                  <Button variant="primary" onClick={() => setShowRaceStratModal(true)}>Scegli strategia gara</Button>
                  <span className="text-xs text-red-200/70 hidden sm:inline">Obbligatoria prima del via</span>
                </>
              ) : (
                <>
                  <Button variant="subtle" onClick={bumpAgro}>+ Aggressività</Button>
                  <Button variant="primary" onClick={() => {
                    const ok = updateActive(s => { const r = startLiveRace(s, new Rng(`${s.id}:live:${live.round}`)); return r; });
                    void ok;
                    setAutoPlay(true);
                  }}>Via al GP — guarda la diretta</Button>
                  <Button variant="subtle" onClick={() => updateActive(s => {
                    startLiveRace(s, new Rng(`${s.id}:live:${live.round}`));
                  })}>Via manuale</Button>
                </>
              )}
            </>
          )}
          {racing && (
            <div className="flex flex-nowrap items-center justify-center gap-2 overflow-x-auto no-scrollbar w-full">
              <Button
                className="w-[8.5rem] shrink-0"
                variant={autoPlay ? 'primary' : 'subtle'}
                onClick={() => setAutoPlay(a => !a)}
              >
                {autoPlay ? 'Pausa' : 'Autoplay'}
              </Button>
              <div className="flex w-[16.5rem] shrink-0 flex-col items-center gap-1">
                <div className="inline-flex items-center gap-0.5 rounded-xl border border-white/10 bg-black/40 p-0.5">
                  {([0.5, 1, 2, 5, 10] as const).map(sp => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setAutoSpeed(sp)}
                      title={sp === 1 ? `Tempo reale · ${formatLapTime(lapSec)} / giro` : `${sp}× · ${formatLapTime(lapSec / sp)} / giro`}
                      className={clsx(
                        'w-[2.55rem] rounded-lg px-1 py-1 text-[13px] font-bold tabular-nums transition-colors',
                        autoSpeed === sp ? 'bg-accent text-white shadow-sm' : 'text-white/45 hover:text-white hover:bg-white/5',
                      )}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
                <span className="w-full text-center text-[12px] font-bold uppercase tracking-wider text-white/35 tabular-nums">
                  {autoSpeed === 1 ? 'tempo reale' : `${autoSpeed}×`} · {formatLapTime(lapSec / autoSpeed)}
                </span>
              </div>
              <Button className="w-[6.5rem] shrink-0" variant="subtle" onClick={() => updateActiveLive(s => {
                advanceRaceLaps(s, new Rng(`${s.id}:lap:${live.round}:${lr?.currentLap}`), 5);
              })}>+5 giri</Button>
              <Button className="w-[6.5rem] shrink-0" variant="ghost" onClick={() => updateActiveLive(s => {
                advanceRaceLaps(s, new Rng(`${s.id}:lap1:${live.round}:${lr?.currentLap}`), 1);
              })}>+1 giro</Button>
              <Button className="w-[8.25rem] shrink-0" variant="ghost" onClick={() => updateActive(s => { runRace(s, new Rng(`${s.id}:drain:${live.round}`)); })}>Simula resto</Button>
              <Button
                className="w-[6.75rem] shrink-0"
                variant={focusLeaders ? 'primary' : 'subtle'}
                onClick={() => setFocusLeaders(z => !z)}
              >
                {focusLeaders ? 'Campo' : 'Zoom'}
              </Button>
            </div>
          )}
          {live.phase === 'race_done' && (
            <Button variant="primary" onClick={() => updateActive(s => clearRaceWeekend(s))}>Chiudi weekend</Button>
          )}
        </F1PitWall></div>

        <SetupConfirmModal open={showSetupModal} onClose={() => setShowSetupModal(false)} live={live} circuit={circuit} weather={live.practiceWeather ?? live.weather} updateActive={updateActive} />
        <RaceStrategyModal open={showRaceStratModal} onClose={() => setShowRaceStratModal(false)} save={save} updateActive={updateActive} />
        </div>
      </div>

      <div className="xl:w-[24rem] xl:shrink-0 flex flex-col gap-2 xl:overflow-hidden xl:overflow-x-hidden min-h-0 xl:pr-1 xl:ml-1">
        {live.phase === 'pre' && !live.setupConfirmed && (
          <div className="shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3">
            <div className="text-sm"><div className="font-black text-amber-200">Setup richiesto</div><div className="text-xs text-amber-200/70">Conferma carico e bilanciamento prima delle prove libere. Avvicinati all'ideale per non perdere decimi.</div></div><button onClick={() => setShowSetupModal(true)} className="btn btn-primary select-none shrink-0">Scegli setup</button>
          </div>
        )}
        {(live.phase === 'pre' || live.phase === 'practice_done') && (
          <div className="flex-1 min-h-0 p-3 xl:p-4 flex flex-col gap-3 overflow-hidden bg-black/20 rounded-2xl border border-white/5">
            <ol className="space-y-2 w-full flex-1 flex flex-col justify-between">
              <li className="flex items-center gap-3 flex-1"><span className="h-2.5 w-2.5 rounded-full shrink-0 bg-accent shadow-[0_0_12px_rgb(var(--acc))]"></span><div className="min-w-0 flex-1 w-full"><div className="text-sm font-black uppercase tracking-wide text-white w-full">Prove</div><div className="text-[13px] text-white/35 w-full">Setup · giro cronometrato</div></div><span className="text-[10px] font-black tracking-[0.16em] text-accent">ORA</span></li>
              <li className="flex items-center gap-3 flex-1"><span className="h-2.5 w-2.5 rounded-full shrink-0 bg-white/15"></span><div className="min-w-0 flex-1 w-full"><div className="text-sm font-black uppercase tracking-wide text-white/60 w-full">Qualifiche</div><div className="text-[13px] text-white/35 w-full">Q1 · Q2 · Q3 knockout</div></div></li>
              <li className="flex items-center gap-3 flex-1"><span className="h-2.5 w-2.5 rounded-full shrink-0 bg-white/15"></span><div className="min-w-0 flex-1 w-full"><div className="text-sm font-black uppercase tracking-wide text-white/60 w-full">Gran Premio</div><div className="text-[13px] text-white/35 w-full">{circuit.laps} giri · {circuit.lengthKm} km</div></div></li>
            </ol>
            <div className="text-sm text-white/55 space-y-3"><p>Carico e bilanciamento restano fino alle quali. Un errore sul tracciato costa decimi.</p><div><div className="text-[12px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Carico aerodinamico</div><div className="flex gap-1.5"><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: 'low', balance: live.setup?.balance ?? 'neutral' }))} className={clsx('btn flex-1', live.setup?.downforce==='low' ? 'btn-primary':'btn-subtle')}>Basso</button><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: 'medium', balance: live.setup?.balance ?? 'neutral' }))} className={clsx('btn flex-1', (live.setup?.downforce ?? 'medium')==='medium' ? 'btn-primary':'btn-subtle')}>Medio</button><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: 'high', balance: live.setup?.balance ?? 'neutral' }))} className={clsx('btn flex-1', live.setup?.downforce==='high' ? 'btn-primary':'btn-subtle')}>Alto</button></div></div><div><div className="text-[12px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Bilanciamento</div><div className="flex gap-1.5"><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: live.setup?.downforce ?? 'medium', balance: 'oversteer' }))} className={clsx('btn flex-1', live.setup?.balance==='oversteer' ? 'btn-primary':'btn-subtle')}>Sovrasterzo</button><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: live.setup?.downforce ?? 'medium', balance: 'neutral' }))} className={clsx('btn flex-1', (live.setup?.balance ?? 'neutral')==='neutral' ? 'btn-primary':'btn-subtle')}>Neutro</button><button type="button" onClick={() => updateActive(s => setWeekendSetup(s, { downforce: live.setup?.downforce ?? 'medium', balance: 'understeer' }))} className={clsx('btn flex-1', live.setup?.balance==='understeer' ? 'btn-primary':'btn-subtle')}>Sottosterzo</button></div></div><div className="text-xs">Delta vs pacchetto ideale: <span className={(() => { const d=setupDeltaSeconds(live.setup ?? {downforce:'medium', balance:'neutral'}, circuit, live.practiceWeather ?? live.weather); return d <= 0.02 ? 'text-emerald-300' : d >= 0.2 ? 'text-rose-300' : 'text-amber-200';})()}>{(() => { const d=setupDeltaSeconds(live.setup ?? {downforce:'medium', balance:'neutral'}, circuit, live.practiceWeather ?? live.weather); return `${d >= 0 ? '+' : ''}${d.toFixed(2)}s`;})()}</span>{live.recommendedSetup && (<span className="text-white/35"> · consiglio {downforceLabel(live.recommendedSetup.downforce)} / {balanceLabel(live.recommendedSetup.balance)}</span>)}</div><button type="button" onClick={() => { if (live.phase === 'pre') { if (!live.setupConfirmed) setShowSetupModal(true); else updateActive(s => { runPractice(s, new Rng(`${s.id}:fp:${live.round}`)); }); } else if (live.phase === 'practice_done') { updateActive(s => { runQualifying(s, new Rng(`${s.id}:quali:${live.round}`)); }); setQualiSess('q1'); setQualiTick(0); } }} className="btn btn-primary w-full mt-1">inizia evento</button></div>
          </div>
        )}
        {racing && lr && (
          <>
            <F1TimingTower
              title="Classifica"
              rows={liveRows}
              flashIds={overtakes.flatMap(o => [o.attackerId, o.victimId])}
            />
            <div className="f1-tower p-3 grid grid-cols-2 gap-2">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">Leader</div>
                <div className="display text-lg font-black text-white">{leader?.label ?? '—'}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">Tu</div>
                <div className="display text-lg font-black text-accent">
                  {myBoard ? `P${myBoard.pos}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">SC</div>
                <div className="font-black tabular-nums text-white">{lr.scDeployments ?? 0}</div>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">Sorpassi</div>
                <div className="font-black tabular-nums text-white">{lr.events.filter(e => e.kind === 'overtake').length}</div>
              </div>
              {myBoard?.tyre && (
                <div className="col-span-2 flex items-center gap-2">
                  <TyrePip compound={myBoard.tyre} age={myBoard.tyreAge} size="md" />
                  <span className="text-[14px] text-white/55">
                    {myBoard.tyre} · {myBoard.tyreAge} giri · ultimo {formatLapTime(myBoard.lastLap)}
                  </span>
                </div>
              )}
            </div>
          </>
        )}

        {live.quali.length > 0 && live.phase !== 'racing' && live.phase !== 'race_done' && (
          <F1QualiSheet
            rows={qualiRows.map((row, i) => {
              if (qualiSess === 'off' || qualiSess === 'pole') return row;
              const shown = i < qualiTick;
              if (!shown) return { ...row, q1: 0, q2: 0, q3: 0 };
              if (qualiSess === 'q1') return { ...row, q2: 0, q3: 0 };
              if (qualiSess === 'q2') return { ...row, q3: 0 };
              return row;
            })}
            poleId={live.quali.find(q => q.gridPos === 1)?.driverId}
          />
        )}

        {live.sprint && (live.phase === 'sprint_done' || live.phase === 'race_done') && (
          <F1TimingTower title="Sprint" mode="result" rows={sprintRows.slice(0, 8)} />
        )}

        {live.phase === 'race_done' && live.race && (
          <F1TimingTower title="Arrivo" mode="result" rows={resultRows.slice(0, 10)} />
        )}
        {radioLines.length > 0 && (racing || live.phase === 'race_done') && (
          <div className="shrink-0"><F1RadioTicker lines={radioLines} /></div>
        )}


      </div>
    </div>
  );
}

function SetupConfirmModal({ open, onClose, live, circuit, weather, updateActive }: {
  open: boolean; onClose: () => void;
  live: NonNullable<ReturnType<typeof getRaceWeekend>>;
  circuit: import('@/types').F1Circuit;
  weather: import('@/types').Weather;
  updateActive: (m: (s: Save) => void) => void;
}) {
  const [draft, setDraft] = useState<F1CarSetup>(live.setup ?? { downforce: 'medium', balance: 'neutral' });
  useEffect(() => { if (open) setDraft(live.setup ?? { downforce: 'medium', balance: 'neutral' }); }, [open, live.setup]);
  const delta = setupDeltaSeconds(draft, circuit, weather);
  const rec = live.recommendedSetup ?? idealSetup(circuit);
  return (
    <Modal open={open} onClose={onClose} title="Conferma setup — Prove libere" size="xl"
      footer={<><Button variant="ghost" onClick={onClose}>Annulla</Button><Button variant="primary" onClick={() => { updateActive(s => { setWeekendSetup(s, draft); confirmWeekendSetup(s); }); onClose(); }}>Conferma e vai alle prove</Button></>}>
      <div className="space-y-5">
        <div className="rounded-2xl border border-white/5 bg-gradient-to-br from-accent/10 via-white/[0.02] to-transparent p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-black uppercase tracking-[0.16em] text-accent">Pacchetto ideale</div>
            <div className="display text-lg font-black text-white leading-tight">{downforceLabel(rec.downforce)} / {balanceLabel(rec.balance)}</div>
            <div className="text-xs text-white/50">{circuit.name} · {circuit.type} · {weatherLabel(weather)}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[11px] font-black uppercase tracking-wider text-white/40">Delta</div>
            <div className={`display text-2xl font-black tabular-nums leading-none ${delta <= 0.02 ? 'text-emerald-400' : delta >= 0.2 ? 'text-red-400' : 'text-amber-400'}`}>{delta >= 0 ? '+' : ''}{delta.toFixed(2)}s</div>
            <div className={`text-[11px] font-bold ${delta <= 0.02 ? 'text-emerald-400/70' : delta >= 0.2 ? 'text-red-400/70' : 'text-amber-400/70'}`}>{delta <= 0.02 ? 'Perfetto' : delta >= 0.2 ? 'Da rivedere' : 'Buono'}</div>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">Scegli carico e bilanciamento prima di scendere in pista. Il setup resta bloccato fino alle qualifiche — un errore costa decimi per tutto il weekend.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4">
            <div className="label mb-2 flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--acc))]"></span>Carico aerodinamico</div>
            <div className="flex flex-wrap gap-1.5">{(['low','medium','high'] as F1Downforce[]).map(d => (<button key={d} type="button" className={clsx('btn', draft.downforce===d?'btn-primary':'btn-subtle')} onClick={()=>setDraft({...draft, downforce:d})}>{downforceLabel(d)}</button>))}</div>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/[0.03] p-4">
            <div className="label mb-2">Bilanciamento</div>
            <div className="flex flex-wrap gap-1.5">{(['oversteer','neutral','understeer'] as F1Balance[]).map(b => (<button key={b} type="button" className={clsx('btn', draft.balance===b?'btn-primary':'btn-subtle')} onClick={()=>setDraft({...draft, balance:b})}>{balanceLabel(b)}</button>))}</div>
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.04] p-3 flex items-center gap-3 text-xs">
          <span className="h-8 w-8 rounded-lg bg-white/10 border border-white/10 grid place-items-center text-sm">🌦️</span>
          <div><div className="font-bold text-white">Meteo previsto: {weatherLabel(weather)}</div><div className="text-ink-muted leading-tight">Alta deportanza aiuta sul bagnato, bassa premia i rettilinei. Scegli con cura.</div></div>
        </div>
      </div>
    </Modal>
  );
}

function RaceStrategyModal({ open, onClose, save, updateActive }: { open: boolean; onClose: () => void; save: Save; updateActive: (m: (s: Save) => void) => void; }) {
  if (!save.f1) return null;
  const team = save.f1.teams.find(t => t.id === save.teamId) ?? save.f1.teams.find(t => t.drivers.some(d=>d.id===save.controlledAthleteId));
  const drivers = team?.drivers ?? save.f1.teams.flatMap(t=>t.drivers).filter(d=>d.id===save.controlledAthleteId);
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? '');
  useEffect(()=>{ if (drivers[0]?.id) setDriverId(drivers[0].id); }, [open]);
  const raw = save.flags[`strategy_${driverId}`] ?? save.flags.strategy;
  let strat: import('@/types').F1RaceStrategy = { plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40 };
  if (typeof raw==='string') try{ strat={...strat, ...JSON.parse(raw)}; }catch{}
  const patch = (p: Partial<import('@/types').F1RaceStrategy>)=> updateActive(s=>{ const prevRaw=s.flags[`strategy_${driverId}`] ?? s.flags.strategy; let prev: import('@/types').F1RaceStrategy={ plan:'one_stop', startingTyre:'medium', pitWindow:[10,30], aggressiveness:50, fuelMode:50, ersMode:50, risk:40 }; if(typeof prevRaw==='string') try{ prev={...prev, ...JSON.parse(prevRaw)};}catch{} const next={...prev, ...p}; s.flags[`strategy_${driverId}`]=JSON.stringify(next); s.flags.strategy=JSON.stringify(next); });
  return (
    <Modal open={open} onClose={onClose} title="Strategia gara — obbligatoria prima del via" size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Chiudi</Button><Button variant="primary" onClick={onClose}>Conferma strategia</Button></>}>
      <div className="space-y-4">
        <p className="text-sm text-ink-muted">Definisci piano pit, gomme di partenza e stili di guida. La scelta è bloccante: senza conferma non puoi dare il via al GP.</p>
        {drivers.length>1 && (<label className="block"><span className="label">Pilota</span><select className="input" value={driverId} onChange={e=>setDriverId(e.target.value)}>{drivers.map(d=><option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}</select></label>)}
        <label className="block"><span className="label">Piano pit</span><select className="input" value={strat.plan} onChange={e=>patch({plan:e.target.value as import('@/types').PitStrategyPlan})}><option value="one_stop">Una sosta</option><option value="two_stop">Due soste</option><option value="three_stop">Tre soste</option><option value="aggressive">Aggressiva</option><option value="conservative">Conservativa</option></select></label>
        <div><span className="label">Gomma di partenza</span><div className="grid grid-cols-5 gap-1.5 mt-1">{([['soft','Soft','#ef4444'],['medium','Med','#facc15'],['hard','Hard','#e5e7eb'],['inter','Int','#22c55e'],['wet','Wet','#3b82f6']] as const).map(([id,lab,col])=>(<button key={id} type="button" onClick={()=>patch({startingTyre:id})} className={clsx('rounded-xl border px-1.5 py-2 text-center', strat.startingTyre===id?'border-white/40 bg-white/10':'border-white/10 bg-black/30')}><span className="mx-auto mb-1 block h-3 w-3 rounded-full border border-black/40" style={{background:col}}/><span className="text-[11px] font-bold">{lab}</span></button>))}</div></div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="label">Aggressività {strat.aggressiveness}</span><input type="range" min={0} max={100} value={strat.aggressiveness} onChange={e=>patch({aggressiveness:Number(e.target.value)})} className="w-full"/></label>
          <label className="block"><span className="label">Rischio {strat.risk}</span><input type="range" min={0} max={100} value={strat.risk} onChange={e=>patch({risk:Number(e.target.value)})} className="w-full"/></label>
          <label className="block"><span className="label">Fuel {strat.fuelMode}</span><input type="range" min={0} max={100} value={strat.fuelMode} onChange={e=>patch({fuelMode:Number(e.target.value)})} className="w-full"/></label>
          <label className="block"><span className="label">ERS {strat.ersMode}</span><input type="range" min={0} max={100} value={strat.ersMode} onChange={e=>patch({ersMode:Number(e.target.value)})} className="w-full"/></label>
        </div>
      </div>
    </Modal>
  );
}

function SetupDesk({
  setup, recommended, circuit, weather, onChange,
}: {
  setup: F1CarSetup;
  recommended?: F1CarSetup;
  circuit: { type: string; overtaking: number; tyreStress: number; lengthKm: number; name: string };
  weather: string;
  onChange: (s: F1CarSetup) => void;
}) {
  const delta = setupDeltaSeconds(setup, circuit as import('@/types').F1Circuit, weather as import('@/types').Weather);
  const dfs: F1Downforce[] = ['low', 'medium', 'high'];
  const bals: F1Balance[] = ['oversteer', 'neutral', 'understeer'];
  return (
    <div className="text-sm text-white/55 space-y-3">
      <p>Carico e bilanciamento restano fino alle quali. Un errore sul tracciato costa decimi.</p>
      <div>
        <div className="text-[12px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Carico aerodinamico</div>
        <div className="flex flex-wrap gap-1.5">
          {dfs.map(d => (
            <button key={d} type="button" className={clsx('btn', setup.downforce === d ? 'btn-primary' : 'btn-subtle')}
              onClick={() => onChange({ ...setup, downforce: d })}>{downforceLabel(d)}</button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[12px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Bilanciamento</div>
        <div className="flex flex-wrap gap-1.5">
          {bals.map(b => (
            <button key={b} type="button" className={clsx('btn', setup.balance === b ? 'btn-primary' : 'btn-subtle')}
              onClick={() => onChange({ ...setup, balance: b })}>{balanceLabel(b)}</button>
          ))}
        </div>
      </div>
      <div className="text-xs">
        Delta vs pacchetto ideale: <span className={delta <= 0.02 ? 'text-emerald-300' : delta >= 0.2 ? 'text-rose-300' : 'text-amber-200'}>
          {delta >= 0 ? '+' : ''}{delta.toFixed(2)}s
        </span>
        {recommended && (
          <span className="text-white/35"> · consiglio {downforceLabel(recommended.downforce)} / {balanceLabel(recommended.balance)}</span>
        )}
      </div>
    </div>
  );
}
