import { useEffect, useState, type ReactNode } from 'react';
import { clsx } from 'clsx';
import type { Save, FootClub, F1Team, F1CarSpec, F1RaceStrategy, TennisPlayer, DifficultyPreset, PitStrategyPlan, TyreCompound } from '@/types';
import { Card, Stat, ProgressBar, SectionTitle, EmptyState } from '@/components/ui/Card';
import { Avatar, Badge } from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { Tabs, Modal } from '@/components/ui/Tabs';
import { SparkLine, SimpleBar } from '@/components/ui/Charts';
import { dateLabel, weekday } from '@/lib/util/date';
import { formatMoney, formatMln, countryName } from '@/lib/util/format';
import { clamp } from '@/lib/util/math';
import { uid } from '@/lib/util/id';
import { defaultPreset } from '@/config/presets';
import { nextFixtureDate, currentStandings, ensureNationalCups } from '@/engine/football/calendar';
import { getCupRuns, statusLabel } from '@/engine/football/cupTrack';
import { formatCupScore } from '@/engine/football/cup';
import { championshipDriverStandings, championshipConstructorStandings, nextRaceDate } from '@/engine/f1/calendar';
import { officialGpName } from '@/engine/f1/gpNames';
import { nextTournamentDate, currentOrNextTournament, tournamentsOnDate, isMandatoryEntry, totalPointsToDefend, projectedRank } from '@/engine/tennis/tournament';
import { previewTravel } from '@/engine/tennis/travel';
import { bestSurface } from '@/engine/tennis/surfaceForm';
import { getTourRun, runRoundLabel } from '@/engine/tennis/draw';
import { categoryLabel, pointsForRound } from '@/data/demo/tennis';
import { describeEntry, entryLabel } from '@/engine/tennis/qualifying';
import { conditionsForKind, getStoredConditions } from '@/engine/tennis/conditions';
import { useGameStore } from '@/store/useGameStore';
// updateActiveLive used by race autoplay for low-lag ticks
import { getRivalries, ensureRivalries } from '@/engine/common/rivalries';
import { getAchievements } from '@/engine/common/achievements';
import { listRecords } from '@/engine/common/records';
import { signSponsorDeal } from '@/engine/common/economy';
import { enqueueUpgrade, UPGRADE_CATALOG } from '@/engine/f1/rnd';
import { exportSaveToFile } from '@/lib/storage/save';
import { ageFromBirth, careerPhase } from '@/engine/common/development';
import { Rng } from '@/lib/util/rng';
import { resolveDecision } from '@/engine/common/contracts';
import { marketPlayers, placeBid, acceptCounter, rejectOffer, getOffers, listPlayerForSale } from '@/engine/football/transfers';
import {
  getSeniorLoans, loanOut, loanIn, loanableTargets, recallLoan as recallSeniorLoan, loanOf, canLoanOut,
} from '@/engine/football/loans';
import { getPendingPress, answerPress, queuePressConference } from '@/engine/common/press';
import { recentFootballReports, f1RaceReport } from '@/engine/common/matchReport';
import { getSeasonAwards } from '@/engine/common/awards';
import { getTennisStaff, generateStaffCandidates, hireTennisStaff, fireTennisStaff, roleLabel } from '@/engine/common/tennisStaff';
import {
  getLiveMatch, startLiveMatch, playFirstHalf, playSecondHalf, playFullLive,
  playMatchStep, resumeSecondHalf,
  clearLiveMatch, applyHalfTimeTactics, applyHalfTimeSub, findNextUserMatch,
} from '@/engine/football/liveMatch';
import { clubMedicalReport, rushRecovery, restPlayer } from '@/engine/football/medical';
import { getScoutCredits, scoutPlayer, fogPlayer, buyScoutPack, isScouted } from '@/engine/football/scouting';
import { listObjectiveProgress } from '@/engine/common/objectives';
import {
  getTennisLive, startTennisLive, playNextSet, playNextGame, playFullTennisLive, clearTennisLive,
  applyTennisCoach,
} from '@/engine/tennis/liveMatch';
import { COACH_PLANS, planLabel } from '@/engine/tennis/coaching';
import { FootballPitch, BroadcastKickoff, type PitchMarker } from '@/components/live/FootballPitch';
import { TennisCourt } from '@/components/live/TennisCourt';
import { F1RaceWeekend } from '@/pages/Career/F1RaceWeekend';
import { F1TracksGallery } from '@/pages/Career/F1Tracks';
import { LiveStatsPanel, LiveEventFeed } from '@/components/live/LiveStatsPanel';
import { useLiveAutoplay } from '@/components/live/useLiveAutoplay';
import { getJobOffers, acceptJobOffer, refreshJobMarket } from '@/engine/common/jobs';
import { downloadShareCard, shareCardText } from '@/lib/career/share';
import {
  formationSlots, autoPickBestXI, setFormation, assignSlot, lineupChemistry,
} from '@/engine/football/lineup';
import { buildPrematchReport, atmosphereLabel } from '@/engine/football/prematch';
import { getWeeklyBrief, generateWeeklyBrief } from '@/engine/common/weeklyBrief';
import {
  getStaffCandidates, refreshStaffCandidates, hireFootStaff, fireFootStaff,
  hireF1Staff, fireF1Staff, footRoleLabel, f1RoleLabel,
} from '@/engine/common/clubStaff';
import {
  promoteYouth, loanYouth, recallLoan, getYouthLoans, academyGrade,
} from '@/engine/football/youth';
import { computePowerRankings } from '@/engine/football/powerRankings';
import { getTransferWindow } from '@/engine/football/transferWindow';
import { clauseSummary } from '@/engine/football/agents';
import { getFanState, fanMoodLabel } from '@/engine/common/fans';
import { getSeasonReview, getSeasonArchive, generateSeasonReview } from '@/engine/common/seasonReview';
import { getHighlights, kindIcon } from '@/engine/common/highlights';
import {
  getClubInfra, upgradeFacility, facilityLabel,
} from '@/engine/football/clubFacilities';
import {
  deliverTeamTalk, getLastTeamTalk, talkToneLabel, type TalkTone,
} from '@/engine/football/teamTalk';
import {
  getPlayerCareer, setGrowthFocus, requestTransfer, cancelTransferRequest,
  controlledPlayer, focusLabel as growthFocusLabel, type GrowthFocus,
} from '@/engine/football/playerCareer';
import { activeArcs, tickStoryArcs } from '@/engine/common/storyArc';
import { computeRaceStandings, userRaceStatus, raceCutLine } from '@/engine/tennis/race';
import {
  ensureAcademy, getAcademy, promoteAcademyDriver,
} from '@/engine/f1/academy';
import {
  ensureDriverPu, fitPart, managedDrivers, puLabel, type PuPart,
} from '@/engine/f1/powerUnit';
import {
  getTeamOrder, orderLabel, setTeamOrder, type TeamOrderPolicy,
} from '@/engine/f1/teamOrders';
import {
  getTrainingPlan, setTrainingPlan, footLabel, f1Label, tennisLabel,
  type FootFocus, type F1Focus, type TennisFocus,
} from '@/engine/common/training';
import { getSetPiecePlan, setSetPiecePlan, routineLabel, type SetPieceRoutine } from '@/engine/football/setPieces';
import {
  dressingRoomReport, leadershipScore, setArmband,
} from '@/engine/football/leadership';
import {
  getFamiliarity, noteTacticsChange, familiarityHint, familiarityMatchMultiplier,
} from '@/engine/football/familiarity';
import {
  clubOnDuty, capsOf, kindLabel, userIntlReport, isOnIntlDuty,
} from '@/engine/football/internationals';
import type { FootPlayer, FootStaffMember, F1StaffMember } from '@/types';

export function renderSection(
  tab: string,
  save: Save,
  updateActive: (m: (s: Save) => void) => void,
  setTab: (id: string) => void,
): ReactNode {
  switch (tab) {
    case 'dashboard': return <Dashboard save={save} updateActive={updateActive} setTab={setTab} />;
    case 'briefing': return <BriefingSection save={save} updateActive={updateActive} setTab={setTab} />;
    case 'prematch': return <PrematchSection save={save} setTab={setTab} />;
    case 'power': return <PowerRankSection save={save} />;
    case 'fans': return <FansSection save={save} />;
    case 'seasonreview': return <SeasonReviewSection save={save} updateActive={updateActive} />;
    case 'highlights': return <HighlightsSection save={save} />;
    case 'clubfacilities': return <ClubFacilitiesSection save={save} updateActive={updateActive} />;
    case 'teamtalk': return <TeamTalkSection save={save} updateActive={updateActive} setTab={setTab} />;
    case 'mycareer': return <MyCareerSection save={save} updateActive={updateActive} />;
    case 'national': return <NationalTeamSection save={save} />;
    case 'story': return <StoryArcSection save={save} updateActive={updateActive} />;
    case 'race': return <TennisRaceSection save={save} />;
    case 'academy': return <F1AcademySection save={save} updateActive={updateActive} />;
    case 'squad': return <SquadSection save={save} />;
    case 'tactics': return <TacticsSection save={save} updateActive={updateActive} />;
    case 'training': return <TrainingSection save={save} updateActive={updateActive} />;
    case 'transfers': return <TransfersSection save={save} updateActive={updateActive} />;
    case 'scouting': return <ScoutingSection save={save} updateActive={updateActive} />;
    case 'youth': return <YouthSection save={save} updateActive={updateActive} />;
    case 'staff': return <StaffSection save={save} updateActive={updateActive} />;
    case 'matchday': return <MatchDaySection save={save} updateActive={updateActive} />;
    case 'raceday': return <F1RaceWeekend save={save} updateActive={updateActive} />;
    case 'medical': return <MedicalSection save={save} updateActive={updateActive} />;
    case 'objectives': return <ObjectivesSection save={save} />;
    case 'jobs': return <JobsSection save={save} updateActive={updateActive} />;
    case 'standings': return <StandingsSection save={save} />;
    case 'fixtures': return <FixturesSection save={save} />;
    case 'cups': return <CupsSection save={save} updateActive={updateActive} setTab={setTab} />;
    case 'finances': return <FinancesSection save={save} />;
    case 'sponsors': return <SponsorsSection save={save} updateActive={updateActive} />;
    case 'calendar': return <CalendarSection save={save} setTab={setTab} />;
    case 'tracks': return <F1TracksGallery />;
    case 'news': return <NewsSection save={save} />;
    case 'notifications': return <NotificationsSection save={save} updateActive={updateActive} />;
    case 'records': return <RecordsSection save={save} />;
    case 'awards': return <AwardsSection save={save} />;
    case 'achievements': return <AchievementsSection save={save} />;
    case 'history': return <HistorySection save={save} />;
    case 'profile': return <ProfileSection save={save} />;
    case 'contract': return <ContractSection save={save} updateActive={updateActive} />;
    case 'rivalry': return <RivalrySection save={save} updateActive={updateActive} />;
    case 'strategy': return <StrategySection save={save} updateActive={updateActive} />;
    case 'schedule': return <ScheduleSection save={save} updateActive={updateActive} />;
    case 'tournaments': return <TournamentsSection save={save} />;
    case 'drivers': return <DriversSection save={save} />;
    case 'car': return <CarSection save={save} />;
    case 'powerunit': return <PowerUnitSection save={save} updateActive={updateActive} />;
    case 'rnd': return <RndSection save={save} updateActive={updateActive} />;
    case 'facilities': return <FacilitiesSection save={save} updateActive={updateActive} />;
    case 'results': return <ResultsSection save={save} />;
    case 'matchreport': return <MatchReportSection save={save} />;
    case 'press': return <PressSection save={save} updateActive={updateActive} />;
    case 'market': return <MarketSection save={save} updateActive={updateActive} />;
    case 'settings': return <SettingsSection save={save} updateActive={updateActive} setTab={setTab} />;
    default: return <EmptyState title="Sezione non disponibile" hint="Questa vista arriverà presto." />;
  }
}

/* ---------- FOOTBALL HELPERS ---------- */
function useClub(save: Save): FootClub | undefined {
  if (!save.football || !save.clubId) return undefined;
  return save.football.clubs.find(c => c.id === save.clubId);
}
function useTeam(save: Save): F1Team | undefined {
  if (!save.f1 || !save.teamId) return undefined;
  return save.f1.teams.find(t => t.id === save.teamId);
}
function pitchMarkers(club: FootClub, side: 'home' | 'away'): PitchMarker[] {
  const slots = formationSlots(club.tactics.formation);
  return slots.map(slot => {
    const p = club.players.find(x => x.id === club.tactics.starting11[slot.index]);
    return {
      id: p?.id ?? `slot-${slot.index}`,
      name: p?.lastName ?? slot.label,
      side,
      x: slot.x,
      y: slot.y,
    };
  });
}

function useControlledTennisPlayer(save: Save): TennisPlayer | undefined {
  if (!save.tennis) return undefined;
  if (save.mode === 'tennis_coach' && save.coachCareerId) {
    return save.tennis.players.find(p => p.id === save.coachCareerId);
  }
  return save.tennis.players.find(p => p.id === save.controlledAthleteId);
}

/* =========================================================================
 *  DASHBOARD
 *  ========================================================================= */
function Dashboard({ save, updateActive, setTab }: { save: Save; updateActive: (m: (s: Save) => void) => void; setTab: (id: string) => void }) {
  if (save.sport === 'football') return <FootballDashboard save={save} updateActive={updateActive} setTab={setTab} />;
  if (save.sport === 'f1') return <F1Dashboard save={save} setTab={setTab} />;
  return <TennisDashboard save={save} setTab={setTab} />;
}

function FootballDashboard({ save, updateActive, setTab }: { save: Save; updateActive: (m: (s: Save) => void) => void; setTab: (id: string) => void }) {
  const club = useClub(save)!;
  const next = nextFixtureDate(save) ?? null;
  const nextMatch = save.football!.competitions.flatMap(c => c.schedule).find(m => m.date === next && (m.homeId === club.id || m.awayId === club.id));
  const league = save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(club.id));
  const standings = league ? currentStandings(save, league.id) : [];
  const ourPos = standings.findIndex(s => s.clubId === club.id) + 1;
  const ourStanding = ourPos > 0 ? standings[ourPos - 1] : undefined;
  const recentFinished = save.football!.competitions.flatMap(c => c.schedule).filter(m => m.played && (m.homeId === club.id || m.awayId === club.id)).slice(-8);
  const injured = club.players.filter(p => p.injured.length > 0);
  const news = save.news.slice(0, 8);
  const boardConf = Number(save.flags.boardConfidence ?? 65);
  const brand = club.color || '#34d399';
  const formSeries = recentFinished.map((m, i) => {
    const mine = m.homeId === club.id ? m.homeGoals : m.awayGoals;
    const theirs = m.homeId === club.id ? m.awayGoals : m.homeGoals;
    return { label: `G${i + 1}`, v: mine - theirs };
  });
  const ptsSeries = standings.slice(0, 8).map((s, i) => ({
    label: save.football!.clubs.find(c => c.id === s.clubId)?.shortName?.slice(0, 3) ?? `${i + 1}`,
    v: s.pts,
  }));
  const last5 = recentFinished.slice(-5).map(m => {
    const mine = m.homeId === club.id ? m.homeGoals! : m.awayGoals!;
    const theirs = m.homeId === club.id ? m.awayGoals! : m.homeGoals!;
    const r = mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
    return { r, score: `${mine}-${theirs}`, opp: m.homeId === club.id
      ? save.football!.clubs.find(c => c.id === m.awayId)?.shortName
      : save.football!.clubs.find(c => c.id === m.homeId)?.shortName };
  });
  const morale = Number(avgMorale(club.players)) || 0;
  const topPlayers = club.players.slice().sort((a, b) => b.overall - a.overall).slice(0, 5);

  return (
    <div className="space-y-4">
      {save.decisions.length > 0 && (
        <Card title="Decisioni in sospeso" subtitle={`${save.decisions.length} da risolvere prima di simulare`}>
          <DecisionsPanel save={save} updateActive={updateActive} />
        </Card>
      )}

      {/* Club hero */}
      <section
        className="relative overflow-hidden rounded-2xl border border-line"
        style={{
          background: `linear-gradient(125deg, ${brand}30 0%, ${brand}0c 38%, #0a0d14 72%)`,
          boxShadow: `0 24px 60px -36px ${brand}88, inset 0 1px 0 ${brand}33`,
        }}
      >
        <div className="absolute inset-0 opacity-70 pointer-events-none" style={{ background: `radial-gradient(70% 90% at 0% 0%, ${brand}40, transparent 55%)` }} />
        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: `linear-gradient(180deg, ${brand}, transparent)` }} />
        <div className="relative p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-8">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 rounded-2xl opacity-35 blur-md" style={{ background: brand }} />
              <Avatar kind="club" seed={club.id} label={club.shortName} size={72} ring={brand} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-ink-dim">Il tuo club</div>
              <h2 className="display text-2xl sm:text-3xl font-black text-slate-50 truncate leading-tight">{club.name}</h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span>{countryName(club.country)}</span>
                <span className="text-ink-dim">·</span>
                <span className="truncate">{league?.name ?? 'Campionato'}</span>
                {ourPos > 0 && <Badge tone="ok">{ourPos}° in classifica</Badge>}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            {[
              { l: 'Punti', v: ourStanding?.pts ?? 0, c: brand },
              { l: 'GF-GS', v: ourStanding ? `${ourStanding.gf}-${ourStanding.ga}` : '—', c: '#e2e8f0' },
              { l: 'Board', v: `${boardConf}%`, c: boardConf < 35 ? '#f87171' : boardConf > 70 ? '#34d399' : brand },
              { l: 'Rosa OVR', v: Math.round(club.players.reduce((s, p) => s + p.overall, 0) / Math.max(1, club.players.length)), c: brand },
            ].map(k => (
              <div key={k.l} className="rounded-xl border border-white/5 bg-black/30 px-3 py-2.5 text-center min-w-[76px]">
                <div className="text-[8px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
                <div className="display text-xl font-black tabular-nums leading-none mt-1" style={{ color: k.c }}>{k.v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Prossima partita" subtitle={nextMatch ? `${save.football!.competitions.find(c => c.id === nextMatch.competition)?.name ?? nextMatch.competition} · ${nextMatch.round}` : 'Calendario concluso'} className={nextMatch ? 'match-week' : undefined}>
          {nextMatch ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-ink-muted font-semibold uppercase tracking-wider">
                <span className="kickoff-dot" />
                {dateLabel(nextMatch.date)} · {weekday(nextMatch.date)}
              </div>
              <FixtureRow save={save} match={nextMatch} clubId={club.id} />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => setTab('matchday')}>▶ Gioca Match Day</Button>
                <Button variant="subtle" onClick={() => setTab('prematch')}>Briefing pre-partita</Button>
              </div>
              <p className="text-[11px] text-ink-dim">Simulare dalla topbar salta il live. Match Day usa XI, meteo e piazzati.</p>
            </div>
          ) : (
            <EmptyState title="Nessuna partita programmata" hint="La stagione è finita oppure attendi il reset." />
          )}
        </Card>

        <Card title="Classifica" subtitle={league?.name}>
          <ol className="space-y-0.5 text-sm">
            {standings.slice(0, 8).map((s, i) => {
              const c = save.football!.clubs.find(cl => cl.id === s.clubId)!;
              const mine = s.clubId === club.id;
              return (
                <li key={s.clubId} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${mine ? 'bg-accent/15 ring-1 ring-accent/25' : 'hover:bg-bg-elevated/40'}`}>
                  <span className={`w-5 text-center text-xs font-black tabular-nums ${mine ? 'text-accent' : 'text-ink-dim'}`}>{i + 1}</span>
                  <Avatar kind="club" seed={c.id} label={c.shortName} size={22} ring={c.color} />
                  <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>{c.shortName}</span>
                  <span className="w-7 text-right font-bold tabular-nums">{s.pts}</span>
                </li>
              );
            })}
          </ol>
          {ourPos > 8 && (
            <div className="mt-2 pt-2 border-t border-line-soft flex items-center gap-2 px-2 py-1.5 rounded-lg bg-accent/10">
              <span className="w-5 text-center text-xs font-black text-accent">{ourPos}</span>
              <Avatar kind="club" seed={club.id} label={club.shortName} size={22} ring={brand} />
              <span className="flex-1 truncate font-semibold">{club.shortName}</span>
              <span className="w-7 text-right font-bold tabular-nums">{ourStanding?.pts ?? 0}</span>
            </div>
          )}
        </Card>

        <Card title="Stato squadra">
          <div className="grid grid-cols-2 gap-2 mb-3">
            <Stat label="Morale" value={avgMorale(club.players)} accent="brand" />
            <Stat label="Forma" value={avgForm(club.players)} />
            <Stat label="Infortunati" value={injured.length} accent={injured.length > 3 ? 'warn' : undefined} />
            <Stat label="Board" value={`${boardConf}%`} accent={boardConf < 35 ? 'bad' : boardConf > 70 ? 'ok' : 'brand'} />
          </div>
          <ProgressBar value={boardConf} accent={boardConf < 35 ? 'bad' : boardConf > 70 ? 'ok' : 'brand'} />
          <div className="mt-4">
            <SectionTitle>Ultimi 5</SectionTitle>
            <div className="flex gap-1.5 mt-1">
              {last5.length === 0 && <span className="text-xs text-ink-muted">Nessun risultato</span>}
              {last5.map((x, i) => (
                <div
                  key={i}
                  title={`${x.opp} ${x.score}`}
                  className="h-8 w-8 rounded-lg grid place-items-center text-[11px] font-black"
                  style={{
                    background: x.r === 'W' ? 'rgba(52,211,153,0.2)' : x.r === 'L' ? 'rgba(248,113,113,0.2)' : 'rgba(148,163,184,0.15)',
                    color: x.r === 'W' ? '#34d399' : x.r === 'L' ? '#f87171' : '#94a3b8',
                    border: `1px solid ${x.r === 'W' ? 'rgba(52,211,153,0.35)' : x.r === 'L' ? 'rgba(248,113,113,0.35)' : 'rgba(148,163,184,0.25)'}`,
                  }}
                >
                  {x.r}
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Forma (gol ±)">
          <SparkLine data={formSeries} color={brand} height={130} />
        </Card>
        <Card title="Punti top 8">
          <SimpleBar data={ptsSeries} color={brand} height={130} />
        </Card>
        <Card title="Obiettivi">
          <ul className="space-y-2.5 text-sm">
            {listObjectiveProgress(save).slice(0, 4).map(o => (
              <li key={o.id}>
                <div className="flex justify-between gap-2 mb-1">
                  <span className="truncate text-slate-200">{o.label}</span>
                  <Badge tone={o.status === 'done' ? 'ok' : o.status === 'risk' ? 'warn' : 'soft'}>{o.progress}%</Badge>
                </div>
                <ProgressBar value={o.progress} accent={o.status === 'done' ? 'ok' : o.status === 'risk' ? 'warn' : 'brand'} />
              </li>
            ))}
            {listObjectiveProgress(save).length === 0 && <li className="text-ink-muted text-xs">Nessun obiettivo caricato.</li>}
          </ul>
        </Card>
        <DashboardCups save={save} setTab={setTab} />

        <Card title="Top rosa" subtitle="Per overall">
          <ul className="space-y-1.5 text-sm">
            {topPlayers.map(p => (
              <li key={p.id} className="flex items-center gap-2 px-1.5 py-1 rounded-lg hover:bg-bg-elevated/40">
                <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={24} />
                <span className="flex-1 truncate text-slate-200">{p.lastName}</span>
                <Badge tone="soft">{p.position}</Badge>
                <span className="font-black tabular-nums w-7 text-right" style={{ color: brand }}>{p.overall}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Notizie" className="lg:col-span-2">
          <ul className="space-y-0 divide-y divide-line-soft">
            {news.map(n => (
              <li key={n.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 bg-accent/70" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-slate-200 leading-snug">{n.headline}</div>
                  <div className="text-[11px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function DecisionsPanel({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  return (
    <ul className="space-y-3">
      {save.decisions.map(d => (
        <li key={d.id} className="rounded-xl border border-line bg-bg-elevated/50 p-3">
          <div className="font-semibold text-sm">{d.title}</div>
          <div className="text-xs text-ink-muted mt-1 mb-2">{d.body}</div>
          <div className="flex flex-wrap gap-2">
            {d.options.map(o => (
              <Button key={o.id} variant={o.id === 'accept' || o.id === 'fight' ? 'primary' : 'subtle'} onClick={() => updateActive(s => {
                resolveDecision(s, d.id, o.id, new Rng(`${s.id}:dec:${d.id}:${o.id}`));
              })}>{o.label}{o.hint ? ` · ${o.hint}` : ''}</Button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

function FixtureRow({ save, match, clubId }: { save: Save; match: any; clubId?: string }) {
  const home = save.football!.clubs.find(c => c.id === match.homeId)!;
  const away = save.football!.clubs.find(c => c.id === match.awayId)!;
  return (
    <div className="flex items-center justify-center gap-4 py-2">
      <div className="flex items-center gap-2 min-w-0 justify-end">
        <span className="text-sm font-semibold truncate">{home.name}</span>
        <Avatar kind="club" seed={home.id} label={home.shortName} size={36} ring={home.color} />
      </div>
      <div className="px-3 py-1 rounded-lg bg-bg-elevated font-mono font-semibold text-base">{match.played ? `${match.homeGoals}-${match.awayGoals}` : 'vs'}</div>
      <div className="flex items-center gap-2 min-w-0">
        <Avatar kind="club" seed={away.id} label={away.shortName} size={36} ring={away.color} />
        <span className="text-sm font-semibold truncate">{away.name}</span>
      </div>
    </div>
  );
}

function avgMorale(players: any[]): string {
  if (!players.length) return '—';
  return Math.round(players.reduce((s, p) => s + p.morale, 0) / players.length).toString();
}
function avgForm(players: any[]): string {
  if (!players.length) return '—';
  const f = players.reduce((s, p) => s + p.form, 0) / players.length;
  return f > 0 ? `+${f.toFixed(1)}` : f.toFixed(1);
}

/* F1 DASHBOARD */
function F1Dashboard({ save, setTab }: { save: Save; setTab?: (id: string) => void }) {
  const driversStand = championshipDriverStandings(save);
  const constructors = championshipConstructorStandings(save);
  const nextDate = nextRaceDate(save);
  const nextCal = save.f1!.calendar.find(ca => ca.date === nextDate);
  const circuit = save.f1!.circuits.find(c => c.id === nextCal?.circuitId);
  const news = save.news.slice(0, 8);
  const my = save.controlledAthleteId
    ? save.f1!.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId)
    : undefined;
  const myTeam = useTeam(save);
  const myPos = my ? driversStand.findIndex(d => d.driver.id === my.id) + 1 : 0;
  const teamPos = myTeam ? constructors.findIndex(c => c.team.id === myTeam.id) + 1 : 0;
  const brand = myTeam?.color || '#ff4655';
  const isTP = save.mode === 'f1_team_principal';
  const carPerf = myTeam?.car?.performance ?? '—';
  const skillPeek = my ? [
    { l: 'Speed', v: my.skills.pureSpeed },
    { l: 'Quali', v: my.skills.qualifying },
    { l: 'Gara', v: my.skills.race },
    { l: 'Gomme', v: my.skills.tyreMgmt },
    { l: 'Pressione', v: my.skills.pressureHandling },
    { l: 'Feedback', v: my.skills.technicalFeedback },
  ] : [];

  return (
    <div className="space-y-4">
      {/* Hero */}
      <section
        className="relative overflow-hidden rounded-2xl border border-line"
        style={{
          background: `linear-gradient(125deg, ${brand}32 0%, ${brand}0c 38%, #0a0d14 72%)`,
          boxShadow: `0 24px 60px -36px ${brand}99, inset 0 1px 0 ${brand}33`,
        }}
      >
        <div className="absolute inset-0 opacity-70 pointer-events-none" style={{ background: `radial-gradient(70% 90% at 0% 0%, ${brand}40, transparent 55%)` }} />
        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: `linear-gradient(180deg, ${brand}, transparent)` }} />
        <div className="relative p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-8">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 rounded-2xl opacity-40 blur-md" style={{ background: brand }} />
              {myTeam?.logo_url ? (
                <div
                  className="relative h-[72px] w-[120px] rounded-2xl flex items-center justify-center px-3"
                  style={{ background: 'linear-gradient(160deg,#fff,#f1f5f9)', border: `1px solid ${brand}55` }}
                >
                  <img src={myTeam.logo_url} alt={myTeam.name} className="max-h-12 max-w-full object-contain" />
                </div>
              ) : (
                <Avatar kind="team" seed={myTeam?.id ?? 'team'} label={myTeam?.shortName ?? 'F1'} size={72} ring={brand} src={myTeam?.logo_url} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-ink-dim">
                {isTP ? 'La tua scuderia' : 'Il tuo posto in griglia'}
              </div>
              <h2 className="display text-2xl sm:text-3xl font-black text-slate-50 truncate leading-tight">
                {isTP
                  ? (myTeam?.name ?? 'Scuderia')
                  : my
                    ? `${my.firstName} ${my.lastName}`
                    : (myTeam?.name ?? 'F1')}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                {myTeam && (
                  <>
                    <span className="font-bold" style={{ color: brand }}>{myTeam.shortName}</span>
                    <span className="text-ink-dim">·</span>
                    <span>Auto OVR {carPerf}</span>
                  </>
                )}
                {my && !isTP && (
                  <>
                    <span className="text-ink-dim">·</span>
                    <Badge tone="soft">#{my.number}</Badge>
                    <Badge tone="soft">Rep {my.reputation}</Badge>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            {(isTP
              ? [
                  { l: 'Costruttori', v: teamPos > 0 ? `#${teamPos}` : '—', c: brand },
                  { l: 'Punti team', v: constructors.find(c => c.team.id === myTeam?.id)?.points ?? 0, c: '#e2e8f0' },
                  { l: 'Budget', v: `${myTeam?.budget ?? 0}M`, c: '#34d399' },
                  { l: 'Morale', v: myTeam?.morale ?? '—', c: brand },
                ]
              : [
                  { l: 'Campionato', v: myPos > 0 ? `#${myPos}` : '—', c: brand },
                  { l: 'Punti', v: my?.seasonStats.points ?? 0, c: '#e2e8f0' },
                  { l: 'Vittorie', v: my?.seasonStats.wins ?? 0, c: '#f2c14e' },
                  { l: 'Podi', v: my?.seasonStats.podiums ?? 0, c: brand },
                ]
            ).map(k => (
              <div key={k.l} className="rounded-xl border border-white/5 bg-black/30 px-3 py-2.5 text-center min-w-[76px]">
                <div className="text-[8px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
                <div className="display text-xl font-black tabular-nums leading-none mt-1" style={{ color: k.c }}>{k.v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {!circuit && <EmptyState title="Nessun GP in programma" />}
      {nextDate && circuit && (
        <section className="broadcast-frame relative overflow-hidden rounded-2xl border border-white/10 min-h-[200px]">
          <div className="absolute inset-0" style={{
            background: `radial-gradient(70% 80% at 80% 120%, ${brand}33, transparent 50%), linear-gradient(180deg, #0a0608, #07080c)`,
          }} />
          <div className="relative p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end gap-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="broadcast-live">NEXT</span>
                {nextCal?.sprint && <Badge tone="warn">Sprint</Badge>}
                <span className="text-[10px] uppercase tracking-[0.16em] text-white/40 font-bold">
                  {weekday(nextDate)} · {dateLabel(nextDate)}
                </span>
              </div>
              <h3 className="display text-3xl sm:text-5xl font-black text-white leading-[0.9]">{officialGpName(circuit)}</h3>
              <div className="mt-2 text-sm text-white/55">
                {countryName(circuit.country)} · {circuit.laps} giri · {circuit.lengthKm} km · {circuit.type}
              </div>
              {(() => {
                const watch = my ?? myTeam?.drivers[0];
                if (!watch) return null;
                const pu = ensureDriverPu(save, watch.id);
                if (pu.pendingGrid <= 0) return null;
                return (
                  <div className="mt-2">
                    <Badge tone="warn">Penalità griglia +{pu.pendingGrid} · {watch.lastName}</Badge>
                  </div>
                );
              })()}
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button variant="primary" onClick={() => setTab?.('raceday')}>▶ Race Weekend</Button>
              <Button variant="subtle" onClick={() => setTab?.('strategy')}>Strategia</Button>
            </div>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Torre piloti" subtitle={`Stagione ${save.world.season}`}>
          <ol className="space-y-0.5 text-sm">
            {driversStand.slice(0, 8).map((s, i) => {
              const mine = my?.id === s.driver.id;
              return (
                <li key={s.driver.id} className={`timing-row ${mine ? 'bg-accent/15 ring-1 ring-accent/25' : 'hover:bg-white/5'}`}>
                  <span className={`w-5 text-center text-xs font-black tabular-nums ${mine ? 'text-accent' : 'text-ink-dim'}`}>{i + 1}</span>
                  <Avatar kind="person" seed={s.driver.id} label={(s.driver.firstName?.[0] ?? '') + (s.driver.lastName?.[0] ?? '')} size={22} />
                  <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>
                    {s.driver.firstName[0]}. {s.driver.lastName}
                  </span>
                  <span className="w-9 text-right font-bold tabular-nums">{s.points}</span>
                </li>
              );
            })}
          </ol>
          {myPos > 8 && my && (
            <div className="mt-2 pt-2 border-t border-line-soft flex items-center gap-2 px-2 py-1.5 rounded-lg bg-accent/10">
              <span className="w-5 text-center text-xs font-black text-accent">{myPos}</span>
              <Avatar kind="person" seed={my.id} label={my.firstName[0] + my.lastName[0]} size={22} />
              <span className="flex-1 truncate font-semibold">{my.firstName[0]}. {my.lastName}</span>
              <span className="w-9 text-right font-bold tabular-nums">{my.seasonStats.points}</span>
            </div>
          )}
        </Card>

        <Card title="Torre costruttori">
          <ol className="space-y-0.5 text-sm">
            {constructors.slice(0, 8).map((s, i) => {
              const mine = myTeam?.id === s.team.id;
              return (
                <li key={s.team.id} className={`timing-row ${mine ? 'bg-accent/15 ring-1 ring-accent/25' : 'hover:bg-white/5'}`}>
                  <span className={`w-5 text-center text-xs font-black tabular-nums ${mine ? 'text-accent' : 'text-ink-dim'}`}>{i + 1}</span>
                  <Avatar kind="team" seed={s.team.id} label={s.team.shortName} size={26} ring={s.team.color} src={s.team.logo_url} />
                  <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>{s.team.shortName}</span>
                  <span className="w-9 text-right font-bold tabular-nums">{s.points}</span>
                </li>
              );
            })}
          </ol>
        </Card>

        {my && !isTP && (
          <Card title="Skill pilota" subtitle={`Rep ${my.reputation}`}>
            <div className="space-y-2">
              {skillPeek.map(s => (
                <div key={s.l}>
                  <div className="flex justify-between text-[10px] mb-0.5">
                    <span className="font-bold uppercase tracking-wider text-ink-dim">{s.l}</span>
                    <span className="font-black tabular-nums text-slate-100">{s.v}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/5">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.v)}%`, background: `linear-gradient(90deg, ${brand}88, ${brand})` }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {my && (
          <Card title="Stagione in numeri" className={isTP ? 'lg:col-span-2' : ''}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Punti" value={my.seasonStats.points} accent="brand" />
              <Stat label="Vittorie" value={my.seasonStats.wins} accent="gold" />
              <Stat label="Podi" value={my.seasonStats.podiums} />
              <Stat label="Pole" value={my.seasonStats.poles} />
              <Stat label="Giri veloci" value={my.seasonStats.fastestLaps} />
              <Stat label="DNF" value={my.seasonStats.dnfs} accent={my.seasonStats.dnfs > 3 ? 'bad' : undefined} />
              <Stat label="Media pos" value={my.seasonStats.avgPosition ? my.seasonStats.avgPosition.toFixed(1) : '—'} />
              <Stat label="Gare" value={my.seasonStats.races} />
            </div>
          </Card>
        )}

        {isTP && myTeam && (
          <Card title="Line-up scuderia" className="lg:col-span-1">
            <ul className="space-y-2">
              {myTeam.drivers.slice(0, 2).map((d, i) => {
                const pos = driversStand.findIndex(x => x.driver.id === d.id) + 1;
                const pts = driversStand.find(x => x.driver.id === d.id)?.points ?? 0;
                return (
                  <li key={d.id} className="flex items-center gap-2 rounded-xl border border-line-soft bg-bg-elevated/40 px-2.5 py-2">
                    <div className="h-9 w-9 rounded-lg grid place-items-center display text-sm font-black" style={{ background: `${brand}33`, color: brand, border: `1px solid ${brand}44` }}>
                      #{d.number}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate text-slate-100">{d.firstName} {d.lastName}</div>
                      <div className="text-[10px] text-ink-dim">P{i + 1} · campionato #{pos || '—'}</div>
                    </div>
                    <span className="font-black tabular-nums" style={{ color: brand }}>{pts}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <Card title="Paddock news" className="lg:col-span-3">
          <ul className="space-y-0 divide-y divide-line-soft">
            {news.map(n => {
              const aboutMe = my && (
                n.headline.toLowerCase().includes(my.lastName.toLowerCase())
                || n.headline.toLowerCase().includes(my.firstName.toLowerCase())
              );
              const aboutTeam = myTeam && n.headline.toLowerCase().includes(myTeam.shortName.toLowerCase());
              return (
                <li key={n.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0" style={{ background: aboutMe || aboutTeam ? brand : 'rgb(var(--acc) / 0.5)' }} />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${aboutMe || aboutTeam ? 'font-semibold text-slate-50' : 'text-slate-200'}`}>{n.headline}</div>
                    <div className="text-[11px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
                  </div>
                  {(aboutMe || aboutTeam) && <Badge tone="bad">Tu</Badge>}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* TENNIS DASHBOARD */
function TennisDashboard({ save, setTab }: { save: Save; setTab?: (id: string) => void }) {
  const my = useControlledTennisPlayer(save);
  const nextDate = nextTournamentDate(save);
  const nextT = currentOrNextTournament(save);
  const nextEntry = nextT ? describeEntry(save, nextT) : null;
  const ranking = save.tennis!.players.slice().sort((a, b) => a.ranking - b.ranking);
  const top10 = ranking.slice(0, 10);
  const myIdx = my ? ranking.findIndex(p => p.id === my.id) : -1;
  const gold = '#f2c14e';
  const surfaceLabel = (s: string) => (s === 'hard' ? 'Cemento' : s === 'clay' ? 'Terra' : s === 'grass' ? 'Erba' : s);
  const surfaceColor = (s: string) => (s === 'clay' ? '#e07a3d' : s === 'grass' ? '#4ade80' : '#60a5fa');
  const seasonW = my?.seasonStats?.wins ?? 0;
  const seasonL = my?.seasonStats?.losses ?? 0;
  const seasonM = (my?.seasonStats?.matches ?? seasonW + seasonL) || 0;
  const winPct = seasonM > 0 ? Math.round((seasonW / seasonM) * 100) : 0;
  const formBars = [
    { l: 'Hard', v: my?.surface?.hard ?? 0, c: '#60a5fa' },
    { l: 'Clay', v: my?.surface?.clay ?? 0, c: '#e07a3d' },
    { l: 'Grass', v: my?.surface?.grass ?? 0, c: '#4ade80' },
  ];
  const skillPeek = my ? [
    { l: 'Servizio', v: my.technical.serve },
    { l: 'Dritto', v: my.technical.forehand },
    { l: 'Rovescio', v: my.technical.backhand },
    { l: 'Velocità', v: my.physical.speed },
    { l: 'Clutch', v: my.mental.clutch },
    { l: 'Resistenza', v: my.physical.endurance },
  ] : [];

  if (!my) {
    return <EmptyState title="Nessun tennista controllato." hint="Ricarica la carriera o creane una nuova." />;
  }

  return (
    <div className="space-y-4">
      {/* Hero ranking banner */}
      <section
        className="relative overflow-hidden rounded-2xl border border-line"
        style={{
          background: `linear-gradient(125deg, ${gold}28 0%, ${gold}0d 35%, #0a0d14 70%)`,
          boxShadow: `0 24px 60px -36px ${gold}88, inset 0 1px 0 ${gold}33`,
        }}
      >
        <div
          className="absolute inset-0 opacity-80 pointer-events-none"
          style={{ background: `radial-gradient(70% 90% at 0% 0%, ${gold}33, transparent 55%)` }}
        />
        <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: `linear-gradient(180deg, ${gold}, transparent)` }} />
        <div className="relative p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-8">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="relative shrink-0">
              <div className="absolute -inset-1 rounded-2xl opacity-40 blur-md" style={{ background: gold }} />
              <Avatar kind="person" seed={my.id} label={my.firstName[0] + my.lastName[0]} size={72} ring={gold} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-ink-dim">Il tuo tennista</div>
              <h2 className="display text-2xl sm:text-3xl font-black text-slate-50 truncate leading-tight">
                {my.firstName} {my.lastName}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <img src={`https://flagcdn.com/w40/${my.nationality.toLowerCase()}.png`} alt="" className="h-3 w-4.5 rounded-[2px] object-cover" />
                  {countryName(my.nationality)}
                </span>
                <span className="text-ink-dim">·</span>
                <span className="capitalize">{my.style}</span>
                <span className="text-ink-dim">·</span>
                <span>{my.dominantHand === 'L' ? 'Mancino' : 'Destro'}</span>
                <Badge tone="gold">OVR {my.overall}</Badge>
                <Badge tone="soft">POT {my.potential}</Badge>
              </div>
            </div>
          </div>

          <div className="flex items-stretch gap-2 sm:gap-3 shrink-0">
            <div
              className="rounded-2xl border px-4 sm:px-5 py-3 text-center min-w-[88px]"
              style={{ borderColor: `${gold}55`, background: `${gold}14` }}
            >
              <div className="text-[9px] font-bold uppercase tracking-wider text-ink-dim">Ranking</div>
              <div className="display text-3xl sm:text-4xl font-black tabular-nums leading-none mt-1" style={{ color: gold }}>
                #{my.ranking}
              </div>
              <div className="text-[10px] text-slate-400 mt-1">best #{my.bestRanking}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Punti', v: my.rankingPoints },
                { l: 'Race', v: my.racePoints },
                { l: 'Titoli', v: my.titles },
                { l: 'Slam', v: my.slams },
              ].map(k => (
                <div key={k.l} className="rounded-xl bg-black/30 border border-white/5 px-3 py-2 min-w-[72px] text-center">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
                  <div className="text-base font-black tabular-nums text-slate-100 leading-none mt-0.5">{k.v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Next tournament — hero card */}
        <Card
          title="Prossimo torneo"
          subtitle={nextT ? `${dateLabel(nextDate!)} · ${weekday(nextDate!)}` : undefined}
          className="lg:col-span-1"
        >
          {nextT && nextDate ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-line-soft bg-bg-elevated/50 p-3">
                <div className="display text-lg font-black text-slate-50 leading-tight">{nextT.name}</div>
                <div className="text-sm text-slate-300 mt-1">
                  {nextT.city}, {countryName(nextT.country)}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge tone="gold">{categoryLabel(nextT.category)}</Badge>
                  {nextEntry && (
                    <Badge tone={nextEntry.status === 'main' ? 'ok' : nextEntry.status === 'qualifying' ? 'brand' : 'soft'}>
                      {entryLabel(nextEntry.status, nextEntry.wildcard)}
                    </Badge>
                  )}
                  <span
                    className="inline-flex items-center text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
                    style={{
                      color: surfaceColor(nextT.surface),
                      borderColor: `${surfaceColor(nextT.surface)}55`,
                      backgroundColor: `${surfaceColor(nextT.surface)}14`,
                    }}
                  >
                    {surfaceLabel(nextT.surface)}
                  </span>
                  {(() => {
                    const wx = getStoredConditions(save, nextT.id) ?? (nextT.indoor ? conditionsForKind('indoor') : null);
                    return wx ? <Badge tone="soft">{wx.label}</Badge> : null;
                  })()}
                </div>
                {nextEntry && (
                  <p className="text-[11px] text-ink-muted leading-snug">{nextEntry.hint}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => setTab?.('matchday')}>▶ Match Live</Button>
                <Button variant="subtle" onClick={() => setTab?.('schedule')}>Calendario</Button>
              </div>
            </div>
          ) : (
            <EmptyState title="Nessun torneo in calendario" hint="Scegli i tornei a cui iscriverti." />
          )}
        </Card>

        {/* Season form */}
        <Card title="Forma stagione" subtitle={`${seasonW}W – ${seasonL}L`}>
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-center">
              <div className="text-[9px] uppercase tracking-wider text-ink-dim">Win%</div>
              <div className="display text-2xl font-black tabular-nums" style={{ color: gold }}>{winPct}%</div>
            </div>
            <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-center">
              <div className="text-[9px] uppercase tracking-wider text-ink-dim">Match</div>
              <div className="display text-2xl font-black tabular-nums text-slate-100">{seasonM}</div>
            </div>
            <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-center">
              <div className="text-[9px] uppercase tracking-wider text-ink-dim">Morale</div>
              <div className="display text-2xl font-black tabular-nums text-slate-100">{my.morale}</div>
            </div>
          </div>
          <SectionTitle>Superfici</SectionTitle>
          <div className="space-y-2 mt-2">
            {formBars.map(s => (
              <div key={s.l}>
                <div className="flex justify-between text-[10px] mb-0.5">
                  <span className="font-bold uppercase tracking-wider text-ink-dim">{s.l}</span>
                  <span className="font-black tabular-nums" style={{ color: s.c }}>{s.v}</span>
                </div>
                <div className="h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/5">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.v)}%`, background: s.c }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Skills peek */}
        <Card title="Skill chiave" subtitle={`OVR ${my.overall} · POT ${my.potential}`}>
          <div className="space-y-2">
            {skillPeek.map(s => (
              <div key={s.l}>
                <div className="flex justify-between text-[10px] mb-0.5">
                  <span className="font-bold text-ink-dim uppercase tracking-wider">{s.l}</span>
                  <span className="font-black tabular-nums text-slate-100">{s.v}</span>
                </div>
                <div className="h-1.5 rounded-full bg-black/40 overflow-hidden border border-white/5">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, s.v)}%`,
                      background: `linear-gradient(90deg, ${gold}88, ${gold})`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Ranking table */}
        <Card
          title="Ranking ATP"
          subtitle={myIdx >= 0 ? `Sei ${myIdx + 1}°` : undefined}
          className="lg:col-span-1"
        >
          <ol className="space-y-0.5 text-sm">
            {top10.map((p) => {
              const mine = p.id === my.id;
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-lg ${mine ? 'bg-accent/15 ring-1 ring-accent/30' : 'hover:bg-bg-elevated/50'}`}
                >
                  <span className={`w-6 text-center text-xs font-black tabular-nums ${mine ? 'text-accent' : 'text-ink-dim'}`}>
                    {p.ranking}
                  </span>
                  <Avatar kind="person" seed={p.id} label={p.firstName[0] + p.lastName[0]} size={22} />
                  <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>
                    {p.firstName} {p.lastName}
                  </span>
                  <span className="text-xs tabular-nums text-ink-muted w-12 text-right">{p.rankingPoints}</span>
                </li>
              );
            })}
          </ol>
          {myIdx >= 10 && (
            <div className="mt-2 pt-2 border-t border-line-soft flex items-center gap-2 px-2 py-1.5 rounded-lg bg-accent/10">
              <span className="w-6 text-center text-xs font-black text-accent tabular-nums">{my.ranking}</span>
              <Avatar kind="person" seed={my.id} label={my.firstName[0] + my.lastName[0]} size={22} />
              <span className="flex-1 truncate font-semibold text-slate-50">{my.firstName} {my.lastName}</span>
              <span className="text-xs tabular-nums text-ink-muted w-12 text-right">{my.rankingPoints}</span>
            </div>
          )}
        </Card>

        {/* News feed */}
        <Card title="Notizie del circuito" className="lg:col-span-2">
          <ul className="space-y-0 divide-y divide-line-soft">
            {save.news.slice(0, 8).map(n => {
              const aboutMe = n.headline.toLowerCase().includes(my.lastName.toLowerCase())
                || n.headline.toLowerCase().includes(my.firstName.toLowerCase());
              return (
                <li key={n.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ background: aboutMe ? gold : 'rgb(var(--acc) / 0.5)' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${aboutMe ? 'font-semibold text-slate-50' : 'text-slate-200'}`}>
                      {n.headline}
                    </div>
                    <div className="text-[11px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
                  </div>
                  {aboutMe && <Badge tone="gold">Tu</Badge>}
                </li>
              );
            })}
            {save.news.length === 0 && (
              <li className="text-sm text-ink-muted py-2">Nessuna notizia ancora. Avanza il tempo per far muovere il circuito.</li>
            )}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* =========================================================================
 *  SQUAD (football)
 *  ========================================================================= */
function SquadSection({ save }: { save: Save }) {
  const club = useClub(save)!;
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<FootPlayer | null>(null);
  const sortedPlayers = club.players.slice().sort((a, b) => b.overall - a.overall);
  const filtered = filter === 'all' ? sortedPlayers : sortedPlayers.filter(p => posGroup(p.position) === filter);
  return (
    <>
    <Card title={`Rosa · ${club.name}`} subtitle={`${club.players.length} giocatori · valore ${formatMoney(club.squadValue)} · clicca per dettaglio`}
      actions={<select className="input max-w-[12rem]" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="all">Tutti</option>
        <option value="GK">Portieri</option>
        <option value="DEF">Difensori</option>
        <option value="MID">Centrocampisti</option>
        <option value="ATT">Attaccanti</option>
      </select>}
    >
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-ink-muted border-b border-line">
              <th className="text-left font-medium px-2 py-2">Giocatore</th>
              <th className="px-2 py-2">Età</th>
              <th className="px-2 py-2">Ruolo</th>
              <th className="px-2 py-2">OVR</th>
              <th className="px-2 py-2">POT</th>
              <th className="px-2 py-2">Forma</th>
              <th className="px-2 py-2">Morale</th>
              <th className="text-right px-2 py-2">Valore</th>
              <th className="px-2 py-2">Stato</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} className="border-b border-line-soft row-hover cursor-pointer" onClick={() => setSelected(p)}>
                <td className="px-2 py-2">
                  <div className="flex items-center gap-2">
                    <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={26} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {p.firstName} {p.lastName}
                        {p.id === club.tactics.captainId && <span className="ml-1 text-[10px] text-accent font-black">C</span>}
                        {p.id === club.tactics.viceCaptainId && <span className="ml-1 text-[10px] text-ink-muted font-black">VC</span>}
                      </div>
                      <div className="text-[10px] text-ink-dim">{countryName(p.nationality)}</div>
                    </div>
                  </div>
                </td>
                <td className="px-2 py-2 text-center text-ink-muted">{ageAt(p.birthDate, save.world.date)}</td>
                <td className="px-2 py-2 text-center"><Badge tone="soft">{p.position}</Badge></td>
                <td className="px-2 py-2 text-center"><span className={`font-bold ${p.overall >= 85 ? 'text-gold' : p.overall >= 75 ? 'text-accent' : ''}`}>{p.overall}</span></td>
                <td className="px-2 py-2 text-center text-ink-muted">{p.potential}</td>
                <td className="px-2 py-2 text-center">{p.form > 0 ? `+${p.form}` : p.form}</td>
                <td className="px-2 py-2 text-center">{p.morale}</td>
                <td className="px-2 py-2 text-right">{formatMoney(p.value)}</td>
                <td className="px-2 py-2 text-center">
                  {loanOf(save, p.id) ? <Badge tone="brand">Prestito</Badge>
                    : p.injured.length > 0 ? <Badge tone="bad">Infortunio</Badge>
                      : isOnIntlDuty(save, p.id) ? <Badge tone="brand">Naz.</Badge>
                      : p.suspended > 0 ? <Badge tone="warn">Squal.</Badge>
                        : <Badge tone="ok">Ok</Badge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
    {selected && (
      <Modal open onClose={() => setSelected(null)} title={`${selected.firstName} ${selected.lastName}`} size="lg"
        footer={<Button onClick={() => setSelected(null)}>Chiudi</Button>}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="text-center">
            <Avatar seed={selected.id} label={selected.firstName[0] + selected.lastName[0]} size={80} />
            <div className="mt-2 flex flex-wrap gap-1 justify-center">
              <Badge tone="brand">OVR {selected.overall}</Badge>
              <Badge tone="soft">POT {selected.potential}</Badge>
              <Badge tone="soft">{careerPhase(ageAt(selected.birthDate, save.world.date), 'football')}</Badge>
            </div>
            <div className="text-xs text-ink-muted mt-2">{selected.position} · {ageAt(selected.birthDate, save.world.date)}a · {countryName(selected.nationality)}</div>
          </div>
          <div className="sm:col-span-2 space-y-2">
            {Object.entries(selected.skills).map(([k, v]) => (
              <div key={k}><div className="flex justify-between text-xs mb-0.5"><span className="capitalize text-ink-muted">{k}</span><span>{v}</span></div><ProgressBar value={v} /></div>
            ))}
            <div className="grid grid-cols-3 gap-2 mt-2">
              <Stat label="Gol" value={selected.seasonStats.goals} />
              <Stat label="Assist" value={selected.seasonStats.assists} />
              <Stat label="Media" value={selected.seasonStats.avgRating.toFixed(1)} />
              <Stat label="Valore" value={formatMoney(selected.value)} />
              <Stat label="Stipendio" value={formatMoney(selected.wage)} />
              <Stat label="Contratto" value={selected.contractUntil} />
            </div>
          </div>
        </div>
      </Modal>
    )}
    </>
  );
}

function posGroup(pos: string): string {
  if (pos === 'GK') return 'GK';
  if (['CB','LB','RB','LWB','RWB'].includes(pos)) return 'DEF';
  if (['CDM','CM','CAM','LM','RM'].includes(pos)) return 'MID';
  return 'ATT';
}

/* =========================================================================
 *  TACTICS (football manager)
 *  ========================================================================= */
function TacticsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const club = useClub(save)!;
  const t = club.tactics;
  const slots = formationSlots(t.formation);
  const chem = lineupChemistry(club);
  const [selSlot, setSelSlot] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Campo · formazione" subtitle={`${t.formation} · chimica ${chem}`}
          className="lg:col-span-2"
          actions={
            <Button variant="subtle" onClick={() => updateActive(s => {
              const c = s.football!.clubs.find(x => x.id === club.id)!;
              c.tactics = autoPickBestXI(c);
            })}>Auto XI</Button>
          }
        >
          <div className="flex flex-wrap gap-2 mb-3">
            {['4-3-3','4-4-2','4-2-3-1','3-5-2','3-4-3','5-3-2','4-2-2-2','4-1-4-1'].map(f => (
              <button key={f} onClick={() => updateActive(s => {
                const c = s.football!.clubs.find(x => x.id === club.id)!;
                setFormation(c, f);
                noteTacticsChange(s, { formation: f });
              })}
                className={`btn ${t.formation === f ? 'btn-primary' : 'btn-subtle'}`}>{f}</button>
            ))}
          </div>
          <div className="relative w-full max-w-xl mx-auto aspect-[2/3] rounded-2xl overflow-hidden border border-line"
            style={{
              background: 'linear-gradient(180deg, #1a6b3c 0%, #14532d 40%, #166534 60%, #14532d 100%)',
            }}
          >
            <div className="absolute inset-3 border-2 border-white/25 rounded-lg pointer-events-none">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/20" />
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/20" />
              <div className="absolute left-[15%] right-[15%] top-0 h-[18%] border border-white/20 border-t-0" />
              <div className="absolute left-[15%] right-[15%] bottom-0 h-[18%] border border-white/20 border-b-0" />
            </div>
            {slots.map(slot => {
              const pid = t.starting11[slot.index];
              const p = club.players.find(x => x.id === pid);
              return (
                <button
                  key={slot.index}
                  type="button"
                  onClick={() => setSelSlot(slot.index)}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 group ${selSlot === slot.index ? 'z-20' : 'z-10'}`}
                  style={{ left: `${slot.x}%`, top: `${100 - slot.y}%` }}
                >
                  <div className={`h-10 w-10 rounded-full border-2 flex items-center justify-center text-[10px] font-bold shadow-lg transition
                    ${selSlot === slot.index ? 'border-accent bg-accent text-white scale-110' : p ? 'border-white/70 bg-bg-card/90 text-ink' : 'border-dashed border-white/40 bg-black/30 text-white/70'}`}>
                    {p ? p.overall : slot.label}
                  </div>
                  <span className="text-[10px] font-semibold text-white drop-shadow-md max-w-[4.5rem] truncate">
                    {p ? `${p.id === t.captainId ? '© ' : p.id === t.viceCaptainId ? 'v ' : ''}${p.lastName}` : slot.role}
                  </span>
                </button>
              );
            })}
          </div>
          {selSlot != null && (
            <div className="mt-3">
              <SectionTitle>Slot {slots[selSlot]?.label} · scegli giocatore</SectionTitle>
              <select className="input" value={t.starting11[selSlot] ?? ''} onChange={e => {
                const id = e.target.value;
                updateActive(s => {
                  const c = s.football!.clubs.find(x => x.id === club.id)!;
                  assignSlot(c, selSlot, id);
                });
                setSelSlot(null);
              }}>
                <option value="">—</option>
                {club.players.slice().sort((a, b) => b.overall - a.overall).map(p => (
                  <option key={p.id} value={p.id}>{p.position} · {p.firstName} {p.lastName} ({p.overall}) · fat {Math.round(p.fatigue)}</option>
                ))}
              </select>
            </div>
          )}
        </Card>
        <div className="space-y-4">
          <Card title="Istruzioni">
            <div className="space-y-2">
              <Slider label="Pressing" value={t.pressing} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.pressing = v; })} />
              <Slider label="Linea difensiva" value={t.defensiveLine} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.defensiveLine = v; })} />
              <Slider label="Ampiezza" value={t.width} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.width = v; })} />
              <Slider label="Tempo" value={t.tempo} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.tempo = v; })} />
              <Slider label="Aggressività" value={t.aggression} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.aggression = v; })} />
            </div>
          </Card>
          <Card title="Stile" subtitle="Influenza prestazioni e rischio">
            <div className="flex flex-wrap gap-2 mb-3">
              {(['possession','pressing','counter','defensive','balanced','attacking'] as const).map(st => (
                <button key={st} onClick={() => updateActive(s => {
                  const c = s.football!.clubs.find(x => x.id === club.id)!;
                  c.tactics.style = st;
                  noteTacticsChange(s, { style: st });
                })}
                  className={`btn ${t.style === st ? 'btn-primary' : 'btn-subtle'}`}>{styleLabel(st)}</button>
              ))}
            </div>
            <div className="space-y-2 text-sm">
              <PickPlayer label="Capitano" value={t.captainId} players={club.players} date={save.world.date} onChange={id => updateActive(s => {
                const c = s.football!.clubs.find(x => x.id === club.id)!;
                setArmband(c, 'captain', id, s.world.date);
              })} />
              <PickPlayer label="Vice-capitano" value={t.viceCaptainId} players={club.players} date={save.world.date} onChange={id => updateActive(s => {
                const c = s.football!.clubs.find(x => x.id === club.id)!;
                setArmband(c, 'vice', id, s.world.date);
              })} />
              <PickPlayer label="Rigorista 1" value={t.penaltyTakers[0]} players={club.players} onChange={id => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.penaltyTakers = [id, ...c.tactics.penaltyTakers.slice(1)]; })} />
            </div>
            <div className="mt-3"><Stat label="Chimica XI" value={chem} accent={chem >= 70 ? 'ok' : chem >= 50 ? 'brand' : 'warn'} /></div>
          </Card>
          <FamiliarityCard save={save} />
          <DressingRoomCard save={save} />
          <SetPiecesCard save={save} updateActive={updateActive} />
        </div>
      </div>
    </div>
  );
}

function SetPiecesCard({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const plan = getSetPiecePlan(save);
  const routines: SetPieceRoutine[] = ['near_post', 'far_post', 'edge_box', 'short', 'direct'];
  return (
    <Card title="Piazzati" subtitle="Contano in Match Day e nella sim batch">
      <div className="space-y-2 text-sm">
        <div>
          <div className="label">Calci d'angolo</div>
          <div className="flex flex-wrap gap-1.5">
            {routines.filter(r => r !== 'direct').map(r => (
              <button key={r} className={`btn ${plan.cornerRoutine === r ? 'btn-primary' : 'btn-subtle'}`}
                onClick={() => updateActive(s => setSetPiecePlan(s, { cornerRoutine: r }))}>{routineLabel(r)}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="label">Punizioni</div>
          <div className="flex flex-wrap gap-1.5">
            {routines.filter(r => r === 'direct' || r === 'edge_box' || r === 'short').map(r => (
              <button key={r} className={`btn ${plan.freeKickRoutine === r ? 'btn-primary' : 'btn-subtle'}`}
                onClick={() => updateActive(s => setSetPiecePlan(s, { freeKickRoutine: r }))}>{routineLabel(r)}</button>
            ))}
          </div>
        </div>
        <Slider label="Enfasi piazzati" value={plan.emphasis} onChange={v => updateActive(s => setSetPiecePlan(s, { emphasis: v }))} />
      </div>
    </Card>
  );
}

function styleLabel(s: string): string {
  return ({ possession: 'Possesso', pressing: 'Pressing', counter: 'Contropiede', defensive: 'Difensivo', balanced: 'Equilibrato', attacking: 'Offensivo' } as Record<string, string>)[s] ?? s;
}

function Slider({ label, value, onChange, accent = 'brand' }: { label: string; value: number; onChange: (v: number) => void; accent?: 'brand' | 'ok' | 'warn' | 'bad' }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-ink-muted mb-1"><span>{label}</span><span>{value}</span></div>
      <input type="range" min={0} max={100} value={value} onChange={e => onChange(Number(e.target.value))} className="w-full accent-accent" />
    </div>
  );
}

function PickPlayer({ label, value, players, onChange, date }: { label: string; value?: string; players: FootPlayer[]; onChange: (id: string) => void; date?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="input" value={value ?? ''} onChange={e => onChange(e.target.value)}>
        {players.slice().sort((a, b) => (date ? leadershipScore(b, date) - leadershipScore(a, date) : b.overall - a.overall)).map(p => (
          <option key={p.id} value={p.id}>
            {p.firstName} {p.lastName} ({p.position}, {p.overall}{date ? ` · lead ${leadershipScore(p, date)}` : ''})
          </option>
        ))}
      </select>
    </label>
  );
}

function FamiliarityCard({ save }: { save: Save }) {
  const fam = getFamiliarity(save);
  if (!fam) return null;
  const mul = familiarityMatchMultiplier(save);
  const delta = Math.round((mul - 1) * 1000) / 10;
  return (
    <Card title="Familiarità tattica" subtitle={`${fam.formation} · ${fam.style} · ${fam.weeksOnPlan} sett`}>
      <div className="space-y-2 text-sm">
        <div>
          <div className="flex justify-between text-xs text-ink-muted mb-0.5"><span>Modulo</span><span>{fam.formationScore}</span></div>
          <ProgressBar value={fam.formationScore} accent={fam.formationScore >= 70 ? 'ok' : fam.formationScore >= 50 ? 'brand' : 'warn'} />
        </div>
        <div>
          <div className="flex justify-between text-xs text-ink-muted mb-0.5"><span>Stile</span><span>{fam.styleScore}</span></div>
          <ProgressBar value={fam.styleScore} accent={fam.styleScore >= 70 ? 'ok' : fam.styleScore >= 50 ? 'brand' : 'warn'} />
        </div>
        <Stat label="Effetto XI" value={`${delta >= 0 ? '+' : ''}${delta}%`} accent={delta >= 0 ? 'ok' : 'warn'} />
        <p className="text-xs text-ink-muted">{familiarityHint(fam)}</p>
        <p className="text-[11px] text-ink-dim">Allenamento “Tattico” accelera l'assimilazione.</p>
      </div>
    </Card>
  );
}

function DressingRoomCard({ save }: { save: Save }) {
  const club = useClub(save);
  if (!club) return null;
  const report = dressingRoomReport(club, save.world.date);
  const boostPct = Math.round((report.matchBoost - 1) * 1000) / 10;
  return (
    <Card title="Spogliatoio" subtitle={report.captain ? `C ${report.captain.lastName}${report.vice ? ` · VC ${report.vice.lastName}` : ''}` : 'Senza capitano'}>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <Stat label="Coesione" value={report.cohesion} accent={report.cohesion >= 70 ? 'ok' : report.cohesion >= 50 ? 'brand' : 'warn'} />
        <Stat label="Boost XI" value={`${boostPct >= 0 ? '+' : ''}${boostPct}%`} accent={boostPct >= 2 ? 'ok' : boostPct < 0 ? 'bad' : 'brand'} />
      </div>
      <ProgressBar value={report.cohesion} accent={report.cohesion >= 70 ? 'ok' : report.cohesion >= 50 ? 'brand' : 'warn'} />
      <ul className="mt-2 space-y-1 text-xs text-ink-muted">
        {report.notes.map((n, i) => <li key={i}>• {n}</li>)}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  TRAINING
 *  ========================================================================= */
function TrainingSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const plan = getTrainingPlan(save);
  const club = useClub(save);

  if (save.sport === 'f1') {
    const me = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    const focus = plan.f1 ?? 'recovery';
    return (
      <Card title="Piano settimanale pilota" subtitle="Si applica al prossimo avanzamento di 7 giorni">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3">
          {(['simulator', 'fitness', 'tyre_mgmt', 'starts', 'recovery'] as const).map(f => (
            <button key={f} className={`btn ${focus === f ? 'btn-primary' : 'btn-subtle'}`} onClick={() => {
              updateActive(s => setTrainingPlan(s, { f1: f as F1Focus }));
            }}>{f1Label(f)}</button>
          ))}
        </div>
        {me && <div className="grid grid-cols-3 gap-2"><Stat label="Fatica" value={Math.round(me.fatigue)} /><Stat label="Forma" value={me.form > 0 ? `+${me.form}` : me.form} /><Stat label="Morale" value={Math.round(me.morale)} /></div>}
        <p className="text-sm text-ink-muted mt-3">{plan.lastNote ?? 'Nessuna sessione ancora applicata. Avanza una settimana.'}</p>
      </Card>
    );
  }

  if (save.sport === 'tennis') {
    const me = useControlledTennisPlayer(save);
    const focus = plan.tennis ?? 'recovery';
    return (
      <Card title="Piano settimanale tennis" subtitle="Carico e recupero sul tick settimanale">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
          {(['serve', 'return', 'endurance', 'mental', 'recovery'] as const).map(f => (
            <button key={f} className={`btn ${focus === f ? 'btn-primary' : 'btn-subtle'}`} onClick={() => {
              updateActive(s => setTrainingPlan(s, { tennis: f as TennisFocus }));
            }}>{tennisLabel(f)}</button>
          ))}
        </div>
        {me && <div className="grid grid-cols-3 gap-2"><Stat label="Fatica" value={Math.round(me.fatigue)} /><Stat label="Forma" value={me.form > 0 ? `+${me.form}` : me.form} /><Stat label="Confidenza" value={Math.round(me.confidence)} /></div>}
        <p className="text-sm text-ink-muted mt-3">{plan.lastNote ?? 'Il piano parte dal prossimo +1 settimana.'}</p>
      </Card>
    );
  }

  const focus = plan.football ?? 'recovery';
  const athlete = !club ? save.football?.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId) : undefined;
  const foci = (club
    ? (['recovery','intensity','tactics','technical','physical','defense','attack','possession'] as const)
    : (['recovery','attack','technical','physical','defense'] as const));
  return (
    <Card title={club ? 'Piano settimanale squadra' : 'Piano individuale'} subtitle="Un solo focus a settimana. I click non alzano gli attributi.">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {foci.map(f => (
          <button key={f} onClick={() => {
            updateActive(s => {
              setTrainingPlan(s, { football: f as FootFocus });
              s.flags.trainingFocus = f;
            });
          }} className={`btn ${focus === f ? 'btn-primary' : 'btn-subtle'}`}>{footLabel(f)}</button>
        ))}
      </div>
      {athlete && <div className="grid grid-cols-3 gap-2 mb-3"><Stat label="OVR" value={athlete.overall} accent="brand" /><Stat label="Fatica" value={Math.round(athlete.fatigue)} /><Stat label="Fase" value={careerPhase(ageFromBirth(athlete.birthDate, save.world.date), 'football')} /></div>}
      <p className="text-sm text-ink-muted">{plan.lastNote ?? 'Avanza una settimana per applicare il piano. I giovani in rising crescono di più, il potenziale è un tetto.'}</p>
    </Card>
  );
}

/* =========================================================================
 *  TRANSFERS (mercato)
 *  ========================================================================= */
function TransfersSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const [tab, setTab] = useState<'clubs' | 'free' | 'sell' | 'offers' | 'loans'>('clubs');
  const [filter, setFilter] = useState('all');
  const [msg, setMsg] = useState('');
  const club = useClub(save);
  if (!club) return <MercatoPlayerView save={save} updateActive={updateActive} />;

  const win = getTransferWindow(save);
  const freeAgents = save.football!.freeAgents
    .filter(p => filter === 'all' ? true : posGroup(p.position) === filter)
    .sort((a, b) => b.overall - a.overall).slice(0, 40);
  const market = marketPlayers(save, { max: 40, minOvr: 64, excludeClubId: club.id })
    .filter(x => filter === 'all' ? true : posGroup(x.player.position) === filter);
  const offers = getOffers(save).filter(o => o.status === 'countered' || o.status === 'pending');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <Badge tone={win.open ? 'ok' : 'warn'}>{win.label}</Badge>
        <span className="text-xs text-ink-muted">{win.daysHint}</span>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        {([
          ['clubs', 'Club-to-club'],
          ['free', 'Free agent'],
          ['sell', 'Cedi'],
          ['loans', 'Prestiti'],
          ['offers', `Trattative (${offers.length})`],
        ] as const).map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'subtle'} onClick={() => setTab(id)}>{label}</Button>
        ))}
        <select className="input max-w-[10rem] ml-auto" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">Tutti</option><option value="GK">Portieri</option><option value="DEF">Difensori</option><option value="MID">Centrocampisti</option><option value="ATT">Attaccanti</option>
        </select>
      </div>
      {msg && <div className="text-sm text-accent">{msg}</div>}
      <Card title={tab === 'clubs' ? 'Mercato club · agenti & clausole' : tab === 'free' ? 'Free agent' : tab === 'sell' ? 'Cedi giocatori' : tab === 'loans' ? 'Prestiti prima squadra' : 'Trattative aperte'}
        subtitle={`Budget: ${formatMoney(save.finances.transferBudget)} · ${win.open ? 'finestra aperta' : 'fuori sessione'}`}>
        {tab === 'offers' && (
          <ul className="space-y-2 text-sm">
            {offers.length === 0 && <EmptyState title="Nessuna trattativa aperta" />}
            {offers.map(o => {
              const p = save.football!.clubs.flatMap(c => c.players).find(x => x.id === o.playerId);
              return (
                <li key={o.id} className="border border-line-soft rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{p ? `${p.firstName} ${p.lastName}` : o.playerId}</div>
                    <div className="text-xs text-ink-muted">
                      Offerta {formatMoney(o.bid)}{o.counterBid ? ` · Controfferta ${formatMoney(o.counterBid)}` : ''} · {o.status}
                      {o.agentName ? ` · Agente ${o.agentName}` : ''}
                    </div>
                    {o.clauses && <div className="text-[11px] text-accent mt-0.5">{clauseSummary(o.clauses)}</div>}
                    {o.playerHappiness != null && <div className="text-[11px] text-ink-muted">Gradimento giocatore: {o.playerHappiness}%</div>}
                  </div>
                  <div className="flex gap-2">
                    {o.status === 'countered' && (
                      <Button variant="primary" onClick={() => updateActive(s => {
                        const r = acceptCounter(s, o.id);
                        setMsg(r.message);
                      })}>Accetta controfferta</Button>
                    )}
                    <Button variant="subtle" onClick={() => updateActive(s => { rejectOffer(s, o.id); setMsg('Trattativa chiusa'); })}>Rifiuta</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {tab === 'sell' && (
          <ul className="space-y-2 text-sm">
            {club.players.slice().sort((a, b) => a.overall - b.overall).slice(0, 30).map(p => (
              <li key={p.id} className="flex items-center justify-between border-b border-line-soft py-1.5 gap-2">
                <span>{p.firstName} {p.lastName} · {p.position} · OVR {p.overall}</span>
                <div className="flex gap-1">
                  <Button variant="subtle" disabled={!canLoanOut(save, p.id).ok} onClick={() => updateActive(s => {
                    setMsg(loanOut(s, p.id, new Rng(`${s.id}:sloan:${p.id}`)).message);
                  })}>Prestito</Button>
                  <Button onClick={() => updateActive(s => {
                    listPlayerForSale(s, p.id);
                    setMsg(`${p.lastName} messo sul mercato`);
                  })}>Metti in vendita</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {tab === 'free' && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead><tr className="text-xs uppercase text-ink-muted border-b border-line"><th className="text-left px-2 py-2">Giocatore</th><th className="px-2 py-2">OVR</th><th className="text-right px-2 py-2">Valore</th><th /></tr></thead>
              <tbody>
                {freeAgents.map(p => (
                  <tr key={p.id} className="border-b border-line-soft">
                    <td className="px-2 py-2">{p.firstName} {p.lastName} <Badge tone="soft">{p.position}</Badge></td>
                    <td className="px-2 py-2 text-center">{p.overall}</td>
                    <td className="px-2 py-2 text-right">{formatMoney(p.value)}</td>
                    <td className="px-2 py-2 text-right">
                      <Button variant="primary" disabled={p.value > save.finances.transferBudget} onClick={() => updateActive(s => {
                        const c = s.football!.clubs.find(x => x.id === club.id)!;
                        const idx = s.football!.freeAgents.findIndex(x => x.id === p.id);
                        if (idx < 0) return;
                        const pl = s.football!.freeAgents.splice(idx, 1)[0];
                        c.players.unshift(pl);
                        c.squadValue += pl.value;
                        s.finances.transferBudget -= pl.value;
                        s.finances.balance -= pl.value;
                        s.football!.transfers.unshift({ id: uid('t'), date: s.world.date, from: 'Free agent', to: c.name, playerId: pl.id, fee: pl.value, loan: false });
                        s.news.unshift({ id: uid('news'), date: s.world.date, sport: 'football', headline: `Colpo di mercato: ${pl.firstName} ${pl.lastName} firma con il ${c.name}.`, body: '', category: 'transfer', scope: 'career' });
                        setMsg(`Firmato ${pl.lastName}`);
                      })}>Firma</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tab === 'loans' && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-ink-muted">Prestiti di prima squadra: fee immediata, ospite al 50% dello stipendio, rientro a fine durata o su richiamo.</p>
            {(() => {
              const loans = getSeniorLoans(save);
              const out = loans.filter(l => l.parentClubId === club.id);
              const inn = loans.filter(l => l.hostClubId === club.id && l.parentClubId !== club.id);
              return (
                <>
                  <div className="font-medium">In uscita · {out.length}</div>
                  {out.length === 0 && <div className="text-ink-muted text-xs">Nessun prestito in uscita. Usa Cedi → Prestito.</div>}
                  <ul className="space-y-1">
                    {out.map(l => (
                      <li key={l.playerId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
                        <div>
                          <div>{l.playerName} · {l.position} · {l.hostClubName}</div>
                          <div className="text-[11px] text-ink-muted">{l.weeksLeft} sett · {l.apps} pres · +{l.ovrGain} OVR · fee {formatMoney(l.fee)}</div>
                        </div>
                        <Button variant="subtle" onClick={() => updateActive(s => setMsg(recallSeniorLoan(s, l.playerId).message))}>Richiamo</Button>
                      </li>
                    ))}
                  </ul>
                  <div className="font-medium pt-2">In entrata · {inn.length}</div>
                  {inn.length === 0 && <div className="text-ink-muted text-xs">Nessun prestito in rosa.</div>}
                  <ul className="space-y-1">
                    {inn.map(l => (
                      <li key={l.playerId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
                        <span>{l.playerName} · da {l.parentClubName}</span>
                        <span className="text-xs text-ink-muted">{l.weeksLeft} sett</span>
                      </li>
                    ))}
                  </ul>
                </>
              );
            })()}
            <div className="font-medium pt-2">Mercato prestiti</div>
            <ul className="space-y-1">
              {loanableTargets(save).slice(0, 18).map(({ player: p, club: sc, fee }) => (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
                  <span className="truncate">{p.firstName} {p.lastName} · {p.position} {p.overall} · {sc.shortName}</span>
                  <Button variant="primary" disabled={fee > save.finances.transferBudget} onClick={() => updateActive(s => setMsg(loanIn(s, p.id).message))}>
                    Prendi {formatMoney(fee)}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {tab === 'clubs' && (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead><tr className="text-xs uppercase text-ink-muted border-b border-line">
                <th className="text-left px-2 py-2">Giocatore</th><th className="px-2 py-2">Club</th><th className="px-2 py-2">OVR</th>
                <th className="text-right px-2 py-2">Chiede</th><th className="px-2 py-2" /></tr></thead>
              <tbody>
                {market.map(({ player: p, club: sc, askPrice }) => (
                  <tr key={p.id} className="border-b border-line-soft row-hover">
                    <td className="px-2 py-2"><div className="flex items-center gap-2"><Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={22} /><span>{p.firstName} {p.lastName}</span><Badge tone="soft">{p.position}</Badge></div></td>
                    <td className="px-2 py-2 text-ink-muted text-xs">{sc.shortName}</td>
                    <td className="px-2 py-2 text-center font-bold">{p.overall}</td>
                    <td className="px-2 py-2 text-right">{formatMoney(askPrice)}</td>
                    <td className="px-2 py-2 text-right">
                      <Button variant="primary" disabled={askPrice > save.finances.transferBudget} onClick={() => updateActive(s => {
                        const bid = Math.round(askPrice * 0.92);
                        const r = placeBid(s, p.id, club.id, bid, Math.round(p.wage * 1.1), 3, new Rng(`${s.id}:bid:${p.id}`));
                        setMsg(r.message);
                      })}>Offri 92%</Button>
                      <Button className="ml-1" variant="subtle" disabled={askPrice * 1.05 > save.finances.transferBudget} onClick={() => updateActive(s => {
                        const r = placeBid(s, p.id, club.id, Math.round(askPrice * 1.05), Math.round(p.wage * 1.15), 4, new Rng(`${s.id}:bid2:${p.id}`));
                        setMsg(r.message);
                      })}>Offri 105%</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {save.football!.transfers.length > 0 && (
        <Card title="Storico trasferimenti">
          <ul className="text-sm space-y-1">
            {save.football!.transfers.slice(0, 12).map(t => (
              <li key={t.id} className="flex justify-between border-b border-line-soft py-1">
                <span className="text-ink-muted">{t.from} → {t.to}{t.loan ? ' · prestito' : ''}</span>
                <span>{formatMoney(t.fee)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function MercatoPlayerView({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const cp = controlledPlayer(save);
  const st = getPlayerCareer(save);
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-4">
      <Card title="Mercato" subtitle="Il tuo agente monitora le offerte">
        {cp ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Valore" value={formatMoney(cp.value)} accent="brand" />
              <Stat label="Stipendio" value={formatMoney(cp.wage)} />
              <Stat label="Contratto" value={cp.contractUntil} />
              <Stat label="Clausola" value={cp.releaseClause ? formatMoney(cp.releaseClause) : '—'} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Happiness" value={Math.round(st.happiness)} accent={st.happiness >= 60 ? 'ok' : 'warn'} />
              <Stat label="Media heat" value={Math.round(st.mediaHeat)} />
            </div>
            {st.transferListed ? (
              <div className="flex flex-wrap gap-2 items-center">
                <Badge tone="warn">In lista trasferimenti</Badge>
                <Button variant="subtle" onClick={() => updateActive(s => { cancelTransferRequest(s); setMsg('Richiesta ritirata'); })}>Ritira richiesta</Button>
              </div>
            ) : (
              <Button variant="primary" onClick={() => updateActive(s => setMsg(requestTransfer(s).message))}>
                Chiedi di essere ceduto
              </Button>
            )}
            {msg && <div className="text-xs text-accent">{msg}</div>}
            <p className="text-sm text-ink-muted">A fine stagione, se il contratto è in scadenza, riceverai decisioni di rinnovo. I club IA possono offrirti un trasferimento via notifiche.</p>
          </div>
        ) : <EmptyState title="Profilo giocatore non trovato" />}
      </Card>
    </div>
  );
}

/* =========================================================================
 *  SCOUTING
 *  ========================================================================= */
function ScoutingSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const credits = getScoutCredits(save);
  const youth = save.football!.youthPool.slice(0, 20);
  const marketSample = save.football!.freeAgents.slice().sort((a, b) => b.overall - a.overall).slice(0, 15);
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-4">
      <Card title="Rete scouting" subtitle={`Crediti report: ${credits}`}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { const r = buyScoutPack(s); setMsg(r.message); })}>+3 report (150k)</Button>}
      >
        <p className="text-sm text-ink-muted mb-2">I giocatori non osservati mostrano solo stime. Spendi un credito per svelare OVR, POT e skills.</p>
        {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Talenti primavera">
          <ul className="space-y-2 text-sm">
            {youth.map(p => {
              const fog = fogPlayer(save, p);
              return (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft pb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar seed={p.id} size={28} label={p.firstName[0] + p.lastName[0]} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{fog.revealed ? `${p.firstName} ${p.lastName}` : `${p.firstName[0]}. ${p.lastName}`}</div>
                      <div className="text-xs text-ink-muted">{p.position} · {ageAt(p.birthDate, save.world.date)}a</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge tone={fog.revealed ? 'brand' : 'soft'}>OVR {fog.overall}</Badge>
                    <div className="text-xs text-ink-muted mt-1">POT {fog.potential}</div>
                    {!fog.revealed && (
                      <Button className="mt-1" variant="ghost" disabled={credits <= 0} onClick={() => updateActive(s => {
                        const r = scoutPlayer(s, p.id); setMsg(r.message);
                      })}>Osserva</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Free agent da osservare">
          <ul className="space-y-2 text-sm">
            {marketSample.map(p => {
              const fog = fogPlayer(save, p);
              return (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft pb-2">
                  <div>
                    <div className="font-medium">{p.firstName} {p.lastName}</div>
                    <div className="text-xs text-ink-muted">{p.position} · val. {String(fog.value)}</div>
                  </div>
                  <div className="text-right">
                    <Badge tone={fog.revealed ? 'ok' : 'soft'}>{fog.revealed ? `OVR ${fog.overall}` : `~${fog.overall}`}</Badge>
                    {!isScouted(save, p.id) && (
                      <Button className="mt-1" variant="ghost" disabled={credits <= 0} onClick={() => updateActive(s => {
                        setMsg(scoutPlayer(s, p.id).message);
                      })}>Report</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/* =========================================================================
 *  YOUTH
 *  ========================================================================= */
function YouthSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const club = useClub(save)!;
  const [msg, setMsg] = useState('');
  const loans = getYouthLoans(save);
  const grade = academyGrade(save);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Voto academy" value={grade.grade} accent="brand" />
        <Stat label="Score" value={grade.score} />
        <Stat label="Primavera" value={save.football!.youthPool.length} />
        <Stat label="In prestito" value={loans.length} />
      </div>
      <p className="text-xs text-ink-muted">{grade.note}</p>
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <Card title="Settore giovanile" subtitle="Promuovi in prima squadra o manda in prestito a maturare">
        <ul className="space-y-2 text-sm">
          {save.football!.youthPool.slice(0, 25).map(p => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b border-line-soft pb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={28} />
                <div className="min-w-0">
                  <div className="font-medium truncate">{p.firstName} {p.lastName}</div>
                  <div className="text-xs text-ink-muted">{p.position} · {ageAt(p.birthDate, save.world.date)}a · OVR {p.overall} · POT {p.potential}</div>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="subtle" onClick={() => updateActive(s => {
                  setMsg(loanYouth(s, p.id, new Rng(`${s.id}:loan:${p.id}`)).message);
                })}>Prestito</Button>
                <Button onClick={() => updateActive(s => {
                  setMsg(promoteYouth(s, p.id).message);
                })}>Promuovi</Button>
              </div>
            </li>
          ))}
          {save.football!.youthPool.length === 0 && <EmptyState title="Primavera vuota" hint="I talenti arrivano a fine stagione." />}
        </ul>
      </Card>
      {loans.length > 0 && (
        <Card title="Prestiti attivi">
          <ul className="space-y-2 text-sm">
            {loans.map(l => (
              <li key={l.playerId} className="flex items-center justify-between border-b border-line-soft pb-2">
                <div>
                  <div className="font-medium">{l.playerName}</div>
                  <div className="text-xs text-ink-muted">{l.hostClubName} · {l.apps} pres · {l.goals} gol · +{l.ovrGain} OVR · {l.weeksLeft} sett</div>
                </div>
                <Button variant="ghost" onClick={() => updateActive(s => { setMsg(recallLoan(s, l.playerId).message); })}>Richiama</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <span className="hidden">{club.name}</span>
    </div>
  );
}

/* =========================================================================
 *  STAFF
 *  ========================================================================= */
function StaffSection({ save, updateActive }: { save: Save; updateActive?: (m: (s: Save) => void) => void }) {
  const club = useClub(save);
  const [msg, setMsg] = useState('');
  if (save.tennis && updateActive) {
    return <TennisStaffPanel save={save} updateActive={updateActive} />;
  }
  if (save.tennis) {
    return <Card title="Staff"><EmptyState title="Staff tennis non disponibile" /></Card>;
  }

  if (save.f1 && save.teamId && updateActive) {
    const team = useTeam(save)!;
    const cands = getStaffCandidates(save) as F1StaffMember[];
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={`Staff · ${team.name}`} subtitle="Organico tecnico">
          <ul className="space-y-2 text-sm">
            {team.staff.map(s => (
              <li key={s.id} className="flex items-center justify-between border-b border-line-soft pb-2">
                <div>
                  <div className="font-medium">{s.firstName} {s.lastName}</div>
                  <div className="text-xs text-ink-muted">{f1RoleLabel(s.role)} · liv.{s.level}</div>
                </div>
                <Button variant="ghost" onClick={() => updateActive(sv => fireF1Staff(sv, s.id))}>Licenzia</Button>
              </li>
            ))}
            {team.staff.length === 0 && <EmptyState title="Nessuno staff" />}
          </ul>
        </Card>
        <Card title="Mercato staff" subtitle="Candidati disponibili"
          actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshStaffCandidates(s, new Rng(`${s.id}:stf`)); setMsg('Lista aggiornata'); })}>Refresh</Button>}
        >
          {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
          <ul className="space-y-2 text-sm">
            {cands.map(c => (
              <li key={c.id} className="flex items-center justify-between border-b border-line-soft pb-2">
                <div>
                  <div className="font-medium">{c.firstName} {c.lastName}</div>
                  <div className="text-xs text-ink-muted">{f1RoleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
                </div>
                <Button onClick={() => updateActive(s => setMsg(hireF1Staff(s, c).message))}>Assumi</Button>
              </li>
            ))}
            {cands.length === 0 && <EmptyState title="Nessun candidato" hint="Clicca Refresh per generare offerte." />}
          </ul>
        </Card>
      </div>
    );
  }

  if (!club || !updateActive) return null;
  const cands = getStaffCandidates(save) as FootStaffMember[];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title={`Staff · ${club.name}`} subtitle={`${club.staff.length} membri`}>
        <ul className="space-y-2 text-sm">
          {club.staff.map(s => (
            <li key={s.id} className="flex items-center justify-between border-b border-line-soft pb-2">
              <div>
                <div className="font-medium">{s.firstName} {s.lastName}</div>
                <div className="text-xs text-ink-muted">{footRoleLabel(s.role)} · liv.{s.level} · fino {s.contractUntil}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-ink-muted text-xs">{formatMoney(s.wage)}/a</span>
                <Button variant="ghost" onClick={() => updateActive(sv => setMsg(fireFootStaff(sv, s.id).message))}>Licenzia</Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Mercato staff" subtitle="Assumi specialisti"
        actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshStaffCandidates(s, new Rng(`${s.id}:stf`)); setMsg('Lista aggiornata'); })}>Refresh</Button>}
      >
        {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
        <ul className="space-y-2 text-sm">
          {cands.map(c => (
            <li key={c.id} className="flex items-center justify-between border-b border-line-soft pb-2">
              <div>
                <div className="font-medium">{c.firstName} {c.lastName}</div>
                <div className="text-xs text-ink-muted">{footRoleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
              </div>
              <Button onClick={() => updateActive(s => setMsg(hireFootStaff(s, c).message))}>Assumi</Button>
            </li>
          ))}
          {cands.length === 0 && <EmptyState title="Nessun candidato" hint="Clicca Refresh." />}
        </ul>
      </Card>
    </div>
  );
}

/* =========================================================================
 *  STANDINGS
 *  ========================================================================= */
function StandingsSection({ save }: { save: Save }) {
  const me = useControlledTennisPlayer(save);
  if (save.sport === 'football') {
    const league = save.football!.competitions.find(c => c.kind === 'league' && c.clubs.includes(save.clubId!)) ?? save.football!.competitions.find(c => c.kind === 'league')!;
    const standings = currentStandings(save, league.id);
    return (
      <Card title={`Classifica · ${league.name}`} subtitle={`${standings.length} squadre`}>
        <table className="min-w-full text-sm">
          <thead><tr className="text-xs uppercase text-ink-muted border-b border-line"><th className="text-left font-medium px-2 py-2">#</th><th className="text-left px-2 py-2">Squadra</th><th className="px-2 py-2">G</th><th className="px-2 py-2">V</th><th className="px-2 py-2">N</th><th className="px-2 py-2">P</th><th className="px-2 py-2">GF</th><th className="px-2 py-2">GS</th><th className="px-2 py-2 text-ink font-bold">Pt</th></tr></thead>
          <tbody>
            {standings.map((s, i) => {
              const c = save.football!.clubs.find(cl => cl.id === s.clubId)!;
              const mine = s.clubId === save.clubId;
              return <tr key={s.clubId} className={`border-b border-line-soft ${mine ? 'bg-accent/10' : ''}`}>
                <td className="px-2 py-2 text-ink-muted">{i + 1}</td>
                <td className="px-2 py-2"><div className="flex items-center gap-2"><Avatar kind="club" seed={c.id} label={c.shortName} size={22} ring={c.color} /><span className={mine ? 'font-semibold' : ''}>{c.name}</span></div></td>
                <td className="px-2 py-2 text-center">{s.played}</td><td className="px-2 py-2 text-center">{s.won}</td><td className="px-2 py-2 text-center">{s.drawn}</td><td className="px-2 py-2 text-center">{s.lost}</td><td className="px-2 py-2 text-center">{s.gf}</td><td className="px-2 py-2 text-center">{s.ga}</td><td className="px-2 py-2 text-center font-bold">{s.pts}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </Card>
    );
  }
  if (save.sport === 'f1') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Campionato piloti">
          <ol className="space-y-1 text-sm">
            {championshipDriverStandings(save).map((s, i) => (
              <li key={s.driver.id} className={`flex items-center gap-2 px-2 py-1.5 rounded ${s.driver.id === save.controlledAthleteId ? 'bg-accent/15' : ''}`}>
                <span className="w-5 text-ink-muted">{i + 1}</span>
                <Avatar kind="person" seed={s.driver.id} label={s.driver.firstName[0] + s.driver.lastName[0]} size={22} />
                <span className="flex-1 truncate">{s.driver.firstName} {s.driver.lastName}</span>
                <span className="text-ink">{s.points}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Campionato costruttori">
          <ol className="space-y-1 text-sm">
            {championshipConstructorStandings(save).map((s, i) => (
              <li key={s.team.id} className="flex items-center gap-2 px-2 py-1.5">
                <span className="w-5 text-ink-muted">{i + 1}</span>
                <Avatar kind="team" seed={s.team.id} label={s.team.shortName} size={30} ring={s.team.color} src={s.team.logo_url} />
                <span className="flex-1 truncate">{s.team.name}</span>
                <span className="text-ink">{s.points}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    );
  }
  // tennis
  return (
    <Card title="Ranking ATP" subtitle="Aggiornato live a ogni round dei tornei">
      {me && (
        <div className="flex flex-wrap gap-2 mb-2 text-xs text-ink-muted">
          <span>{me.firstName} {me.lastName} · #{me.ranking} · {me.rankingPoints} pt</span>
          <span>· difendi <span className="text-amber-300 font-semibold">{totalPointsToDefend(me)} pt</span></span>
          <span>· race {me.racePoints} pt</span>
        </div>
      )}
      <ol className="space-y-1 text-sm">
        {save.tennis!.players.slice(0, 50).map((p, i) => (
          <li key={p.id} className={`flex items-center gap-2 px-2 py-1.5 rounded ${p.id === save.controlledAthleteId || p.id === save.coachCareerId ? 'bg-accent/10' : ''}`}>
            <span className="w-8 text-ink-muted">#{i + 1}</span>
            <Avatar kind="person" seed={p.id} label={p.firstName[0] + p.lastName[0]} size={22} />
            <span className="flex-1 truncate">{p.firstName} {p.lastName}</span>
            <span className="w-12 text-ink">{p.rankingPoints}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/* =========================================================================
 *  FIXTURES (risultati)
 *  ========================================================================= */
function FixturesSection({ save }: { save: Save }) {
  if (save.sport === 'football') {
    const mine = save.football!.clubs.find(c => c.id === save.clubId);
    const all = save.football!.competitions.flatMap(c => c.schedule).filter(m => m.played && (mine ? (m.homeId === mine.id || m.awayId === mine.id) : true)).sort((a, b) => (a.date < b.date ? 1 : -1));
    return (
      <Card title="Ultimi risultati">
        <ul className="space-y-1 text-sm">
          {all.slice(0, 60).map(m => {
            const h = save.football!.clubs.find(c => c.id === m.homeId)!;
            const a = save.football!.clubs.find(c => c.id === m.awayId)!;
            const comp = save.football!.competitions.find(c => c.id === m.competition);
            const cup = comp?.kind === 'cup';
            return <li key={m.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-line-soft">
              <span className="text-ink-muted text-xs w-16 shrink-0">{dateLabel(m.date)}</span>
              <div className="flex items-center gap-2 flex-1 min-w-0"><span className="flex-1 text-right truncate">{h.name}</span><span className="px-2 py-0.5 rounded bg-bg-elevated font-mono whitespace-nowrap">{cup ? formatCupScore(m) : `${m.homeGoals}-${m.awayGoals}`}</span><span className="flex-1 truncate">{a.name}</span></div>
              <Badge tone={cup ? 'brand' : 'soft'}>{comp?.name ?? m.round}</Badge>
            </li>;
          })}
        </ul>
      </Card>
    );
  }
  if (save.sport === 'f1') {
    return <ResultsSection save={save} />;
  }
  // tennis - recent tournaments
  return <TournamentsSection save={save} />;
}

function cupStatusTone(s: string): 'ok' | 'bad' | 'warn' | 'brand' | 'soft' {
  if (s === 'champion') return 'ok';
  if (s === 'eliminated') return 'bad';
  if (s === 'active') return 'brand';
  return 'soft';
}

function DashboardCups({ save, setTab }: { save: Save; setTab: (id: string) => void }) {
  const runs = getCupRuns(save).filter(r => r.status !== 'not_entered');
  return (
    <Card title="Coppe" subtitle={runs.length ? `${runs.length} tornei` : 'Nessuna iscrizione'} className="lg:col-span-2">
      {runs.length === 0 ? (
        <EmptyState title="Non iscritti a coppe" hint="La coppa nazionale parte a stagione in corso; CL/EL arrivano dal piazzamento." />
      ) : (
        <ul className="space-y-2 text-sm">
          {runs.map(r => (
            <li key={r.competitionId} className="flex items-center justify-between gap-3 border-b border-line-soft pb-2">
              <div className="min-w-0">
                <div className="font-medium truncate">{r.name}</div>
                <div className="text-xs text-ink-muted">
                  {r.currentRound ?? '—'}
                  {r.nextMatch ? ` · vs ${r.nextMatch.opponentName}` : ''}
                </div>
              </div>
              <Badge tone={cupStatusTone(r.status)}>{statusLabel(r.status)}</Badge>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3"><Button variant="subtle" onClick={() => setTab('cups')}>Apri coppe</Button></div>
    </Card>
  );
}

function CupsSection({
  save, updateActive, setTab,
}: {
  save: Save;
  updateActive: (m: (s: Save) => void) => void;
  setTab: (id: string) => void;
}) {
  useEffect(() => {
    if (save.sport === 'football' && save.football && !save.football.competitions.some(c => c.cupType === 'national')) {
      updateActive(s => { ensureNationalCups(s); });
    }
  }, [save.sport, save.football, updateActive]);

  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Coppe"><EmptyState title="Disponibile solo in carriera calcio" /></Card>;
  }
  const runs = getCupRuns(save);
  const mine = runs.filter(r => r.status !== 'not_entered');
  const other = runs.filter(r => r.status === 'not_entered');
  return (
    <div className="space-y-4">
      <Card title="I tuoi cammini" subtitle={`${mine.length} coppe`}>
        {mine.length === 0 ? (
          <EmptyState title="Nessuna coppa in corso" hint="Avanza il tempo: le coppe nazionali vengono generate e CL/EL dipendono dal piazzamento." />
        ) : mine.map(r => (
          <div key={r.competitionId} className="mb-5 last:mb-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <div className="font-semibold">{r.name}</div>
                <div className="text-xs text-ink-muted">{r.cupType === 'continental' ? 'Continentale' : 'Nazionale'} · {r.currentRound ?? '—'}</div>
              </div>
              <Badge tone={cupStatusTone(r.status)}>{statusLabel(r.status)}</Badge>
            </div>
            {r.nextMatch && (
              <div className="text-xs text-ink-muted mb-2">
                Prossima: {r.nextMatch.round} · {r.nextMatch.home ? 'Casa' : 'Trasferta'} vs {r.nextMatch.opponentName} · {dateLabel(r.nextMatch.date)}
                <Button variant="subtle" className="ml-2" onClick={() => setTab('matchday')}>Match Day</Button>
              </div>
            )}
            <ol className="space-y-1 text-sm">
              {r.ties.map(t => (
                <li key={t.matchId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
                  <span className="text-xs text-ink-muted w-24 shrink-0">{t.round}</span>
                  <span className="flex-1 truncate">{t.home ? 'vs' : '@'} {t.opponentName}</span>
                  <span className="font-mono text-xs">{t.played ? t.score : dateLabel(t.date)}</span>
                  {t.played && <Badge tone={t.won ? 'ok' : 'bad'}>{t.won ? 'Passa' : 'Out'}</Badge>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </Card>
      {other.length > 0 && (
        <Card title="Altre coppe" subtitle="Non iscritti">
          <ul className="space-y-1 text-sm">
            {other.map(r => (
              <li key={r.competitionId} className="flex items-center justify-between border-b border-line-soft py-1.5">
                <span>{r.name}</span>
                <Badge tone="soft">{statusLabel(r.status)}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/* =========================================================================
 *  FINANCES
 *  ========================================================================= */
function FinancesSection({ save }: { save: Save }) {
  const ledgerChart = save.finances.ledger.slice(-16).map((e, i) => ({
    label: `${i + 1}`,
    v: e.amount,
  }));
  const balanceRun = (() => {
    let b = save.finances.balance - save.finances.ledger.slice(-16).reduce((s, e) => s + e.amount, 0);
    return save.finances.ledger.slice(-16).map((e, i) => {
      b += e.amount;
      return { label: `${i + 1}`, v: Math.round(b / 1_000_000 * 10) / 10 };
    });
  })();
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Stato finanziario">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Saldo" value={formatMoney(save.finances.balance)} accent="brand" />
          <Stat label="Budget trasferimenti" value={formatMoney(save.finances.transferBudget)} accent="ok" />
          <Stat label="Budget stipendi" value={formatMoney(save.finances.wageBudget)} />
          <Stat label="Spese/mese" value={formatMoney(save.finances.projectedMonthlyExpense)} accent="bad" />
          <Stat label="Entrate/mese" value={formatMoney(save.finances.projectedMonthlyIncome)} accent="ok" />
          <Stat label="Saldo mese" value={formatMoney(save.finances.projectedMonthlyIncome - save.finances.projectedMonthlyExpense)} accent={(save.finances.projectedMonthlyIncome - save.finances.projectedMonthlyExpense) >= 0 ? 'ok' : 'bad'} />
        </div>
      </Card>
      <Card title="Saldo (M€) — ultimi movimenti">
        <SparkLine data={balanceRun} color="#f2c14e" height={150} />
      </Card>
      <Card title="Flussi per movimento" className="lg:col-span-1">
        <SimpleBar data={ledgerChart} color="#34d399" height={150} />
      </Card>
      <Card title="Movimenti recenti">
        {save.finances.ledger.length === 0 ? <EmptyState title="Nessun movimento. Avanza il tempo per stipendi e sponsor." /> :
          <ul className="space-y-1 text-sm">
            {save.finances.ledger.slice(-16).reverse().map(e => <li key={e.id} className="flex items-center justify-between border-b border-line-soft py-1.5"><span className="text-ink-muted truncate mr-2">{e.label}</span><span className={e.amount >= 0 ? 'text-ok' : 'text-bad'}>{formatMoney(e.amount)}</span></li>)}
          </ul>}
      </Card>
    </div>
  );
}

/* =========================================================================
 *  SPONSORS
 *  ========================================================================= */
function SponsorsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const activeIds = new Set(save.sponsors.map(d => d.sponsorId));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Sponsor attivi" subtitle={`${save.sponsors.length} contratti`}>
        {save.sponsors.length === 0 ? <EmptyState title="Nessuno sponsor attivo" hint="Scegli un'offerta dal marketplace." /> :
          <ul className="space-y-3 text-sm">
            {save.sponsors.map(d => {
              const sp = save.sponsorCatalog.find(s => s.id === d.sponsorId);
              const yearsLeft = d.durationYears - (save.world.season - d.startedSeason);
              return (
                <li key={d.id} className="border border-line-soft rounded-xl p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">{sp?.name ?? d.sponsorId}</div>
                      <div className="text-xs text-ink-muted capitalize">{d.role} · {sp?.sector} · {yearsLeft}a rimaste</div>
                    </div>
                    <span className="text-ok font-semibold">{formatMoney(d.annualValue)}/a</span>
                  </div>
                  {sp && (
                    <div className="mt-2 space-y-1">
                      <div className="text-[10px] uppercase tracking-wider text-ink-dim">Obiettivi bonus</div>
                      {sp.bonusTargets.map((t, i) => (
                        <div key={i} className="flex justify-between text-xs"><span>{t.label}</span><span className="text-ok">+{formatMoney(t.reward)}</span></div>
                      ))}
                      <ul className="text-xs text-ink-muted mt-1 list-disc pl-4">
                        {sp.objectives.map((o, i) => <li key={i}>{o}</li>)}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>}
      </Card>
      <Card title="Marketplace" subtitle="Firma fino a 4 sponsor">
        <ul className="space-y-2 text-sm">
          {save.sponsorCatalog.slice(0, 16).map(sp => {
            const signed = activeIds.has(sp.id);
            return (
              <li key={sp.id} className="flex items-center justify-between border-b border-line-soft pb-2 gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{sp.name}</div>
                  <div className="text-xs text-ink-muted capitalize">{sp.sector} · {sp.durationYears} anni · bonus {sp.bonusTargets.length}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-ink text-xs">{formatMoney(sp.baseValuePerYear)}/a</span>
                  <Button disabled={signed || save.sponsors.length >= 4} onClick={() => updateActive(s => {
                    const role = s.sponsors.length === 0 ? 'title' : s.sponsors.length === 1 ? 'principal' : 'secondary';
                    signSponsorDeal(s, sp.id, role);
                  })}>{signed ? 'Attivo' : 'Firma'}</Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

/* =========================================================================
 *  CALENDAR
 *  ========================================================================= */
function CalendarSection({ save, setTab }: { save: Save; setTab?: (id: string) => void }) {
  if (save.sport === 'football') {
    const upcoming = save.football!.competitions.flatMap(c => c.schedule.map(m => ({ m, comp: c }))).filter(x => !x.m.played && x.m.date >= save.world.date && x.m.homeId !== '__tbd').sort((a, b) => (a.m.date < b.m.date ? -1 : 1)).slice(0, 36);
    return <Card title="Calendario"><ul className="space-y-1 text-sm">{upcoming.map(({ m, comp }) => <li key={m.id} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5"><span className="text-ink-muted text-xs w-16 shrink-0">{dateLabel(m.date)}</span><span className="flex-1 truncate">{save.football!.clubs.find(c => c.id === m.homeId)?.shortName} - {save.football!.clubs.find(c => c.id === m.awayId)?.shortName}</span><Badge tone={comp.kind === 'cup' ? 'brand' : 'soft'}>{comp.kind === 'cup' ? comp.name : m.round}</Badge></li>)}</ul></Card>;
  }
  if (save.sport === 'f1') {
    return (
      <div className="space-y-3">
        <Card
          title="Calendario GP"
          subtitle={`${save.f1!.calendar.length} round`}
          actions={setTab ? <Button variant="subtle" onClick={() => setTab('tracks')}>Vedi tutte le piste</Button> : undefined}
        >
          <ul className="space-y-1 text-sm">{save.f1!.calendar.map(c => { const cir = save.f1!.circuits.find(x => x.id === c.circuitId)!; return <li key={c.round} className="flex items-center justify-between border-b border-line-soft py-1.5"><span className="text-ink-muted text-xs">{dateLabel(c.date)}</span><span>{officialGpName(cir)}</span><Badge tone="soft">R{c.round}</Badge></li>; })}</ul>
        </Card>
      </div>
    );
  }
  return (
    <Card title="Calendario ATP" subtitle={`${save.tennis!.calendar.length} eventi · stagione ufficiale`}>
      <ul className="space-y-1 text-sm">
        {save.tennis!.calendar.map(c => {
          const t = save.tennis!.tournaments.find(x => x.id === c.tournamentId);
          if (!t) return null;
          const surface = t.surface === 'clay' ? 'Terra' : t.surface === 'grass' ? 'Erba' : t.indoor ? 'Indoor' : 'Hard';
          return (
            <li key={c.tournamentId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
              <span className="text-ink-muted text-xs w-[4.5rem] shrink-0">{dateLabel(c.date)}</span>
              <span className="flex-1 truncate">{t.name}<span className="text-ink-dim"> · {t.city}</span></span>
              <Badge tone={t.category === 'grand_slam' ? 'gold' : t.category === 'atp1000' ? 'brand' : 'soft'}>{categoryLabel(t.category)}</Badge>
              <span className="text-[10px] text-ink-dim w-12 text-right">{surface}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  NEWS
 *  ========================================================================= */
function NewsSection({ save }: { save: Save }) {
  return (
    <Card title="Notizie del mondo" subtitle={`${save.news.length} notizie`}>
      <ul className="space-y-2">
        {save.news.slice(0, 80).map(n => (
          <li key={n.id} className="border-l-2 border-line pl-3 py-1">
            <div className="text-sm font-medium">{n.headline}</div>
            {n.body && <div className="text-xs text-ink-muted">{n.body}</div>}
            <div className="text-[10px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
          </li>
        ))}
        {save.news.length === 0 && <EmptyState title="Nessuna notizia" />}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  HISTORY
 *  ========================================================================= */
function HistorySection({ save }: { save: Save }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Timeline carriera">
        <ul className="space-y-2 text-sm">
          {save.careerHistory.slice(0, 40).map((h, i) => <li key={i} className="flex items-center gap-3 border-b border-line-soft pb-1.5"><Badge tone="brand">Stagione {h.season}</Badge><span className="flex-1">{h.text}</span></li>)}
        </ul>
      </Card>
      {save.sport === 'football' && (() => {
        const club = useClub(save);
        return <Card title="Storico club"><ul className="space-y-2 text-sm">{(club?.history ?? []).map((h, i) => <li key={i} className="border-b border-line-soft pb-1.5"><div className="font-medium">Stagione {h.season}</div><div className="text-xs text-ink-muted">Posizione {h.leaguePos}{h.trophies.length ? ' · Trofei: ' + h.trophies.join(', ') : ''}</div></li>)}</ul></Card>;
      })()}
    </div>
  );
}

/* =========================================================================
 *  PROFILE
 *  ========================================================================= */
function ProfileSection({ save }: { save: Save }) {
  if (save.sport === 'football') {
    const cp = save.football!.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId);
    if (!cp) return <EmptyState title="Profilo non disponibile" />;
    const age = ageAt(cp.birthDate, save.world.date);
    const ovrHist = [
      ...cp.history.map((h, i) => ({ label: `S${h.season || i + 1}`, v: h.overall })),
      { label: 'Ora', v: cp.overall },
    ];
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title={`${cp.firstName} ${cp.lastName}`}>
          <div className="flex flex-col items-center text-center">
            <Avatar seed={cp.id} label={cp.firstName[0] + cp.lastName[0]} size={96} />
            <div className="mt-3 font-semibold">{cp.firstName} {cp.lastName}</div>
            <div className="text-xs text-ink-muted">{countryName(cp.nationality)} · {cp.position} · {age} anni</div>
            <div className="mt-2 flex flex-wrap gap-1 justify-center">
              <Badge tone="brand">OVR {cp.overall}</Badge>
              <Badge tone="soft">POT {cp.potential}</Badge>
              <Badge tone="soft">{careerPhase(age, 'football')}</Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <Stat label="Gol" value={cp.seasonStats.goals} accent="brand" />
            <Stat label="Assist" value={cp.seasonStats.assists} />
            <Stat label="Presenze" value={cp.seasonStats.appearances} />
            <Stat label="Media voto" value={cp.seasonStats.avgRating.toFixed(2)} />
            <Stat label="Stipendio" value={formatMoney(cp.wage)} />
            <Stat label="Valore" value={formatMoney(cp.value)} />
          </div>
        </Card>
        <Card title="Skills" className="lg:col-span-1">
          <div className="space-y-2">
            {Object.entries(cp.skills).map(([k, v]) => (
              <div key={k}><div className="flex justify-between text-xs mb-0.5"><span className="capitalize text-ink-muted">{k}</span><span>{v}</span></div><ProgressBar value={v} /></div>
            ))}
          </div>
        </Card>
        <Card title="Curva OVR carriera">
          <SparkLine data={ovrHist} color="#34d399" height={180} />
        </Card>
      </div>
    );
  }
  if (save.sport === 'f1') {
    const cd = save.f1!.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    if (!cd) return <EmptyState title="Profilo non disponibile" />;
    const ptsHist = cd.history.map((h, i) => ({ label: `S${h.season || i + 1}`, v: h.points }));
    if (cd.seasonStats.points) ptsHist.push({ label: 'Ora', v: cd.seasonStats.points });
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title={`#${cd.number} ${cd.firstName} ${cd.lastName}`}>
          <div className="flex flex-col items-center text-center mb-3">
            <Avatar seed={cd.id} label={cd.firstName[0] + cd.lastName[0]} size={96} />
            <div className="text-xs text-ink-muted mt-2">{countryName(cd.nationality)} · {ageAt(cd.birthDate, save.world.date)}a · {careerPhase(ageAt(cd.birthDate, save.world.date), 'f1')}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Punti" value={cd.seasonStats.points} accent="brand" />
            <Stat label="Vittorie" value={cd.seasonStats.wins} accent="gold" />
            <Stat label="Podi" value={cd.seasonStats.podiums} />
            <Stat label="Pole" value={cd.seasonStats.poles} />
          </div>
        </Card>
        <Card title="Skills pilota">
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(cd.skills).map(([k, v]) => <Stat key={k} label={skillLabel(k)} value={v as number} />)}
          </div>
        </Card>
        <Card title="Punti per stagione">
          <SimpleBar data={ptsHist.length ? ptsHist : [{ label: '—', v: 0 }]} color="#ff4655" height={180} />
        </Card>
      </div>
    );
  }
  const tp = useControlledTennisPlayer(save);
  if (!tp) return <EmptyState title="Profilo non disponibile" />;
  const rankHist = tp.history.map((h, i) => ({ label: `S${h.season || i + 1}`, v: Math.max(0, 100 - (h.yearEndRank || 100)) }));
  rankHist.push({ label: 'Ora', v: Math.max(0, 100 - tp.ranking) });
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title={`${tp.firstName} ${tp.lastName}`}>
        <div className="flex flex-col items-center text-center">
          <Avatar seed={tp.id} label={tp.firstName[0] + tp.lastName[0]} size={96} />
          <div className="mt-3 font-semibold">{tp.firstName} {tp.lastName}</div>
          <div className="text-xs text-ink-muted">#{tp.ranking} · {countryName(tp.nationality)} · {ageAt(tp.birthDate, save.world.date)}a</div>
          <div className="mt-2 flex gap-2 flex-wrap justify-center">
            <Badge tone="brand">OVR {tp.overall}</Badge>
            <Badge tone="soft">{styleLabelTennis(tp.style)}</Badge>
            <Badge tone="soft">{careerPhase(ageAt(tp.birthDate, save.world.date), 'tennis')}</Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Stat label="Titoli" value={tp.titles} accent="gold" />
          <Stat label="Slam" value={tp.slams} />
          <Stat label="W-L stagione" value={`${tp.seasonStats.wins}-${tp.seasonStats.losses}`} />
          <Stat label="Best rank" value={`#${tp.bestRanking}`} />
        </div>
      </Card>
      <Card title="Tecnica">
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(tp.technical).map(([k, v]) => <Stat key={k} label={labelTech(k)} value={v as number} />)}
        </div>
      </Card>
      <Card title="Indice ranking (100−rank)">
        <SparkLine data={rankHist} color="#f2c14e" height={180} />
      </Card>
    </div>
  );
}

function styleLabelTennis(s: string): string {
  return ({ aggressive_baseline: 'Aggressivo', defensive: 'Difensivo', serve_volley: 'Serve & Volley', allround: 'Completo', big_server: 'Servitore', counterpuncher: 'Counterpuncher' } as Record<string, string>)[s] ?? s;
}
const labelTechKey: Record<string, string> = { serve: 'Servizio', firstServe: '1° servizio', secondServe: '2° servizio', forehand: 'Dritto', backhand: 'Rovescio', return: 'Risposta', volley: 'Volée', smash: 'Smash', dropShot: 'Drop shot' };
function labelTech(k: string): string { return labelTechKey[k] ?? k; }
const skillLabelKey: Record<string, string> = { pureSpeed: 'Velocità pura', qualifying: 'Qualifica', race: 'Gara', tyreMgmt: 'Gestione pneumatici', overtaking: 'Sorpasso', defending: 'Difesa', consistency: 'Costanza', concentration: 'Concentrazione', pressureHandling: 'Pressione', technicalFeedback: 'Feedback' };
function skillLabel(k: string): string { return skillLabelKey[k] ?? k; }

/* =========================================================================
 *  CONTRACT
 *  ========================================================================= */
function ContractSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  let info: { role: string; annual: number; until: number; bonus?: number; release?: number; id: string; kind: 'foot' | 'f1' | 'tennis' } | null = null;
  let name = '';
  if (save.sport === 'football') {
    const cp = save.football!.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId);
    if (cp) { info = { role: cp.position, annual: cp.wage, until: cp.contractUntil, release: cp.releaseClause, id: cp.id, kind: 'foot' }; name = `${cp.firstName} ${cp.lastName}`; }
  } else if (save.sport === 'f1') {
    const cd = save.f1!.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    if (cd) { info = { role: `#${cd.number}`, annual: cd.wage, until: cd.contractUntil, bonus: cd.bonusWin, id: cd.id, kind: 'f1' }; name = `${cd.firstName} ${cd.lastName}`; }
  } else if (save.sport === 'tennis') {
    const tp = useControlledTennisPlayer(save);
    if (tp) { info = { role: `#${tp.ranking}`, annual: tp.prizeMoney ?? 0, until: save.world.year + 1, id: tp.id, kind: 'tennis' }; name = `${tp.firstName} ${tp.lastName}`; }
  }
  const yearsLeft = info ? info.until - save.world.year : 0;
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title={info ? `Contratto · ${name}` : 'Contratto'}>
        {!info ? <EmptyState title="Nessun contratto da mostrare" /> : (
          <>
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Ruolo</dt><dd>{info.role}</dd></div>
              <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Compenso annuo</dt><dd className="font-semibold">{formatMoney(info.annual)}</dd></div>
              <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Scadenza</dt><dd>{info.until} ({yearsLeft <= 0 ? 'scaduto' : `${yearsLeft}a`})</dd></div>
              {info.bonus != null && <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Bonus vittoria</dt><dd className="text-ok">{formatMoney(info.bonus)}</dd></div>}
              {info.release != null && <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Clausola</dt><dd>{formatMoney(info.release)}</dd></div>}
            </dl>
            {(info.kind === 'foot' || info.kind === 'f1') && yearsLeft <= 1 && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => updateActive(s => {
                  if (info!.kind === 'foot' && s.football) {
                    const p = s.football.clubs.flatMap(c => c.players).find(x => x.id === info!.id);
                    if (!p) return;
                    p.wage = Math.round(p.wage * 1.12);
                    p.contractUntil = s.world.year + 3;
                    p.morale = clamp(p.morale + 10, 0, 100);
                    s.news.unshift({ id: uid('news'), date: s.world.date, sport: 'football', headline: `${p.firstName} ${p.lastName} rinnova per 3 anni.`, body: '', category: 'contract', scope: 'career' });
                  }
                  if (info!.kind === 'f1' && s.f1) {
                    const d = s.f1.teams.flatMap(t => t.drivers).find(x => x.id === info!.id);
                    if (!d) return;
                    d.wage = Math.round(d.wage * 1.15);
                    d.contractUntil = s.world.year + 2;
                    d.morale = clamp(d.morale + 10, 0, 100);
                    s.news.unshift({ id: uid('news'), date: s.world.date, sport: 'f1', headline: `${d.firstName} ${d.lastName} rinnova con la scuderia.`, body: '', category: 'contract', scope: 'career' });
                  }
                })}>Proponi rinnovo</Button>
                <Button variant="subtle" onClick={() => updateActive(s => {
                  if (info!.kind === 'foot' && s.football) {
                    const p = s.football.clubs.flatMap(c => c.players).find(x => x.id === info!.id);
                    if (!p) return;
                    const ask = Math.round(p.wage * 1.35);
                    s.decisions.push({
                      id: uid('dec'), kind: 'contract_offer', title: 'Controfferta in corso',
                      body: `Hai chiesto ${ask.toLocaleString('it-IT')} €/anno. Il club valuterà.`,
                      options: [
                        { id: 'accept', label: 'Accetta proposta club (+12%)' },
                        { id: 'reject', label: 'Ritira richiesta' },
                      ],
                      payload: { playerId: p.id, wage: Math.round(p.wage * 1.12), years: 3, kind: 'player_renewal' },
                    });
                  }
                })}>Controfferta +35%</Button>
              </div>
            )}
          </>
        )}
      </Card>
      <Card title="Decisioni contratto">
        {save.decisions.filter(d => d.kind === 'contract_offer').length === 0
          ? <EmptyState title="Nessuna trattativa aperta" hint="Le scadenze generano offerte automaticamente a fine stagione." />
          : <DecisionsPanel save={{ ...save, decisions: save.decisions.filter(d => d.kind === 'contract_offer') }} updateActive={updateActive} />}
      </Card>
    </div>
  );
}

/* =========================================================================
 *  RIVALRY
 *  ========================================================================= */
function RivalrySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const rivalries = getRivalries(save);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Rivalità" subtitle="Impatto su morale e intensità" actions={
        <Button variant="subtle" onClick={() => updateActive(s => { ensureRivalries(s, new Rng(`${s.id}:riv-force`)); })}>Genera rivalità</Button>
      }>
        {rivalries.length === 0 ? <EmptyState title="Nessuna rivalità ancora" hint="Clicca Genera o avanza la stagione: derby e duelli ranking nasceranno da soli." /> : (
          <ul className="space-y-3">
            {rivalries.map(r => (
              <li key={r.id} className="border border-line-soft rounded-xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{r.name}</div>
                    <div className="text-xs text-ink-muted capitalize">{r.kind} · {r.targetName}</div>
                  </div>
                  <Badge tone={r.intensity >= 75 ? 'bad' : r.intensity >= 50 ? 'warn' : 'soft'}>Intensità {r.intensity}</Badge>
                </div>
                <div className="mt-2"><ProgressBar value={r.intensity} accent={r.intensity >= 75 ? 'bad' : 'brand'} /></div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                  <div><div className="text-ink-muted">V</div><div className="font-bold text-ok">{r.wins}</div></div>
                  <div><div className="text-ink-muted">N</div><div className="font-bold">{r.draws}</div></div>
                  <div><div className="text-ink-muted">P</div><div className="font-bold text-bad">{r.losses}</div></div>
                  <div><div className="text-ink-muted">Ultimo</div><div className="font-bold">{r.lastResult ?? '—'}</div></div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Come funzionano">
        <ul className="text-sm space-y-2 text-ink-muted">
          <li>• I derby nascono da rivalità di città/club nel mondo calcio.</li>
          <li>• In F1 e Tennis i rivali emergono dal ranking e dalla reputazione.</li>
          <li>• Intensità alta aumenta il focus pre-gara (e la pressione).</li>
          <li>• Vittorie e sconfitte consecutive alimentano la rivalità.</li>
        </ul>
      </Card>
    </div>
  );
}

/* =========================================================================
 *  STRATEGY (F1 pre-race) — persisted per driver
 *  ========================================================================= */
function StrategySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1' || !save.f1) return null;
  const team = useTeam(save);
  const drivers = team?.drivers ?? save.f1.teams.flatMap(t => t.drivers).filter(d => d.id === save.controlledAthleteId);
  const [driverId, setDriverId] = useState(drivers[0]?.id ?? save.controlledAthleteId ?? '');
  const strat = parseStrategy(save, driverId);

  const patch = (partial: Partial<F1RaceStrategy>) => {
    updateActive(s => {
      const prev = parseStrategy(s, driverId);
      const next = { ...prev, ...partial };
      s.flags[`strategy_${driverId}`] = JSON.stringify(next);
      s.flags.strategy = JSON.stringify(next);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Strategia GP" subtitle="Salvata per pilota e usata alla prossima gara">
        {drivers.length > 1 && (
          <label className="block mb-3"><span className="label">Pilota</span>
            <select className="input" value={driverId} onChange={e => setDriverId(e.target.value)}>
              {drivers.map(d => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
            </select>
          </label>
        )}
        <div className="space-y-3">
          <label className="block"><span className="label">Piano pit stop</span>
            <select className="input" value={strat.plan} onChange={e => patch({ plan: e.target.value as PitStrategyPlan })}>
              <option value="one_stop">Una sosta</option><option value="two_stop">Due soste</option><option value="three_stop">Tre soste</option><option value="aggressive">Aggressiva</option><option value="conservative">Conservativa</option>
            </select>
          </label>
          <div>
            <span className="label">Pneumatico di partenza</span>
            <div className="grid grid-cols-5 gap-1.5">
              {([
                ['soft', 'Soft', '#ef4444'],
                ['medium', 'Med', '#facc15'],
                ['hard', 'Hard', '#e5e7eb'],
                ['inter', 'Int', '#22c55e'],
                ['wet', 'Wet', '#3b82f6'],
              ] as const).map(([id, lab, col]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => patch({ startingTyre: id })}
                  className={clsx(
                    'rounded-xl border px-1.5 py-2 text-center transition',
                    strat.startingTyre === id ? 'border-white/40 bg-white/10' : 'border-white/10 bg-black/30 hover:bg-white/5',
                  )}
                >
                  <span className="mx-auto mb-1 block h-3 w-3 rounded-full border border-black/40" style={{ background: col }} />
                  <span className="text-[10px] font-bold uppercase tracking-wide text-white/70">{lab}</span>
                </button>
              ))}
            </div>
          </div>
          <Slider label="Aggressività" value={strat.aggressiveness} onChange={v => patch({ aggressiveness: v })} />
          <Slider label="Rischio" value={strat.risk} onChange={v => patch({ risk: v })} />
          <Slider label="Fuel mode" value={strat.fuelMode} onChange={v => patch({ fuelMode: v })} />
          <Slider label="ERS deploy" value={strat.ersMode} onChange={v => patch({ ersMode: v })} />
        </div>
      </Card>
      <Card title="Riepilogo">
        <dl className="text-sm space-y-1">
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Piano</dt><dd>{strat.plan}</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Gomme</dt><dd>{strat.startingTyre}</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Aggressività</dt><dd>{strat.aggressiveness}</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Rischio</dt><dd>{strat.risk}</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Fuel</dt><dd>{strat.fuelMode}</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">ERS</dt><dd>{strat.ersMode}</dd></div>
        </dl>
        <p className="text-xs text-ink-muted mt-3">La strategia è persistita in salvataggio (`strategy_&lt;driverId&gt;`) e applicata dal motore gara.</p>
      </Card>
      <TeamOrdersCard save={save} updateActive={updateActive} />
    </div>
  );
}

function TeamOrdersCard({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const team = useTeam(save)
    ?? save.f1?.teams.find(t => t.drivers.some(d => d.id === save.controlledAthleteId));
  if (!team || team.drivers.length < 2) return null;
  const order = getTeamOrder(save, team.id);
  const isTp = save.mode === 'f1_team_principal';
  const [a, b] = team.drivers;
  const preferred = order.preferredDriverId ?? a.id;
  const setPolicy = (policy: TeamOrderPolicy, preferredDriverId?: string) => {
    updateActive(s => { setTeamOrder(s, team.id, { policy, preferredDriverId }); });
  };
  return (
    <Card
      title="Ordini di scuderia"
      subtitle={isTp ? 'Valgono per il prossimo GP quando i due monoposto sono vicini' : 'Il box può chiederti di non attaccare o di fare strada'}
      className="lg:col-span-2"
    >
      <div className="flex flex-wrap gap-2 mb-3">
        <Badge tone={order.policy === 'free' ? 'ok' : order.policy === 'hold' ? 'warn' : 'brand'}>
          {orderLabel(order)}
        </Badge>
        {order.policy === 'prefer' && (
          <Badge tone="soft">
            #1 {team.drivers.find(d => d.id === preferred)?.lastName ?? '—'}
          </Badge>
        )}
      </div>
      {isTp ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <Button variant={order.policy === 'free' ? 'primary' : 'subtle'} onClick={() => setPolicy('free')}>Gara libera</Button>
            <Button variant={order.policy === 'hold' ? 'primary' : 'subtle'} onClick={() => setPolicy('hold')}>Tieni posizione</Button>
            <Button variant={order.policy === 'prefer' ? 'primary' : 'subtle'} onClick={() => setPolicy('prefer', preferred)}>Favorisci #1</Button>
          </div>
          {order.policy === 'prefer' && (
            <div className="flex flex-wrap gap-1.5">
              {team.drivers.map(d => (
                <Button
                  key={d.id}
                  variant={preferred === d.id ? 'primary' : 'subtle'}
                  onClick={() => setPolicy('prefer', d.id)}
                >
                  {d.lastName} ({d.seasonStats.points} pt)
                </Button>
              ))}
            </div>
          )}
          <p className="text-[11px] text-ink-muted">
            Tieni posizione: il secondo non attacca il compagno. Favorisci: se {a.lastName}/{b.lastName} è vicino al #1 dopo il primo terzo di gara, il box chiede di fare strada. Ignorare l'ordine costa morale al leader.
          </p>
        </div>
      ) : (
        <p className="text-sm text-ink-muted">
          {order.policy === 'free' && 'Nessun vincolo: puoi attaccare il compagno di squadra.'}
          {order.policy === 'hold' && 'Ordine: non attaccare il compagno. Il motore ti tiene a distanza.'}
          {order.policy === 'prefer' && `Ordine: ${team.drivers.find(d => d.id === preferred)?.lastName ?? 'il leader'} ha priorità. Se sei davanti e vicino, il box può chiederti di fare strada.`}
        </p>
      )}
    </Card>
  );
}

function parseStrategy(save: Save, driverId: string): F1RaceStrategy {
  const raw = save.flags[`strategy_${driverId}`] ?? save.flags.strategy;
  const fallback: F1RaceStrategy = {
    plan: 'one_stop', startingTyre: 'medium', pitWindow: [10, 30],
    aggressiveness: 50, fuelMode: 50, ersMode: 50, risk: 40,
  };
  if (typeof raw !== 'string') return fallback;
  try { return { ...fallback, ...JSON.parse(raw) }; } catch { return fallback; }
}

/* =========================================================================
 *  SCHEDULE / CALENDAR FOR TENNIS (user picks tournaments)
 *  ========================================================================= */
function ScheduleSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const me = useControlledTennisPlayer(save);
  if (save.sport !== 'tennis') return null;
  const upcoming = save.tennis!.calendar.filter(c => c.date >= save.world.date);
  const defendingTotal = me ? totalPointsToDefend(me) : 0;
  return (
    <Card title="Scegli i tornei" subtitle="Iscrizione, punti difesi, trasferte e superfici. Un torneo a settimana.">
      {me && defendingTotal > 0 && (
        <p className="text-xs text-ink-muted mb-2">
          Hai <span className="text-amber-300 font-semibold">{defendingTotal} pt da difendere</span> nelle prossime settimane:
          saltare un torneo significa perderli alla data dell'edizione.
        </p>
      )}
      {me && (
        <p className="text-xs text-ink-muted mb-2">
          Fatica attuale <span className="font-semibold text-slate-200">{Math.round(me.fatigue)}</span>
          {' · '}Superficie migliore: <span className="font-semibold text-slate-200">{bestSurface(me) === 'clay' ? 'Terra' : bestSurface(me) === 'grass' ? 'Erba' : 'Cemento'}</span>
          {' · '}Forma {me.form > 0 ? '+' : ''}{me.form.toFixed(1)}
        </p>
      )}
      <ul className="space-y-1 text-sm">
        {upcoming.map(c => {
          const t = save.tennis!.tournaments.find(x => x.id === c.tournamentId);
          if (!t) return null;
          const willPlay = !!save.flags['play_' + t.id];
          const entry = describeEntry(save, t);
          const surface = t.surface === 'clay' ? 'Terra' : t.surface === 'grass' ? 'Erba' : t.indoor ? 'Indoor' : 'Hard';
          const blocked = entry.status === 'ineligible';
          const defending = me?.pointsToDefend?.[t.id] ?? 0;
          const mandatory = me ? isMandatoryEntry(me, t) : false;
          const load = me ? previewTravel(save, t, c.date) : null;
          const surfSkill = me ? (me.surface[t.surface] ?? 60) : 0;
          return (
            <li key={c.tournamentId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
              <div className="min-w-0">
                <span className="text-ink-muted text-xs mr-2">{dateLabel(c.date)}</span>
                <span className="font-medium">{t.name}</span>
                <span className="text-ink-dim text-xs"> · {t.city}</span>
                {' '}<Badge tone={t.category === 'grand_slam' ? 'gold' : 'soft'}>{categoryLabel(t.category)}</Badge>
                {' '}<Badge tone={entry.status === 'main' ? 'ok' : entry.status === 'qualifying' ? 'brand' : 'soft'}>
                  {entryLabel(entry.status, entry.wildcard)}
                </Badge>
                {defending > 0 && <Badge tone="warn">Difendi {defending} pt</Badge>}
                {mandatory && <Badge tone="gold">Obbligatorio</Badge>}
                {load && (
                  <Badge tone={load.fatigueDelta > 6 ? 'bad' : load.fatigueDelta > 0 ? 'warn' : 'ok'}>
                    {load.label} {load.fatigueDelta >= 0 ? '+' : ''}{load.fatigueDelta} fatica
                  </Badge>
                )}
                {load && load.injuryChance >= 0.04 && <Badge tone="bad">Rischio {(load.injuryChance * 100).toFixed(0)}%</Badge>}
                {me && <Badge tone={surfSkill >= 75 ? 'ok' : surfSkill >= 60 ? 'brand' : 'soft'}>{surfSkill} {surface}</Badge>}
                <span className="text-[10px] text-ink-dim ml-1">
                  {surface} · MD #{entry.directCutoff}
                  {t.indoor ? ' · Indoor' : (getStoredConditions(save, t.id)?.label ? ` · ${getStoredConditions(save, t.id)!.label}` : '')}
                </span>
              </div>
              <Button
                variant={willPlay ? 'primary' : 'subtle'}
                disabled={blocked || mandatory}
                onClick={() => updateActive((s: Save) => {
                  const next = !s.flags['play_' + t.id];
                  const flags = { ...(s.flags ?? {}), ['play_' + t.id]: next };
                  if (next) {
                    for (const other of tournamentsOnDate(s, c.date)) {
                      if (other.id !== t.id) flags['play_' + other.id] = false;
                    }
                  }
                  s.flags = flags;
                })}
              >
                {blocked ? 'Fuori' : mandatory ? 'Obbligatorio' : willPlay ? 'Iscritto' : 'Iscriviti'}
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  TOURNAMENTS (tennis - results & winners)
 *  ========================================================================= */
function TournamentsSection({ save }: { save: Save }) {
  if (save.sport !== 'tennis') return null;
  const recent = save.news.filter(n => n.sport === 'tennis' && n.headline.endsWith('!')).slice(0, 30);
  return (
    <Card title="Risultati tornei">
      <ul className="space-y-1 text-sm">
        {recent.length === 0 && <EmptyState title="Nessun risultato ancora." />}
        {recent.map((n, i) => <li key={n.id} className="flex items-center justify-between border-b border-line-soft py-1"><span className="flex-1">{n.headline}</span><span className="text-xs text-ink-muted">{dateLabel(n.date)}</span></li>)}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  F1 DRIVERS, CAR, R&D, FACILITIES, RESULTS, MARKET
 *  ========================================================================= */
function DriversSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save);
  if (!team) return <EmptyState title="Sezione disponibile solo come Team Principal" />;
  return (
    <Card title={`Piloti · ${team.name}`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {team.drivers.map(d => (
          <div key={d.id} className="card-soft p-3">
            <div className="flex items-center gap-3 mb-2"><Avatar seed={d.id} label={d.firstName[0] + d.lastName[0]} size={44} /><div><div className="font-semibold">{d.firstName} {d.lastName}</div><div className="text-xs text-ink-muted">#{d.number} · {countryName(d.nationality)}</div></div></div>
            <div className="grid grid-cols-3 gap-2 mt-2">
              <Stat label="Punti" value={d.seasonStats.points} accent="brand" />
              <Stat label="Vittorie" value={d.seasonStats.wins} accent="gold" />
              <Stat label="Podi" value={d.seasonStats.podiums} />
              <Stat label="Reputazione" value={d.reputation} />
              <Stat label="Forma" value={d.form > 0 ? `+${d.form}` : d.form} />
              <Stat label="Contratto fino" value={d.contractUntil} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function PowerUnitSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1' || !save.f1) {
    return <Card title="Unità motrice"><EmptyState title="Solo Formula 1" /></Card>;
  }
  const drivers = managedDrivers(save);
  if (!drivers.length) {
    return <Card title="Unità motrice"><EmptyState title="Nessun pilota da gestire" /></Card>;
  }
  const nextDate = nextRaceDate(save);
  const nextCal = nextDate ? save.f1.calendar.find(c => c.date === nextDate) : undefined;
  const circuit = nextCal ? save.f1.circuits.find(c => c.id === nextCal.circuitId) : undefined;
  const parts: PuPart[] = ['ice', 'ers', 'gearbox'];
  return (
    <div className="space-y-4">
      <Card
        title="Allocazione elementi"
        subtitle="4 ICE · 2 ERS · 4 cambi. Oltre la quota: +10 / +5 / +5 in griglia al prossimo via."
      >
        {circuit && (
          <p className="text-xs text-ink-muted mb-3">
            Prossimo: {officialGpName(circuit)} · sorpassi {circuit.overtaking}/100
            {circuit.overtaking >= 62 ? ' — recupero da fondo griglia più realistico.' : ' — pista stretta, meglio non prendere penalità.'}
          </p>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {drivers.map(d => {
            const pu = ensureDriverPu(save, d.id);
            return (
              <div key={d.id} className="card-soft p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">{d.firstName} {d.lastName}</div>
                    <div className="text-[11px] text-ink-muted">#{d.number}</div>
                  </div>
                  {pu.pendingGrid > 0
                    ? <Badge tone="warn">Griglia +{pu.pendingGrid}</Badge>
                    : <Badge tone="ok">In quota</Badge>}
                </div>
                {parts.map(part => {
                  const slot = pu[part];
                  const over = slot.used >= slot.quota;
                  const pct = Math.min(100, (slot.used / slot.quota) * 100);
                  return (
                    <div key={part}>
                      <div className="flex justify-between text-[11px] mb-0.5">
                        <span className="font-bold uppercase tracking-wider text-ink-dim">{puLabel(part)}</span>
                        <span className="tabular-nums">{slot.used}/{slot.quota} · {slot.mileage} GP sul pezzo</span>
                      </div>
                      <ProgressBar value={pct} className="mb-1.5" />
                      <Button
                        variant={over ? 'subtle' : 'primary'}
                        onClick={() => updateActive(s => { fitPart(s, d.id, part); })}
                      >
                        Monta {puLabel(part)}{over ? ' (+penalità)' : ''}
                      </Button>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function CarSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save);
  if (!team) return null;
  return (
    <Card title={`Monoposto · ${team.name}`}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Performance" value={team.car.performance} accent="brand" />
        {Object.entries(team.car).filter(([k]) => k !== 'performance').map(([k, v]) => <Stat label={skillLabelKey[k] ?? k} value={v as number} />)}
      </div>
    </Card>
  );
}

function RndSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  const queue = team.upgradeQueue ?? [];
  const active = queue.filter(u => !u.completed);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Ricerca & Sviluppo" subtitle={`Budget: ${formatMln(team.budget)} mln · coda max 3`} className="lg:col-span-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {UPGRADE_CATALOG.map(u => (
            <div key={u.area} className="card-soft p-3">
              <div className="text-sm font-medium capitalize mb-1">{labelCarArea(u.area)}</div>
              <div className="text-xs text-ink-muted">+{u.gain} · {u.weeks} sett · rischio {Math.round(u.risk * 100)}%</div>
              <div className="text-xs text-ink-muted mb-3">Costo {u.costMillions} mln</div>
              <Button onClick={() => updateActive((s: Save) => {
                const t = s.f1!.teams.find(x => x.id === team.id)!;
                if (!t.upgradeQueue) t.upgradeQueue = [];
                enqueueUpgrade(t, u.area, s);
              })} disabled={team.budget < u.costMillions || active.length >= 3}>In coda</Button>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Coda sviluppo" subtitle={`${active.length} in corso`}>
        {active.length === 0 ? <EmptyState title="Nessun upgrade in coda" hint="Avvia uno sviluppo: ci vogliono settimane e può fallire." /> : (
          <ul className="space-y-2 text-sm">
            {active.map(u => (
              <li key={u.id} className="border-b border-line-soft pb-2">
                <div className="font-medium">{u.name}</div>
                <div className="text-xs text-ink-muted">Da {u.startedOn ? dateLabel(u.startedOn) : '—'} · {u.weeks} settimane · rischio {Math.round(u.risk * 100)}%</div>
                <ProgressBar value={40} className="mt-1" />
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <SectionTitle>Performance auto</SectionTitle>
          <Stat label="Overall" value={team.car.performance} accent="brand" />
        </div>
      </Card>
    </div>
  );
}

function labelCarArea(k: string): string {
  return ({ engine: 'Motore', aero: 'Aerodinamica', chassis: 'Telaio', suspension: 'Sospensioni', cooling: 'Raffreddamento', reliability: 'Affidabilità', weight: 'Peso', tyre: 'Pneumatici' } as Record<string, string>)[k] ?? k;
}

function FacilitiesSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  return (
    <Card title="Strutture" subtitle="Investi nella capacità della tua struttura">
      <ul className="space-y-2 text-sm">
        {team.facilities.map(f => (
          <li key={f.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
            <div><div className="font-medium">{f.name}</div><div className="text-xs text-ink-muted">Livello {f.level} · {f.upgradeCost} mln</div></div>
            <Button onClick={() => updateActive((s: Save) => {
              const t = s.f1!.teams.find(x => x.id === team.id)!;
              const fa = t.facilities.find(x => x.id === f.id)!;
              if (t.budget < fa.upgradeCost || fa.level >= 5) return;
              t.budget -= fa.upgradeCost;
              fa.level = clamp(fa.level + 1, 1, 5);
              fa.upgradeCost = Math.round(fa.upgradeCost * 1.6);
            })} disabled={team.budget < f.upgradeCost || f.level >= 5}>Potenzia</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ResultsSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  return (
    <Card title="Risultati GP">
      <ul className="space-y-3 text-sm">
        {save.f1!.results.slice(0, 10).map(r => {
          const cir = save.f1!.circuits.find(c => c.id === r.circuitId)!;
          return <li key={r.round + '/' + r.circuitId} className="border-b border-line-soft pb-2">
            <div className="font-medium mb-1">R{r.round} · {officialGpName(cir)} · {dateLabel(r.date)}</div>
            <ol className="space-y-0.5 pl-3">
              {r.finishers.slice(0, 10).map(f => <li key={f.driverId} className="flex justify-between"><span>{f.pos}. {save.f1!.teams.flatMap(t => t.drivers).find(d => d.id === f.driverId)?.lastName ?? '?'}</span><Badge tone={f.points > 0 ? 'brand' : 'soft'}>{f.points > 0 ? `${f.points} pt` : '—'}</Badge></li>)}
            </ol>
          </li>;
        })}
        {save.f1!.results.length === 0 && <EmptyState title="Nessun GP ancora disputato." />}
      </ul>
    </Card>
  );
}

function MarketSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  const drivers = save.f1!.freeAgentDrivers.slice().sort((a, b) => b.skills.pureSpeed - a.skills.pureSpeed);
  return (
    <Card title="Mercato piloti" subtitle="Sostituisci un pilota della tua scuderia">
      <ul className="space-y-1 text-sm">
        {drivers.slice(0, 30).map(d => (
          <li key={d.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
            <span>{d.firstName} {d.lastName} · {countryName(d.nationality)}</span>
            <Button onClick={() => updateActive((s: Save) => {
              const t = s.f1!.teams.find(x => x.id === team.id)!;
              const idx = s.f1!.freeAgentDrivers.findIndex(x => x.id === d.id);
              if (idx < 0) return;
              const dropped = t.drivers[1];
              s.f1!.freeAgentDrivers[idx];
              const newDriver = s.f1!.freeAgentDrivers[idx];
              s.f1!.freeAgentDrivers.splice(idx, 1);
              s.f1!.freeAgentDrivers.unshift(dropped);
              t.drivers[1] = newDriver;
              t.driverIds[1] = newDriver.id;
            })}>Scambia</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* =========================================================================
 *  SETTINGS
 *  ========================================================================= */
function SettingsSection({ save, updateActive, setTab }: { save: Save; updateActive: (m: (s: Save) => void) => void; setTab?: (id: string) => void }) {
  const setPreset = (preset: DifficultyPreset) => updateActive((s: Save) => { s.settings.difficulty = preset; s.settings.cfg = defaultPreset(preset); });
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Impostazioni carriera" subtitle="Difficoltà e bilanciamento di questo salvataggio">
        <div className="flex flex-wrap gap-2 mb-3">
          {(['Arcade','Normale','Realistico','Hardcore'] as const).map(p => <Button key={p} variant={save.settings.difficulty === p ? 'primary' : 'subtle'} onClick={() => setPreset(p)}>{p}</Button>)}
        </div>
        <dl className="text-sm">
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Casualità</dt><dd>{Math.round(save.settings.cfg.randomness * 100)}%</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">IA skill</dt><dd>{Math.round(save.settings.cfg.aiSkill * 100)}%</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Frequenza infortuni</dt><dd>{save.settings.cfg.injuryFrequency.toFixed(2)}x</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Crescita giovani</dt><dd>{save.settings.cfg.youthGrowth.toFixed(2)}x</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Frequenza trasferimenti</dt><dd>{save.settings.cfg.transferFrequency.toFixed(2)}x</dd></div>
          <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Versione save</dt><dd>{save.version}</dd></div>
        </dl>
      </Card>
      <Card title="Import / Export / Share" subtitle="Backup e carta carriera">
        <p className="text-sm text-ink-muted mb-3">Esporta il save completo, oppure una share card leggera da condividere.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => exportSaveToFile(save)}>Esporta save JSON</Button>
          <Button variant="subtle" onClick={() => downloadShareCard(save)}>Share card JSON</Button>
          <Button variant="ghost" onClick={() => {
            const t = shareCardText(save);
            void navigator.clipboard?.writeText(t);
          }}>Copia testo share</Button>
        </div>
        <pre className="mt-3 text-[10px] text-ink-dim whitespace-pre-wrap bg-bg-elevated rounded-lg p-2 max-h-32 overflow-y-auto">{shareCardText(save)}</pre>
        <div className="mt-2 text-xs text-ink-dim">ID: {save.id}</div>
      </Card>
      {setTab && (
        <Card title="Archivio e ufficio" subtitle="Sezioni spostate dal menu principale" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            {[
              ['clubfacilities', 'Infrastrutture'],
              ['teamtalk', 'Discorso pre-gara'],
              ['press', 'Stampa'],
              ['jobs', 'Mercato lavoro'],
              ['story', 'Archi'],
              ['power', 'Power Rank'],
              ['matchreport', 'Cronache'],
              ['highlights', 'Highlight'],
              ['records', 'Record'],
              ['awards', 'Premi'],
              ['achievements', 'Achievement'],
              ['history', 'Storico'],
              ['sponsors', 'Sponsor'],
              ['notifications', 'Notifiche'],
              ['calendar', 'Calendario'],
            ].map(([id, label]) => (
              <Button key={id} variant="subtle" onClick={() => setTab(id)}>{label}</Button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* =========================================================================
 *  NOTIFICATIONS / RECORDS / ACHIEVEMENTS
 *  ========================================================================= */
function NotificationsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const unread = save.notifications.filter(n => !n.read).length;
  return (
    <Card title="Notifiche" subtitle={`${unread} non lette · ${save.notifications.length} totali`}
      actions={
        <div className="flex gap-2">
          <Button variant="subtle" onClick={() => updateActive(s => { for (const n of s.notifications) n.read = true; })}>Segna tutte lette</Button>
        </div>
      }
    >
      {save.notifications.length === 0 ? <EmptyState title="Nessuna notifica" /> : (
        <ul className="space-y-2">
          {save.notifications.slice(0, 60).map(n => (
            <li key={n.id} className={`flex items-start gap-3 border-b border-line-soft pb-2 ${n.read ? 'opacity-60' : ''}`}>
              <Badge tone={n.category === 'important' || n.category === 'decision' ? 'warn' : n.category === 'injury' ? 'bad' : 'soft'}>{n.category}</Badge>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium">{n.title}</div>
                {n.body && <div className="text-xs text-ink-muted">{n.body}</div>}
                <div className="text-[10px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
              </div>
              <div className="flex gap-1 shrink-0">
                {!n.read && <Button variant="ghost" onClick={() => updateActive(s => { const x = s.notifications.find(y => y.id === n.id); if (x) x.read = true; })}>Letta</Button>}
                <Button variant="ghost" onClick={() => updateActive(s => { s.notifications = s.notifications.filter(y => y.id !== n.id); })}>✕</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecordsSection({ save }: { save: Save }) {
  const records = listRecords(save);
  return (
    <Card title="Hall of Fame · Record" subtitle="Record della carriera (persistenti nel salvataggio)">
      {records.length === 0 ? <EmptyState title="Nessun record ancora" hint="Simula stagioni complete per popolare la hall of fame." /> : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-xs uppercase text-ink-muted border-b border-line">
                <th className="text-left px-2 py-2">Record</th>
                <th className="text-left px-2 py-2">Detentore</th>
                <th className="px-2 py-2">Valore</th>
                <th className="px-2 py-2">Stagione</th>
                <th className="px-2 py-2">Data</th>
              </tr>
            </thead>
            <tbody>
              {records.map(r => (
                <tr key={r.id} className="border-b border-line-soft">
                  <td className="px-2 py-2 font-medium">{r.title}</td>
                  <td className="px-2 py-2">{r.holder}</td>
                  <td className="px-2 py-2 text-center"><Badge tone="gold">{r.value} {r.unit}</Badge></td>
                  <td className="px-2 py-2 text-center text-ink-muted">{r.season}</td>
                  <td className="px-2 py-2 text-center text-ink-muted">{dateLabel(r.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function AchievementsSection({ save }: { save: Save }) {
  const list = getAchievements(save);
  const unlocked = list.filter(a => a.unlockedAt).length;
  return (
    <Card title="Achievement" subtitle={`${unlocked} / ${list.length} sbloccati`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map(a => (
          <div key={a.id} className={`card-soft p-3 ${a.unlockedAt ? '' : 'opacity-45'}`}>
            <div className="text-2xl mb-1">{a.icon}</div>
            <div className="font-semibold text-sm">{a.title}</div>
            <div className="text-xs text-ink-muted mt-0.5">{a.description}</div>
            {a.unlockedAt
              ? <div className="text-[10px] text-ok mt-2">Sbloccato · {dateLabel(a.unlockedAt)} · S{a.season}</div>
              : <div className="text-[10px] text-ink-dim mt-2">Bloccato</div>}
          </div>
        ))}
      </div>
    </Card>
  );
}

function AwardsSection({ save }: { save: Save }) {
  const awards = getSeasonAwards(save);
  return (
    <Card title="Premi di stagione" subtitle="Hall of fame dei riconoscimenti">
      {awards.length === 0 ? <EmptyState title="Nessun premio ancora" hint="I premi si assegnano a fine stagione." /> : (
        <ul className="space-y-2 text-sm">
          {awards.map(a => (
            <li key={a.id} className="flex items-center justify-between border-b border-line-soft py-2 gap-3">
              <div>
                <div className="font-semibold">{a.title}</div>
                <div className="text-xs text-ink-muted">{a.detail}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-accent font-medium">{a.winner}</div>
                <div className="text-[10px] text-ink-dim">Stagione {a.season}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PressSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const pending = getPendingPress(save);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Sala stampa" subtitle="Le tue risposte influenzano morale, reputazione e board"
        actions={<Button variant="subtle" onClick={() => updateActive(s => {
          s.flags._lastPressDay = -99;
          queuePressConference(s, new Rng(`${s.id}:press:${s.world.dayIndex}`));
        })}>Richiedi conferenza</Button>}
      >
        {!pending ? (
          <EmptyState title="Nessuna conferenza in agenda" hint="Ne spuntano durante la stagione, oppure richiedine una." />
        ) : (
          <div className="space-y-3">
            <div className="text-sm font-medium">{pending.question}</div>
            <div className="grid gap-2">
              {pending.options.map(o => (
                <Button key={o.id} variant="subtle" className="justify-start text-left h-auto py-2" onClick={() => updateActive(s => {
                  answerPress(s, o.id, pending.options);
                })}>
                  <span className="block">
                    <span className="font-medium">{o.label}</span>
                    <span className="block text-[10px] text-ink-muted capitalize mt-0.5">{o.tone} · morale {o.moraleDelta >= 0 ? '+' : ''}{o.moraleDelta} · rep {o.repDelta >= 0 ? '+' : ''}{o.repDelta}</span>
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </Card>
      <Card title="Effetti mediatici">
        <ul className="text-sm space-y-2 text-ink-muted">
          <li>• <strong className="text-ink">Confident</strong> — alza il morale, un po' di reputazione</li>
          <li>• <strong className="text-ink">Humble</strong> — piace al board, crescita stabile</li>
          <li>• <strong className="text-ink">Fiery</strong> — media e fuoco in squadra, board nervoso</li>
          <li>• <strong className="text-ink">Diplomatic</strong> — equilibrio, pochi rischi</li>
        </ul>
        {save.mode === 'football_manager' && (
          <div className="mt-4">
            <Stat label="Fiducia board" value={`${Number(save.flags.boardConfidence ?? 65)}%`} accent="brand" />
            <ProgressBar value={Number(save.flags.boardConfidence ?? 65)} className="mt-2" />
          </div>
        )}
      </Card>
    </div>
  );
}

function MatchReportSection({ save }: { save: Save }) {
  if (save.sport === 'football') {
    const reports = recentFootballReports(save, 10);
    return (
      <div className="space-y-4">
        {reports.length === 0 && <Card title="Cronache"><EmptyState title="Nessuna partita da raccontare" /></Card>}
        {reports.map(({ match, report }) => (
          <Card key={match.id} title={report.title} subtitle={report.subtitle}
            actions={<Badge tone={report.resultTone === 'ok' ? 'ok' : report.resultTone === 'bad' ? 'bad' : 'soft'}>{report.scoreline}</Badge>}
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <SectionTitle>Highlight reel</SectionTitle>
                <ul className="space-y-1 text-sm">
                  {report.highlights.map((h, i) => (
                    <li key={i} className="flex gap-2 border-b border-line-soft py-1">
                      {h.minute != null && <span className="text-ink-dim w-8 tabular-nums">{h.minute}'</span>}
                      <span className={h.tone === 'goal' ? 'text-ok font-medium' : h.tone === 'card' || h.tone === 'injury' ? 'text-bad' : ''}>{h.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <SectionTitle>Statistiche</SectionTitle>
                <dl className="text-sm space-y-1 mb-3">
                  {report.stats.map(s => (
                    <div key={s.label} className="flex justify-between border-b border-line-soft py-1">
                      <span className="text-ink-muted">{s.label}</span>
                      <span>{s.home} — {s.away}</span>
                    </div>
                  ))}
                </dl>
                <SectionTitle>Voti top</SectionTitle>
                <ul className="text-sm space-y-1">
                  {report.ratings.map((r, i) => (
                    <li key={i} className="flex justify-between"><span>{r.name}</span><Badge tone="soft">{r.rating.toFixed?.(1) ?? r.rating}</Badge></li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  }
  if (save.sport === 'f1' && save.f1) {
    const races = save.f1.results.filter(r => r.played !== false).slice(0, 8);
    return (
      <div className="space-y-4">
        {races.length === 0 && <Card title="Cronache GP"><EmptyState title="Nessun GP disputato" /></Card>}
        {races.map(race => {
          const report = f1RaceReport(save, race);
          return (
            <Card key={`${race.round}-${race.circuitId}`} title={report.title} subtitle={report.subtitle}
              actions={<Badge tone="gold">{report.scoreline}</Badge>}
            >
              <ul className="space-y-1 text-sm">
                {report.highlights.map((h, i) => (
                  <li key={i} className={h.tone === 'dnf' ? 'text-bad' : h.tone === 'podium' ? 'text-ok' : ''}>{h.text}</li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    );
  }
  return <Card title="Cronache"><EmptyState title="Disponibile per calcio e F1" hint="Per il tennis usa la sezione Tornei." /></Card>;
}

function MatchDaySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport === 'tennis') return <TennisMatchDaySection save={save} updateActive={updateActive} />;
  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Match Day"><EmptyState title="Disponibile in carriera allenatore/giocatore di calcio o tennis" /></Card>;
  }
  const live = getLiveMatch(save);
  const next = findNextUserMatch(save);
  const home = live ? save.football!.clubs.find(c => c.id === live.homeId) : next ? save.football!.clubs.find(c => c.id === next.match.homeId) : undefined;
  const away = live ? save.football!.clubs.find(c => c.id === live.awayId) : next ? save.football!.clubs.find(c => c.id === next.match.awayId) : undefined;
  const myClub = save.football!.clubs.find(c => c.id === save.clubId)!;
  const [outId, setOutId] = useState('');
  const [inId, setInId] = useState('');
  const [subMsg, setSubMsg] = useState('');
  const [autoPlay, setAutoPlay] = useState(false);

  const starters = myClub.tactics.starting11
    .map(id => myClub.players.find(p => p.id === id))
    .filter((p): p is FootPlayer => !!p);
  const benchPool = myClub.players.filter(p =>
    !myClub.tactics.starting11.includes(p.id)
    && !p.injured.some(i => !i.recovered)
    && p.suspended <= 0,
  ).sort((a, b) => b.overall - a.overall);

  const canAuto = !!live && (live.phase === 'pre' || live.phase === 'live');
  useEffect(() => {
    if (!canAuto) setAutoPlay(false);
  }, [canAuto, live?.phase]);

  const [footSpeed, setFootSpeed] = useState(1);
  const updateActiveLiveFoot = useGameStore(s => s.updateActiveLive);
  useLiveAutoplay(autoPlay && canAuto, () => {
    let drama = false;
    updateActiveLiveFoot(s => {
      const cur = getLiveMatch(s);
      if (!cur || cur.phase === 'ft' || cur.phase === 'ht') return;
      const goalsBefore = cur.homeGoals + cur.awayGoals;
      const feedBefore = cur.liveFeed?.length ?? cur.commentary.length;
      playMatchStep(s, new Rng(`${s.id}:auto:${cur.matchId}:${cur.minute}:${performance.now()}`), 1);
      const after = getLiveMatch(s);
      if (!after) return;
      drama = after.homeGoals + after.awayGoals > goalsBefore
        || (after.liveFeed?.length ?? after.commentary.length) > feedBefore + 1
        || after.phase === 'ht' || after.phase === 'ft';
    });
    return drama;
  }, 480, footSpeed, 550);

  const feedLines = (live?.liveFeed ?? live?.commentary.map(t => ({ text: t, kind: 'commentary' as const })) ?? []).map(e => {
    const text = 'text' in e ? e.text : String(e);
    const kind = 'kind' in e ? e.kind : '';
    const tone =
      kind === 'goal' || text.includes('⚽') ? 'goal' as const
        : kind === 'yellow' || text.includes('🟨') ? 'warn' as const
          : kind === 'red' || kind === 'injury' || text.includes('🏥') || text.includes('🟥') ? 'bad' as const
            : kind === 'sub' || text.includes('🔄') ? 'accent' as const
              : 'muted' as const;
    return { text, tone };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Match Day Live" subtitle="Autoplay · eventi random · dati in tempo reale" className="lg:col-span-2">
        {!live && !next && <EmptyState title="Nessuna partita in programma" />}
        {!live && next && home && away && (
          <BroadcastKickoff
            homeName={home.shortName}
            awayName={away.shortName}
            homeColor={home.color}
            awayColor={away.color}
            dateLabel={`${dateLabel(next.match.date)} · ${next.match.round}`}
            competition={next.match.competition}
            onPlay={() => { updateActive(s => { startLiveMatch(s, next.match.id); }); setAutoPlay(true); }}
            onManual={() => updateActive(s => { startLiveMatch(s, next.match.id); })}
            onSim={() => updateActive(s => {
              startLiveMatch(s, next.match.id);
              playFullLive(s, new Rng(`${s.id}:full:${next.match.id}`));
            })}
          />
        )}
        {live && home && away && (
          <div className="space-y-4">
            <FootballPitch
              homeName={home.shortName}
              awayName={away.shortName}
              homeGoals={live.homeGoals}
              awayGoals={live.awayGoals}
              minute={live.minute ?? 0}
              phase={live.phase}
              ballSide={live.ballSide ?? 0}
              pressureHome={live.pressureHome ?? live.possessionHome}
              homeColor={home.color}
              awayColor={away.color}
              markers={pitchMarkers(home, 'home').concat(pitchMarkers(away, 'away'))}
              lastKind={live.events[live.events.length - 1]?.type}
              weather={live.weather}
              competition={live.competition}
            />
            <div className="flex flex-wrap gap-2 justify-center">
              {(live.phase === 'pre' || live.phase === 'live') && (
                <>
                  <Button
                    variant={autoPlay ? 'primary' : 'subtle'}
                    onClick={() => setAutoPlay(a => !a)}
                  >
                    {autoPlay ? '⏸ Pausa' : '▶ Autoplay'}
                  </Button>
                  <div className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-bg-elevated/60 p-0.5">
                    {([0.5, 1, 2, 3] as const).map(sp => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setFootSpeed(sp)}
                        className={clsx(
                          'min-w-[2.4rem] rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums',
                          footSpeed === sp ? 'bg-accent text-bg' : 'text-ink-muted hover:bg-white/5',
                        )}
                      >{sp}×</button>
                    ))}
                  </div>
                  <Button variant="subtle" onClick={() => updateActive(s => {
                    playMatchStep(s, new Rng(`${s.id}:step:${live.matchId}:${live.minute}`), 5);
                  })}>+5 minuti</Button>
                  <Button variant="ghost" onClick={() => updateActive(s => {
                    playMatchStep(s, new Rng(`${s.id}:step1:${live.matchId}:${live.minute}`), 1);
                  })}>+1 min</Button>
                  {live.phase === 'pre' && (
                    <Button variant="ghost" onClick={() => updateActive(s => {
                      playFirstHalf(s, new Rng(`${s.id}:h1:${live.matchId}`));
                    })}>Salta al HT</Button>
                  )}
                </>
              )}
              {live.phase === 'ht' && (
                <>
                  <Button variant="subtle" onClick={() => updateActive(s => applyHalfTimeTactics(s, { pressing: 75, style: 'attacking' }))}>HT: più pressing</Button>
                  <Button variant="subtle" onClick={() => updateActive(s => applyHalfTimeTactics(s, { pressing: 35, style: 'defensive', defensiveLine: 35 }))}>HT: chiudi</Button>
                  <Button variant="primary" onClick={() => {
                    updateActive(s => { resumeSecondHalf(s); });
                    setAutoPlay(true);
                  }}>▶ Ripresa auto</Button>
                  <Button variant="ghost" onClick={() => updateActive(s => {
                    playSecondHalf(s, new Rng(`${s.id}:h2:${live.matchId}`));
                  })}>Simula 2° tempo</Button>
                </>
              )}
              {live.phase === 'ft' && (
                <Button variant="primary" onClick={() => updateActive(s => clearLiveMatch(s))}>Chiudi cronaca</Button>
              )}
              {live.phase !== 'ft' && live.phase !== 'ht' && (
                <Button variant="subtle" onClick={() => updateActive(s => {
                  playFullLive(s, new Rng(`${s.id}:full:${live.matchId}`));
                })}>Simula tutto</Button>
              )}
            </div>
            {(live.phase === 'ht' || (live.phase === 'live' && (live.minute ?? 0) >= 45)) && (
              <div className="rounded-xl border border-line p-3 space-y-2">
                <SectionTitle>
                  Sostituzioni nominative (max 3)
                  {live.phase === 'live' ? ' · 2° tempo' : ' · Intervallo'}
                </SectionTitle>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="block"><span className="label">Esce</span>
                    <select className="input" value={outId} onChange={e => setOutId(e.target.value)}>
                      <option value="">—</option>
                      {starters.map(p => <option key={p.id} value={p.id}>{p.lastName} ({p.position} · {p.overall} · fat {Math.round(p.fatigue)})</option>)}
                    </select>
                  </label>
                  <label className="block"><span className="label">Entra</span>
                    <select className="input" value={inId} onChange={e => setInId(e.target.value)}>
                      <option value="">—</option>
                      {benchPool.slice(0, 12).map(p => <option key={p.id} value={p.id}>{p.lastName} ({p.position} · {p.overall})</option>)}
                    </select>
                  </label>
                </div>
                <Button disabled={!outId || !inId || (live.subsUsed ?? 0) >= 3} onClick={() => updateActive(s => {
                  const r = applyHalfTimeSub(s, outId, inId);
                  setSubMsg(r.message);
                  if (r.ok) { setOutId(''); setInId(''); }
                })}>Conferma cambio</Button>
                {subMsg && <div className="text-xs text-accent">{subMsg}</div>}
                {(live.pendingSubs?.length ?? 0) > 0 && (
                  <ul className="text-xs text-ink-muted space-y-0.5">
                    {live.pendingSubs!.map((s, i) => <li key={i}>🔄 {s.outName} → {s.inName}</li>)}
                  </ul>
                )}
              </div>
            )}
            <div>
              <SectionTitle>Telecronaca live</SectionTitle>
              <LiveEventFeed lines={feedLines.slice().reverse().slice(0, 40).reverse()} />
            </div>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        {live && home && away ? (
          <Card title="Dati alla mano" subtitle={`${live.minute ?? 0}' · Sub ${live.subsUsed ?? 0}/3`}>
            <LiveStatsPanel
              homeColor={home.color}
              awayColor={away.color}
              rows={[
              { label: 'Gol', home: live.homeGoals, away: live.awayGoals },
              { label: 'xG', home: live.homeXg.toFixed(2), away: live.awayXg.toFixed(2) },
              { label: 'Possesso', home: `${live.possessionHome}%`, away: `${100 - live.possessionHome}%`, bar: true },
              { label: 'Tiri', home: live.shotsHome, away: live.shotsAway },
              { label: 'In porta', home: live.shotsOnHome ?? '—', away: live.shotsOnAway ?? '—' },
              { label: 'Corner', home: live.cornersHome ?? 0, away: live.cornersAway ?? 0 },
              { label: 'Falli', home: live.foulsHome ?? 0, away: live.foulsAway ?? 0 },
            ]} />
          </Card>
        ) : (
          <Card title="Come funziona">
            <ul className="text-sm space-y-2 text-ink-muted">
              <li>• <strong className="text-ink">+5 minuti</strong> — step live con eventi random</li>
              <li>• Campo visuale, xG, tiri, possesso aggiornati</li>
              <li>• Intervallo: tattica + sub nominative</li>
              <li>• A FT il risultato entra in classifica</li>
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function TennisMatchDaySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const live = getTennisLive(save);
  const me = useControlledTennisPlayer(save);
  const opp = live && save.tennis ? save.tennis.players.find(p => p.id === live.opponentId) : null;
  const nextT = currentOrNextTournament(save);
  const run = getTourRun(save);
  const runForNext = run && nextT && run.tournamentId === nextT.id ? run : null;
  const [autoPlay, setAutoPlay] = useState(false);
  const canAuto = !!live && live.phase !== 'done';
  useEffect(() => {
    if (!canAuto) setAutoPlay(false);
  }, [canAuto, live?.phase]);

  const [tnSpeed, setTnSpeed] = useState(1);
  const updateActiveLiveTn = useGameStore(s => s.updateActiveLive);
  useLiveAutoplay(autoPlay && canAuto, () => {
    let drama = false;
    updateActiveLiveTn(s => {
      const cur = getTennisLive(s);
      if (!cur || cur.phase === 'done') return;
      const setsBefore = cur.sets.length;
      const feedBefore = cur.feed?.length ?? 0;
      playNextGame(s, new Rng(`${s.id}:autoGame:${performance.now()}`));
      const after = getTennisLive(s);
      if (!after) return;
      const newFeed = after.feed?.slice(feedBefore) ?? [];
      drama = after.sets.length > setsBefore || after.phase === 'done'
        || newFeed.some(f => f.kind === 'break' || f.kind === 'ace' || f.kind === 'set');
    });
    return drama;
  }, 720, tnSpeed, 480);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Card title="Match Live" subtitle="Autoplay · game by game · eventi (ace, break, DF)" className="lg:col-span-2">
        {!me && <EmptyState title="Nessun tennista controllato" />}
        {me && !live && (
          <div className="space-y-4 py-2">
            <div className="text-center">
              <div className="font-semibold">{me.firstName} {me.lastName} · #{me.ranking}</div>
            {nextT && (
              <div className="text-xs text-ink-muted mt-1">
                {nextT.name} · {nextT.city}
                {' '}<Badge tone="soft">{nextT.surface === 'clay' ? 'Terra' : nextT.surface === 'grass' ? 'Erba' : nextT.indoor ? 'Indoor' : 'Hard'}</Badge>
              </div>
            )}
            {!runForNext && nextT && (
              <div className="flex flex-wrap gap-1.5 justify-center mt-2">
                <Badge tone="brand">Ranking live #{me.ranking}</Badge>
                <Badge tone="ok">Vinci il 1° turno → ~#{projectedRank(save, me, pointsForRound(nextT.category, 1, nextT.drawSize))}</Badge>
              </div>
            )}
            </div>
            {runForNext?.eliminated && (
              <EmptyState title="Eliminato da questo torneo" hint="Avanza il tempo verso il prossimo evento." />
            )}
            {runForNext?.champion && (
              <EmptyState title="Hai vinto il torneo" hint="Avanza il tempo per il prossimo impegno." />
            )}
            {runForNext && !runForNext.eliminated && !runForNext.champion && (
              <div className="rounded-xl border border-line p-3 text-sm text-center">
                <div className="text-[10px] uppercase tracking-wider text-ink-dim">{runRoundLabel(runForNext, nextT?.drawSize ?? 32)}</div>
                <div className="font-black mt-1">vs {runForNext.nextOpponentName}</div>
                <div className="text-xs text-ink-muted">#{runForNext.nextOpponentRank}</div>
                {nextT && (
                  <div className="flex flex-wrap gap-1.5 justify-center mt-2">
                    <Badge tone="brand">Ranking live #{me.ranking}</Badge>
                    <Badge tone="ok">Vinci → ~#{projectedRank(save, me, pointsForRound(nextT.category, Math.max(1, runForNext.round), nextT.drawSize))}</Badge>
                  </div>
                )}
              </div>
            )}
            {!runForNext?.eliminated && !runForNext?.champion && (
              <div className="flex justify-center">
                <Button variant="primary" onClick={() => {
                  updateActive(s => { startTennisLive(s, new Rng(`${s.id}:tnlive:${Date.now()}`)); });
                  setAutoPlay(true);
                }}>▶ Gioca il prossimo turno</Button>
              </div>
            )}
          </div>
        )}
        {live && me && opp && (
          <div className="space-y-4">
            <TennisCourt
              p1Name={me.lastName}
              p2Name={opp.lastName}
              p1Rank={me.ranking}
              p2Rank={opp.ranking}
              scoreLine={live.scoreLine || 'vs'}
              setsWon={live.setsWon ?? { p1: 0, p2: 0 }}
              games={live.games ?? { p1: 0, p2: 0 }}
              server={live.server ?? 0}
              surface={live.surface}
              indoor={!!nextT?.indoor}
              ballSide={live.ballSide ?? 0}
              phase={live.phase}
              lastKind={live.feed?.[live.feed.length - 1]?.kind}
              tournamentName={live.tournamentName}
              roundName={live.roundName}
              pointScore={live.lastGamePoints}
            />
            <div className="flex flex-wrap gap-2 justify-center">
              {live.phase !== 'done' && (
                <>
                  <Button
                    variant={autoPlay ? 'primary' : 'subtle'}
                    onClick={() => setAutoPlay(a => !a)}
                  >
                    {autoPlay ? '⏸ Pausa' : '▶ Autoplay'}
                  </Button>
                  <div className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-bg-elevated/60 p-0.5">
                    {([0.5, 1, 2, 3] as const).map(sp => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setTnSpeed(sp)}
                        className={clsx(
                          'min-w-[2.4rem] rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums',
                          tnSpeed === sp ? 'bg-accent text-bg' : 'text-ink-muted hover:bg-white/5',
                        )}
                      >{sp}×</button>
                    ))}
                  </div>
                  <Button variant="subtle" onClick={() => updateActive(s => {
                    playNextGame(s, new Rng(`${s.id}:game:${Date.now()}`));
                  })}>
                    {live.phase === 'pre' ? 'Primo game' : 'Prossimo game'}
                  </Button>
                  <Button variant="ghost" onClick={() => updateActive(s => {
                    playNextSet(s, new Rng(`${s.id}:set:${Date.now()}`));
                  })}>Prossimo set</Button>
                  <Button variant="ghost" onClick={() => updateActive(s => { playFullTennisLive(s, new Rng(`${s.id}:tnfull`)); })}>Simula tutto</Button>
                </>
              )}
            </div>
            {live.phase !== 'done' && (
              <div className="rounded-xl border border-line p-3 space-y-2">
                <SectionTitle>
                  Box coach
                  {` · ${live.coachCalls ?? 0}/${live.maxCoachCalls ?? 1} visite`}
                  {live.coachPlan ? ` · ${planLabel(live.coachPlan)} (${live.coachGamesLeft ?? 0} game)` : ''}
                </SectionTitle>
                <div className="flex flex-wrap gap-1.5">
                  {COACH_PLANS.map(p => (
                    <Button
                      key={p}
                      variant={live.coachPlan === p ? 'primary' : 'subtle'}
                      onClick={() => updateActive(s => { applyTennisCoach(s, p); })}
                    >{planLabel(p)}</Button>
                  ))}
                </div>
                <p className="text-[11px] text-ink-muted">
                  Una visita vale ~4 game e si chiude a fine set. Coach e staff mentale danno chiamate extra.
                </p>
              </div>
            )}
            {live.phase === 'done' && (
              <div className="flex justify-center">
                <Button variant="primary" onClick={() => updateActive(s => clearTennisLive(s))}>Chiudi</Button>
              </div>
            )}
            <div>
              <SectionTitle>Cronaca punti</SectionTitle>
              <LiveEventFeed
                lines={(live.feed ?? live.commentary.map(t => ({ text: t, kind: 'info' as const }))).map(e => ({
                  text: e.text,
                  tone: e.kind === 'ace' || e.kind === 'break' ? 'accent' as const
                    : e.kind === 'double_fault' ? 'bad' as const
                      : e.kind === 'set' || e.kind === 'match' ? 'ok' as const
                        : 'muted' as const,
                })).slice(-40)}
              />
            </div>
          </div>
        )}
      </Card>
      <div className="space-y-4">
        {live && me && opp ? (
          <Card title="Dati match" subtitle={`${live.roundName ?? (live.stage === 'qualifying' ? `Q${live.qualRound ?? 1}` : `BO${live.bestOf}`)}${live.conditions ? ` · ${live.conditions.label}` : ''}`}>
            {live.conditions && (
              <p className="text-[11px] text-ink-muted mb-2">{live.conditions.hint}</p>
            )}
            <LiveStatsPanel rows={[
              { label: 'Aces', home: live.stats?.aces?.[0] ?? 0, away: live.stats?.aces?.[1] ?? 0 },
              { label: 'DF', home: live.stats?.doubleFaults?.[0] ?? 0, away: live.stats?.doubleFaults?.[1] ?? 0 },
              { label: 'Winners', home: live.stats?.winners?.[0] ?? 0, away: live.stats?.winners?.[1] ?? 0 },
              { label: 'Errori', home: live.stats?.unforcedErrors?.[0] ?? 0, away: live.stats?.unforcedErrors?.[1] ?? 0 },
              { label: 'Break', home: live.stats?.breakPoints?.[0] ?? 0, away: live.stats?.breakPoints?.[1] ?? 0 },
              { label: 'Set', home: live.setsWon?.p1 ?? 0, away: live.setsWon?.p2 ?? 0 },
            ]} />
          </Card>
        ) : (
          <Card title="Tabellone" subtitle={nextT?.name}>
            {runForNext && runForNext.history.length > 0 ? (
              <ul className="text-sm space-y-1.5">
                {runForNext.history.map((h, i) => (
                  <li key={`${h.opponentId}-${i}`} className="flex justify-between gap-2 border-b border-line-soft py-1">
                    <span className="truncate">{h.won ? 'W' : 'L'} vs {h.opponentName} <span className="text-ink-dim">#{h.opponentRank}</span></span>
                    <span className="tabular-nums text-ink-muted">{h.score}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">
                Il sorteggio è persistente: primo turno da qualificato/unseeded contro un seed medio, non il nº1. Vince e avanzi, perdi ed esci.
              </p>
            )}
          </Card>
        )}
        {live && runForNext && runForNext.history.length > 0 && (
          <Card title="Percorso">
            <ul className="text-xs space-y-1">
              {runForNext.history.map((h, i) => (
                <li key={`${h.opponentId}-h-${i}`} className="flex justify-between">
                  <span>{h.won ? 'W' : 'L'} {h.opponentName}</span>
                  <span className="text-ink-muted">{h.score}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function JobsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const offers = getJobOffers(save);
  const [msg, setMsg] = useState('');
  if (save.mode !== 'football_manager' && save.mode !== 'f1_team_principal') {
    return <Card title="Mercato lavoro"><EmptyState title="Disponibile per allenatori e team principal" /></Card>;
  }
  return (
    <Card title="Mercato del lavoro" subtitle="Offerte da club e scuderie"
      actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshJobMarket(s, new Rng(`${s.id}:jobs`)); setMsg('Mercato aggiornato'); })}>Aggiorna</Button>}
    >
      {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
      {offers.length === 0 ? <EmptyState title="Nessuna offerta" hint="Le proposte arrivano a fine stagione o in crisi di risultati. Puoi forzare un refresh." /> : (
        <ul className="space-y-2 text-sm">
          {offers.map(o => (
            <li key={o.id} className="flex items-center justify-between border border-line-soft rounded-xl p-3 gap-2">
              <div>
                <div className="font-semibold">{o.name}</div>
                <div className="text-xs text-ink-muted">Rep {o.reputation} · {o.contractYears} anni · {formatMoney(o.wage)}/a</div>
              </div>
              <Button variant="primary" onClick={() => updateActive(s => { setMsg(acceptJobOffer(s, o.id).message); })}>Accetta</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function MedicalSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'football') return <Card title="Infermeria"><EmptyState title="Sezione calcio" /></Card>;
  const report = clubMedicalReport(save);
  const [msg, setMsg] = useState('');
  const injured = report.filter(r => r.injuries.length > 0);
  const tired = report.filter(r => r.fatigue >= 60 && r.injuries.length === 0);
  return (
    <div className="space-y-4">
      {msg && <div className="text-sm text-accent">{msg}</div>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label="Infortunati" value={injured.length} accent={injured.length > 3 ? 'bad' : 'brand'} />
        <Stat label="A rischio fatica" value={tired.length} accent="warn" />
        <Stat label="Rosa ok" value={report.filter(r => r.risk === 'low').length} accent="ok" />
      </div>
      <Card title="Infortuni attivi">
        {injured.length === 0 ? <EmptyState title="Nessun infortunato" /> : (
          <ul className="space-y-2 text-sm">
            {injured.map(r => (
              <li key={r.playerId} className="flex items-center justify-between border-b border-line-soft py-2 gap-2">
                <div>
                  <div className="font-medium">{r.name} <Badge tone="soft">{r.position}</Badge></div>
                  <div className="text-xs text-ink-muted">
                    {r.injuries.map(i => `${i.type} (${i.severity}, ${Math.max(0, i.expectedDays - i.elapsedDays)}g)`).join(' · ')}
                  </div>
                </div>
                <Button variant="primary" onClick={() => updateActive(s => {
                  setMsg(rushRecovery(s, r.playerId, new Rng(`${s.id}:med:${r.playerId}`)).message);
                })}>Cure intensive</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Gestione fatica">
        <ul className="space-y-1 text-sm">
          {tired.slice(0, 12).map(r => (
            <li key={r.playerId} className="flex items-center justify-between border-b border-line-soft py-1.5">
              <span>{r.name} · fatica {Math.round(r.fatigue)}</span>
              <Button variant="subtle" onClick={() => updateActive(s => { setMsg(restPlayer(s, r.playerId).message); })}>Riposo</Button>
            </li>
          ))}
          {tired.length === 0 && <li className="text-ink-muted">Nessun giocatore particolarmente stanco.</li>}
        </ul>
      </Card>
    </div>
  );
}

function ObjectivesSection({ save }: { save: Save }) {
  const list = listObjectiveProgress(save);
  return (
    <Card title="Obiettivi e progressi" subtitle="Board, classifica e traguardi carriera">
      {list.length === 0 ? <EmptyState title="Nessun obiettivo tracciato" /> : (
        <ul className="space-y-3">
          {list.map(o => (
            <li key={o.id} className="border border-line-soft rounded-xl p-3">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="font-medium text-sm">{o.label}</div>
                <div className="flex gap-1">
                  <Badge tone={o.priority === 'CRITICAL' ? 'bad' : o.priority === 'HIGH' ? 'warn' : 'soft'}>{o.priority}</Badge>
                  <Badge tone={o.status === 'done' ? 'ok' : o.status === 'risk' || o.status === 'failed' ? 'bad' : 'brand'}>{o.status}</Badge>
                </div>
              </div>
              <ProgressBar value={o.progress} accent={o.status === 'done' ? 'ok' : o.status === 'risk' ? 'warn' : o.status === 'failed' ? 'bad' : 'brand'} />
              <div className="text-xs text-ink-muted mt-1">{o.detail} · {o.progress}%</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TennisStaffPanel({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const staff = getTennisStaff(save);
  const [candidates] = useState(() => generateStaffCandidates(new Rng(`${save.id}:staffcand`), 8));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card title="Il tuo staff" subtitle={`${staff.length} membri`}>
        {staff.length === 0 ? <EmptyState title="Nessuno staff" hint="Assumi coach, fisio e mental coach." /> : (
          <ul className="space-y-2 text-sm">
            {staff.map(s => (
              <li key={s.id} className="flex items-center justify-between border-b border-line-soft py-1.5">
                <div>
                  <div className="font-medium">{s.firstName} {s.lastName}</div>
                  <div className="text-xs text-ink-muted">{roleLabel(s.role)} · liv.{s.level} · {formatMoney(s.wage)}/a</div>
                </div>
                <Button variant="ghost" onClick={() => updateActive(sv => fireTennisStaff(sv, s.id))}>Licenzia</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="Mercato staff">
        <ul className="space-y-2 text-sm">
          {candidates.map(c => (
            <li key={c.id} className="flex items-center justify-between border-b border-line-soft py-1.5 gap-2">
              <div>
                <div className="font-medium">{c.firstName} {c.lastName}</div>
                <div className="text-xs text-ink-muted">{roleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
              </div>
              <Button onClick={() => updateActive(s => { hireTennisStaff(s, c); })}
                disabled={staff.some(s => s.role === c.role)}>Assumi</Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* =========================================================================
 *  BRIEFING · PREMATCH · POWER RANK (v0.6)
 *  ========================================================================= */
function BriefingSection({ save, updateActive, setTab }: {
  save: Save;
  updateActive: (m: (s: Save) => void) => void;
  setTab: (id: string) => void;
}) {
  const brief = getWeeklyBrief(save);
  return (
    <div className="space-y-4">
      <Card title="Briefing settimanale" subtitle={brief?.headline ?? 'Genera il digest della settimana'}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { generateWeeklyBrief(s); })}>Aggiorna</Button>}
      >
        {!brief ? (
          <EmptyState title="Nessun briefing ancora" hint="Avanza una settimana o clicca Aggiorna."
            action={<Button onClick={() => updateActive(s => { generateWeeklyBrief(s); })}>Genera ora</Button>}
          />
        ) : (
          <div className="space-y-3">
            <div className="text-xs text-ink-muted">Settimana del {dateLabel(brief.weekOf)} · stagione {brief.season}</div>
            <ul className="space-y-2">
              {brief.items.map((it, i) => (
                <li key={i} className="flex gap-3 rounded-xl border border-line-soft p-3">
                  <Badge tone={it.tone === 'brand' ? 'brand' : it.tone === 'ok' ? 'ok' : it.tone === 'warn' ? 'warn' : it.tone === 'bad' ? 'bad' : 'soft'}>
                    {it.tone}
                  </Badge>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm">{it.title}</div>
                    <div className="text-xs text-ink-muted mt-0.5">{it.body}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      <div className="flex flex-wrap gap-2">
        {save.sport === 'football' && (
          <>
            <Button variant="subtle" onClick={() => setTab('prematch')}>Apri pre-partita</Button>
            <Button variant="subtle" onClick={() => setTab('matchday')}>Match Day</Button>
            <Button variant="subtle" onClick={() => setTab('medical')}>Infermeria</Button>
          </>
        )}
        {save.sport === 'f1' && <Button variant="subtle" onClick={() => setTab('raceday')}>Race Weekend</Button>}
        {save.sport === 'tennis' && <Button variant="subtle" onClick={() => setTab('matchday')}>Match Live</Button>}
        <Button variant="ghost" onClick={() => setTab('notifications')}>Notifiche</Button>
      </div>
    </div>
  );
}

function PrematchSection({ save, setTab }: { save: Save; setTab: (id: string) => void }) {
  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Pre-partita"><EmptyState title="Disponibile in carriera calcio allenatore" /></Card>;
  }
  const report = buildPrematchReport(save);
  if (!report) {
    return <Card title="Pre-partita"><EmptyState title="Nessuna prossima gara" hint="Avanza il calendario o attendi il sorteggio." /></Card>;
  }
  const home = save.football!.clubs.find(c => c.id === report.homeId);
  const away = save.football!.clubs.find(c => c.id === report.awayId);
  const formChip = (f: string) => (
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold ${
      f === 'W' ? 'bg-ok/20 text-ok' : f === 'D' ? 'bg-warn/20 text-warn' : 'bg-bad/20 text-bad'
    }`}>{f}</span>
  );
  return (
    <div className="space-y-4">
      <Card title="Briefing pre-partita" subtitle={atmosphereLabel(report.atmosphere)}
        actions={<Button variant="primary" onClick={() => setTab('matchday')}>Vai al Match Day</Button>}
      >
        <div className="text-center py-2">
          <div className="text-xs text-ink-muted mb-1">{dateLabel(report.date)} · {report.competition} · {report.round}</div>
          <div className="flex items-center justify-center gap-4 py-3">
            <div className="text-right min-w-[8rem]">
              <div className="font-bold">{home?.name}</div>
              <div className="flex gap-1 justify-end mt-1">{report.isHome ? report.myForm.map((f, i) => <span key={i}>{formChip(f)}</span>) : report.oppForm.map((f, i) => <span key={i}>{formChip(f)}</span>)}</div>
            </div>
            <div className="display text-2xl font-black text-accent">VS</div>
            <div className="text-left min-w-[8rem]">
              <div className="font-bold">{away?.name}</div>
              <div className="flex gap-1 mt-1">{!report.isHome ? report.myForm.map((f, i) => <span key={i}>{formChip(f)}</span>) : report.oppForm.map((f, i) => <span key={i}>{formChip(f)}</span>)}</div>
            </div>
          </div>
          <div className="text-sm text-ink-muted">
            Pronostico media <strong className="text-ink">{report.predicted.home}-{report.predicted.away}</strong>
            {' '}· confidenza {report.predicted.confidence}%
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Minacce avversarie">
          <ul className="space-y-2 text-sm">
            {report.keyThreats.map(t => (
              <li key={t.id} className="flex justify-between border-b border-line-soft pb-1">
                <span>{t.name} <Badge tone="soft">{t.position}</Badge></span>
                <span className="text-ink-muted">OVR {t.overall} · {t.goals} gol</span>
              </li>
            ))}
            {report.keyThreats.length === 0 && <EmptyState title="Nessun dato" />}
          </ul>
          {(report.injuryList.length > 0 || report.suspended.length > 0) && (
            <div className="mt-3 text-xs text-ink-muted">
              {report.injuryList.length > 0 && <div>Infortunati: {report.injuryList.join(', ')}</div>}
              {report.suspended.length > 0 && <div>Squalificati: {report.suspended.join(', ')}</div>}
            </div>
          )}
        </Card>
        <Card title="Testa a testa">
          <div className="grid grid-cols-3 gap-2 mb-2">
            <Stat label="Vinte" value={report.h2h.wins} accent="ok" />
            <Stat label="Pari" value={report.h2h.draws} />
            <Stat label="Perse" value={report.h2h.losses} accent="bad" />
          </div>
          {report.h2h.lastScore && <div className="text-xs text-ink-muted">Ultimo confronto: {report.h2h.lastScore}</div>}
        </Card>
        <Card title="Consigli staff">
          <ul className="space-y-2 text-sm text-ink-muted">
            {report.tips.map((t, i) => <li key={i} className="border-l-2 border-accent pl-2">{t}</li>)}
          </ul>
          <div className="mt-3 flex gap-2">
            <Button variant="subtle" onClick={() => setTab('tactics')}>Tattiche</Button>
            <Button variant="subtle" onClick={() => setTab('squad')}>Rosa</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function PowerRankSection({ save }: { save: Save }) {
  if (save.sport !== 'football' || !save.football) {
    return <Card title="Power Ranking"><EmptyState title="Disponibile nel calcio" /></Card>;
  }
  const ranks = computePowerRankings(save);
  return (
    <Card title="Media Power Ranking" subtitle="Forma recente + qualità rosa + reputazione">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-ink-muted border-b border-line">
              <th className="text-left px-2 py-2">#</th>
              <th className="text-left px-2 py-2">Club</th>
              <th className="px-2 py-2">Score</th>
              <th className="px-2 py-2">Forma</th>
              <th className="px-2 py-2">Rosa</th>
              <th className="px-2 py-2">Trend</th>
            </tr>
          </thead>
          <tbody>
            {ranks.map(r => (
              <tr key={r.clubId} className={`border-b border-line-soft ${r.clubId === save.clubId ? 'bg-accent/10' : ''}`}>
                <td className="px-2 py-2 font-bold">{r.rank}</td>
                <td className="px-2 py-2 font-medium">{r.name}</td>
                <td className="px-2 py-2 text-center"><Badge tone="brand">{r.score}</Badge></td>
                <td className="px-2 py-2 text-center text-ink-muted">{r.formPts}</td>
                <td className="px-2 py-2 text-center">{r.squad}</td>
                <td className="px-2 py-2 text-center">
                  {r.trend === 'up' ? <span className="text-ok">▲</span> : r.trend === 'down' ? <span className="text-bad">▼</span> : <span className="text-ink-dim">–</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* =========================================================================
 *  FANS · SEASON REVIEW · HIGHLIGHTS (v0.7)
 *  ========================================================================= */
function FansSection({ save }: { save: Save }) {
  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Tifosi"><EmptyState title="Disponibile in carriera calcio allenatore" /></Card>;
  }
  const f = getFanState(save);
  const club = save.football!.clubs.find(c => c.id === save.clubId)!;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="Sentiment" value={Math.round(f.sentiment)} accent={f.sentiment >= 60 ? 'ok' : f.sentiment >= 40 ? 'brand' : 'bad'} />
        <Stat label="Umore" value={fanMoodLabel(f.sentiment)} />
        <Stat label="Riempimento" value={`${Math.round(f.attendanceRate * 100)}%`} />
        <Stat label="Board" value={Math.round(f.boardMood)} accent={f.boardMood >= 50 ? 'ok' : 'warn'} />
      </div>
      <Card title={`Curva · ${club.name}`} subtitle={f.chants}>
        <ProgressBar value={f.sentiment} className="mb-3" accent={f.sentiment >= 60 ? 'ok' : f.sentiment >= 40 ? 'brand' : 'bad'} />
        <p className="text-sm text-ink-muted">{f.streakNote}</p>
        <p className="text-xs text-ink-dim mt-2">
          Gli umori tifosi scalano gli incassi da stadio e la fiducia dirigenza. Sotto 25 scatta la crisi panchina.
        </p>
        <div className="mt-3 text-xs text-ink-muted">
          Stadio {club.stadium} · capienza {club.stadiumCapacity.toLocaleString('it-IT')} ·
          incasso stimato {formatMoney(Math.round(club.stadiumCapacity * 18 * (club.reputation / 70) * f.attendanceRate))}
        </div>
      </Card>
    </div>
  );
}

function SeasonReviewSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const review = getSeasonReview(save);
  const archive = getSeasonArchive(save);
  return (
    <div className="space-y-4">
      <Card title="Review di stagione" subtitle={review ? review.title : 'Genera il montaggio a fine stagione'}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { generateSeasonReview(s); })}>Genera / aggiorna</Button>}
      >
        {!review ? (
          <EmptyState title="Nessuna review ancora" hint="Si crea automaticamente a fine stagione, oppure forzala ora." />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="display text-4xl font-black text-accent">{review.grade}</div>
              <div>
                <div className="font-semibold">{review.title}</div>
                <div className="text-sm text-ink-muted">{review.subtitle}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {review.stats.map(s => <Stat key={s.label} label={s.label} value={s.value} />)}
            </div>
            <ul className="space-y-2">
              {review.chapters.map((c, i) => (
                <li key={i} className="rounded-xl border border-line-soft p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge tone={c.tone === 'ok' ? 'ok' : c.tone === 'warn' ? 'warn' : c.tone === 'bad' ? 'bad' : c.tone === 'brand' ? 'brand' : 'soft'}>{c.heading}</Badge>
                  </div>
                  <div className="text-sm text-ink-muted">{c.body}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      {archive.length > 1 && (
        <Card title="Archivio stagioni">
          <ul className="space-y-1 text-sm">
            {archive.slice(1, 8).map(a => (
              <li key={a.season} className="flex justify-between border-b border-line-soft py-1.5">
                <span>Stagione {a.season} · voto {a.grade}</span>
                <span className="text-xs text-ink-muted truncate max-w-[14rem]">{a.subtitle}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function HighlightsSection({ save }: { save: Save }) {
  const list = getHighlights(save);
  return (
    <Card title="Vault highlight" subtitle="I momenti che restano nella carriera">
      {list.length === 0 ? (
        <EmptyState title="Ancora nessun highlight" hint="Vittorie, derby, trasferimenti e podi finiscono qui." />
      ) : (
        <ul className="space-y-2 text-sm">
          {list.map(h => (
            <li key={h.id} className="flex gap-3 border-b border-line-soft pb-2">
              <span className="text-lg">{kindIcon(h.kind)}</span>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{h.title}</div>
                <div className="text-xs text-ink-muted">{h.body}</div>
              </div>
              <div className="text-[10px] text-ink-dim shrink-0 text-right">
                <div>S{h.season}</div>
                <div>{dateLabel(h.date)}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* =========================================================================
 *  v0.8 — facilities, team talk, player career, story, race, academy
 *  ========================================================================= */
function ClubFacilitiesSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Infrastrutture"><EmptyState title="Solo carriera allenatore di calcio" /></Card>;
  }
  const infra = getClubInfra(save);
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-4">
      <Card title="Infrastrutture del club" subtitle={`Cassa ${formatMoney(save.finances.balance)}`}>
        {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
        <ul className="space-y-3 text-sm">
          {infra.facilities.map(f => (
            <li key={f.kind} className="flex items-center justify-between gap-3 border-b border-line-soft pb-2">
              <div className="min-w-0">
                <div className="font-medium">{facilityLabel(f.kind)}</div>
                <div className="text-xs text-ink-muted">Livello {f.level}/5 · upgrade {formatMoney(f.upgradeCost)}</div>
                <ProgressBar value={f.level * 20} className="mt-1 max-w-xs" />
              </div>
              <Button
                disabled={f.level >= 5 || save.finances.balance < f.upgradeCost}
                onClick={() => updateActive(s => setMsg(upgradeFacility(s, f.kind).message))}
              >
                Potenzia
              </Button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-muted mt-3">
          Stadio → capienza e incassi · Training → recupero fatica · Youth → crescita primavera · Medical → guarigioni · Scouting → crediti report
        </p>
      </Card>
    </div>
  );
}

function TeamTalkSection({ save, updateActive, setTab }: {
  save: Save; updateActive: (m: (s: Save) => void) => void; setTab: (id: string) => void;
}) {
  if (save.sport !== 'football' || !save.clubId) {
    return <Card title="Discorso pre-gara"><EmptyState title="Solo calcio allenatore" /></Card>;
  }
  const last = getLastTeamTalk(save);
  const tones: TalkTone[] = ['calm', 'motivational', 'aggressive', 'tactical', 'fear'];
  const [msg, setMsg] = useState(last?.message ?? '');
  return (
    <div className="space-y-4">
      <Card title="Discorso nello spogliatoio" subtitle="Scegli il tono prima del fischio d'inizio">
        <div className="flex flex-wrap gap-2 mb-4">
          {tones.map(t => (
            <Button key={t} variant="subtle" onClick={() => updateActive(s => {
              const r = deliverTeamTalk(s, t);
              setMsg(`${talkToneLabel(t)}: ${r.message}`);
            })}>{talkToneLabel(t)}</Button>
          ))}
        </div>
        {msg && <div className="rounded-xl border border-line p-3 text-sm italic text-ink-muted">«{msg}»</div>}
        {last && (
          <div className="grid grid-cols-3 gap-2 mt-3">
            <Stat label="Morale" value={`${last.moraleDelta >= 0 ? '+' : ''}${last.moraleDelta}`} accent={last.moraleDelta >= 0 ? 'ok' : 'bad'} />
            <Stat label="Forma" value={`${last.formDelta >= 0 ? '+' : ''}${last.formDelta.toFixed(2)}`} />
            <Stat label="Aggressività" value={`${last.aggressionDelta >= 0 ? '+' : ''}${last.aggressionDelta}`} />
          </div>
        )}
        <div className="mt-4"><Button variant="primary" onClick={() => setTab('matchday')}>Vai al Match Day</Button></div>
      </Card>
    </div>
  );
}

function NationalTeamSection({ save }: { save: Save }) {
  if (save.sport !== 'football' || !save.football) {
    return <Card title="Nazionale"><EmptyState title="Solo calcio" /></Card>;
  }
  const report = userIntlReport(save);
  const club = save.clubId ? save.football.clubs.find(c => c.id === save.clubId) : undefined;
  const away = club ? clubOnDuty(save, club.id) : [];
  const caps = save.controlledAthleteId ? capsOf(save, save.controlledAthleteId) : [];
  return (
    <div className="space-y-4">
      <Card
        title={report ? `Nazionale ${report.nationName}` : 'Nazionale'}
        subtitle={report?.windowLabel
          ? (report.onDuty ? `In ritiro · ${report.windowLabel}` : report.nextMonth ? `Prossima finestra: mese ${report.nextMonth}` : report.windowLabel)
          : 'Finestre FIFA: marzo, giugno, settembre, novembre'}
      >
        {save.mode === 'football_player' && report && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone={report.called ? 'ok' : 'soft'}>{report.called ? 'Convocato' : 'Non convocato'}</Badge>
              <Stat label="Presenze" value={caps.length} />
              <Stat label="Gol" value={caps.reduce((s, c) => s + c.goals, 0)} />
            </div>
            {caps.length === 0 && (
              <p className="text-sm text-ink-muted">
                Il CT guarda forma, OVR e minuti. Una buona stagione al club apre la porta.
              </p>
            )}
          </div>
        )}
        {club && (
          <div className="mt-3">
            <SectionTitle>Convocati del club</SectionTitle>
            {away.length === 0
              ? <p className="text-sm text-ink-muted mt-1">Nessuno in ritiro in questa finestra.</p>
              : (
                <ul className="mt-2 space-y-1 text-sm">
                  {away.map(p => (
                    <li key={p.id} className="flex justify-between border-b border-line-soft py-1.5">
                      <span>{p.firstName} {p.lastName}</span>
                      <Badge tone="brand">{p.nationality}</Badge>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}
      </Card>
      {caps.length > 0 && (
        <Card title="Storico caps" subtitle={`${caps.length} presenze`}>
          <ul className="space-y-1 text-sm">
            {caps.slice().reverse().slice(0, 16).map((c, i) => (
              <li key={`${c.date}-${i}`} className="flex items-center justify-between border-b border-line-soft py-1.5">
                <span>
                  {dateLabel(c.date)} · vs {c.opponent} · {c.score}
                  {c.goals ? ` · ${c.goals} gol` : ''}
                </span>
                <Badge tone={c.result === 'W' ? 'ok' : c.result === 'L' ? 'bad' : 'soft'}>
                  {kindLabel(c.kind)} · {c.rating}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function MyCareerSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.mode !== 'football_player') {
    return <Card title="La mia carriera"><EmptyState title="Disponibile in carriera giocatore" /></Card>;
  }
  const p = controlledPlayer(save);
  const st = getPlayerCareer(save);
  if (!p) return <EmptyState title="Giocatore non trovato" />;
  const focuses: GrowthFocus[] = ['balanced', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Stat label="OVR" value={p.overall} accent="brand" />
        <Stat label="POT" value={p.potential} />
        <Stat label="Happiness" value={Math.round(st.happiness)} accent={st.happiness >= 60 ? 'ok' : 'warn'} />
        <Stat label="Media heat" value={Math.round(st.mediaHeat)} />
      </div>
      <Card title="Focus di crescita" subtitle="Influenza l'allenamento settimanale">
        <div className="flex flex-wrap gap-2">
          {focuses.map(f => (
            <Button key={f} variant={st.growthFocus === f ? 'primary' : 'subtle'}
              onClick={() => updateActive(s => setGrowthFocus(s, f))}>{growthFocusLabel(f)}</Button>
          ))}
        </div>
      </Card>
      <Card title="Obiettivi personali">
        <ul className="space-y-2 text-sm">
          {st.goals.map(g => (
            <li key={g.id} className="border-b border-line-soft pb-2">
              <div className="flex justify-between mb-1">
                <span className="font-medium">{g.label}</span>
                <Badge tone={g.done ? 'ok' : 'soft'}>{g.progress}/{g.target}</Badge>
              </div>
              <ProgressBar value={(g.progress / Math.max(1, g.target)) * 100} accent={g.done ? 'ok' : 'brand'} />
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Stats stagione">
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Presenze" value={p.seasonStats.appearances} />
          <Stat label="Gol" value={p.seasonStats.goals} accent="gold" />
          <Stat label="Assist" value={p.seasonStats.assists} />
          <Stat label="Media" value={p.seasonStats.avgRating.toFixed(1)} />
          <Stat label="Gialli" value={p.seasonStats.yellows} />
          <Stat label="Morale" value={Math.round(p.morale)} />
        </div>
      </Card>
    </div>
  );
}

function StoryArcSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const arcs = activeArcs(save);
  return (
    <div className="space-y-4">
      <Card title="Archi narrativi" subtitle="Storie che evolvono con i tuoi risultati"
        actions={<Button variant="subtle" onClick={() => updateActive(s => {
          tickStoryArcs(s, new Rng(`${s.id}:story:${s.world.dayIndex}`));
        })}>Aggiorna</Button>}
      >
        {arcs.length === 0 ? (
          <EmptyState title="Nessun arco attivo" hint="Avanza le settimane: crisi, corsa europea, race ranking…" />
        ) : (
          <ul className="space-y-3">
            {arcs.map(a => (
              <li key={a.id} className="rounded-xl border border-line-soft p-3">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="font-semibold">{a.title}</div>
                  <Badge tone={a.tone === 'ok' ? 'ok' : a.tone === 'warn' ? 'warn' : a.tone === 'bad' ? 'bad' : a.tone === 'brand' ? 'brand' : 'soft'}>
                    Cap. {a.stage}/{a.maxStage}
                  </Badge>
                </div>
                <p className="text-sm text-ink-muted">{a.body}</p>
                <ProgressBar value={(a.stage / a.maxStage) * 100} className="mt-2" />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function TennisRaceSection({ save }: { save: Save }) {
  if (save.sport !== 'tennis' || !save.tennis) {
    return <Card title="Race Finals"><EmptyState title="Solo tennis" /></Card>;
  }
  const list = computeRaceStandings(save, 16);
  const user = userRaceStatus(save);
  const cut = raceCutLine(list);
  return (
    <div className="space-y-4">
      {user && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="Tua pos." value={`#${user.rank}`} accent="brand" />
          <Stat label="Race pt" value={user.points} />
          <Stat label="Gap Finals" value={user.inFinals ? 'IN' : user.gapToFinals} accent={user.inFinals ? 'ok' : 'warn'} />
          <Stat label="Cut top8" value={cut} />
        </div>
      )}
      <Card title="Race to Finals" subtitle="Top 8 accedono alle Finals di fine anno">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-xs uppercase text-ink-muted border-b border-line">
              <th className="text-left px-2 py-2">#</th>
              <th className="text-left px-2 py-2">Giocatore</th>
              <th className="px-2 py-2">Race</th>
              <th className="px-2 py-2">Rank</th>
              <th className="px-2 py-2">Titoli</th>
            </tr>
          </thead>
          <tbody>
            {list.map(e => (
              <tr key={e.playerId} className={`border-b border-line-soft ${e.isUser ? 'bg-accent/10' : ''}`}>
                <td className="px-2 py-2 font-bold">{e.rank}</td>
                <td className="px-2 py-2 font-medium">{e.name}</td>
                <td className="px-2 py-2 text-center"><Badge tone={e.rank <= 8 ? 'ok' : 'soft'}>{e.racePoints}</Badge></td>
                <td className="px-2 py-2 text-center text-ink-muted">#{e.ranking}</td>
                <td className="px-2 py-2 text-center">{e.titles}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function F1AcademySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1' || !save.teamId) {
    return <Card title="Academy"><EmptyState title="Solo Team Principal" /></Card>;
  }
  const [msg, setMsg] = useState('');
  // ensure on view
  const list = getAcademy(save).length ? getAcademy(save) : [];
  return (
    <div className="space-y-4">
      <Card title="Junior Academy" subtitle="Sviluppa talenti e promuovili sul sedile"
        actions={<Button variant="subtle" onClick={() => updateActive(s => {
          ensureAcademy(s, new Rng(`${s.id}:acd`));
          setMsg('Academy aggiornata');
        })}>Refresh roster</Button>}
      >
        {msg && <div className="text-xs text-accent mb-2">{msg}</div>}
        {list.length === 0 ? (
          <EmptyState title="Nessun junior" hint="Clicca Refresh o avanza una settimana."
            action={<Button onClick={() => updateActive(s => { ensureAcademy(s, new Rng(`${s.id}:acd0`)); })}>Genera</Button>}
          />
        ) : (
          <ul className="space-y-2 text-sm">
            {list.map(d => (
              <li key={d.id} className="flex items-center justify-between border-b border-line-soft pb-2 gap-2">
                <div>
                  <div className="font-medium">{d.firstName} {d.lastName}</div>
                  <div className="text-xs text-ink-muted">
                    {d.nationality} · {d.age}a · pace {Math.round(d.pace)} · pot {d.potential} · {d.weeksInAcademy} sett
                    {d.ready ? ' · READY' : ''}
                  </div>
                  <ProgressBar value={(d.pace / Math.max(1, d.potential)) * 100} className="mt-1 max-w-xs" />
                </div>
                <Button
                  disabled={!d.ready && d.pace < 72}
                  onClick={() => updateActive(s => setMsg(promoteAcademyDriver(s, d.id, new Rng(`${s.id}:promo:${d.id}`)).message))}
                >
                  Promuovi
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* =========================================================================
 *  Local utilities
 *  ========================================================================= */
function ageAt(isoBirth: string, today: string): number {
  const b = new Date(isoBirth + 'T00:00:00Z');
  const t = new Date(today + 'T00:00:00Z');
  let age = t.getUTCFullYear() - b.getUTCFullYear();
  const m = t.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && t.getUTCDate() < b.getUTCDate())) age -= 1;
  return age;
}