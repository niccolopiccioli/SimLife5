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
  startLiveRace, advanceRaceLaps, setRaceWeekend, runPractice, setWeekendSetup,
} from '@/engine/f1/raceWeekend';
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
      <div className="f1-desk overflow-hidden">
        <div className="relative min-h-[420px]">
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
          <div className="relative p-6 sm:p-9 flex flex-col justify-end min-h-[420px] gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="broadcast-live">WEEKEND</span>
                {next.sprint && <Badge tone="warn">Sprint</Badge>}
                <span className="text-[10px] uppercase tracking-[0.18em] text-white/40 font-black">
                  Round {next.round} · {dateLabel(next.date)}
                </span>
              </div>
              <h2 className="display text-4xl sm:text-6xl font-black text-white leading-[0.84]">{officialGpName(circuit)}</h2>
              <p className="mt-3 text-sm text-white/50">
                {countryName(circuit.country)} · {circuit.laps} giri · {circuit.lengthKm} km · {circuit.type}
              </p>
            </div>
            <div className={`grid gap-3 ${next.sprint ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 backdrop-blur-sm">
                <div className="text-[9px] font-black uppercase tracking-[0.18em] text-accent">Qualifiche</div>
                <div className="mt-1 display text-xl font-black text-white">Q1 · Q2 · Q3</div>
                <div className="text-[11px] text-white/40">Knockout · pole</div>
              </div>
              {next.sprint && (
                <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 backdrop-blur-sm">
                  <div className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-300">Sprint</div>
                  <div className="mt-1 display text-xl font-black text-white">Punti 8→1</div>
                  <div className="text-[11px] text-white/40">Gara corta</div>
                </div>
              )}
              <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 backdrop-blur-sm">
                <div className="text-[9px] font-black uppercase tracking-[0.18em] text-white/40">Gran Premio</div>
                <div className="mt-1 display text-xl font-black text-white">{circuit.laps} giri</div>
                <div className="text-[11px] text-white/40">{circuit.lengthKm} km · {countryName(circuit.country)}</div>
              </div>
            </div>
            <div>
              <Button variant="primary" onClick={() => updateActive(s => { startRaceWeekend(s); })}>Apri weekend</Button>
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
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_18.5rem] gap-4">
      <div className="f1-desk">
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
              <span className="text-[10px] uppercase tracking-[0.14em] text-white/35 font-bold">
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
              <div className="text-[11px] uppercase tracking-[0.16em] text-white/35 font-black">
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

        {showTrack && (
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
        )}

        {(live.phase === 'pre' || live.phase === 'practice_done') && (
          <div className="p-5 sm:p-6 grid gap-5 sm:grid-cols-2">
            <F1SessionProgram steps={sessionSteps} />
            <SetupDesk
              setup={live.setup ?? { downforce: 'medium', balance: 'neutral' }}
              recommended={live.recommendedSetup ?? (circuit ? idealSetup(circuit) : undefined)}
              circuit={circuit}
              weather={live.practiceWeather ?? live.weather}
              onChange={setup => updateActive(s => { setWeekendSetup(s, setup); })}
            />
          </div>
        )}

        {(live.phase === 'quali_done' || live.phase === 'sprint_done') && qualiSess === 'off' && (
          <F1StartLights armed />
        )}

        <F1PitWall>
          {live.phase === 'pre' && (
            <>
              <Button variant="primary" onClick={() => updateActive(s => { runPractice(s, new Rng(`${s.id}:fp:${live.round}`)); })}>
                Simula prove
              </Button>
              <Button variant="ghost" onClick={() => {
                updateActive(s => { runQualifying(s, new Rng(`${s.id}:quali:${live.round}`)); });
                setQualiSess('q1');
                setQualiTick(0);
              }}>
                Salta alle quali
              </Button>
            </>
          )}
          {live.phase === 'practice_done' && (
            <Button variant="primary" onClick={() => {
              updateActive(s => { runQualifying(s, new Rng(`${s.id}:quali:${live.round}`)); });
              setQualiSess('q1');
              setQualiTick(0);
            }}>
              Simula qualifiche
            </Button>
          )}
          {live.phase === 'quali_done' && live.isSprintWeekend && (
            <>
              <Button variant="primary" onClick={() => updateActive(s => { runSprint(s, new Rng(`${s.id}:sprint:${live.round}`)); })}>
                Simula Sprint
              </Button>
              <Button variant="ghost" onClick={() => updateActive(s => { runRace(s, new Rng(`${s.id}:race:${live.round}`)); })}>Sprint + GP</Button>
            </>
          )}
          {((live.phase === 'quali_done' && !live.isSprintWeekend) || live.phase === 'sprint_done') && (
            <>
              <Button variant="subtle" onClick={bumpAgro}>Strategia aggressiva</Button>
              <Button variant="primary" onClick={() => {
                updateActive(s => { startLiveRace(s, new Rng(`${s.id}:live:${live.round}`)); });
                setAutoPlay(true);
              }}>Via al GP</Button>
              <Button variant="subtle" onClick={() => updateActive(s => {
                startLiveRace(s, new Rng(`${s.id}:live:${live.round}`));
              })}>Manuale</Button>
              <Button variant="ghost" onClick={() => updateActive(s => { runRace(s, new Rng(`${s.id}:race:${live.round}`)); })}>Simula tutto</Button>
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
                        'w-[2.55rem] rounded-lg px-1 py-1 text-[11px] font-bold tabular-nums transition-colors',
                        autoSpeed === sp ? 'bg-accent text-white shadow-sm' : 'text-white/45 hover:text-white hover:bg-white/5',
                      )}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
                <span className="w-full text-center text-[10px] font-bold uppercase tracking-wider text-white/35 tabular-nums">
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
        </F1PitWall>

        {radioLines.length > 0 && (racing || live.phase === 'race_done') && (
          <F1RadioTicker lines={radioLines} />
        )}
      </div>

      <div className="space-y-3">
        {racing && lr && (
          <>
            <F1TimingTower
              title="Classifica"
              rows={liveRows}
              flashIds={overtakes.flatMap(o => [o.attackerId, o.victimId])}
            />
            <div className="f1-tower p-3 grid grid-cols-2 gap-2">
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">Leader</div>
                <div className="display text-lg font-black text-white">{leader?.label ?? '—'}</div>
              </div>
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">Tu</div>
                <div className="display text-lg font-black text-accent">
                  {myBoard ? `P${myBoard.pos}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">SC</div>
                <div className="font-black tabular-nums text-white">{lr.scDeployments ?? 0}</div>
              </div>
              <div>
                <div className="text-[9px] font-black uppercase tracking-[0.16em] text-white/30">Sorpassi</div>
                <div className="font-black tabular-nums text-white">{lr.events.filter(e => e.kind === 'overtake').length}</div>
              </div>
              {myBoard?.tyre && (
                <div className="col-span-2 flex items-center gap-2">
                  <TyrePip compound={myBoard.tyre} age={myBoard.tyreAge} size="md" />
                  <span className="text-[12px] text-white/55">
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
          <F1TimingTower title="Arrivo" mode="result" rows={resultRows.slice(0, 12)} />
        )}

        {!lr && (live.phase === 'pre' || live.phase === 'practice_done') && (
          <div className="f1-tower p-4 text-sm text-white/45 space-y-2">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30">Pit wall</div>
            {live.practice && live.practice.length > 0 ? (
              <ol className="space-y-1">
                {live.practice.slice(0, 10).map((row, i) => {
                  const d = allDrivers.find(x => x.d.id === row.driverId);
                  return (
                    <li key={row.driverId} className={clsx('flex items-center justify-between gap-2', isMine(row.driverId) && 'text-accent')}>
                      <span className="w-5 text-white/30">{i + 1}</span>
                      <span className="flex-1 truncate">{d?.d.lastName ?? '?'}</span>
                      <span className="font-mono tabular-nums">{row.bestLap.toFixed(3)}</span>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p>Scegli il setup e lancia le prove. Il pacchetto sbagliato costa decimi in quali e in gara.</p>
            )}
          </div>
        )}
      </div>
    </div>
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
        <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Carico aerodinamico</div>
        <div className="flex flex-wrap gap-1.5">
          {dfs.map(d => (
            <button key={d} type="button" className={clsx('btn', setup.downforce === d ? 'btn-primary' : 'btn-subtle')}
              onClick={() => onChange({ ...setup, downforce: d })}>{downforceLabel(d)}</button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[10px] font-black uppercase tracking-[0.16em] text-white/30 mb-1.5">Bilanciamento</div>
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
