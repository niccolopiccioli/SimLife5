import { useEffect, useState, useRef, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { createPortal } from 'react-dom';
import type { Save, FootClub, F1Team, F1CarSpec, F1RaceStrategy, TennisPlayer, DifficultyPreset, PitStrategyPlan, TyreCompound } from '@/types';
import { Card, Stat, ProgressBar, SectionTitle, EmptyState, PageHeader } from '@/components/ui/Card';
import { Avatar, Badge } from '@/components/ui/Avatar';
import { clubLogoSrc, f1LogoSrc } from '@/data/demo/teamLogos';
import Button from '@/components/ui/Button';
import { Tabs, Modal } from '@/components/ui/Tabs';
import { SparkLine, SimpleBar } from '@/components/ui/Charts';
import { dateLabel, weekday } from '@/lib/util/date';
import { formatMoney, countryName } from '@/lib/util/format';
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
import { setPeakTarget } from '@/engine/tennis/peak';
import { bestSurface } from '@/engine/tennis/surfaceForm';
import { getTourRun, runRoundLabel } from '@/engine/tennis/draw';
import { categoryLabel, pointsForRound } from '@/data/demo/tennis';
import { describeEntry, entryLabel } from '@/engine/tennis/qualifying';
import { conditionsForKind, getStoredConditions } from '@/engine/tennis/conditions';
import { useGameStore } from '@/store/useGameStore';
import { navFor, macroOf, type NavMacro } from '@/pages/Career/menu';
import { GameHub } from '@/pages/Career/GameHub';
import { TiledMacro } from '@/pages/Career/TiledMacro';
import {
  F1DriverMainMenuCards,
  F1DriverDashboardCards,
  F1DriverPilotaCards,
  F1DriverWeekendCards,
  F1DriverCampionatoCards,
  F1DriverMondoCards,
} from '@/pages/Career/F1DriverCards';
import { useRegisterBack } from '@/lib/ui/backStack';
import { GameList } from '@/components/ui/GameList';
import { GameTable } from '@/components/ui/GameTable';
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
import { buildPrematchReport, atmosphereLabel, type PrematchReport } from '@/engine/football/prematch';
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
import type { FootPlayer, FootStaffMember, F1StaffMember, FootTacticStyle } from '@/types';

export function renderSection(
  tab: string,
  save: Save,
  updateActive: (m: (s: Save) => void) => void,
  setTab: (id: string) => void,
): ReactNode {
  if (tab === 'notifications') return <NotificationsSection save={save} updateActive={updateActive} />;
  if (tab === 'settings') return <SettingsSection save={save} updateActive={updateActive} setTab={setTab} />;
  if (tab === 'dashboard') {
    if (save.mode === 'f1_driver') return <F1DriverMainMenuCards save={save} setTab={setTab} />;
    if (save.sport === 'football') return <TiledMacro macro={navFor(save.mode).find(m => m.id === 'dashboard')!} save={save} setTab={setTab} />;
    return <GameHub save={save} setTab={setTab} />;
  }
  if (tab === 'f1_dashboard_detail') {
    return <F1DriverDashboardCards save={save} setTab={setTab} />;
  }
  const direct = navFor(save.mode).find(m => m.id === tab);
  const macro = direct ?? macroOf(save.mode, tab);
  if (!macro) return <EmptyState title="Sezione non disponibile" hint="Questa vista arriverà presto." />;
  if (save.mode === 'f1_driver' && direct) {
    switch (macro.id) {
      case 'team': return <F1DriverPilotaCards save={save} setTab={setTab} />;
      case 'play': return <F1DriverWeekendCards save={save} setTab={setTab} />;
      case 'compete': return <F1DriverCampionatoCards save={save} setTab={setTab} />;
      case 'world': return <F1DriverMondoCards save={save} setTab={setTab} />;
    }
  }
  if (save.sport === 'football' && direct && macro.id === 'play') return <PlayHub save={save} setTab={setTab} />;
  if (save.sport === 'football' && direct && ['team', 'develop', 'compete', 'world'].includes(macro.id)) {
    return <TiledMacro macro={macro} save={save} setTab={setTab} />;
  }
  const activeId = direct ? (macro.subs[0]?.id ?? tab) : tab;
  return <SectionHub macro={macro} activeId={activeId} save={save} updateActive={updateActive} setTab={setTab} />;
}

function SectionHub({ macro, activeId, save, updateActive, setTab }: {
  macro: NavMacro;
  activeId: string;
  save: Save;
  updateActive: (m: (s: Save) => void) => void;
  setTab: (id: string) => void;
}) {
  const sub = macro.subs.some(s => s.id === activeId) ? activeId : (macro.subs[0]?.id ?? activeId);
  const isF1Weekend = save.sport === 'f1' && macro.id === 'play';
  const visibleSubs = isF1Weekend ? [] : macro.subs;
  return (
    <div className="space-y-2 flex-1 flex flex-col min-h-0">
      {macro.subs.length > 1 && !(save.sport === 'football' && macro.id === 'play') && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-line pb-1 shrink-0">
          {save.mode === 'f1_driver' && (
            <button
              type="button"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-accent/15 border border-white/8 hover:border-accent/30 text-xs font-bold text-ink-muted hover:text-accent mr-1.5 transition-all"
              onClick={() => setTab(macro.id)}
            >
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 12L6 8l4-4" />
              </svg>
              <span>Hub {macro.label}</span>
            </button>
          )}
          <span className="kicker mr-2 shrink-0">{macro.label}</span>
          {visibleSubs.map(s => (
            <button
              key={s.id}
              type="button"
              className={clsx('tab', s.id === sub ? 'tab-active' : 'tab-idle')}
              onClick={() => setTab(s.id)}
            >
              <span>{s.label}</span>
            </button>
          ))}
          {macro.id === 'play' && (
            <span className="ml-auto shrink-0">
              <HelpTip tip={
                <ul className="text-[13px] space-y-1.5 text-ink-muted">
                  <li>• <strong className="text-ink">+5 minuti</strong> — step live con eventi random</li>
                  <li>• Campo visuale, xG, tiri, possesso aggiornati</li>
                  <li>• Intervallo: tattica + sub nominative</li>
                  <li>• A FT il risultato entra in classifica</li>
                </ul>
              } />
            </span>
          )}
        </div>
      )}
      {renderContent(sub, save, updateActive, setTab)}
    </div>
  );
}

function renderContent(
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
              <Avatar kind="club" seed={club.id} label={club.shortName} size={72} ring={brand} src={clubLogoSrc(club.name)} />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-black uppercase tracking-[0.18em] text-ink-dim">Il tuo club</div>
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
                <div className="text-[12px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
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
              <p className="text-[13px] text-ink-dim">Simulare dalla topbar salta il live. Match Day usa XI, meteo e piazzati.</p>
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
                  <Avatar kind="club" seed={c.id} label={c.shortName} size={22} ring={c.color} src={clubLogoSrc(c.name)} />
                  <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>{c.shortName}</span>
                  <span className="w-7 text-right font-bold tabular-nums">{s.pts}</span>
                </li>
              );
            })}
          </ol>
          {ourPos > 8 && (
            <div className="mt-2 pt-2 border-t border-line-soft flex items-center gap-2 px-2 py-1.5 rounded-lg bg-accent/10">
              <span className="w-5 text-center text-xs font-black text-accent">{ourPos}</span>
              <Avatar kind="club" seed={club.id} label={club.shortName} size={22} ring={brand} src={clubLogoSrc(club.name)} />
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
                  className="h-8 w-8 rounded-lg grid place-items-center text-[13px] font-black"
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
                  <div className="text-[13px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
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
        <Avatar kind="club" seed={home.id} label={home.shortName} size={36} ring={home.color} src={clubLogoSrc(home.name)} />
      </div>
      <div className="px-3 py-1 rounded-lg bg-bg-elevated font-mono font-semibold text-base">{match.played ? `${match.homeGoals}-${match.awayGoals}` : 'vs'}</div>
      <div className="flex items-center gap-2 min-w-0">
        <Avatar kind="club" seed={away.id} label={away.shortName} size={36} ring={away.color} src={clubLogoSrc(away.name)} />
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
                  <Avatar kind="team" seed={myTeam?.id ?? 'team'} label={myTeam?.shortName ?? 'F1'} size={72} ring={brand} src={myTeam?.logo_url ?? (myTeam ? f1LogoSrc(myTeam.shortName) : null)} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-black uppercase tracking-[0.18em] text-ink-dim">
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
                <div className="text-[12px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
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
                <span className="text-[12px] uppercase tracking-[0.16em] text-white/40 font-bold">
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
                  <span className={s.team.logoOnLight ? 'shrink-0 rounded-md bg-slate-100/95 px-1 py-0.5' : 'shrink-0'}><Avatar kind="team" seed={s.team.id} label={s.team.shortName} size={26} ring={s.team.color} src={s.team.logo_url ?? f1LogoSrc(s.team.shortName)} /></span>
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
                  <div className="flex justify-between text-[12px] mb-0.5">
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
                      <div className="text-[12px] text-ink-dim">P{i + 1} · campionato #{pos || '—'}</div>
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
                    <div className="text-[13px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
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
              <div className="text-[12px] font-black uppercase tracking-[0.18em] text-ink-dim">Il tuo tennista</div>
              <h2 className="display text-2xl sm:text-3xl font-black text-slate-50 truncate leading-tight">
                {my.firstName} {my.lastName}
                {my.nickname && <span className="text-gold text-lg font-bold"> “{my.nickname}”</span>}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <img src={`https://flagcdn.com/w40/${my.nationality.toLowerCase()}.png`} alt="" className="h-3 w-4.5 rounded-[2px] object-cover" />
                  {countryName(my.nationality)}
                </span>
                <span className="text-ink-dim">·</span>
                <span className="capitalize">{my.style}</span>
                <span className="text-ink-dim">·</span>
                <span>{my.dominantHand === 'L' ? 'Mancino' : 'Destro'} · Rovescio a {my.backhand === 'one' ? 'una mano' : 'due mani'}</span>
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
              <div className="text-[12px] font-bold uppercase tracking-wider text-ink-dim">Ranking</div>
              <div className="display text-3xl sm:text-4xl font-black tabular-nums leading-none mt-1" style={{ color: gold }}>
                #{my.ranking}
              </div>
              <div className="text-[12px] text-slate-400 mt-1">best #{my.bestRanking}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Punti', v: my.rankingPoints },
                { l: 'Race', v: my.racePoints },
                { l: 'Titoli', v: my.titles },
                { l: 'Slam', v: my.slams },
              ].map(k => (
                <div key={k.l} className="rounded-xl bg-black/30 border border-white/5 px-3 py-2 min-w-[72px] text-center">
                  <div className="text-[12px] font-bold uppercase tracking-wider text-ink-dim">{k.l}</div>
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
                    className="inline-flex items-center text-[12px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border"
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
                  <p className="text-[13px] text-ink-muted leading-snug">{nextEntry.hint}</p>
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
              <div className="text-[12px] uppercase tracking-wider text-ink-dim">Win%</div>
              <div className="display text-2xl font-black tabular-nums" style={{ color: gold }}>{winPct}%</div>
            </div>
            <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-center">
              <div className="text-[12px] uppercase tracking-wider text-ink-dim">Match</div>
              <div className="display text-2xl font-black tabular-nums text-slate-100">{seasonM}</div>
            </div>
            <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-center">
              <div className="text-[12px] uppercase tracking-wider text-ink-dim">Morale</div>
              <div className="display text-2xl font-black tabular-nums text-slate-100">{my.morale}</div>
            </div>
          </div>
          <SectionTitle>Superfici</SectionTitle>
          <div className="space-y-2 mt-2">
            {formBars.map(s => (
              <div key={s.l}>
                <div className="flex justify-between text-[12px] mb-0.5">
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
                <div className="flex justify-between text-[12px] mb-0.5">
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
                    <div className="text-[13px] text-ink-dim mt-0.5">{dateLabel(n.date)}</div>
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
  const injuredCount = club.players.filter(p => p.injured.some(i => !i.recovered)).length;
  const onLoan = club.players.filter(p => loanOf(save, p.id)).length;
  useRegisterBack(() => setSelected(null));
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Rosa"
        title={club.name}
        subtitle={`${club.players.length} giocatori · valore rosa ${formatMoney(club.squadValue)} · ↑↓ naviga · INVIO scheda`}
        stats={[
          { label: 'OVR medio', value: Math.round(club.players.reduce((s, p) => s + p.overall, 0) / Math.max(1, club.players.length)), accent: 'brand' },
          { label: 'Infortunati', value: injuredCount, accent: injuredCount > 3 ? 'bad' : 'ok' },
          { label: 'In prestito', value: onLoan },
          { label: 'Morale medio', value: avgMorale(club.players) },
        ]}
        actions={
          <select className="input max-w-[12rem]" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">Tutti</option>
            <option value="GK">Portieri</option>
            <option value="DEF">Difensori</option>
            <option value="MID">Centrocampisti</option>
            <option value="ATT">Attaccanti</option>
          </select>
        }
      />
      <Card padded={false}>
        <GameTable
          count={filtered.length}
          onActivate={(i) => setSelected(filtered[i])}
          head={(
            <thead>
              <tr>
                <th>Giocatore</th>
                <th className="tbl-center">Età</th>
                <th className="tbl-center">Ruolo</th>
                <th className="tbl-center">OVR</th>
                <th className="tbl-center">POT</th>
                <th className="tbl-center">Forma</th>
                <th className="tbl-center">Morale</th>
                <th className="tbl-num">Valore</th>
                <th className="tbl-center">Stato</th>
              </tr>
            </thead>
          )}
          renderRow={(i) => {
            const p = filtered[i];
            return (
              <>
                <td className="pl-4">
                  <div className="flex items-center gap-2.5">
                    <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={28} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {p.firstName} {p.lastName}
                        {p.id === club.tactics.captainId && <span className="ml-1 text-[12px] text-accent font-black">C</span>}
                        {p.id === club.tactics.viceCaptainId && <span className="ml-1 text-[12px] text-ink-muted font-black">VC</span>}
                      </div>
                      <div className="text-[12px] text-ink-dim">{countryName(p.nationality)}</div>
                    </div>
                  </div>
                </td>
                <td className="tbl-center text-ink-muted">{ageAt(p.birthDate, save.world.date)}</td>
                <td className="tbl-center"><Badge tone="soft">{p.position}</Badge></td>
                <td className="tbl-center">
                  <span className={`font-black tabular-nums ${p.overall >= 85 ? 'text-gold' : p.overall >= 75 ? 'text-accent' : ''}`}>{p.overall}</span>
                </td>
                <td className="tbl-center text-ink-muted">{p.potential}</td>
                <td className="tbl-center">
                  <span className={p.form > 0 ? 'text-ok' : p.form < 0 ? 'text-bad' : 'text-ink-muted'}>{p.form > 0 ? `+${p.form}` : p.form}</span>
                </td>
                <td className="tbl-center">
                  <span className={p.morale >= 70 ? 'text-ok' : p.morale <= 35 ? 'text-bad' : ''}>{p.morale}</span>
                </td>
                <td className="tbl-num">{formatMoney(p.value)}</td>
                <td className="tbl-center">
                  {loanOf(save, p.id) ? <Badge tone="brand">Prestito</Badge>
                    : p.injured.length > 0 ? <Badge tone="bad">Infortunio</Badge>
                      : isOnIntlDuty(save, p.id) ? <Badge tone="brand">Naz.</Badge>
                      : p.suspended > 0 ? <Badge tone="warn">Squal.</Badge>
                        : <Badge tone="ok">Ok</Badge>}
                </td>
              </>
            );
          }}
        />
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
              <div className="text-xs text-ink-muted mt-2">{selected.position}{selected.altPositions?.length ? ` (+${selected.altPositions.join('/')})` : ''} · {ageAt(selected.birthDate, save.world.date)}a · {countryName(selected.nationality)}</div>
              <div className="text-xs text-ink-muted mt-1">Maglia {selected.shirtName ?? selected.lastName.toUpperCase()} · {selected.preferredFoot === 'L' ? 'Mancino' : 'Destro'}{selected.weakFoot ? ` · Debole ${selected.weakFoot}/5` : ''}</div>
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
    </div>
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
    <div className="space-y-3">
      <PageHeader
        kicker="Settimana"
        title="Tattiche"
        subtitle="Ogni cambio di modulo o stile azzera la familiarità."
        stats={[
          { label: 'Modulo', value: t.formation, accent: 'brand' },
          { label: 'Stile', value: styleLabel(t.style) },
          { label: 'Chimica XI', value: chem, accent: chem >= 70 ? 'ok' : chem >= 50 ? 'brand' : 'warn' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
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
                className={`px-2.5 py-1 text-[13px] font-bold rounded-lg border transition-colors ${t.formation === f ? 'bg-accent text-bg border-accent' : 'bg-bg-elevated text-ink border-line-soft hover:bg-line/70'}`}>{f}</button>
            ))}
          </div>
          <div className="relative w-full max-w-xl mx-auto h-[90px] rounded-2xl overflow-hidden border border-line"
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
                  <div className={`h-10 w-10 rounded-full border-2 flex items-center justify-center text-[12px] font-bold shadow-lg transition
                    ${selSlot === slot.index ? 'border-accent bg-accent text-white scale-110' : p ? 'border-white/70 bg-bg-card/90 text-ink' : 'border-dashed border-white/40 bg-black/30 text-white/70'}`}>
                    {p ? p.overall : slot.label}
                  </div>
                  <span className="text-[12px] font-semibold text-white drop-shadow-md max-w-[4.5rem] truncate">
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
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <Slider label="Pressing" value={t.pressing} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.pressing = v; })} />
              <Slider label="Linea difensiva" value={t.defensiveLine} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.defensiveLine = v; })} />
              <Slider label="Ampiezza" value={t.width} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.width = v; })} />
              <Slider label="Tempo" value={t.tempo} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.tempo = v; })} />
              <Slider label="Aggressività" value={t.aggression} onChange={v => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.aggression = v; })} />
            </div>
          </Card>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
        <Card title="Stile" subtitle="Influenza prestazioni e rischio">
          <label className="block mb-3">
            <span className="label">Stile di gioco</span>
            <select className="input" value={t.style} onChange={e => updateActive(s => {
              const c = s.football!.clubs.find(x => x.id === club.id)!;
              const st = e.target.value as FootTacticStyle;
              c.tactics.style = st;
              noteTacticsChange(s, { style: st });
            })}>
              {(['possession','pressing','counter','defensive','balanced','attacking'] as const).map(st => (
                <option key={st} value={st}>{styleLabel(st)}</option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2 mb-3">
            <PickPlayer label="Capitano" value={t.captainId} players={club.players} date={save.world.date} onChange={id => updateActive(s => {
              const c = s.football!.clubs.find(x => x.id === club.id)!;
              setArmband(c, 'captain', id, s.world.date);
            })} />
            <PickPlayer label="Vice" value={t.viceCaptainId} players={club.players} date={save.world.date} onChange={id => updateActive(s => {
              const c = s.football!.clubs.find(x => x.id === club.id)!;
              setArmband(c, 'vice', id, s.world.date);
            })} />
            <PickPlayer label="Rigorista" value={t.penaltyTakers[0]} players={club.players} onChange={id => updateActive(s => { const c = s.football!.clubs.find(x => x.id === club.id)!; c.tactics.penaltyTakers = [id, ...c.tactics.penaltyTakers.slice(1)]; })} />
          </div>
        </Card>
        <FamiliarityCard save={save} />
        <DressingRoomCard save={save} />
        <SetPiecesCard save={save} updateActive={updateActive} />
      </div>
    </div>
  );
}

function SetPiecesCard({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const plan = getSetPiecePlan(save);
  const routines: SetPieceRoutine[] = ['near_post', 'far_post', 'edge_box', 'short', 'direct'];
  return (
    <Card title="Piazzati" subtitle="Contano in Match Day e nella sim batch">
      <div className="grid grid-cols-3 gap-3 text-sm">
        <label className="block">
          <span className="label">Calci d'angolo</span>
          <select className="input" value={plan.cornerRoutine} onChange={e => updateActive(s => setSetPiecePlan(s, { cornerRoutine: e.target.value as SetPieceRoutine }))}>
            {routines.filter(r => r !== 'direct').map(r => <option key={r} value={r}>{routineLabel(r)}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="label">Punizioni</span>
          <select className="input" value={plan.freeKickRoutine} onChange={e => updateActive(s => setSetPiecePlan(s, { freeKickRoutine: e.target.value as SetPieceRoutine }))}>
            {routines.filter(r => r === 'direct' || r === 'edge_box' || r === 'short').map(r => <option key={r} value={r}>{routineLabel(r)}</option>)}
          </select>
        </label>
        <Slider label="Enfasi" value={plan.emphasis} onChange={v => updateActive(s => setSetPiecePlan(s, { emphasis: v }))} />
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
/**
 * Effect chips shown in the UI mirror the real deltas applied by
 * `applyWeeklyTraining` (engine/common/training.ts). They are static by
 * design: clicks never mutate attributes, the weekly tick does.
 */
interface FocusEffect { label: string; delta: string; tone: 'ok' | 'warn' | 'bad' | 'soft'; }

function TrainingSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const plan = getTrainingPlan(save);
  const club = useClub(save);

  if (save.sport === 'f1') {
    const me = save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    const focus = plan.f1 ?? 'recovery';
    const options: { id: F1Focus; label: string; desc: string; effects: FocusEffect[] }[] = [
      { id: 'simulator', label: 'Simulatore', desc: 'Giri al simulatore sul circuito di riferimento: ritmo e preparazione alle qualifiche.', effects: [{ label: 'Qualifica', delta: '+0.3', tone: 'ok' }, { label: 'Fatica', delta: '+3', tone: 'warn' }] },
      { id: 'fitness', label: 'Fitness', desc: 'Ciclismo, collo e core: resistenza e concentrazione nei GP caldi.', effects: [{ label: 'Concentrazione', delta: '+0.25', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'tyre_mgmt', label: 'Gomme', desc: 'Studio degrado e warm-up: meno pit stop anticipati, stint più lunghi.', effects: [{ label: 'Gestione gomme', delta: '+0.35', tone: 'ok' }, { label: 'Fatica', delta: '+2', tone: 'soft' }] },
      { id: 'starts', label: 'Partenze', desc: 'Procedure di partenza e reazione ai semafori: posizioni guadagnate al via.', effects: [{ label: 'Velocità pura', delta: '+0.22', tone: 'ok' }, { label: 'Fatica', delta: '+4', tone: 'warn' }] },
      { id: 'recovery', label: 'Recupero', desc: 'Settimana leggera: fisioterapia e riposo per smaltire la fatica.', effects: [{ label: 'Fatica', delta: '−12', tone: 'ok' }, { label: 'Morale', delta: '+2', tone: 'ok' }] },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Preparazione"
          title="Allenamento pilota"
          subtitle="Un solo focus a settimana. Si applica al prossimo avanzamento di 7 giorni, insieme a forma e morale."
          actions={me ? (
            <span className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-bg-card border border-line text-xs">
              <span className="text-ink-dim font-bold uppercase tracking-wider text-[12px]">Pilota</span>
              <span className="font-bold">{me.firstName[0]}. {me.lastName}</span>
              <Badge tone="soft">Forma {me.form > 0 ? `+${me.form}` : me.form}</Badge>
            </span>
          ) : undefined}
        />
        {me && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Fatica" value={Math.round(me.fatigue)} accent={me.fatigue > 70 ? 'bad' : me.fatigue > 45 ? 'warn' : 'ok'} />
            <Stat label="Forma" value={me.form > 0 ? `+${me.form}` : me.form} accent={me.form > 0 ? 'ok' : undefined} />
            <Stat label="Morale" value={Math.round(me.morale)} />
            <Stat label="Reputazione" value={me.reputation} accent="brand" />
          </div>
        )}
        {(() => {
          const perfOptions = options.filter(o => o.id !== 'recovery');
          const recoveryOption = options.find(o => o.id === 'recovery')!;
          return (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-3 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-[0.16em] text-white">Performance</h3>
                  <span className="text-xs text-ink-muted">Scegli 1 focus a settimana</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {perfOptions.map(o => (
                    <FocusCard
                      key={o.id}
                      selected={focus === o.id}
                      label={o.label}
                      desc={o.desc}
                      effects={o.effects}
                      onClick={() => updateActive(s => setTrainingPlan(s, { f1: o.id }))}
                    />
                  ))}
                </div>
              </div>
              <div className="lg:col-span-1 flex flex-col gap-3 lg:row-span-2">
                <div className="text-[11px] font-black uppercase tracking-[0.16em] text-white/40">Recupero</div>
                <div className="flex-1 flex flex-col min-h-[320px] lg:min-h-0">
                  <div className="flex-1 flex flex-col [&>button]:flex-1 [&>button]:h-full">
                    <FocusCard
                      key={recoveryOption.id}
                      selected={focus === recoveryOption.id}
                      label={recoveryOption.label}
                      desc={recoveryOption.desc}
                      effects={recoveryOption.effects}
                      onClick={() => updateActive(s => setTrainingPlan(s, { f1: recoveryOption.id }))}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
        <PlanStatusNote save={save} plan={plan} />
      </div>
    );
  }

  if (save.sport === 'tennis') {
    const me = useControlledTennisPlayer(save);
    const focus = plan.tennis ?? 'recovery';
    const options: { id: TennisFocus; label: string; desc: string; effects: FocusEffect[] }[] = [
      { id: 'serve', label: 'Servizio', desc: 'Palle nuove e pattern di servizio: prime più pesanti, meno doppi falli.', effects: [{ label: 'Servizio', delta: '+0.35', tone: 'ok' }, { label: 'Fatica', delta: '+6', tone: 'warn' }] },
      { id: 'return', label: 'Risposta', desc: 'Lettura della battuta avversaria e risposta aggressiva.', effects: [{ label: 'Risposta', delta: '+0.35', tone: 'ok' }, { label: 'Fatica', delta: '+6', tone: 'warn' }] },
      { id: 'endurance', label: 'Resistenza', desc: 'Fondo aerobico e gambe: il terzo set e la trasferta pesano meno.', effects: [{ label: 'Resistenza', delta: '+0.35', tone: 'ok' }, { label: 'Fatica', delta: '+9', tone: 'bad' }] },
      { id: 'mental', label: 'Mentale', desc: 'Lavoro con il mental coach: concentrazione e fiducia nei punti pesanti.', effects: [{ label: 'Concentrazione', delta: '+0.3', tone: 'ok' }, { label: 'Confidenza', delta: '+2', tone: 'ok' }, { label: 'Fatica', delta: '+6', tone: 'warn' }] },
      { id: 'recovery', label: 'Recupero', desc: 'Settimana di scarico e fisioterapia: la fatica scende subito.', effects: [{ label: 'Fatica', delta: '−16', tone: 'ok' }] },
    ];
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Preparazione"
          title="Allenamento tennis"
          subtitle="Carico e recupero sul tick settimanale. In settimana di torneo il piano agisce tra un match e l'altro."
        />
        {me && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Stat label="Fatica" value={Math.round(me.fatigue)} accent={me.fatigue > 70 ? 'bad' : me.fatigue > 45 ? 'warn' : 'ok'} />
            <Stat label="Forma" value={me.form > 0 ? `+${me.form}` : me.form} accent={me.form > 0 ? 'ok' : undefined} />
            <Stat label="Confidenza" value={Math.round(me.confidence)} />
            <Stat label="OVR" value={me.overall} accent="brand" />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5">
          {options.map(o => (
            <FocusCard
              key={o.id}
              selected={focus === o.id}
              label={o.label}
              desc={o.desc}
              effects={o.effects}
              onClick={() => updateActive(s => setTrainingPlan(s, { tennis: o.id }))}
            />
          ))}
        </div>
        <PlanStatusNote save={save} plan={plan} />
      </div>
    );
  }

  const focus = plan.football ?? 'recovery';
  const athlete = !club ? save.football?.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId) : undefined;
  const options: { id: FootFocus; label: string; desc: string; effects: FocusEffect[] }[] = (club
    ? [
      { id: 'recovery', label: 'Recupero', desc: 'Scarico e fisioterapia per tutta la rosa: fatica giù prima della gara.', effects: [{ label: 'Fatica rosa', delta: '−14', tone: 'ok' }, { label: 'Morale', delta: '+1', tone: 'ok' }] },
      { id: 'intensity', label: 'Intensità', desc: 'Settimana ad alta tensione: forma in rampa, ma le gambe pagano.', effects: [{ label: 'Forma', delta: '+0.35', tone: 'ok' }, { label: 'Fatica', delta: '+10', tone: 'bad' }] },
      { id: 'tactics', label: 'Tattica', desc: 'Schemi e situazioni di gioco: forma in salita con carico leggero.', effects: [{ label: 'Forma', delta: '+0.2', tone: 'ok' }, { label: 'Fatica', delta: '+4', tone: 'warn' }] },
      { id: 'technical', label: 'Tecnica', desc: 'Controllo palla e passaggi: dribbling e passing crescono.', effects: [{ label: 'Dribbling', delta: '+0.22', tone: 'ok' }, { label: 'Passing', delta: '+0.22', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'physical', label: 'Fisico', desc: 'Forza e scatti: pace e fisicità in crescita, carico più alto.', effects: [{ label: 'Pace', delta: '+0.18', tone: 'ok' }, { label: 'Fisico', delta: '+0.2', tone: 'ok' }, { label: 'Fatica', delta: '+8', tone: 'bad' }] },
      { id: 'defense', label: 'Difesa', desc: 'Linea e letture difensive: reparto più solido.', effects: [{ label: 'Difendere', delta: '+0.25', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'attack', label: 'Attacco', desc: 'Conclusioni e attacco agli spazi: più pericolosità davanti.', effects: [{ label: 'Tiro', delta: '+0.25', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'possession', label: 'Possesso', desc: 'Circolazione e uscita dal pressing: dribbling e passing crescono.', effects: [{ label: 'Dribbling', delta: '+0.22', tone: 'ok' }, { label: 'Passing', delta: '+0.22', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
    ]
    : [
      { id: 'recovery', label: 'Recupero', desc: 'Scarico mirato: fatica giù e morale su prima della gara.', effects: [{ label: 'Fatica', delta: '−14', tone: 'ok' }, { label: 'Morale', delta: '+1', tone: 'ok' }] },
      { id: 'attack', label: 'Attacco', desc: 'Finalizzazione in area: il tiro cresce.', effects: [{ label: 'Tiro', delta: '+0.25', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'technical', label: 'Tecnica', desc: 'Tocco e passaggi: dribbling e passing in crescita.', effects: [{ label: 'Dribbling', delta: '+0.22', tone: 'ok' }, { label: 'Passing', delta: '+0.22', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
      { id: 'physical', label: 'Fisico', desc: 'Accelerazioni e duelli: pace e fisicità su.', effects: [{ label: 'Pace', delta: '+0.18', tone: 'ok' }, { label: 'Fisico', delta: '+0.2', tone: 'ok' }, { label: 'Fatica', delta: '+8', tone: 'bad' }] },
      { id: 'defense', label: 'Difesa', desc: 'Posizione e letture: più solidità.', effects: [{ label: 'Difendere', delta: '+0.25', tone: 'ok' }, { label: 'Fatica', delta: '+5', tone: 'warn' }] },
    ]);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Preparazione"
        title={club ? `Allenamento · ${club.name}` : 'Allenamento individuale'}
        subtitle="Un solo focus a settimana. I click non alzano gli attributi: la crescita arriva dal tick settimanale. I giovani in fase rising crescono di più, il potenziale è un tetto."
        stats={
          club
            ? [
              { label: 'Rosa', value: club.players.length },
              { label: 'OVR medio', value: Math.round(club.players.reduce((s, p) => s + p.overall, 0) / Math.max(1, club.players.length)), accent: 'brand' },
              { label: 'Fatica media', value: Math.round(club.players.reduce((s, p) => s + p.fatigue, 0) / Math.max(1, club.players.length)), accent: 'warn' },
            ]
            : athlete
              ? [
                { label: 'OVR', value: athlete.overall, accent: 'brand' },
                { label: 'POT', value: athlete.potential },
                { label: 'Fatica', value: Math.round(athlete.fatigue), accent: athlete.fatigue > 70 ? 'bad' : 'warn' },
              ]
              : undefined
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        {options.map(o => (
          <FocusCard
            key={o.id}
            selected={focus === o.id}
            label={o.label}
            desc={o.desc}
            effects={o.effects}
            onClick={() => {
              updateActive(s => {
                setTrainingPlan(s, { football: o.id });
                s.flags.trainingFocus = o.id;
              });
            }}
          />
        ))}
      </div>
      {club && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Stat label="Fiducia board" value={`${Number(save.flags.boardConfidence ?? 65)}%`} accent={Number(save.flags.boardConfidence ?? 65) < 35 ? 'bad' : 'brand'} />
          <Stat label="Infortunati" value={club.players.filter(p => p.injured.some(i => !i.recovered)).length} accent={club.players.filter(p => p.injured.some(i => !i.recovered)).length > 3 ? 'bad' : 'ok'} />
          <Stat label="Morale medio" value={avgMorale(club.players)} />
          <Stat label="Forma media" value={avgForm(club.players)} />
        </div>
      )}
      <PlanStatusNote save={save} plan={plan} />
    </div>
  );
}

function FocusCard({ selected, label, desc, effects, onClick }: {
  selected: boolean;
  label: string;
  desc: string;
  effects: FocusEffect[];
  onClick: () => void;
}) {
  return (
    <button type="button" className={clsx('focus-card', selected && 'focus-card-on')} onClick={onClick}>
      <div className="flex items-center justify-between gap-2">
        <span className="display text-[17px] font-bold uppercase tracking-wide text-ink">{label}</span>
        {selected && (
          <span className="h-2 w-2 rounded-full bg-accent animate-soft-pulse shrink-0" />
        )}
      </div>
      <p className="text-xs text-ink-muted mt-1 leading-snug min-h-[2.4rem]">{desc}</p>
      <div className="mt-2.5 flex flex-wrap gap-1">
        {effects.map(e => (
          <span key={e.label} className="text-[12px] font-bold rounded-md px-1.5 py-0.5 border border-line-soft bg-bg-sunken tabular-nums">
            {e.label}{' '}
            <span className={e.tone === 'ok' ? 'text-ok' : e.tone === 'bad' ? 'text-bad' : e.tone === 'warn' ? 'text-warn' : 'text-ink-muted'}>
              {e.delta}
            </span>
          </span>
        ))}
      </div>
    </button>
  );
}

function PlanStatusNote({ save, plan }: { save: Save; plan: ReturnType<typeof getTrainingPlan> }) {
  return (
    <div className="rounded-xl border border-line-soft bg-bg-card px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink-dim">Piano attivo</span>
      </div>
      <span className="text-sm text-ink">
        {save.sport === 'f1' ? `Focus ${f1Label(plan.f1 ?? 'recovery')}` : save.sport === 'tennis' ? `Focus ${tennisLabel(plan.tennis ?? 'recovery')}` : `Focus ${footLabel(plan.football ?? (typeof save.flags.trainingFocus === 'string' ? save.flags.trainingFocus : 'recovery'))}`}
      </span>
      <span className="text-xs text-ink-muted">{plan.lastNote ?? 'Avanza una settimana per applicare il piano.'}</span>
    </div>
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
    <div className="space-y-3">
      <PageHeader
        kicker="Mercato"
        title="Trasferimenti"
        subtitle={win.open ? 'Finestra aperta: le offerte vengono valutate dai club.' : 'Fuori sessione: puoi comunque trattare, ma i club IA si muovono in finestra.'}
        stats={[
          { label: 'Budget', value: formatMoney(save.finances.transferBudget), accent: 'brand' },
          { label: 'Finestra', value: win.open ? 'Aperta' : 'Chiusa', accent: win.open ? 'ok' : 'warn', sub: win.daysHint },
          { label: 'Trattative', value: offers.length, accent: offers.length > 0 ? 'gold' : 'ink' },
        ]}
      />
      <div className="flex flex-wrap gap-2 items-center">
        {([
          ['clubs', 'Club-to-club'],
          ['free', 'Free agent'],
          ['sell', 'Cedi'],
          ['loans', 'Prestiti'],
          ['offers', `Trattative (${offers.length})`],
        ] as const).map(([id, label]) => (
          <Button key={id} variant={tab === id ? 'primary' : 'subtle'} onClick={() => { setTab(id); }}>{label}</Button>
        ))}
        <select className="input max-w-[10rem] ml-auto" value={filter} onChange={e => { setFilter(e.target.value); }}>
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
                    {o.clauses && <div className="text-[13px] text-accent mt-0.5">{clauseSummary(o.clauses)}</div>}
                    {o.playerHappiness != null && <div className="text-[13px] text-ink-muted">Gradimento giocatore: {o.playerHappiness}%</div>}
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
          <GameTable
            count={freeAgents.length}
            head={<thead><tr className="text-xs uppercase text-ink-muted border-b border-line"><th className="text-left px-2 py-2">Giocatore</th><th className="px-2 py-2">OVR</th><th className="text-right px-2 py-2">Valore</th><th /></tr></thead>}
            renderRow={(i) => {
              const p = freeAgents[i];
              return (
                <>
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
                </>
              );
            }}
          />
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
                          <div className="text-[13px] text-ink-muted">{l.weeksLeft} sett · {l.apps} pres · +{l.ovrGain} OVR · fee {formatMoney(l.fee)}</div>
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
          <GameTable
            count={market.length}
            head={<thead><tr className="text-xs uppercase text-ink-muted border-b border-line">
              <th className="text-left px-2 py-2">Giocatore</th><th className="px-2 py-2">Club</th><th className="px-2 py-2">OVR</th>
              <th className="text-right px-2 py-2">Chiede</th><th className="px-2 py-2" /></tr></thead>}
            renderRow={(i) => {
              const { player: p, club: sc, askPrice } = market[i];
              return (
                <>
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
                </>
              );
            }}
          />
        )}
        </Card>
      {save.football!.transfers.length > 0 && (
        <Card title="Storico trasferimenti">
          <ul className="text-[13px] space-y-0.5">
            {save.football!.transfers.slice(0, 4).map(t => (
              <li key={t.id} className="flex justify-between gap-2 border-b border-line-soft py-1">
                <span className="text-ink-muted truncate">{t.from} → {t.to}{t.loan ? ' · prestito' : ''}</span>
                <span className="shrink-0">{formatMoney(t.fee)}</span>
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
    <div className="space-y-3">
      <PageHeader
        kicker="Mercato"
        title="Il mio mercato"
        subtitle="Il tuo agente monitora le offerte. A fine stagione, se il contratto scade, arrivano decisioni di rinnovo."
        stats={cp ? [
          { label: 'Valore', value: formatMoney(cp.value), accent: 'brand' },
          { label: 'Stipendio', value: formatMoney(cp.wage) },
          { label: 'Contratto', value: cp.contractUntil, accent: cp.contractUntil - save.world.year <= 1 ? 'warn' : 'ok' },
        ] : undefined}
      />
      <Card>
        {cp ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Clausola" value={cp.releaseClause ? formatMoney(cp.releaseClause) : '—'} />
              <Stat label="Happiness" value={Math.round(st.happiness)} accent={st.happiness >= 60 ? 'ok' : 'warn'} />
              <Stat label="Media heat" value={Math.round(st.mediaHeat)} accent={st.mediaHeat >= 60 ? 'gold' : undefined} />
              <Stat label="Scadenza" value={`${cp.contractUntil}`} />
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
            <p className="text-sm text-ink-muted">I club IA possono offrirti un trasferimento via notifiche. Le cessioni outbound si risolvono con le decisioni.</p>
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
  const youth = save.football!.youthPool.slice(0, 6);
  const marketSample = save.football!.freeAgents.slice().sort((a, b) => b.overall - a.overall).slice(0, 6);
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Scouting"
        title="Rete osservatori"
        subtitle="I giocatori non osservati mostrano solo stime approssimative: spendi un credito per svelare OVR, POT e skills reali."
        stats={[
          { label: 'Crediti', value: credits, accent: credits > 0 ? 'ok' : 'warn' },
          { label: 'Talenti primavera', value: youth.length },
          { label: 'Free agent', value: marketSample.length },
        ]}
        actions={
          <Button variant="subtle" onClick={() => updateActive(s => { const r = buyScoutPack(s); setMsg(r.message); })}>
            +3 report (150k)
          </Button>
        }
      />
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Talenti primavera" subtitle="Stime finché non li osservi" padded={false}>
          <ul className="px-4 py-2">
            {youth.map(p => {
              const fog = fogPlayer(save, p);
              return (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar seed={p.id} size={28} label={p.firstName[0] + p.lastName[0]} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{fog.revealed ? `${p.firstName} ${p.lastName}` : `${p.firstName[0]}. ${p.lastName}`}</div>
                      <div className="text-xs text-ink-muted">{p.position} · {ageAt(p.birthDate, save.world.date)}a</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={fog.revealed ? 'brand' : 'soft'}>{fog.revealed ? 'OVR' : '~OVR'} {fog.overall}</Badge>
                    <span className="text-xs text-ink-muted">POT {fog.potential}</span>
                    {!fog.revealed && (
                      <Button className="px-2 py-1" variant="ghost" disabled={credits <= 0} onClick={() => updateActive(s => {
                        const r = scoutPlayer(s, p.id); setMsg(r.message);
                      })}>Osserva</Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Free agent da osservare" padded={false}>
          <ul className="px-4 py-2">
            {marketSample.map(p => {
              const fog = fogPlayer(save, p);
              return (
                <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar seed={p.id} size={28} label={p.firstName[0] + p.lastName[0]} />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.firstName} {p.lastName}</div>
                      <div className="text-xs text-ink-muted">{p.position} · val. {String(fog.value)}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={fog.revealed ? 'ok' : 'soft'}>{fog.revealed ? `OVR ${fog.overall}` : `~${fog.overall}`}</Badge>
                    {!isScouted(save, p.id) && (
                      <Button className="px-2 py-1" variant="ghost" disabled={credits <= 0} onClick={() => updateActive(s => {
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
    <div className="space-y-5">
      <PageHeader
        kicker="Vivaio"
        title="Settore giovanile"
        subtitle="Promuovi in prima squadra o manda in prestito a maturare: le presenze fanno crescere l'OVR."
        stats={[
          { label: 'Voto academy', value: grade.grade, accent: 'brand' },
          { label: 'Score', value: grade.score },
          { label: 'Primavera', value: save.football!.youthPool.length },
          { label: 'In prestito', value: loans.length },
        ]}
      />
      <p className="text-xs text-ink-muted -mt-2">{grade.note}</p>
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <Card padded={false}>
        <ul>
          {save.football!.youthPool.slice(0, 5).map(p => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40 transition-colors">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={28} />
                <div className="min-w-0">
                  <div className="font-medium truncate">{p.firstName} {p.lastName}</div>
                  <div className="text-xs text-ink-muted">{p.position} · {ageAt(p.birthDate, save.world.date)}a · OVR {p.overall} · POT {p.potential}</div>
                </div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <Button variant="subtle" onClick={() => updateActive(s => {
                  setMsg(loanYouth(s, p.id, new Rng(`${s.id}:loan:${p.id}`)).message);
                })}>Prestito</Button>
                <Button onClick={() => updateActive(s => {
                  setMsg(promoteYouth(s, p.id).message);
                })}>Promuovi</Button>
              </div>
            </li>
          ))}
          {save.football!.youthPool.length > 8 && (
            <li className="px-4 py-2 text-xs text-ink-dim">…e altri {save.football!.youthPool.length - 5} talenti in primavera.</li>
          )}
          {save.football!.youthPool.length === 0 && <EmptyState title="Primavera vuota" hint="I talenti stagionali arrivano a fine stagione." />}
        </ul>
      </Card>
      {loans.length > 0 && (
        <Card title="Prestiti attivi" padded={false}>
          <ul>
            {loans.map(l => (
              <li key={l.playerId} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5">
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
      <div className="space-y-5">
        <PageHeader
          kicker="Scuderia"
          title="Staff tecnico"
          subtitle="Ingegneri e tecnici influenzano sviluppo e operatività nel weekend."
          stats={[
            { label: 'Organico', value: team.staff.length },
            { label: 'Budget', value: `${team.budget}M`, accent: 'brand' },
            { label: 'Candidati', value: cands.length },
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title={`Staff · ${team.name}`} subtitle="Organico tecnico" padded={false}>
            <ul>
              {team.staff.map(s => (
                <li key={s.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                  <div className="flex items-center gap-2.5">
                    <Avatar seed={s.id} label={s.firstName[0] + s.lastName[0]} size={28} />
                    <div>
                      <div className="font-medium">{s.firstName} {s.lastName}</div>
                      <div className="text-xs text-ink-muted">{f1RoleLabel(s.role)} · liv.{s.level}</div>
                    </div>
                  </div>
                  <Button variant="ghost" onClick={() => updateActive(sv => fireF1Staff(sv, s.id))}>Licenzia</Button>
                </li>
              ))}
              {team.staff.length === 0 && <EmptyState title="Nessuno staff" hint="Assumi dal mercato qui accanto." />}
            </ul>
          </Card>
          <Card title="Mercato staff" subtitle="Candidati disponibili"
            actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshStaffCandidates(s, new Rng(`${s.id}:stf`)); setMsg('Lista aggiornata'); })}>Refresh</Button>}
            padded={false}
          >
            {msg && <div className="text-xs text-accent px-4 pt-3">{msg}</div>}
            <ul className="px-0 py-2">
              {cands.map(c => (
                <li key={c.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                  <div className="flex items-center gap-2.5">
                    <Avatar seed={c.id} label={c.firstName[0] + c.lastName[0]} size={28} />
                    <div>
                      <div className="font-medium">{c.firstName} {c.lastName}</div>
                      <div className="text-xs text-ink-muted">{f1RoleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
                    </div>
                  </div>
                  <Button onClick={() => updateActive(s => setMsg(hireF1Staff(s, c).message))}>Assumi</Button>
                </li>
              ))}
              {cands.length === 0 && <EmptyState title="Nessun candidato" hint="Clicca Refresh per generare offerte." />}
            </ul>
          </Card>
        </div>
      </div>
    );
  }

  if (!club || !updateActive) return null;
  const cands = getStaffCandidates(save) as FootStaffMember[];
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Club"
        title="Staff"
        subtitle="Lo staff tecnico influisce su allenamento, recupero e sviluppo dei giocatori."
        stats={[
          { label: 'Organico', value: club.staff.length },
          { label: 'Candidati', value: cands.length },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title={`Staff · ${club.name}`} subtitle={`${club.staff.length} membri`} padded={false}>
          <ul>
            {club.staff.map(s => (
              <li key={s.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                <div className="flex items-center gap-2.5">
                  <Avatar seed={s.id} label={s.firstName[0] + s.lastName[0]} size={28} />
                  <div>
                    <div className="font-medium">{s.firstName} {s.lastName}</div>
                    <div className="text-xs text-ink-muted">{footRoleLabel(s.role)} · liv.{s.level} · fino {s.contractUntil}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-ink-muted text-xs tabular-nums">{formatMoney(s.wage)}/a</span>
                  <Button variant="ghost" onClick={() => updateActive(sv => setMsg(fireFootStaff(sv, s.id).message))}>Licenzia</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Mercato staff" subtitle="Assumi specialisti"
          actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshStaffCandidates(s, new Rng(`${s.id}:stf`)); setMsg('Lista aggiornata'); })}>Refresh</Button>}
          padded={false}
        >
          {msg && <div className="text-xs text-accent px-4 pt-3">{msg}</div>}
          <ul className="py-2">
            {cands.map(c => (
              <li key={c.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                <div className="flex items-center gap-2.5">
                  <Avatar seed={c.id} label={c.firstName[0] + c.lastName[0]} size={28} />
                  <div>
                    <div className="font-medium">{c.firstName} {c.lastName}</div>
                    <div className="text-xs text-ink-muted">{footRoleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
                  </div>
                </div>
                <Button onClick={() => updateActive(s => setMsg(hireFootStaff(s, c).message))}>Assumi</Button>
              </li>
            ))}
            {cands.length === 0 && <EmptyState title="Nessun candidato" hint="Clicca Refresh." />}
          </ul>
        </Card>
      </div>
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
    const club = save.clubId ? save.football!.clubs.find(c => c.id === save.clubId) : undefined;
    const ourPos = standings.findIndex(s => s.clubId === save.clubId) + 1;
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Campionato"
          title={league.name}
          subtitle={`${standings.length} squadre · giornate in corso`}
          stats={club && ourPos > 0 ? [
            { label: 'Posizione', value: `${ourPos}°`, accent: ourPos <= 4 ? 'ok' : ourPos <= standings.length - 3 ? 'warn' : 'bad' },
            { label: 'Punti', value: standings[ourPos - 1].pts, accent: 'brand' },
            { label: 'GF', value: standings[ourPos - 1].gf },
            { label: 'GS', value: standings[ourPos - 1].ga },
          ] : undefined}
        />
        <Card padded={false}>
          <GameTable
            count={standings.length}
            head={(
              <thead>
                <tr>
                  <th className="w-12">#</th>
                  <th>Squadra</th>
                  <th className="tbl-center">G</th>
                  <th className="tbl-center">V</th>
                  <th className="tbl-center">N</th>
                  <th className="tbl-center">P</th>
                  <th className="tbl-center">GF</th>
                  <th className="tbl-center">GS</th>
                  <th className="tbl-num text-ink">Pt</th>
                </tr>
              </thead>
            )}
            renderRow={(i) => {
              const s = standings[i];
              const c = save.football!.clubs.find(cl => cl.id === s.clubId)!;
              const mine = s.clubId === save.clubId;
              const pos = i + 1;
              return (
                <>
                  <td className="pl-4">
                    <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[13px] font-black tabular-nums ${pos === 1 ? 'bg-gold/15 text-gold' : mine ? 'bg-accent/15 text-accent' : 'text-ink-dim'}`}>
                      {pos}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <Avatar kind="club" seed={c.id} label={c.shortName} size={24} ring={c.color} src={clubLogoSrc(c.name)} />
                      <span className={mine ? 'font-bold' : ''}>{c.name}</span>
                    </div>
                  </td>
                  <td className="tbl-center text-ink-muted">{s.played}</td>
                  <td className="tbl-center text-ink-muted">{s.won}</td>
                  <td className="tbl-center text-ink-muted">{s.drawn}</td>
                  <td className="tbl-center text-ink-muted">{s.lost}</td>
                  <td className="tbl-center text-ink-muted">{s.gf}</td>
                  <td className="tbl-center text-ink-muted">{s.ga}</td>
                  <td className="tbl-num font-black">{s.pts}</td>
                </>
              );
            }}
          />
        </Card>
      </div>
    );
  }
  if (save.sport === 'f1') {
    const drivers = championshipDriverStandings(save);
    const constructors = championshipConstructorStandings(save);
    const myTeam = useTeam(save);
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Mondiale"
          title="Classifiche"
          subtitle="Punti piloti e costruttori · ordinate live dopo ogni GP"
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Campionato piloti" subtitle="Punti piloti" padded={false}>
            <GameList
              items={drivers}
              renderItem={(s, i) => {
                const mine = s.driver.id === save.controlledAthleteId;
                const team = save.f1!.teams.find(t => t.drivers.some(d => d.id === s.driver.id));
                return (
                  <div className={`timing-row ${mine ? 'bg-accent/15 ring-1 ring-accent/25' : 'hover:bg-white/5'}`}>
                    <span className={`timing-pos ${i === 0 ? 'text-gold' : ''}`}>{i + 1}</span>
                    <span className="w-1.5 h-5 rounded-sm shrink-0" style={{ background: team?.color ?? '#334155' }} />
                    <Avatar kind="person" seed={s.driver.id} label={(s.driver.firstName?.[0] ?? '') + (s.driver.lastName?.[0] ?? '')} size={22} />
                    <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>
                      {s.driver.firstName[0]}. {s.driver.lastName}
                      {mine && <Badge tone="brand" className="ml-1.5">Tu</Badge>}
                    </span>
                    {s.driver.seasonStats.wins > 0 && <Badge tone="gold">{s.driver.seasonStats.wins}W</Badge>}
                    <span className="w-12 text-right font-black tabular-nums">{s.points}</span>
                  </div>
                );
              }}
            />
          </Card>
          <Card title="Campionato costruttori" padded={false}>
            <GameList
              items={constructors}
              renderItem={(s, i) => {
                const mine = myTeam?.id === s.team.id;
                return (
                  <div className={`timing-row ${mine ? 'bg-accent/15 ring-1 ring-accent/25' : 'hover:bg-white/5'}`}>
                    <span className={`timing-pos ${i === 0 ? 'text-gold' : ''}`}>{i + 1}</span>
                    <span className="w-1.5 h-5 rounded-sm shrink-0" style={{ background: s.team.color ?? '#334155' }} />
                    <span className={s.team.logoOnLight ? 'shrink-0 rounded-md bg-slate-100/95 px-1 py-0.5' : 'shrink-0'}><Avatar kind="team" seed={s.team.id} label={s.team.shortName} size={26} ring={s.team.color} src={s.team.logo_url ?? f1LogoSrc(s.team.shortName)} /></span>
                    <span className={`flex-1 truncate ${mine ? 'font-semibold text-slate-50' : 'text-slate-300'}`}>
                      {s.team.name}
                      {mine && <Badge tone="brand" className="ml-1.5">Tu</Badge>}
                    </span>
                    <span className="w-12 text-right font-black tabular-nums">{s.points}</span>
                  </div>
                );
              }}
            />
          </Card>
        </div>
      </div>
    );
  }
  // tennis
  const ranking = save.tennis!.players.slice().sort((a, b) => a.ranking - b.ranking);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Circuito"
        title="Ranking ATP"
        subtitle="Aggiornato live a ogni round dei tornei simulati. I punti difesi scadono a 52 settimane."
        stats={me ? [
          { label: 'Posizione', value: `#${me.ranking}`, accent: 'gold' },
          { label: 'Punti', value: me.rankingPoints, accent: 'brand' },
          { label: 'Da difendere', value: totalPointsToDefend(me), accent: 'warn' },
          { label: 'Race', value: me.racePoints },
        ] : undefined}
      />
      <Card padded={false}>
        <GameTable
          count={ranking.length}
          head={(
            <thead>
              <tr>
                <th className="w-14">#</th>
                <th>Giocatore</th>
                <th className="tbl-center">Punti</th>
                <th className="tbl-center">Race</th>
                <th className="tbl-center">Titoli</th>
                <th className="tbl-center">Slam</th>
              </tr>
            </thead>
          )}
          renderRow={(i) => {
            const p = ranking[i];
            const mine = p.id === me?.id;
            return (
              <>
                <td className="pl-4">
                  <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[13px] font-black tabular-nums ${p.ranking === 1 ? 'bg-gold/15 text-gold' : mine ? 'bg-accent/15 text-accent' : 'text-ink-dim'}`}>
                    {p.ranking}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <Avatar kind="person" seed={p.id} label={p.firstName[0] + p.lastName[0]} size={24} />
                    <div className="min-w-0">
                      <div className={`truncate ${mine ? 'font-bold' : ''}`}>{p.firstName} {p.lastName}</div>
                      <div className="text-[12px] text-ink-dim">{countryName(p.nationality)} · {p.style === 'aggressive_baseline' ? 'Aggressivo' : p.style === 'defensive' ? 'Difensivo' : p.style === 'serve_volley' ? 'Serve & Volley' : p.style === 'allround' ? 'Completo' : p.style === 'big_server' ? 'Servitore' : p.style === 'counterpuncher' ? 'Counterpuncher' : p.style}</div>
                    </div>
                  </div>
                </td>
                <td className="tbl-center font-black">{p.rankingPoints}</td>
                <td className="tbl-center text-ink-muted">{p.racePoints}</td>
                <td className="tbl-center text-ink-muted">{p.titles}</td>
                <td className="tbl-center text-ink-muted">{p.slams}</td>
              </>
            );
          }}
        />
      </Card>
    </div>
  );
}

/* =========================================================================
 *  FIXTURES (risultati)
 *  ========================================================================= */
function FixturesSection({ save }: { save: Save }) {
  if (save.sport === 'football') {
    const mine = save.football!.clubs.find(c => c.id === save.clubId);
    const all = save.football!.competitions.flatMap(c => c.schedule.map(m => ({ m, comp: c })))
      .filter(x => x.m.played && (mine ? (x.m.homeId === mine.id || x.m.awayId === mine.id) : true))
      .sort((a, b) => (a.m.date < b.m.date ? 1 : -1))
      .slice(0, 60);
    const byComp = new Map<string, { comp: typeof all[number]['comp']; rows: typeof all }>();
    for (const row of all) {
      if (!byComp.has(row.comp.id)) byComp.set(row.comp.id, { comp: row.comp, rows: [] });
      byComp.get(row.comp.id)!.rows.push(row);
    }
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Risultati"
          title={mine ? `Il cammino · ${mine.shortName}` : 'Ultimi risultati'}
          subtitle="Tutte le competizioni · ultime 60 partite"
        />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...byComp.values()].map(({ comp, rows }) => (
            <Card
              key={comp.id}
              kicker={comp.kind === 'cup' ? 'Coppa' : 'Campionato'}
              title={comp.name}
              subtitle={`${rows.length} partite${rows.length > 8 ? ' · ultime 8' : ''}`}
              padded={false}
            >
              <ol>
                {rows.slice(0, 8).map(({ m }) => {
                  const h = save.football!.clubs.find(c => c.id === m.homeId)!;
                  const a = save.football!.clubs.find(c => c.id === m.awayId)!;
                  const cup = comp.kind === 'cup';
                  const w = mine ? (m.homeId === mine.id ? (m.homeGoals! > m.awayGoals! ? 'W' : m.homeGoals! < m.awayGoals! ? 'L' : 'D') : (m.awayGoals! > m.homeGoals! ? 'W' : m.awayGoals! < m.homeGoals! ? 'L' : 'D')) : undefined;
                  return (
                    <li key={m.id} className="flex items-center gap-3 px-4 py-2 border-b border-line-soft last:border-0 hover:bg-bg-elevated/40 transition-colors">
                      <span className="w-[4.2rem] shrink-0 text-[13px] tabular-nums text-ink-dim">{dateLabel(m.date)}</span>
                      <div className="flex items-center gap-2 flex-1 min-w-0 text-sm">
                        <span className="flex-1 text-right truncate text-slate-300">{h.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-bg-elevated border border-line-soft font-mono text-xs font-bold whitespace-nowrap text-slate-100">
                          {cup ? formatCupScore(m) : `${m.homeGoals}-${m.awayGoals}`}
                        </span>
                        <span className="flex-1 truncate text-slate-300">{a.name}</span>
                      </div>
                      {w && <span className={`form-chip ${w === 'W' ? 'form-w' : w === 'L' ? 'form-l' : 'form-d'}`}>{w}</span>}
                    </li>
                  );
                })}
              </ol>
            </Card>
          ))}
        </div>
      </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Competizioni"
        title="Coppe"
        subtitle="Coppa nazionale e cammini continentali: ogni turno si risolve con la simulazione."
        stats={[
          { label: 'In corso', value: mine.length, accent: 'brand' },
          { label: 'Da sorteggiare', value: other.length },
        ]}
      />
      <Card title="I tuoi cammini" subtitle={`${mine.length} coppe`} padded={false}>
        {mine.length === 0 ? (
          <EmptyState title="Nessuna coppa in corso" hint="Avanza il tempo: le coppe nazionali vengono generate e CL/EL dipendono dal piazzamento." />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2">
            {mine.map(r => (
              <div key={r.competitionId} className="px-4 py-2 border-b border-line-soft lg:border-r lg:last:border-r-0">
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
                  {r.ties.slice(-3).map(t => (
                    <li key={t.matchId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5">
                      <span className="text-xs text-ink-muted w-24 shrink-0">{t.round}</span>
                      <span className="flex-1 truncate">{t.home ? 'vs' : '@'} {t.opponentName}</span>
                      <span className="font-mono text-xs">{t.played ? t.score : dateLabel(t.date)}</span>
                      {t.played && <Badge tone={t.won ? 'ok' : 'bad'}>{t.won ? 'Passa' : 'Out'}</Badge>}
                    </li>
                  ))}
                  {r.ties.length > 3 && (
                    <li className="py-1.5 text-xs text-ink-dim">…e {r.ties.length - 3} turni precedenti.</li>
                  )}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Card>
      {other.length > 0 && (
        <Card title="Altre coppe" subtitle="Non iscritti">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 px-4 py-2 text-sm">
            {other.slice(0, 4).map(r => (
              <div key={r.competitionId} className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5 min-w-0">
                <span className="truncate">{r.name}</span>
                <Badge tone="soft">{statusLabel(r.status)}</Badge>
              </div>
            ))}
          </div>
          {other.length > 4 && (
            <div className="px-4 pb-2 text-xs text-ink-dim">…e altre {other.length - 4} coppe non iscritte.</div>
          )}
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
  const netMonthly = save.finances.projectedMonthlyIncome - save.finances.projectedMonthlyExpense;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Economia"
        title="Finanze"
        subtitle="Saldo, budget e flussi mensili: gli stipendi escono, sponsor e matchday entrano."
        stats={[
          { label: 'Saldo', value: formatMoney(save.finances.balance), accent: save.finances.balance >= 0 ? 'brand' : 'bad' },
          { label: 'Budget mercato', value: formatMoney(save.finances.transferBudget), accent: 'ok' },
          { label: 'Netto/mese', value: formatMoney(netMonthly), accent: netMonthly >= 0 ? 'ok' : 'bad' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Stato finanziario">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Budget trasferimenti" value={formatMoney(save.finances.transferBudget)} accent="ok" />
            <Stat label="Budget stipendi" value={formatMoney(save.finances.wageBudget)} />
            <Stat label="Spese/mese" value={formatMoney(save.finances.projectedMonthlyExpense)} accent="bad" />
            <Stat label="Entrate/mese" value={formatMoney(save.finances.projectedMonthlyIncome)} accent="ok" />
          </div>
        </Card>
        <Card title="Saldo (M€) — ultimi movimenti">
          <SparkLine data={balanceRun} color="#f2c14e" height={150} />
        </Card>
        <Card title="Flussi per movimento">
          <SimpleBar data={ledgerChart} color="#34d399" height={150} />
        </Card>
        <Card title="Movimenti recenti" padded={false}>
          {save.finances.ledger.length === 0 ? (
            <EmptyState title="Nessun movimento" hint="Avanza il tempo per stipendi, sponsor e incassi da stadio." />
          ) : (
            <ul className="px-4 py-2 text-sm">
              {save.finances.ledger.slice(-16).reverse().map(e => (
                <li key={e.id} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 py-2">
                  <div className="min-w-0">
                    <div className="text-slate-200 truncate">{e.label}</div>
                    <div className="text-[12px] text-ink-dim">{e.category}</div>
                  </div>
                  <span className={`font-bold tabular-nums shrink-0 ${e.amount >= 0 ? 'text-ok' : 'text-bad'}`}>
                    {e.amount >= 0 ? '+' : ''}{formatMoney(e.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* =========================================================================
 *  SPONSORS
 *  ========================================================================= */
function SponsorsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const activeIds = new Set(save.sponsors.map(d => d.sponsorId));
  const totalAnnual = save.sponsors.reduce((s, d) => s + d.annualValue, 0);
  const signDeal = (sp: (typeof save.sponsorCatalog)[number]) => updateActive((s: Save) => {
    if (s.sponsors.some(d => d.sponsorId === sp.id) || s.sponsors.length >= 4) return;
    const role = s.sponsors.length === 0 ? 'title' : s.sponsors.length === 1 ? 'principal' : 'secondary';
    signSponsorDeal(s, sp.id, role);
  });
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Economia"
        title="Sponsor"
        subtitle="Fino a 4 contratti attivi con obiettivi stagionali e bonus. Gli incassi entrano nel flusso mensile."
        stats={[
          { label: 'Attivi', value: `${save.sponsors.length}/4`, accent: save.sponsors.length >= 3 ? 'ok' : 'brand' },
          { label: 'Entrate/anno', value: formatMoney(totalAnnual), accent: 'ok' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Sponsor attivi" subtitle={`${save.sponsors.length} contratti`}>
          {save.sponsors.length === 0 ? <EmptyState title="Nessuno sponsor attivo" hint="Scegli un'offerta dal marketplace per aprire il primo contratto." /> :
            <ul className="space-y-3 text-sm">
              {save.sponsors.map(d => {
                const sp = save.sponsorCatalog.find(s => s.id === d.sponsorId);
                const yearsLeft = d.durationYears - (save.world.season - d.startedSeason);
                return (
                  <li key={d.id} className="border border-line-soft rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{sp?.name ?? d.sponsorId}</div>
                        <div className="text-xs text-ink-muted capitalize">{d.role} · {sp?.sector} · {yearsLeft}a rimaste</div>
                      </div>
                      <span className="text-ok font-bold tabular-nums shrink-0">{formatMoney(d.annualValue)}/a</span>
                    </div>
                    {sp && (
                      <div className="mt-2 space-y-1">
                        <div className="text-[12px] uppercase tracking-wider text-ink-dim">Obiettivi bonus</div>
                        {sp.bonusTargets.map((t, i) => (
                          <div key={i} className="flex justify-between text-xs"><span>{t.label}</span><span className="text-ok tabular-nums">+{formatMoney(t.reward)}</span></div>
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
          <GameList
            items={save.sponsorCatalog}
            onActivate={(sp) => signDeal(sp)}
            renderItem={(sp) => {
              const signed = activeIds.has(sp.id);
              return (
                <div className="flex items-center justify-between border-b border-line-soft pb-2 gap-2">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{sp.name}</div>
                    <div className="text-xs text-ink-muted capitalize">{sp.sector} · {sp.durationYears} anni · bonus {sp.bonusTargets.length}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-ink text-xs tabular-nums">{formatMoney(sp.baseValuePerYear)}/a</span>
                    <Button disabled={signed || save.sponsors.length >= 4} onClick={() => signDeal(sp)}>{signed ? 'Attivo' : 'Firma'}</Button>
                  </div>
                </div>
              );
            }}
          />
        </Card>
      </div>
    </div>
  );
}

/* =========================================================================
 *  CALENDAR — season timelines per sport
 *  ========================================================================= */
function CalendarSection({ save, setTab }: { save: Save; setTab?: (id: string) => void }) {
  if (save.sport === 'football') {
    const club = save.clubId ? save.football!.clubs.find(c => c.id === save.clubId) : undefined;
    const all = save.football!.competitions.flatMap(c => c.schedule.map(m => ({ m, comp: c })))
      .filter(x => x.m.homeId !== '__tbd');
    const upcoming = all
      .filter(x => !x.m.played && x.m.date >= save.world.date)
      .sort((a, b) => (a.m.date < b.m.date ? -1 : 1))
      .slice(0, 30);
    const played = all
      .filter(x => x.m.played)
      .sort((a, b) => (a.m.date < b.m.date ? 1 : -1))
      .slice(0, 12);
    const next = upcoming[0];
    const nextComp = save.football!.competitions.find(c => c.id === next?.m.competition);
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Stagione"
          title="Calendario"
          subtitle={next
            ? `Prossimo impegno: ${dateLabel(next.m.date)} · ${nextComp?.name ?? next.m.competition}${club ? '' : ''}`
            : 'Calendario concluso o in attesa di sorteggio.'}
          stats={[
            { label: 'Giocate', value: played.length, accent: 'brand' },
            { label: 'In programma', value: upcoming.length },
          ]}
        />
        {next && (
          <Card flat className="match-week">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">
                <span className="kickoff-dot" />
                {dateLabel(next.m.date)} · {weekday(next.m.date)}
              </div>
              <FixtureRow save={save} match={next.m} clubId={club?.id} />
              <div className="ml-auto flex gap-2">
                {setTab && <Button variant="primary" onClick={() => setTab('matchday')}>▶ Match Day</Button>}
              </div>
            </div>
          </Card>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Prossime giornate" subtitle={`${upcoming.length} partite`}>
            {upcoming.length === 0 ? (
              <EmptyState title="Nessuna partita programmata" hint="La stagione è conclusa o il calendario va rigenerato." />
            ) : (
              <ol className="space-y-0.5 text-sm">
                {upcoming.map(({ m, comp }, i) => {
                  const h = save.football!.clubs.find(c => c.id === m.homeId);
                  const a = save.football!.clubs.find(c => c.id === m.awayId);
                  const mine = club && (m.homeId === club.id || m.awayId === club.id);
                  return (
                    <li key={m.id} className={`flex items-center gap-3 px-2.5 py-2 rounded-lg ${i === 0 ? 'bg-accent/10 ring-1 ring-accent/25' : mine ? 'bg-accent/5' : 'hover:bg-bg-elevated/40'}`}>
                      <span className="w-[4.2rem] shrink-0 text-[13px] font-bold tabular-nums text-ink-muted">{dateLabel(m.date)}</span>
                      <span className="flex-1 min-w-0 truncate text-slate-300">
                        {h?.shortName} <span className="text-ink-dim">vs</span> {a?.shortName}
                        {mine && <Badge tone="brand" className="ml-2">Tu</Badge>}
                      </span>
                      <Badge tone={comp.kind === 'cup' ? 'brand' : 'soft'}>{comp.kind === 'cup' ? comp.name : m.round}</Badge>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
          <Card title="Ultime disputate" subtitle={`${played.length} risultati`}>
            {played.length === 0 ? (
              <EmptyState title="Nessuna partita ancora" hint="Le ultime giornate appariranno qui." />
            ) : (
              <ol className="space-y-0.5 text-sm">
                {played.map(({ m, comp }) => {
                  const h = save.football!.clubs.find(c => c.id === m.homeId);
                  const a = save.football!.clubs.find(c => c.id === m.awayId);
                  const mine = club && (m.homeId === club.id || m.awayId === club.id);
                  const w = mine ? (m.homeId === club!.id ? (m.homeGoals! > m.awayGoals! ? 'W' : m.homeGoals! < m.awayGoals! ? 'L' : 'D') : (m.awayGoals! > m.homeGoals! ? 'W' : m.awayGoals! < m.homeGoals! ? 'L' : 'D')) : undefined;
                  return (
                    <li key={m.id} className={`flex items-center gap-3 px-2.5 py-2 rounded-lg ${mine ? 'bg-accent/5' : 'hover:bg-bg-elevated/40'}`}>
                      <span className="w-[4.2rem] shrink-0 text-[13px] tabular-nums text-ink-dim">{dateLabel(m.date)}</span>
                      <span className="flex-1 min-w-0 truncate text-slate-300">
                        {h?.shortName} <span className="font-mono text-slate-100">{m.homeGoals}-{m.awayGoals}</span> {a?.shortName}
                      </span>
                      {w && <span className={`form-chip ${w === 'W' ? 'form-w' : w === 'L' ? 'form-l' : 'form-d'}`}>{w}</span>}
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      </div>
    );
  }
  if (save.sport === 'f1') {
    const nextDate = nextRaceDate(save);
    const doneIds = new Set(save.f1!.results.map(r => r.circuitId));
    const upcomingCount = save.f1!.calendar.filter(c => c.date >= save.world.date).length;
    return (
      <div className="h-full flex flex-col gap-4">
        <PageHeader
          kicker="Mondiale"
          title="Calendario GP"
          subtitle={`${save.f1!.calendar.length} round · ${upcomingCount} ancora da correre`}
          stats={[
            { label: 'Disputati', value: doneIds.size, accent: 'brand' },
            { label: 'Restanti', value: upcomingCount },
          ]}
          actions={setTab ? <Button variant="subtle" onClick={() => setTab('tracks')}>Vedi tutte le piste</Button> : undefined}
        />
        <Card padded={false} className="flex-1 min-h-0 flex flex-col" bodyClassName="flex-1 min-h-0">
          <GameList
            className="h-full"
            items={save.f1!.calendar}
            renderItem={(c) => {
              const cir = save.f1!.circuits.find(x => x.id === c.circuitId)!;
              const done = doneIds.has(c.circuitId);
              const isNext = c.date === nextDate;
              const past = c.date < save.world.date;
              return (
                <div className={`flex items-center gap-3 px-4 py-2.5 border-b border-line-soft last:border-0 transition-colors ${isNext ? 'bg-accent/10' : 'hover:bg-bg-elevated/40'}`}>
                  <span className="w-7 shrink-0 display text-lg font-black tabular-nums text-ink-dim text-center">R{c.round}</span>
                  <span className={`tl-node shrink-0 ${done ? 'tl-node-done' : isNext ? 'tl-node-now' : past ? 'tl-node-done' : ''}`}>
                    {done ? '✓' : isNext ? '▶' : ''}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className={`font-semibold truncate ${isNext ? 'text-accent' : 'text-slate-200'}`}>{officialGpName(cir)}</div>
                    <div className="text-[13px] text-ink-dim truncate">
                      {countryName(cir.country)} · {cir.laps} giri · {cir.lengthKm} km
                    </div>
                  </div>
                  {c.sprint && <Badge tone="warn">Sprint</Badge>}
                  <span className="text-xs tabular-nums text-ink-muted w-[5.5rem] text-right shrink-0">{dateLabel(c.date)}</span>
                </div>
              );
            }}
          />
        </Card>
      </div>
    );
  }
  const me = useControlledTennisPlayer(save);
  const today = save.world.date;
  const pastEvents = save.tennis!.calendar.filter(c => c.date < today).length;
  return (
    <div className="h-full flex flex-col gap-4">
      <PageHeader
        kicker="Tour"
        title="Calendario ATP"
        subtitle={`${save.tennis!.calendar.length} eventi · stagione ufficiale con settimane parallele`}
        stats={[
          { label: 'Completati', value: pastEvents, accent: 'brand' },
          { label: 'In calendario', value: save.tennis!.calendar.length - pastEvents },
        ]}
      />
      <Card padded={false} className="flex-1 min-h-0 flex flex-col" bodyClassName="flex-1 min-h-0">
        <GameList
          className="h-full"
          items={save.tennis!.calendar}
          renderItem={(c) => {
            const t = save.tennis!.tournaments.find(x => x.id === c.tournamentId);
            if (!t) return null;
            const surface = t.surface === 'clay' ? 'Terra' : t.surface === 'grass' ? 'Erba' : t.indoor ? 'Indoor' : 'Hard';
            const surfaceColor = t.surface === 'clay' ? '#e07a3d' : t.surface === 'grass' ? '#4ade80' : '#60a5fa';
            const past = c.date < today;
            const isNext = !past && c.date >= today;
            const firstUpcoming = save.tennis!.calendar.find(x => x.date >= today)?.tournamentId;
            const isNow = c.tournamentId === firstUpcoming;
            const willPlay = !!save.flags['play_' + t.id];
            const mandatory = me ? isMandatoryEntry(me, t) : false;
            return (
              <div className={`flex items-center gap-3 px-4 py-2.5 border-b border-line-soft last:border-0 transition-colors ${isNow && isNext ? 'bg-accent/10' : 'hover:bg-bg-elevated/40'}`}>
                <span className="w-[4.6rem] shrink-0 text-[13px] font-bold tabular-nums text-ink-muted">{dateLabel(c.date)}</span>
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: past ? '#2a3650' : surfaceColor, boxShadow: isNow && isNext ? `0 0 10px ${surfaceColor}88` : undefined }} />
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold truncate ${isNow && isNext ? 'text-accent' : past ? 'text-ink-muted' : 'text-slate-200'}`}>
                    {t.name}
                    <span className="text-ink-dim font-normal"> · {t.city}</span>
                  </div>
                  <div className="text-[13px] text-ink-dim">{surface}</div>
                </div>
                <Badge tone={t.category === 'grand_slam' ? 'gold' : t.category === 'atp1000' ? 'brand' : 'soft'}>{categoryLabel(t.category)}</Badge>
                {me && mandatory && <Badge tone="gold">Obbligatorio</Badge>}
                {me && willPlay && <Badge tone="ok">Iscritto</Badge>}
              </div>
            );
          }}
        />
      </Card>
    </div>
  );
}

/* =========================================================================
 *  NEWS
 *  ========================================================================= */
export const NEWS_CATEGORY_LABEL: Record<string, string> = {
  result: 'Risultato',
  transfer_in: 'Acquisto',
  transfer_out: 'Cessione',
  contract: 'Contratto',
  injury: 'Infortunio',
  medical: 'Infortunio',
  scouting: 'Scouting',
  market: 'Mercato',
  wages: 'Stipendi',
  prize: 'Premi',
  facilities: 'Strutture',
  title: 'Titolo',
  cup: 'Coppa',
  rivalry: 'Rivalità',
  press: 'Stampa',
  fans: 'Tifosi',
  board: 'Dirigenza',
  season: 'Stagione',
  info: 'Info',
  career: 'Carriera',
  youth: 'Giovanili',
};

export function newsCategoryTone(cat: string): 'ok' | 'warn' | 'bad' | 'brand' | 'soft' | 'gold' {
  if (cat === 'title' || cat === 'cup' || cat === 'prize') return 'gold';
  if (cat === 'result') return 'ok';
  if (cat === 'transfer_in' || cat === 'transfer_out' || cat === 'market') return 'brand';
  if (cat === 'injury' || cat === 'medical' || cat === 'board') return 'bad';
  if (cat === 'contract' || cat === 'wages') return 'warn';
  return 'soft';
}

function NewsSection({ save }: { save: Save }) {
  const controlledName = save.controlledManager
    ? save.controlledManager.lastName
    : (save.controlledAthleteId
      ? (save.football?.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)?.lastName
        ?? save.f1?.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId)?.lastName
        ?? save.tennis?.players.find(p => p.id === save.controlledAthleteId)?.lastName)
      : '');
  const clubName = save.clubId ? save.football?.clubs.find(c => c.id === save.clubId)?.name : undefined;
  const teamName = save.teamId ? save.f1?.teams.find(t => t.id === save.teamId)?.name : undefined;
  const aboutMe = (n: string) =>
    (controlledName && n.toLowerCase().includes(controlledName.toLowerCase()))
    || (clubName && n.toLowerCase().includes(clubName.toLowerCase()))
    || (teamName && n.toLowerCase().includes(teamName.toLowerCase()));
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Mondo"
        title="Notizie"
        subtitle={`${save.news.length} titoli dal circuito · le notizie su di te sono evidenziate`}
        stats={[
          { label: 'Totali', value: save.news.length, accent: 'brand' },
          { label: 'Su di te', value: save.news.filter(n => aboutMe(n.headline)).length, accent: 'gold' },
        ]}
      />
      <Card padded={false}>
        {save.news.length === 0 ? (
          <EmptyState title="Nessuna notizia" hint="Avanza il tempo: risultati, mercato e premi generano i titoli." />
        ) : (
          <GameList
            items={save.news}
            renderItem={(n) => {
              const mine = aboutMe(n.headline);
              return (
                <div className={`flex items-start gap-3 px-4 py-3 border-b border-line-soft last:border-0 transition-colors hover:bg-bg-elevated/40 ${mine ? 'bg-accent/5' : ''}`}>
                  <div className="flex flex-col items-center gap-1.5 shrink-0 w-[4.6rem] pt-0.5">
                    <span className="text-[12px] tabular-nums text-ink-dim">{dateLabel(n.date)}</span>
                    {mine && <Badge tone="brand" className="!text-[12px]">Su di te</Badge>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm leading-snug ${mine ? 'font-semibold text-slate-50' : 'text-slate-200'}`}>
                      {n.headline}
                    </div>
                    {n.body && <div className="text-xs text-ink-muted mt-0.5 leading-relaxed">{n.body}</div>}
                  </div>
                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <Badge tone={newsCategoryTone(n.category)}>{NEWS_CATEGORY_LABEL[n.category] ?? n.category}</Badge>
                    {n.scope === 'world' && <Badge tone="soft" className="!text-[12px]">Mondo</Badge>}
                  </div>
                </div>
              );
            }}
          />
        )}
      </Card>
    </div>
  );
}

/* =========================================================================
 *  HISTORY
 *  ========================================================================= */
function HistorySection({ save }: { save: Save }) {
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Archivio"
        title="Storico"
        subtitle={`${save.careerHistory.length} stagioni registrate · ${save.world.year - (save.careerHistory[0]?.season ?? save.world.year) + 1} anni di carriera`}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Timeline carriera" padded={false}>
          {save.careerHistory.length === 0 ? (
            <EmptyState title="Nessuna stagione completata" hint="Lo storico si scrive a fine stagione." />
          ) : (
            <ol className="px-4 py-3">
              {save.careerHistory.slice(0, 8).map((h, i) => (
                <li key={i} className="relative flex gap-3.5 pb-4 last:pb-1">
                  {i < Math.min(save.careerHistory.length, 8) - 1 && <span className="tl-connector" />}
                  <span className="tl-node tl-node-done z-10">S{h.season}</span>
                  <span className="text-sm text-slate-200 pt-1">{h.text}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        {save.sport === 'football' && (() => {
          const club = useClub(save);
          return (
            <Card title={`Storico club · ${club?.name ?? ''}`} padded={false}>
              {!club || (club.history ?? []).length === 0 ? (
                <EmptyState title="Nessun dato club" hint="La storia del club si compila a fine stagione." />
              ) : (
                <ol className="px-4 py-3">
                  {club.history.slice(0, 8).map((h, i) => (
                    <li key={i} className="relative flex gap-3.5 pb-4 last:pb-1">
                      {i < Math.min(club.history.length, 8) - 1 && <span className="tl-connector" />}
                      <span className="tl-node z-10">S{h.season}</span>
                      <div className="pt-0.5">
                        <div className="text-sm font-medium text-slate-200">Posizione {h.leaguePos}</div>
                        {h.trophies.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {h.trophies.map(t => <Badge key={t} tone="gold">{t}</Badge>)}
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          );
        })()}
      </div>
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
    const clubOf = save.football!.clubs.find(c => c.players.some(p => p.id === cp.id));
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="La tua carriera"
          title={`${cp.firstName} ${cp.lastName}`}
          subtitle={`${countryName(cp.nationality)} · ${cp.position} · ${age} anni · ${careerPhase(age, 'football')}${clubOf ? ` · ${clubOf.name}` : ''}`}
          stats={[
            { label: 'OVR', value: cp.overall, accent: 'brand' },
            { label: 'POT', value: cp.potential },
            { label: 'Gol', value: cp.seasonStats.goals, accent: 'gold' },
            { label: 'Media', value: cp.seasonStats.avgRating.toFixed(1) },
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card>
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
              <Stat label="Assist" value={cp.seasonStats.assists} />
              <Stat label="Presenze" value={cp.seasonStats.appearances} />
              <Stat label="Stipendio" value={formatMoney(cp.wage)} />
              <Stat label="Valore" value={formatMoney(cp.value)} />
            </div>
          </Card>
          <Card title="Skills">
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
      </div>
    );
  }
  if (save.sport === 'f1') {
    const cd = save.f1!.teams.flatMap(t => t.drivers).find(d => d.id === save.controlledAthleteId);
    if (!cd) return <EmptyState title="Profilo non disponibile" />;
    const ptsHist = cd.history.map((h, i) => ({ label: `S${h.season || i + 1}`, v: h.points }));
    if (cd.seasonStats.points) ptsHist.push({ label: 'Ora', v: cd.seasonStats.points });
    const teamOf = save.f1!.teams.find(t => t.drivers.some(d => d.id === cd.id));
    const champIdx = championshipDriverStandings(save).findIndex(x => x.driver.id === cd.id);
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="La tua carriera"
          title={`#${cd.number} ${cd.firstName} ${cd.lastName}`}
          subtitle={`${countryName(cd.nationality)} · ${ageAt(cd.birthDate, save.world.date)}a · ${careerPhase(ageAt(cd.birthDate, save.world.date), 'f1')}${teamOf ? ` · ${teamOf.name}` : ''}`}
          stats={[
            { label: 'Campionato', value: champIdx >= 0 ? `#${champIdx + 1}` : '—', accent: 'brand' },
            { label: 'Punti', value: cd.seasonStats.points },
            { label: 'Vittorie', value: cd.seasonStats.wins, accent: 'gold' },
            { label: 'Podi', value: cd.seasonStats.podiums },
          ]}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card>
            <div className="flex flex-col items-center text-center mb-3">
              <Avatar seed={cd.id} label={cd.firstName[0] + cd.lastName[0]} size={96} />
              <div className="text-xs text-ink-muted mt-2">{countryName(cd.nationality)} · {ageAt(cd.birthDate, save.world.date)}a · {careerPhase(ageAt(cd.birthDate, save.world.date), 'f1')}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Pole" value={cd.seasonStats.poles} />
              <Stat label="Giri veloci" value={cd.seasonStats.fastestLaps} />
              <Stat label="Reputazione" value={cd.reputation} accent="brand" />
              <Stat label="Contratto fino" value={cd.contractUntil} />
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
      </div>
    );
  }
  const tp = useControlledTennisPlayer(save);
  if (!tp) return <EmptyState title="Profilo non disponibile" />;
  const rankHist = tp.history.map((h, i) => ({ label: `S${h.season || i + 1}`, v: Math.max(0, 100 - (h.yearEndRank || 100)) }));
  rankHist.push({ label: 'Ora', v: Math.max(0, 100 - tp.ranking) });
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="La tua carriera"
        title={`${tp.firstName} ${tp.lastName}`}
        subtitle={`${countryName(tp.nationality)} · ${ageAt(tp.birthDate, save.world.date)}a · ${careerPhase(ageAt(tp.birthDate, save.world.date), 'tennis')} · ${styleLabelTennis(tp.style)}`}
        stats={[
          { label: 'Ranking', value: `#${tp.ranking}`, accent: 'gold', sub: `best #${tp.bestRanking}` },
          { label: 'OVR', value: tp.overall, accent: 'brand' },
          { label: 'Titoli', value: tp.titles },
          { label: 'Slam', value: tp.slams, accent: 'gold' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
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
            <Stat label="W-L stagione" value={`${tp.seasonStats.wins}-${tp.seasonStats.losses}`} />
            <Stat label="Race pt" value={tp.racePoints} />
            <Stat label="Confidenza" value={Math.round(tp.confidence)} />
            <Stat label="Morale" value={Math.round(tp.morale)} />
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
    <div className="space-y-5">
      <PageHeader
        kicker="Carriera"
        title={info ? `Contratto · ${name}` : 'Contratto'}
        subtitle={info ? `${info.role} · scadenza ${info.until} (${yearsLeft <= 0 ? 'scaduto' : `${yearsLeft}a`})` : 'Nessun contratto attivo da mostrare.'}
        stats={info ? [
          { label: 'Compenso', value: formatMoney(info.annual), accent: 'brand' },
          { label: 'Scadenza', value: info.until, accent: yearsLeft <= 1 ? 'warn' : 'ok' },
        ] : undefined}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Dettagli contratto">
          {!info ? <EmptyState title="Nessun contratto da mostrare" /> : (
            <>
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Ruolo</dt><dd>{info.role}</dd></div>
                <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Compenso annuo</dt><dd className="font-semibold tabular-nums">{formatMoney(info.annual)}</dd></div>
                <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Scadenza</dt><dd>{info.until} ({yearsLeft <= 0 ? 'scaduto' : `${yearsLeft}a`})</dd></div>
                {info.bonus != null && <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Bonus vittoria</dt><dd className="text-ok tabular-nums">{formatMoney(info.bonus)}</dd></div>}
                {info.release != null && <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Clausola</dt><dd className="tabular-nums">{formatMoney(info.release)}</dd></div>}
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
    </div>
  );
}

/* =========================================================================
 *  RIVALRY
 *  ========================================================================= */
function RivalrySection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const rivalries = getRivalries(save);
  const hottest = rivalries.slice().sort((a, b) => b.intensity - a.intensity)[0];
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Narrativa"
        title="Rivalità"
        subtitle="Duelli che muovono morale e intensità. Si accendono da derby, ranking e risultati incrociati."
        stats={[
          { label: 'Rivalità', value: rivalries.length, accent: 'brand' },
          { label: 'Più calda', value: hottest ? `${hottest.intensity}` : '—', accent: hottest && hottest.intensity >= 75 ? 'bad' : 'warn' },
        ]}
        actions={
          <Button variant="subtle" onClick={() => updateActive(s => { ensureRivalries(s, new Rng(`${s.id}:riv-force`)); })}>Genera rivalità</Button>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padded={false}>
          {rivalries.length === 0 ? <EmptyState title="Nessuna rivalità ancora" hint="Clicca Genera o avanza la stagione: derby e duelli ranking nasceranno da soli." /> : (
            <ul className="px-4 py-2">
              {rivalries.map(r => (
                <li key={r.id} className="border-b border-line-soft last:border-0 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{r.name}</div>
                      <div className="text-xs text-ink-muted capitalize">{r.kind} · {r.targetName}</div>
                    </div>
                    <Badge tone={r.intensity >= 75 ? 'bad' : r.intensity >= 50 ? 'warn' : 'soft'}>Intensità {r.intensity}</Badge>
                  </div>
                  <div className="mt-2"><ProgressBar value={r.intensity} accent={r.intensity >= 75 ? 'bad' : 'brand'} /></div>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-bg-sunken py-1.5"><div className="text-ink-muted">V</div><div className="font-bold text-ok tabular-nums">{r.wins}</div></div>
                    <div className="rounded-lg bg-bg-sunken py-1.5"><div className="text-ink-muted">N</div><div className="font-bold tabular-nums">{r.draws}</div></div>
                    <div className="rounded-lg bg-bg-sunken py-1.5"><div className="text-ink-muted">P</div><div className="font-bold text-bad tabular-nums">{r.losses}</div></div>
                    <div className="rounded-lg bg-bg-sunken py-1.5"><div className="text-ink-muted">Ultimo</div><div className="font-bold tabular-nums">{r.lastResult ?? '—'}</div></div>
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
    <div className="space-y-4">
      <PageHeader
        kicker="Gara"
        title="Strategia GP"
        subtitle="Piano pit, gomme di partenza e aggressività: salvati per pilota e applicati dal motore alla prossima gara."
        stats={[
          { label: 'Piano', value: strat.plan === 'one_stop' ? '1 sosta' : strat.plan === 'two_stop' ? '2 soste' : strat.plan === 'three_stop' ? '3 soste' : strat.plan === 'aggressive' ? 'Aggressivo' : 'Conservativo', accent: 'brand' },
          { label: 'Gomma', value: strat.startingTyre === 'soft' ? 'Soft' : strat.startingTyre === 'medium' ? 'Med' : strat.startingTyre === 'hard' ? 'Hard' : strat.startingTyre === 'inter' ? 'Int' : 'Wet' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Piano gara" subtitle="Salvata per pilota e usata alla prossima gara">
          <div className="grid grid-cols-2 gap-3 mb-3">
            {drivers.length > 1 && (
              <label className="block"><span className="label">Pilota</span>
                <select className="input" value={driverId} onChange={e => setDriverId(e.target.value)}>
                  {drivers.map(d => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
                </select>
              </label>
            )}
            <label className="block"><span className="label">Piano pit stop</span>
              <select className="input" value={strat.plan} onChange={e => patch({ plan: e.target.value as PitStrategyPlan })}>
                <option value="one_stop">Una sosta</option><option value="two_stop">Due soste</option><option value="three_stop">Tre soste</option><option value="aggressive">Aggressiva</option><option value="conservative">Conservativa</option>
              </select>
            </label>
          </div>
          <div className="space-y-3">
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
                    <span className="text-[12px] font-bold uppercase tracking-wide text-white/70">{lab}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <Slider label="Aggressività" value={strat.aggressiveness} onChange={v => patch({ aggressiveness: v })} />
              <Slider label="Rischio" value={strat.risk} onChange={v => patch({ risk: v })} />
              <Slider label="Fuel mode" value={strat.fuelMode} onChange={v => patch({ fuelMode: v })} />
              <Slider label="ERS deploy" value={strat.ersMode} onChange={v => patch({ ersMode: v })} />
            </div>
          </div>
        </Card>
        <TeamOrdersCard save={save} updateActive={updateActive} />
      </div>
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
          <p className="text-[13px] text-ink-muted">
            Il box interviene quando i due monoposto sono vicini. Ignorare l'ordine costa morale al leader.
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
  const entered = me ? upcoming.filter(c => save.flags['play_' + c.tournamentId]).length : 0;
  const togglePlay = (c: typeof upcoming[number]) => updateActive((s: Save) => {
    const t = s.tennis!.tournaments.find(x => x.id === c.tournamentId);
    if (!t) return;
    const next = !s.flags['play_' + t.id];
    const flags = { ...(s.flags ?? {}), ['play_' + t.id]: next };
    if (next) {
      for (const other of tournamentsOnDate(s, c.date)) {
        if (other.id !== t.id) flags['play_' + other.id] = false;
      }
    }
    s.flags = flags;
  });
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Programmazione"
        title="Scegli i tornei"
        subtitle="Un torneo a settimana: iscrizione, punti difesi, trasferte e superfici. Gli obblighi top-30 non si possono saltare."
        stats={me ? [
          { label: 'Fatica', value: Math.round(me.fatigue), accent: me.fatigue > 70 ? 'bad' : me.fatigue > 45 ? 'warn' : 'ok' },
          { label: 'Forma', value: me.form > 0 ? `+${me.form}` : me.form, accent: me.form > 0 ? 'ok' : undefined },
          { label: 'Superficie', value: bestSurface(me) === 'clay' ? 'Terra' : bestSurface(me) === 'grass' ? 'Erba' : 'Cemento', accent: 'brand' },
          { label: 'Iscritti', value: entered },
          ...(me.peak ? [{ label: 'Picco', value: `${Math.round(me.peak.value)}%`, accent: 'brand' as const }] : []),
        ] : undefined}
      />
      {me && defendingTotal > 0 && (
        <div className="rounded-xl border border-warn/30 bg-warn/8 px-4 py-3 text-sm text-ink-muted flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-warn animate-soft-pulse shrink-0" />
          <span>
            Hai <strong className="text-warn tabular-nums">{defendingTotal} pt da difendere</strong> nelle prossime settimane: saltare un torneo significa perderli alla data dell'edizione.
          </span>
        </div>
      )}
      <Card padded={false}>
        <GameList
          items={upcoming}
          onActivate={(c) => {
            const t = save.tennis!.tournaments.find(x => x.id === c.tournamentId);
            if (t && me && !isMandatoryEntry(me, t)) togglePlay(c);
          }}
          renderItem={(c) => {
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
            const isTarget = me?.peak?.targetId === t.id;
            const canPrepare = t.category === 'grand_slam' || t.category === 'atp1000';
            return (
              <div className={`flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5 transition-colors ${willPlay ? 'bg-accent/5' : 'hover:bg-bg-elevated/40'}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] font-bold tabular-nums text-ink-muted w-[4.6rem] shrink-0">{dateLabel(c.date)}</span>
                    <span className={`font-medium truncate ${willPlay ? 'text-accent' : ''}`}>{t.name}</span>
                    <span className="text-ink-dim text-xs"> · {t.city}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 pl-[4.6rem]">
                    <Badge tone={t.category === 'grand_slam' ? 'gold' : 'soft'}>{categoryLabel(t.category)}</Badge>
                    <Badge tone={entry.status === 'main' ? 'ok' : entry.status === 'qualifying' ? 'brand' : 'soft'}>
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
                    <span className="text-[12px] text-ink-dim">
                      MD #{entry.directCutoff}
                      {t.indoor ? ' · Indoor' : (getStoredConditions(save, t.id)?.label ? ` · ${getStoredConditions(save, t.id)!.label}` : '')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canPrepare && (
                    <Button
                      variant={isTarget ? 'primary' : 'subtle'}
                      disabled={blocked}
                      className="shrink-0"
                      title={isTarget ? 'Rimuovi obiettivo di picco' : 'Punta a questo evento: costruisci il picco di forma'}
                      onClick={() => updateActive((s: Save) => setPeakTarget(s, isTarget ? null : t.id))}
                    >
                      {isTarget ? '🎯 Obiettivo' : '🎯 Prepara'}
                    </Button>
                  )}
                  <Button
                    variant={willPlay ? 'primary' : 'subtle'}
                    disabled={blocked || mandatory}
                    className="shrink-0"
                    onClick={() => togglePlay(c)}
                  >
                    {blocked ? 'Fuori' : mandatory ? 'Obbligatorio' : willPlay ? 'Iscritto' : 'Iscriviti'}
                  </Button>
                </div>
              </div>
            );
          }}
        />
      </Card>
    </div>
  );
}

/* =========================================================================
 *  TOURNAMENTS (tennis - results & winners)
 *  ========================================================================= */
function TournamentsSection({ save }: { save: Save }) {
  if (save.sport !== 'tennis') return null;
  const recent = save.news.filter(n => n.sport === 'tennis' && n.headline.endsWith('!')).slice(0, 30);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Circuito"
        title="Risultati tornei"
        subtitle="I vincitori di ogni evento: il circuito vive anche quando non giochi tu."
        stats={[{ label: 'Eventi chiusi', value: recent.length, accent: 'brand' }]}
      />
      <Card padded={false}>
        <ul>
          {recent.length === 0 && <EmptyState title="Nessun risultato ancora" hint="I tornei si chiudono settimanalmente: torna quando il circuito gira." />}
          {recent.map((n, i) => (
            <li key={n.id} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40 transition-colors">
              <span className="flex-1 min-w-0 truncate text-sm text-slate-200">{n.headline.replace(/!$/, '')}</span>
              <Badge tone="gold">🏆</Badge>
              <span className="text-xs text-ink-muted tabular-nums shrink-0">{dateLabel(n.date)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

/* =========================================================================
 *  F1 DRIVERS, CAR, R&D, FACILITIES, RESULTS, MARKET
 *  ========================================================================= */
function DriversSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save);
  if (!team) return <EmptyState title="Sezione disponibile solo come Team Principal" />;
  const driversStand = championshipDriverStandings(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Scuderia"
        title={`Piloti · ${team.name}`}
        subtitle="I due sedili della tua scuderia: forma, reputazione e scadenza contratti."
        stats={[
          { label: 'Punti squadra', value: championshipConstructorStandings(save).find(c => c.team.id === team.id)?.points ?? 0, accent: 'brand' },
          { label: 'Budget', value: `${team.budget}M`, accent: 'ok' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {team.drivers.map(d => {
          const pos = driversStand.findIndex(x => x.driver.id === d.id) + 1;
          const pts = driversStand.find(x => x.driver.id === d.id)?.points ?? 0;
          const mine = d.id === save.controlledAthleteId;
          return (
            <Card
              key={d.id}
              kicker={mine ? 'Il tuo sedile' : 'Sedile 2'}
              title={`#${d.number} ${d.firstName} ${d.lastName}`}
              subtitle={`${countryName(d.nationality)} · ${ageAt(d.birthDate, save.world.date)}a · ${careerPhase(ageAt(d.birthDate, save.world.date), 'f1')}`}
              actions={mine ? <Badge tone="brand">Tu</Badge> : undefined}
            >
              <div className="flex items-center gap-3 mb-3">
                <Avatar seed={d.id} label={d.firstName[0] + d.lastName[0]} size={48} />
                <div className="min-w-0">
                  <div className="text-[12px] font-black uppercase tracking-[0.14em] text-ink-dim">Campionato</div>
                  <div className="display text-2xl font-black tabular-nums" style={{ color: team.color }}>
                    #{pos || '—'}
                    <span className="text-sm text-ink-muted ml-1.5">{pts} pt</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Punti" value={d.seasonStats.points} accent="brand" />
                <Stat label="Vittorie" value={d.seasonStats.wins} accent="gold" />
                <Stat label="Podi" value={d.seasonStats.podiums} />
                <Stat label="Pole" value={d.seasonStats.poles} />
                <Stat label="Reputazione" value={d.reputation} />
                <Stat label="Forma" value={d.form > 0 ? `+${d.form}` : d.form} accent={d.form > 0 ? 'ok' : d.form < 0 ? 'bad' : 'brand'} />
                <Stat label="Contratto fino" value={d.contractUntil} />
                <Stat label="Morale" value={Math.round(d.morale)} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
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
    <div className="space-y-4 flex-1 flex flex-col min-h-0">
      <PageHeader
        kicker="Scuderia"
        title="Allocazione elementi"
        subtitle="4 ICE · 2 ERS · 4 cambi. Montare oltre la quota costa penalità in griglia al prossimo via."
        stats={drivers.length === 1 ? [
          { label: 'Pilota', value: `${drivers[0].firstName[0]}. ${drivers[0].lastName}` },
          { label: 'Griglia pend.', value: `+${ensureDriverPu(save, drivers[0].id).pendingGrid}`, accent: ensureDriverPu(save, drivers[0].id).pendingGrid > 0 ? 'warn' : 'ok' },
        ] : undefined}
      />
      {circuit && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 rounded-xl border border-line-soft bg-bg-card px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.16em] text-accent">Prossimo GP</div>
              <div className="font-black text-ink leading-tight">{officialGpName(circuit)}</div>
              <div className="text-xs text-ink-muted">Sorpassi {circuit.overtaking}/100 · {circuit.overtaking >= 62 ? 'Recupero da fondo più realistico' : 'Pista stretta, evita penalità'}</div>
            </div>
            <Badge tone={circuit.overtaking >= 62 ? 'ok' : 'warn'}>{circuit.overtaking >= 62 ? 'Sorpasso facile' : 'Sorpasso difficile'}</Badge>
          </div>
          <div className="rounded-xl border border-line-soft bg-bg-card px-4 py-3 flex flex-col items-center justify-center text-center">
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-ink-dim">Quota FIA</div>
            <div className="display text-lg font-black text-ink leading-none mt-1">4 ICE · 2 ERS · 4 cambi</div>
            <div className="text-xs text-ink-muted mt-1">Oltre quota = penalità in griglia</div>
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1">
        {drivers.map(d => {
          const pu = ensureDriverPu(save, d.id);
          const mine = d.id === save.controlledAthleteId;
          return (
            <Card
              key={d.id}
              kicker={mine ? 'Il tuo sedile' : 'Sedile 2'}
              title={`${d.firstName} ${d.lastName}`}
              subtitle={`#${d.number}`}
              actions={pu.pendingGrid > 0 ? <Badge tone="warn">Griglia +{pu.pendingGrid}</Badge> : <Badge tone="ok">In quota</Badge>}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {parts.map(part => {
                  const slot = pu[part];
                  const over = slot.used >= slot.quota;
                  const pct = Math.min(100, (slot.used / slot.quota) * 100);
                  return (
                    <div key={part} className="flex flex-col">
                      <div className="flex justify-between text-[12px] mb-1">
                        <span className="font-black uppercase tracking-wider text-ink-dim">{puLabel(part)}</span>
                        <span className="tabular-nums text-ink-muted text-[11px]">{slot.used}/{slot.quota}</span>
                      </div>
                      <div className="text-[11px] text-ink-muted mb-1 tabular-nums">{slot.mileage} GP sul pezzo</div>
                      <ProgressBar value={pct} accent={over ? 'bad' : 'brand'} className="mb-2" />
                      <Button
                        variant={over ? 'subtle' : 'primary'}
                        className="mt-auto w-full"
                        onClick={() => updateActive(s => { fitPart(s, d.id, part); })}
                      >
                        Monta {puLabel(part)}{over ? ' (+pen.)' : ''}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function CarSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save);
  if (!team) return null;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Scuderia"
        title={`Monoposto · ${team.name}`}
        subtitle="Il pacchetto tecnico: ogni area incide su passo gara, qualifica e affidabilità."
        stats={[
          { label: 'Performance', value: team.car.performance, accent: 'brand' },
          { label: 'Budget R&D', value: `${team.budget}M` },
        ]}
      />
      <Card padded={false}>
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {Object.entries(team.car).map(([k, v]) => (
            <div key={k} className="px-4 py-3.5 border-b border-r border-line-soft">
              <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-ink-dim">
                {k === 'performance' ? 'Performance' : skillLabelKey[k] ?? k}
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={`display text-2xl font-black tabular-nums ${k === 'performance' ? 'text-accent' : 'text-slate-100'}`}>{v as number}</span>
                <span className="text-[12px] text-ink-dim">/100</span>
              </div>
              <div className="h-1.5 rounded-full bg-bg-sunken overflow-hidden mt-2">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, v as number)}%`,
                    background: k === 'performance' ? 'rgb(var(--acc))' : '#334155',
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function RndSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  const queue = team.upgradeQueue ?? [];
  const active = queue.filter(u => !u.completed);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Sviluppo"
        title="Ricerca & Sviluppo"
        subtitle="Gli upgrade maturano in settimane e possono fallire: scegli dove investire il budget."
        stats={[
          { label: 'Budget', value: `${team.budget}M`, accent: 'brand' },
          { label: 'In coda', value: `${active.length}/3` },
          { label: 'Perf. auto', value: team.car.performance, accent: 'ok' },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Catalogo sviluppo" subtitle="Coda massima 3 progetti" className="lg:col-span-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {UPGRADE_CATALOG.map(u => (
              <div key={u.area} className="card-soft p-3 flex flex-col">
                <div className="text-sm font-medium capitalize mb-1">{labelCarArea(u.area)}</div>
                <div className="text-xs text-ink-muted">+{u.gain} · {u.weeks} sett · rischio {Math.round(u.risk * 100)}%</div>
                <div className="text-xs text-ink-muted mb-3">Costo {u.costMillions} mln</div>
                <Button className="mt-auto" onClick={() => updateActive((s: Save) => {
                  const t = s.f1!.teams.find(x => x.id === team.id)!;
                  if (!t.upgradeQueue) t.upgradeQueue = [];
                  enqueueUpgrade(t, u.area, s);
                })} disabled={team.budget < u.costMillions || active.length >= 3}>In coda</Button>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Coda sviluppo" subtitle={`${active.length} in corso`} padded={false}>
          {active.length === 0 ? <EmptyState title="Nessun upgrade in coda" hint="Avvia uno sviluppo: ci vogliono settimane e può fallire." /> : (
            <ul className="px-4 py-2 space-y-3">
              {active.map(u => (
                <li key={u.id} className="border-b border-line-soft last:border-0 pb-3 last:pb-0">
                  <div className="font-medium">{u.name}</div>
                  <div className="text-xs text-ink-muted">Da {u.startedOn ? dateLabel(u.startedOn) : '—'} · {u.weeks} settimane · rischio {Math.round(u.risk * 100)}%</div>
                  <ProgressBar value={40} className="mt-1.5" />
                </li>
              ))}
            </ul>
          )}
          <div className="px-4 pb-4 pt-1">
            <SectionTitle>Performance auto</SectionTitle>
            <Stat label="Overall" value={team.car.performance} accent="brand" />
          </div>
        </Card>
      </div>
    </div>
  );
}

function labelCarArea(k: string): string {
  return ({ engine: 'Motore', aero: 'Aerodinamica', chassis: 'Telaio', suspension: 'Sospensioni', cooling: 'Raffreddamento', reliability: 'Affidabilità', weight: 'Peso', tyre: 'Pneumatici' } as Record<string, string>)[k] ?? k;
}

function FacilitiesSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  const maxed = team.facilities.filter(f => f.level >= 5).length;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Scuderia"
        title="Strutture"
        subtitle="Galleria del vento, banchi prova e simulatore: ogni livello alza la capacità di sviluppo."
        stats={[
          { label: 'Budget', value: `${team.budget}M`, accent: 'brand' },
          { label: 'Strutture', value: team.facilities.length },
          { label: 'Al max', value: maxed, accent: maxed > 0 ? 'ok' : 'ink' },
        ]}
      />
      <Card padded={false}>
        <GameList
          items={team.facilities}
          onActivate={(f) => updateActive((s: Save) => {
            const t = s.f1!.teams.find(x => x.id === team.id)!;
            const fa = t.facilities.find(x => x.id === f.id)!;
            if (t.budget < fa.upgradeCost || fa.level >= 5) return;
            t.budget -= fa.upgradeCost;
            fa.level = clamp(fa.level + 1, 1, 5);
            fa.upgradeCost = Math.round(fa.upgradeCost * 1.6);
          })}
          renderItem={(f) => (
            <div className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-3 hover:bg-bg-elevated/40 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{f.name}</span>
                  <Badge tone={f.level >= 4 ? 'ok' : f.level >= 2 ? 'brand' : 'soft'}>Liv. {f.level}/5</Badge>
                </div>
                <div className="text-xs text-ink-muted mt-0.5">Upgrade {f.upgradeCost} mln</div>
                <ProgressBar value={f.level * 20} className="mt-1.5 max-w-xs" />
              </div>
              <Button onClick={() => updateActive((s: Save) => {
                const t = s.f1!.teams.find(x => x.id === team.id)!;
                const fa = t.facilities.find(x => x.id === f.id)!;
                if (t.budget < fa.upgradeCost || fa.level >= 5) return;
                t.budget -= fa.upgradeCost;
                fa.level = clamp(fa.level + 1, 1, 5);
                fa.upgradeCost = Math.round(fa.upgradeCost * 1.6);
              })} disabled={team.budget < f.upgradeCost || f.level >= 5}>Potenzia</Button>
            </div>
          )}
        />
      </Card>
    </div>
  );
}

function ResultsSection({ save }: { save: Save }) {
  if (save.sport !== 'f1') return null;
  const myTeam = useTeam(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Mondiale"
        title="Risultati GP"
        subtitle={`${save.f1!.results.length} gran premi disputati`}
        stats={myTeam ? [
          { label: 'Punti team', value: championshipConstructorStandings(save).find(c => c.team.id === myTeam.id)?.points ?? 0, accent: 'brand' },
        ] : undefined}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {save.f1!.results.slice(0, 10).map(r => {
          const cir = save.f1!.circuits.find(c => c.id === r.circuitId)!;
          return (
            <Card
              key={r.round + '/' + r.circuitId}
              kicker={`Round ${r.round}`}
              title={officialGpName(cir)}
              subtitle={`${dateLabel(r.date)} · ${countryName(cir.country)}`}
              padded={false}
            >
              <ol className="px-4 py-2">
                {r.finishers.slice(0, 10).map(f => {
                  const d = save.f1!.teams.flatMap(t => t.drivers).find(x => x.id === f.driverId);
                  const team = save.f1!.teams.find(t => t.drivers.some(x => x.id === f.driverId));
                  const mine = f.driverId === save.controlledAthleteId || team?.id === myTeam?.id;
                  return (
                    <li key={f.driverId} className={`flex items-center gap-2.5 border-b border-line-soft last:border-0 py-1.5 ${mine ? 'bg-accent/5' : ''}`}>
                      <span className={`w-6 text-center text-[13px] font-black tabular-nums ${f.pos === 1 ? 'text-gold' : mine ? 'text-accent' : 'text-ink-dim'}`}>
                        {f.pos}
                      </span>
                      <span className="w-1.5 h-4 rounded-sm shrink-0" style={{ background: team?.color ?? '#334155' }} />
                      <span className={`flex-1 truncate text-sm ${mine ? 'font-semibold' : ''}`}>{d?.firstName[0]}. {d?.lastName ?? '?'}</span>
                      <Badge tone={f.points > 0 ? 'brand' : 'soft'}>{f.points > 0 ? `${f.points} pt` : '—'}</Badge>
                    </li>
                  );
                })}
              </ol>
            </Card>
          );
        })}
        {save.f1!.results.length === 0 && <Card className="lg:col-span-2"><EmptyState title="Nessun GP ancora disputato" hint="Apri il Race Weekend per correre il primo gran premio." /></Card>}
      </div>
    </div>
  );
}

function MarketSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'f1') return null;
  const team = useTeam(save)!;
  const drivers = save.f1!.freeAgentDrivers.slice().sort((a, b) => b.skills.pureSpeed - a.skills.pureSpeed);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Silly season"
        title="Mercato piloti"
        subtitle="Sostituisci il secondo sedile con un free agent. Il primo pilota è il tuo punto fermo."
        stats={[
          { label: 'Free agent', value: save.f1!.freeAgentDrivers.length },
          { label: 'Budget', value: `${team.budget}M`, accent: 'brand' },
        ]}
      />
      <Card padded={false}>
        <GameList
          items={drivers}
          onActivate={(d) => updateActive((s: Save) => {
            const t = s.f1!.teams.find(x => x.id === team.id)!;
            const idx = s.f1!.freeAgentDrivers.findIndex(x => x.id === d.id);
            if (idx < 0) return;
            const dropped = t.drivers[1];
            const newDriver = s.f1!.freeAgentDrivers[idx];
            s.f1!.freeAgentDrivers.splice(idx, 1);
            s.f1!.freeAgentDrivers.unshift(dropped);
            t.drivers[1] = newDriver;
            t.driverIds[1] = newDriver.id;
          })}
          renderItem={(d) => (
            <div className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40 transition-colors">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar seed={d.id} label={d.firstName[0] + d.lastName[0]} size={30} />
                <div className="min-w-0">
                  <div className="font-medium truncate">#{d.number} {d.firstName} {d.lastName}</div>
                  <div className="text-xs text-ink-muted">{countryName(d.nationality)} · {ageAt(d.birthDate, save.world.date)}a · rep {d.reputation}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge tone="brand">Vel {d.skills.pureSpeed}</Badge>
                <Badge tone="soft">Gara {d.skills.race}</Badge>
                <Button onClick={() => updateActive((s: Save) => {
                  const t = s.f1!.teams.find(x => x.id === team.id)!;
                  const idx = s.f1!.freeAgentDrivers.findIndex(x => x.id === d.id);
                  if (idx < 0) return;
                  const dropped = t.drivers[1];
                  const newDriver = s.f1!.freeAgentDrivers[idx];
                  s.f1!.freeAgentDrivers.splice(idx, 1);
                  s.f1!.freeAgentDrivers.unshift(dropped);
                  t.drivers[1] = newDriver;
                  t.driverIds[1] = newDriver.id;
                })}>Scambia</Button>
              </div>
            </div>
          )}
        />
      </Card>
    </div>
  );
}

/* =========================================================================
 *  SETTINGS
 *  ========================================================================= */
function SettingsSection({ save, updateActive, setTab }: { save: Save; updateActive: (m: (s: Save) => void) => void; setTab?: (id: string) => void }) {
  const setPreset = (preset: DifficultyPreset) => updateActive((s: Save) => { s.settings.difficulty = preset; s.settings.cfg = defaultPreset(preset); });
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Sistema"
        title="Impostazioni carriera"
        subtitle="Difficoltà di questo salvataggio, backup JSON e sezioni dell'ufficio."
        stats={[
          { label: 'Difficoltà', value: save.settings.difficulty, accent: 'brand' },
          { label: 'Stagione', value: save.world.season },
          { label: 'Versione save', value: save.version },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Bilanciamento" subtitle="Difficoltà e parametri di questo salvataggio">
          <div className="flex flex-wrap gap-2 mb-3">
            {(['Arcade','Normale','Realistico','Hardcore'] as const).map(p => <Button key={p} variant={save.settings.difficulty === p ? 'primary' : 'subtle'} onClick={() => setPreset(p)}>{p}</Button>)}
          </div>
          <dl className="text-sm">
            <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Casualità</dt><dd>{Math.round(save.settings.cfg.randomness * 100)}%</dd></div>
            <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">IA skill</dt><dd>{Math.round(save.settings.cfg.aiSkill * 100)}%</dd></div>
            <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Frequenza infortuni</dt><dd>{save.settings.cfg.injuryFrequency.toFixed(2)}x</dd></div>
            <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Crescita giovani</dt><dd>{save.settings.cfg.youthGrowth.toFixed(2)}x</dd></div>
            <div className="flex justify-between border-b border-line-soft py-1.5"><dt className="text-ink-muted">Frequenza trasferimenti</dt><dd>{save.settings.cfg.transferFrequency.toFixed(2)}x</dd></div>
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
          <pre className="mt-3 text-[12px] text-ink-dim whitespace-pre-wrap bg-bg-elevated rounded-lg p-2 max-h-32 overflow-y-auto">{shareCardText(save)}</pre>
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
    </div>
  );
}

/* =========================================================================
 *  NOTIFICATIONS / RECORDS / ACHIEVEMENTS
 *  ========================================================================= */
function NotificationsSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const unread = save.notifications.filter(n => !n.read).length;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Comunicazioni"
        title="Notifiche"
        subtitle="Contratti, mercato, infortuni e decisioni: tutto quello che ti aspetta."
        stats={[
          { label: 'Non lette', value: unread, accent: unread > 0 ? 'warn' : 'ok' },
          { label: 'Totali', value: save.notifications.length },
        ]}
        actions={
          <Button variant="subtle" onClick={() => updateActive(s => { for (const n of s.notifications) n.read = true; })}>
            Segna tutte lette
          </Button>
        }
      />
      <Card padded={false}>
        {save.notifications.length === 0 ? (
          <EmptyState title="Nessuna notifica" hint="Avanza il tempo: le notifiche arrivano con eventi e scadenze." />
        ) : (
          <ul>
            {save.notifications.slice(0, 60).map(n => (
              <li key={n.id} className={`flex items-start gap-3 px-4 py-3 border-b border-line-soft last:border-0 transition-colors hover:bg-bg-elevated/40 ${n.read ? 'opacity-55' : ''}`}>
                <div className="shrink-0 pt-0.5">
                  <Badge tone={n.category === 'important' || n.category === 'decision' ? 'warn' : n.category === 'injury' ? 'bad' : n.category === 'contract' ? 'brand' : n.category === 'finance' ? 'ok' : 'soft'}>
                    {n.category}
                  </Badge>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-100">{n.title}</div>
                  {n.body && <div className="text-xs text-ink-muted mt-0.5 leading-relaxed">{n.body}</div>}
                  <div className="text-[12px] text-ink-dim mt-1 tabular-nums">{dateLabel(n.date)}</div>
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
    </div>
  );
}

function RecordsSection({ save }: { save: Save }) {
  const records = listRecords(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Hall of Fame"
        title="Record"
        subtitle="I primati della carriera, persistenti nel salvataggio. Il nº1 di ogni categoria è il detentore."
        stats={[{ label: 'Record scritti', value: records.length, accent: 'gold' }]}
      />
      {records.length === 0 ? (
        <Card>
          <EmptyState
            title="Nessun record ancora"
            hint="Simula stagioni complete per popolare la hall of fame: vittorie, punti, gol, podi e titoli."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {records.map((r, i) => (
            <div
              key={r.id}
              className="card-soft p-4 relative overflow-hidden group hover:border-gold/40 transition-colors"
            >
              <div className="absolute right-3 top-3 display text-[32px] font-black text-white/5 group-hover:text-gold/15 transition-colors select-none">
                #{i + 1}
              </div>
              <div className="flex items-center gap-2 mb-3">
                <span className="h-8 w-8 rounded-lg bg-gold/12 border border-gold/30 grid place-items-center text-base shrink-0">🏆</span>
                <span className="text-[12px] font-black uppercase tracking-[0.14em] text-gold">{r.title}</span>
              </div>
              <div className="display text-2xl font-black tabular-nums text-slate-50 leading-none">
                {r.value.toLocaleString('it-IT')}
                <span className="text-base text-ink-muted ml-1">{r.unit}</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-ink-muted truncate">{r.holder}</span>
                <Badge tone="soft">S{r.season}</Badge>
              </div>
              <div className="text-[12px] text-ink-dim mt-1.5">{dateLabel(r.date)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AchievementsSection({ save }: { save: Save }) {
  const list = getAchievements(save);
  const unlocked = list.filter(a => a.unlockedAt).length;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Bacheca"
        title="Achievement"
        subtitle="Traguardi di carriera sbloccati giocando. Quelli ancora bloccati restano in ombra."
        stats={[
          { label: 'Sbloccati', value: unlocked, accent: 'ok' },
          { label: 'Totali', value: list.length },
          { label: 'Progresso', value: `${Math.round((unlocked / Math.max(1, list.length)) * 100)}%`, accent: 'gold' },
        ]}
      />
      <Card padded={false}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {list.map(a => (
            <div
              key={a.id}
              className={`relative p-4 border-b border-r border-line-soft transition-colors ${a.unlockedAt ? 'hover:bg-bg-elevated/40' : 'opacity-45'}`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`h-11 w-11 shrink-0 rounded-xl grid place-items-center text-xl border ${a.unlockedAt ? 'bg-gold/10 border-gold/35' : 'bg-bg-elevated border-line'}`}
                >
                  {a.unlockedAt ? a.icon : '🔒'}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-slate-100">{a.title}</div>
                  <div className="text-xs text-ink-muted mt-0.5 leading-snug">{a.description}</div>
                  <div className="mt-2">
                    {a.unlockedAt ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="ok">Sbloccato</Badge>
                        <span className="text-[12px] text-ink-dim tabular-nums">{dateLabel(a.unlockedAt)} · S{a.season}</span>
                      </div>
                    ) : (
                      <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink-dim">Bloccato</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function AwardsSection({ save }: { save: Save }) {
  const awards = getSeasonAwards(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Hall of Fame"
        title="Premi di stagione"
        subtitle="I riconoscimenti assegnati a fine stagione: miglior giocatore, capocannoniere, rookie e altro."
        stats={[{ label: 'Premi assegnati', value: awards.length, accent: 'gold' }]}
      />
      {awards.length === 0 ? (
        <Card>
          <EmptyState title="Nessun premio ancora" hint="I premi si assegnano a fine stagione. Chiudi una stagione e torna qui." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {awards.map(a => (
            <div key={a.id} className="card-soft p-4 relative overflow-hidden">
              <div className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full bg-gradient-to-b from-gold to-transparent" />
              <div className="pl-3">
                <div className="text-[12px] font-black uppercase tracking-[0.14em] text-gold mb-1.5">{a.title}</div>
                <div className="text-sm font-semibold text-slate-100 truncate">{a.winner}</div>
                <div className="text-xs text-ink-muted mt-0.5">{a.detail}</div>
                <div className="mt-2.5 flex items-center justify-between">
                  <Badge tone="soft">Stagione {a.season}</Badge>
                  <span className="text-base">🎖</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PressSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const pending = getPendingPress(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Media"
        title="Sala stampa"
        subtitle="Le tue risposte muovono morale, reputazione e fiducia della dirigenza."
        actions={
          <Button variant="subtle" onClick={() => updateActive(s => {
            s.flags._lastPressDay = -99;
            queuePressConference(s, new Rng(`${s.id}:press:${s.world.dayIndex}`));
          })}>Richiedi conferenza</Button>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Conferenza">
          {!pending ? (
            <EmptyState title="Nessuna conferenza in agenda" hint="Ne spuntano durante la stagione, oppure richiedine una." />
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-line-soft bg-bg-sunken px-4 py-3 text-sm font-medium">
                «{pending.question}»
              </div>
              <div className="grid gap-2">
                {pending.options.map(o => (
                  <Button key={o.id} variant="subtle" className="justify-start text-left h-auto py-2.5" onClick={() => updateActive(s => {
                    answerPress(s, o.id, pending.options);
                  })}>
                    <span className="block">
                      <span className="font-medium">{o.label}</span>
                      <span className="block text-[12px] text-ink-muted capitalize mt-0.5">{o.tone} · morale {o.moraleDelta >= 0 ? '+' : ''}{o.moraleDelta} · rep {o.repDelta >= 0 ? '+' : ''}{o.repDelta}</span>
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
              <Stat label="Fiducia board" value={`${Number(save.flags.boardConfidence ?? 65)}%`} accent={Number(save.flags.boardConfidence ?? 65) < 35 ? 'bad' : 'brand'} />
              <ProgressBar value={Number(save.flags.boardConfidence ?? 65)} className="mt-2" />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function MatchReportSection({ save }: { save: Save }) {
  if (save.sport === 'football') {
    const reports = recentFootballReports(save, 10);
    return (
      <div className="space-y-5">
        <PageHeader
          kicker="Cronache"
          title="Resoconti partita"
          subtitle="Highlight reel, statistiche e voti delle ultime gare raccontate."
          stats={[{ label: 'Partite raccontate', value: reports.length, accent: 'brand' }]}
        />
        {reports.length === 0 && <Card><EmptyState title="Nessuna partita da raccontare" hint="Gioca una partita e torna qui per la cronaca." /></Card>}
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
      <div className="space-y-5">
        <PageHeader
          kicker="Cronache"
          title="Resoconti GP"
          subtitle="I gran premi raccontati: sorpassi, safety car e bandiere a scacchi."
          stats={[{ label: 'GP disputati', value: races.length, accent: 'brand' }]}
        />
        {races.length === 0 && <Card><EmptyState title="Nessun GP disputato" hint="Corri il primo gran premio dal Race Weekend." /></Card>}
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

function HelpTip({ tip }: { tip: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span
      ref={ref}
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span className="inline-flex h-9 w-9 cursor-help items-center justify-center rounded-full border border-line bg-bg-elevated text-ink transition-colors hover:text-accent">
        <svg viewBox="0 0 16 16" className="h-6 w-6" aria-hidden>
          <path d="M8 2.2a5.8 5.8 0 1 0 0 11.6 5.8 5.8 0 0 0 0-11.6Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8 11.2V7.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="8" cy="5.3" r="0.85" fill="currentColor" />
        </svg>
      </span>
      {open && ref.current && createPortal(
        <div
          className="fixed z-[100] w-[320px] rounded-xl border border-line bg-bg-card p-4 text-left shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)]"
          style={{ top: ref.current.getBoundingClientRect().bottom + 8, right: Math.max(8, window.innerWidth - ref.current.getBoundingClientRect().right) }}
        >
          {tip}
        </div>,
        document.body,
      )}
    </span>
  );
}

function PlayCard({ kicker, title, onClick, className, big, center, children }: {
  kicker: string;
  title: string;
  onClick: () => void;
  className?: string;
  big?: boolean;
  center?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'card group flex flex-col text-left p-5 min-h-0 transition-all hover:border-accent/40 hover:ring-1 hover:ring-accent/25',
        center && 'relative',
        className,
      )}
    >
      <header className="flex shrink-0 items-center justify-between gap-3">
        <div className="min-w-0">
          <div className={clsx('kicker mb-1', big && 'text-[13px]')}>{kicker}</div>
          <h3 className={clsx('display font-bold leading-tight truncate', big ? 'text-3xl' : 'text-[20px]')}>{title}</h3>
        </div>
        <span className="shrink-0 text-accent transition-transform group-hover:translate-x-0.5">
          <svg viewBox="0 0 16 16" className={big ? 'h-7 w-7' : 'h-6 w-6'} aria-hidden>
            <path d="M3.5 8h9M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </header>
      {center ? (
        <div className="absolute inset-0 flex items-center justify-center p-5">{children}</div>
      ) : (
        <div className={clsx('min-h-0 flex-1', big ? 'mt-5' : 'mt-3')}>{children}</div>
      )}
    </button>
  );
}

function PlayHub({ save, setTab }: { save: Save; setTab: (id: string) => void }) {
  const live = getLiveMatch(save);
  const next = findNextUserMatch(save);
  const home = live ? save.football!.clubs.find(c => c.id === live.homeId) : next ? save.football!.clubs.find(c => c.id === next.match.homeId) : undefined;
  const away = live ? save.football!.clubs.find(c => c.id === live.awayId) : next ? save.football!.clubs.find(c => c.id === next.match.awayId) : undefined;
  const report = buildPrematchReport(save);
  const plan = getTrainingPlan(save);
  const focus = plan.football ?? 'recovery';
  const club = useClub(save);
  const isHome = live ? live.homeId === save.clubId : next ? next.match.homeId === save.clubId : true;
  const fatigue = club
    ? Math.round(club.players.reduce((s, p) => s + p.fatigue, 0) / Math.max(1, club.players.length))
    : Math.round(save.football!.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)?.fatigue ?? 0);
  const injuredCount = club
    ? club.players.filter(p => p.injured.some(i => !i.recovered)).length
    : save.football!.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)?.injured.some(i => !i.recovered) ? 1 : 0;

  const liveMeta = live
    ? live.phase === 'pre' ? "Calcio d'inizio imminente"
      : live.phase === 'live' ? `In corso · ${live.minute}'`
      : live.phase === 'ht' ? 'Intervallo'
      : 'Match concluso'
    : undefined;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-4">
        <div className="col-span-6 flex min-h-0 flex-col gap-4">
          <PlayCard kicker="Match Day" title="Pre-partita" onClick={() => setTab('prematch')} className="flex-1">
            {report && home && away ? (
              <PlayPrematchInfo save={save} report={report} home={home} away={away} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">Nessuna prossima gara</div>
            )}
          </PlayCard>

          <PlayCard kicker="Preparazione" title="Allenamento" onClick={() => setTab('training')} className="flex-1">
            <div className="flex h-full flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-ink-muted">Focus</span>
                <Badge tone="soft">{footLabel(focus)}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <PlayInfoTile label="Fatica" value={footFocusEffect(focus).fatigue} accent={footFocusEffect(focus).fatigue.startsWith('-')} />
                <PlayInfoTile label={footFocusEffect(focus).label} value={footFocusEffect(focus).value} accent />
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5">
                <PlayInfoTile label={club ? 'Fatica rosa' : 'Fatica'} value={`${fatigue}%`} />
                <PlayInfoTile label="Infortunati" value={String(injuredCount)} />
              </div>
              <div className="text-xs text-ink-muted">Applica al prossimo tick settimanale.</div>
            </div>
          </PlayCard>
        </div>

        <PlayCard kicker="Partita" title="Match Day" onClick={() => setTab('matchday')} className="col-span-6 h-full" big center>
          {live ? (
            <div className="flex h-full flex-col items-center justify-center gap-4">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">{liveMeta}</div>
              <div className="flex w-full items-center justify-center gap-6">
                <div className="w-32 text-right">
                  <div className="truncate font-bold">{home?.shortName ?? '—'}</div>
                </div>
                <div className="display text-5xl font-black tabular-nums text-accent">{live.homeGoals}-{live.awayGoals}</div>
                <div className="w-32 text-left">
                  <div className="truncate font-bold">{away?.shortName ?? '—'}</div>
                </div>
              </div>
              <div className="truncate text-sm text-ink-muted">{live.competition}</div>
              <span className="btn-primary inline-flex items-center gap-2 px-7 py-3 text-lg">
                ▶ {live.phase === 'pre' ? 'Avvia Match Day' : 'Continua Match Day'}
              </span>
            </div>
          ) : next && home && away ? (
            <div className="flex h-full flex-col items-center justify-center gap-4">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-ink-muted">{dateLabel(next.match.date)} · {next.match.round}</div>
              <div className="flex w-full items-center justify-center gap-6">
                <div className="w-32 text-right">
                  <div className="truncate font-bold">{home.shortName}</div>
                  {isHome && <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">Casa</div>}
                </div>
                <div className="display text-4xl font-black text-accent">VS</div>
                <div className="w-32 text-left">
                  <div className="truncate font-bold">{away.shortName}</div>
                  {!isHome && <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">Casa</div>}
                </div>
              </div>
              <div className="truncate text-sm text-ink-muted">{next.match.competition}</div>
              <span className="btn-primary inline-flex items-center gap-2 px-7 py-3 text-lg">▶ Avvia Match Day</span>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-ink-muted">Nessuna partita in programma</div>
          )}
        </PlayCard>
      </div>
    </div>
  );
}

function footFocusEffect(focus: string): { fatigue: string; label: string; value: string } {
  switch (focus) {
    case 'recovery': return { fatigue: '-14', label: 'Morale', value: '+1' };
    case 'intensity': return { fatigue: '+10', label: 'Forma', value: '+0.35' };
    case 'technical':
    case 'possession': return { fatigue: '+5', label: 'Skill', value: 'Tecnica' };
    case 'physical': return { fatigue: '+8', label: 'Skill', value: 'Fisico' };
    case 'defense': return { fatigue: '+5', label: 'Skill', value: 'Difesa' };
    case 'attack': return { fatigue: '+5', label: 'Skill', value: 'Attacco' };
    default: return { fatigue: '+4', label: 'Forma', value: '+0.2' };
  }
}

function PlayInfoTile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex min-h-0 flex-col justify-center rounded-lg border border-line bg-bg-elevated px-2.5 py-2">
      <div className="truncate text-[10px] font-bold uppercase tracking-wider text-ink-dim">{label}</div>
      <div className={`truncate text-[13px] font-semibold ${accent ? 'text-accent' : ''}`}>{value}</div>
    </div>
  );
}

function PlayPrematchInfo({ save, report, home, away }: {
  save: Save;
  report: PrematchReport;
  home: FootClub;
  away: FootClub;
}) {
  const absent = [...report.injuryList, ...report.suspended];
  const threat = report.keyThreats[0];
  const favIsHome = report.predicted.home >= report.predicted.away;
  const inj = report.injuryList.length;
  const sus = report.suspended.length;

  const me = save.mode === 'football_player' && save.controlledAthleteId
    ? save.football!.clubs.flatMap(c => c.players).find(p => p.id === save.controlledAthleteId)
    : undefined;
  const objective = me
    ? me.position === 'GK' ? 'Almeno 3 parate'
      : ['RB', 'CB', 'LB', 'LWB', 'RWB'].includes(me.position) ? 'Voto ≥ 6.5'
      : ['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(me.position) ? 'Voto ≥ 7.0'
      : 'Segna ≥ 1 gol'
    : undefined;

  const tiles: { label: string; value: string; accent?: boolean }[] = [
    { label: 'Scontri diretti', value: `${report.h2h.wins}V ${report.h2h.draws}N ${report.h2h.losses}P` },
    { label: 'Moduli', value: `${home.tactics.formation ?? '—'} vs ${away.tactics.formation ?? '—'}` },
    { label: 'Uomo chiave', value: threat ? `${threat.name.split(' ').pop()} · ${threat.goals} gol` : '—' },
    { label: 'Assenti opp.', value: inj + sus === 0 ? 'Nessuno' : `${inj} inf · ${sus} squal` },
    objective
      ? { label: 'Obiettivo', value: objective }
      : { label: 'Favorito', value: `${favIsHome ? home.shortName : away.shortName} ${report.predicted.confidence}%` },
    { label: 'Pronostico', value: `${report.predicted.home}-${report.predicted.away}`, accent: true },
  ];

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs text-ink-muted">{report.competition} · {report.round}</span>
        {report.h2h.lastScore && <span className="shrink-0 text-[11px] font-semibold text-ink-dim">Ultimo {report.h2h.lastScore}</span>}
      </div>
      <div className="mt-1 grid min-h-0 flex-1 grid-cols-2 gap-1.5">
        {tiles.map(t => <PlayInfoTile key={t.label} label={t.label} value={t.value} accent={t.accent} />)}
      </div>
    </div>
  );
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
    <div className="space-y-5">
      <PageHeader
        kicker="Giornata gara"
        title={live ? 'Match Day · LIVE' : 'Match Day'}
        subtitle={live
          ? `${home?.name} vs ${away?.name} · ${live.competition}${live.phase === 'pre' ? " · in attesa del calcio d'inizio" : live.phase === 'live' ? ` · ${live.minute}′` : live.phase === 'ht' ? ' · intervallo' : ' · finita'}`
          : next
            ? `${home?.name} vs ${away?.name} · ${dateLabel(next.match.date)} · ${next.match.round}`
            : 'Nessuna partita in programma.'}
        stats={live ? [
          { label: 'Punteggio', value: `${live.homeGoals}-${live.awayGoals}`, accent: 'brand' },
          { label: 'Minuto', value: live.minute ?? 0 },
          { label: 'Possesso', value: `${live.possessionHome}%` },
        ] : undefined}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Telecronaca & campo" subtitle="Autoplay · eventi random · dati in tempo reale" className="lg:col-span-2">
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
                          'min-w-[2.4rem] rounded-lg px-2 py-1 text-[13px] font-bold tabular-nums',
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
        ) : null}
      </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Giornata gara"
        title={live ? 'Match Live' : 'Match Live'}
        subtitle={live
          ? `${me?.lastName} vs ${opp?.lastName} · ${live.tournamentName} · ${live.roundName ?? 'in corso'}`
          : nextT
            ? `${nextT.name} · ${nextT.city} · prossimo turno`
            : 'Nessun torneo in programma.'}
        stats={live ? [
          { label: 'Set', value: `${live.setsWon?.p1 ?? 0}-${live.setsWon?.p2 ?? 0}`, accent: 'brand' },
          { label: 'Game', value: `${live.games?.p1 ?? 0}-${live.games?.p2 ?? 0}` },
          { label: 'Servizio', value: live.server === 0 ? me?.lastName ?? 'P1' : opp?.lastName ?? 'P2' },
        ] : me ? [
          { label: 'Ranking', value: `#${me.ranking}`, accent: 'gold' },
          { label: 'Superficie', value: nextT ? (nextT.surface === 'clay' ? 'Terra' : nextT.surface === 'grass' ? 'Erba' : nextT.indoor ? 'Indoor' : 'Hard') : '—' },
        ] : undefined}
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Campo & cronaca" subtitle="Autoplay · game by game · eventi (ace, break, DF)" className="lg:col-span-2">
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
                <div className="text-[12px] uppercase tracking-wider text-ink-dim">{runRoundLabel(runForNext, nextT?.drawSize ?? 32)}</div>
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
                          'min-w-[2.4rem] rounded-lg px-2 py-1 text-[13px] font-bold tabular-nums',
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
                <p className="text-[13px] text-ink-muted">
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
              <p className="text-[13px] text-ink-muted mb-2">{live.conditions.hint}</p>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Panchina"
        title="Mercato del lavoro"
        subtitle="Offerte da club e scuderie: si muovono a fine stagione e in crisi di risultati."
        stats={[{ label: 'Offerte', value: offers.length, accent: offers.length > 0 ? 'ok' : 'ink' }]}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { refreshJobMarket(s, new Rng(`${s.id}:jobs`)); setMsg('Mercato aggiornato'); })}>Aggiorna</Button>}
      />
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <Card padded={false}>
        {offers.length === 0 ? <EmptyState title="Nessuna offerta" hint="Le proposte arrivano a fine stagione o in crisi di risultati. Puoi forzare un refresh." /> : (
          <ul>
            {offers.map(o => (
              <li key={o.id} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-3 hover:bg-bg-elevated/40 transition-colors">
                <div className="min-w-0">
                  <div className="font-semibold text-sm">{o.name}</div>
                  <div className="text-xs text-ink-muted">Rep {o.reputation} · {o.contractYears} anni · {formatMoney(o.wage)}/a</div>
                </div>
                <Button variant="primary" onClick={() => updateActive(s => { setMsg(acceptJobOffer(s, o.id).message); })}>Accetta</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function MedicalSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  if (save.sport !== 'football') return <Card title="Infermeria"><EmptyState title="Sezione calcio" /></Card>;
  const report = clubMedicalReport(save);
  const [msg, setMsg] = useState('');
  const injured = report.filter(r => r.injuries.length > 0);
  const tired = report.filter(r => r.fatigue >= 60 && r.injuries.length === 0);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Club"
        title="Infermeria"
        subtitle="Cure intensive accelerano il rientro ma rischiano ricadute. Il riposo smaltisce la fatica."
        stats={[
          { label: 'Infortunati', value: injured.length, accent: injured.length > 3 ? 'bad' : 'ok' },
          { label: 'A rischio', value: tired.length, accent: tired.length > 0 ? 'warn' : 'ok' },
          { label: 'Rosa ok', value: report.filter(r => r.risk === 'low').length, accent: 'ok' },
        ]}
      />
      {msg && <div className="text-sm text-accent">{msg}</div>}
      <Card title="Infortuni attivi" padded={false}>
        {injured.length === 0 ? <EmptyState title="Nessun infortunato" hint="La rosa è al completo: niente barelle, solo allenamento." /> : (
          <ul>
            {injured.map(r => (
              <li key={r.playerId} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-3 hover:bg-bg-elevated/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar seed={r.playerId} size={28} label={r.name.slice(0, 2)} />
                  <div className="min-w-0">
                    <div className="font-medium">{r.name} <Badge tone="soft">{r.position}</Badge></div>
                    <div className="text-xs text-ink-muted">
                      {r.injuries.map(i => `${i.type} (${i.severity}, ${Math.max(0, i.expectedDays - i.elapsedDays)}g)`).join(' · ')}
                    </div>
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
      <Card title="Gestione fatica" padded={false}>
        <ul>
          {tired.slice(0, 12).map(r => (
            <li key={r.playerId} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-12 text-xs font-bold tabular-nums text-warn">{Math.round(r.fatigue)}%</span>
                <span className="truncate">{r.name}</span>
              </div>
              <Button variant="subtle" onClick={() => updateActive(s => { setMsg(restPlayer(s, r.playerId).message); })}>Riposo</Button>
            </li>
          ))}
          {tired.length === 0 && <li className="text-ink-muted text-sm px-4 py-3">Nessun giocatore particolarmente stanco.</li>}
        </ul>
      </Card>
    </div>
  );
}

function ObjectivesSection({ save }: { save: Save }) {
  const list = listObjectiveProgress(save);
  const done = list.filter(o => o.status === 'done').length;
  const atRisk = list.filter(o => o.status === 'risk' || o.status === 'failed').length;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Dirigenza"
        title="Obiettivi"
        subtitle="Cosa chiedono board e carriera. A metà stagione gli obiettivi nazionali si adattano alla classifica."
        stats={[
          { label: 'Completati', value: done, accent: 'ok' },
          { label: 'A rischio', value: atRisk, accent: atRisk > 0 ? 'bad' : 'ok' },
        ]}
      />
      {list.length === 0 ? (
        <Card><EmptyState title="Nessun obiettivo tracciato" hint="Gli obiettivi si caricano con l'avanzamento della stagione." /></Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map(o => (
            <div key={o.id} className="card-soft p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="font-semibold text-sm truncate">{o.label}</div>
                <div className="flex gap-1 shrink-0">
                  <Badge tone={o.priority === 'CRITICAL' ? 'bad' : o.priority === 'HIGH' ? 'warn' : 'soft'}>{o.priority}</Badge>
                  <Badge tone={o.status === 'done' ? 'ok' : o.status === 'risk' || o.status === 'failed' ? 'bad' : 'brand'}>{o.status}</Badge>
                </div>
              </div>
              <ProgressBar value={o.progress} accent={o.status === 'done' ? 'ok' : o.status === 'risk' ? 'warn' : o.status === 'failed' ? 'bad' : 'brand'} />
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-xs text-ink-muted">{o.detail}</span>
                <span className="text-xs font-black tabular-nums text-slate-200">{o.progress}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TennisStaffPanel({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const staff = getTennisStaff(save);
  const [candidates] = useState(() => generateStaffCandidates(new Rng(`${save.id}:staffcand`), 8));
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Team"
        title="Staff tennis"
        subtitle="Coach, fisio, mental coach e analista: ognuno aggiunge valore in settimana e in partita."
        stats={[
          { label: 'Organico', value: staff.length },
          { label: 'Candidati', value: candidates.length },
        ]}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Il tuo staff" subtitle={`${staff.length} membri`} padded={false}>
          {staff.length === 0 ? <EmptyState title="Nessuno staff" hint="Assumi coach, fisio e mental coach dal mercato qui accanto." /> : (
            <ul>
              {staff.map(s => (
                <li key={s.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                  <div className="flex items-center gap-2.5">
                    <Avatar seed={s.id} label={s.firstName[0] + s.lastName[0]} size={28} />
                    <div>
                      <div className="font-medium">{s.firstName} {s.lastName}</div>
                      <div className="text-xs text-ink-muted">{roleLabel(s.role)} · liv.{s.level} · {formatMoney(s.wage)}/a</div>
                    </div>
                  </div>
                  <Button variant="ghost" onClick={() => updateActive(sv => fireTennisStaff(sv, s.id))}>Licenzia</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Mercato staff" padded={false}>
          <ul>
            {candidates.slice(0, 5).map(c => (
              <li key={c.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                <div className="flex items-center gap-2.5">
                  <Avatar seed={c.id} label={c.firstName[0] + c.lastName[0]} size={28} />
                  <div>
                    <div className="font-medium">{c.firstName} {c.lastName}</div>
                    <div className="text-xs text-ink-muted">{roleLabel(c.role)} · liv.{c.level} · {formatMoney(c.wage)}/a</div>
                  </div>
                </div>
                <Button onClick={() => updateActive(s => { hireTennisStaff(s, c); })}
                  disabled={staff.some(s => s.role === c.role)}>Assumi</Button>
              </li>
            ))}
            {candidates.length > 5 && (
              <li className="px-4 py-2 text-xs text-ink-dim">…e altri {candidates.length - 5} candidati.</li>
            )}
          </ul>
        </Card>
      </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Ufficio"
        title="Briefing settimanale"
        subtitle={brief ? `Settimana del ${dateLabel(brief.weekOf)} · stagione ${brief.season}` : 'Il digest della settimana, generato dai risultati reali'}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { generateWeeklyBrief(s); })}>Aggiorna</Button>}
      />
      {!brief ? (
        <Card>
          <EmptyState title="Nessun briefing ancora" hint="Avanza una settimana o clicca Aggiorna."
            action={<Button onClick={() => updateActive(s => { generateWeeklyBrief(s); })}>Genera ora</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {brief.items.map((it, i) => (
            <Card
              key={i}
              kicker={it.tone}
              title={it.title}
              actions={<Badge tone={it.tone === 'brand' ? 'brand' : it.tone === 'ok' ? 'ok' : it.tone === 'warn' ? 'warn' : it.tone === 'bad' ? 'bad' : 'soft'}>{it.tone}</Badge>}
            >
              <p className="text-sm text-ink-muted leading-relaxed">{it.body}</p>
            </Card>
          ))}
        </div>
      )}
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
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-[12px] font-bold ${
      f === 'W' ? 'bg-ok/20 text-ok' : f === 'D' ? 'bg-warn/20 text-warn' : 'bg-bad/20 text-bad'
    }`}>{f}</span>
  );
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Match Day"
        title="Pre-partita"
        subtitle={`${dateLabel(report.date)} · ${report.competition} · ${report.round} · ${atmosphereLabel(report.atmosphere)}`}
        stats={[
          { label: 'Pronostico', value: `${report.predicted.home}-${report.predicted.away}`, accent: 'brand' },
          { label: 'Confidenza', value: `${report.predicted.confidence}%` },
          { label: 'H2H', value: `${report.h2h.wins}V ${report.h2h.draws}N ${report.h2h.losses}P` },
        ]}
        actions={<Button variant="primary" onClick={() => setTab('matchday')}>Vai al Match Day</Button>}
      />
      <Card flat className="match-week">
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
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card title="Minacce avversarie" padded={false}>
          <ul className="px-4 py-2">
            {report.keyThreats.map(t => (
              <li key={t.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 py-2">
                <span className="flex items-center gap-2 min-w-0">
                  <Avatar seed={t.id} size={24} label={t.name.slice(0, 2)} />
                  <span className="truncate">{t.name}</span>
                  <Badge tone="soft">{t.position}</Badge>
                </span>
                <span className="text-ink-muted text-xs shrink-0 tabular-nums">OVR {t.overall} · {t.goals} gol</span>
              </li>
            ))}
            {report.keyThreats.length === 0 && <EmptyState title="Nessun dato" hint="Nessuna minaccia rilevata." />}
          </ul>
          {(report.injuryList.length > 0 || report.suspended.length > 0) && (
            <div className="px-4 py-2.5 border-t border-line-soft text-xs text-ink-muted space-y-0.5">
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
  const myRank = ranks.find(r => r.clubId === save.clubId);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Campionato"
        title="Media Power Ranking"
        subtitle="Forma recente + qualità rosa + reputazione: la graduatoria di potenza vista dai media."
        stats={myRank ? [
          { label: 'Tua pos.', value: `#${myRank.rank}`, accent: myRank.rank <= 4 ? 'ok' : 'brand' },
          { label: 'Score', value: myRank.score, accent: 'gold' },
          { label: 'Trend', value: myRank.trend === 'up' ? '▲' : myRank.trend === 'down' ? '▼' : '–', accent: myRank.trend === 'up' ? 'ok' : myRank.trend === 'down' ? 'bad' : 'brand' },
        ] : undefined}
      />
      <Card padded={false}>
        <GameTable
          count={ranks.length}
          head={(
            <thead>
              <tr>
                <th className="w-14">#</th>
                <th>Club</th>
                <th className="tbl-center">Score</th>
                <th className="tbl-center">Forma</th>
                <th className="tbl-center">Rosa</th>
                <th className="tbl-center">Trend</th>
              </tr>
            </thead>
          )}
          renderRow={(i) => {
            const r = ranks[i];
            return (
              <>
                <td className="pl-4 font-black tabular-nums">{r.rank}</td>
                <td className="font-medium">{r.name}</td>
                <td className="tbl-center"><Badge tone="brand">{r.score}</Badge></td>
                <td className="tbl-center text-ink-muted">{r.formPts}</td>
                <td className="tbl-center">{r.squad}</td>
                <td className="tbl-center">
                  {r.trend === 'up' ? <span className="text-ok">▲</span> : r.trend === 'down' ? <span className="text-bad">▼</span> : <span className="text-ink-dim">–</span>}
                </td>
              </>
            );
          }}
        />
      </Card>
    </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Club"
        title="Tifosi & Board"
        subtitle="Gli umori tifosi scalano incassi da stadio e fiducia dirigenza. Sotto 25 scatta la crisi panchina."
        stats={[
          { label: 'Sentiment', value: Math.round(f.sentiment), accent: f.sentiment >= 60 ? 'ok' : f.sentiment >= 40 ? 'brand' : 'bad' },
          { label: 'Umore', value: fanMoodLabel(f.sentiment) },
          { label: 'Riempimento', value: `${Math.round(f.attendanceRate * 100)}%`, accent: f.attendanceRate >= 0.85 ? 'ok' : 'warn' },
          { label: 'Board', value: Math.round(f.boardMood), accent: f.boardMood >= 50 ? 'ok' : 'warn' },
        ]}
      />
      <Card title={`Curva · ${club.name}`} subtitle={f.chants}>
        <ProgressBar value={f.sentiment} className="mb-3" accent={f.sentiment >= 60 ? 'ok' : f.sentiment >= 40 ? 'brand' : 'bad'} />
        <p className="text-sm text-ink-muted">{f.streakNote}</p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-ink-muted">
          <div className="rounded-lg bg-bg-sunken px-3 py-2">Stadio <strong className="text-ink">{club.stadium}</strong> · {club.stadiumCapacity.toLocaleString('it-IT')} posti</div>
          <div className="rounded-lg bg-bg-sunken px-3 py-2">Incasso stimato <strong className="text-ok">{formatMoney(Math.round(club.stadiumCapacity * 18 * (club.reputation / 70) * f.attendanceRate))}</strong></div>
          <div className="rounded-lg bg-bg-sunken px-3 py-2">Reputazione club <strong className="text-ink">{club.reputation}</strong></div>
        </div>
      </Card>
    </div>
  );
}

function SeasonReviewSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const review = getSeasonReview(save);
  const archive = getSeasonArchive(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Fine stagione"
        title="Review di stagione"
        subtitle={review ? review.title : 'Il montaggio si genera a fine stagione — oppure forzalo ora.'}
        stats={review ? [{ label: 'Voto', value: review.grade, accent: 'gold' }] : undefined}
        actions={<Button variant="subtle" onClick={() => updateActive(s => { generateSeasonReview(s); })}>Genera / aggiorna</Button>}
      />
      {!review ? (
        <Card>
          <EmptyState title="Nessuna review ancora" hint="Si crea automaticamente a fine stagione, insieme a record e premi." />
        </Card>
      ) : (
        <Card className="relative overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-60" style={{ background: 'radial-gradient(60% 100% at 100% 0%, rgb(var(--acc) / 0.08), transparent 55%)' }} />
          <div className="relative">
            <div className="flex items-center gap-4">
              <div className="display text-[74px] font-black text-gradient leading-none">{review.grade}</div>
              <div className="min-w-0">
                <div className="font-semibold text-lg text-slate-50">{review.title}</div>
                <div className="text-sm text-ink-muted">{review.subtitle}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
              {review.stats.map(s => <Stat key={s.label} label={s.label} value={s.value} />)}
            </div>
            <ul className="space-y-2 mt-5">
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
        </Card>
      )}
      {archive.length > 1 && (
        <Card title="Archivio stagioni" padded={false}>
          <ul>
            {archive.slice(1, 8).map((a, i) => (
              <li key={a.season} className="relative flex gap-3.5 px-4 py-3 border-b border-line-soft last:border-0 hover:bg-bg-elevated/40 transition-colors">
                <span className="tl-node tl-node-done">{a.grade}</span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-200">Stagione {a.season}</div>
                  <div className="text-xs text-ink-muted truncate max-w-[16rem]">{a.subtitle}</div>
                </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Carriera"
        title="Vault highlight"
        subtitle="I momenti che restano: vittorie, derby, trasferimenti e podi della carriera."
        stats={[{ label: 'Highlight', value: list.length, accent: 'gold' }]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState title="Ancora nessun highlight" hint="Vittorie, derby, trasferimenti e podi finiscono qui automaticamente." />
        </Card>
      ) : (
        <Card padded={false}>
          <ul>
            {list.map(h => (
              <li key={h.id} className="flex gap-3.5 px-4 py-3 border-b border-line-soft last:border-0 hover:bg-bg-elevated/40 transition-colors">
                <span className="h-9 w-9 shrink-0 rounded-lg bg-bg-elevated border border-line grid place-items-center text-lg">{kindIcon(h.kind)}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-sm text-slate-100">{h.title}</div>
                  <div className="text-xs text-ink-muted mt-0.5">{h.body}</div>
                </div>
                <div className="text-[12px] text-ink-dim shrink-0 text-right tabular-nums">
                  <div>S{h.season}</div>
                  <div>{dateLabel(h.date)}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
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
    <div className="space-y-5">
      <PageHeader
        kicker="Club"
        title="Infrastrutture"
        subtitle="Ogni struttura migliora un'area: stadio → incassi, training → recupero, youth → crescita, medical → guarigioni, scouting → crediti."
        stats={[
          { label: 'Cassa', value: formatMoney(save.finances.balance), accent: 'brand' },
        ]}
      />
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <Card padded={false}>
        <ul>
          {infra.facilities.map(f => (
            <li key={f.kind} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-3 hover:bg-bg-elevated/40 transition-colors">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{facilityLabel(f.kind)}</span>
                  <Badge tone={f.level >= 4 ? 'ok' : f.level >= 2 ? 'brand' : 'soft'}>Liv. {f.level}/5</Badge>
                </div>
                <div className="text-xs text-ink-muted mt-0.5">Upgrade {formatMoney(f.upgradeCost)}</div>
                <ProgressBar value={f.level * 20} className="mt-1.5 max-w-xs" />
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
    <div className="space-y-5">
      <PageHeader
        kicker="Match Day"
        title="Discorso pre-gara"
        subtitle="Il tono giusto cambia morale, forma e aggressività della squadra prima del fischio d'inizio."
        actions={last ? <Badge tone={last.moraleDelta >= 0 ? 'ok' : 'bad'}>Ultimo: {talkToneLabel(last.tone)}</Badge> : undefined}
      />
      <Card>
        <div className="flex flex-wrap gap-2 mb-4">
          {tones.map(t => (
            <Button key={t} variant={t === last?.tone ? 'primary' : 'subtle'} onClick={() => updateActive(s => {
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
    <div className="space-y-5">
      <PageHeader
        kicker="Internazionale"
        title={report ? `Nazionale ${report.nationName}` : 'Nazionale'}
        subtitle={report?.windowLabel
          ? (report.onDuty ? `In ritiro · ${report.windowLabel}` : report.nextMonth ? `Prossima finestra: mese ${report.nextMonth}` : report.windowLabel)
          : 'Finestre FIFA: marzo, giugno, settembre, novembre'}
        stats={report && save.mode === 'football_player'
          ? [
            { label: 'Convocato', value: report.called ? 'Sì' : 'No', accent: report.called ? 'ok' : 'warn' },
            { label: 'Presenze', value: caps.length },
            { label: 'Gol', value: caps.reduce((s, c) => s + c.goals, 0), accent: 'gold' },
          ]
          : undefined}
      />
      <Card padded={false}>
        {save.mode === 'football_player' && report && (
          <div className="px-4 py-3 border-b border-line-soft">
            <div className="flex flex-wrap gap-2 items-center">
              <Badge tone={report.called ? 'ok' : 'soft'}>{report.called ? 'Convocato' : 'Non convocato'}</Badge>
              <span className="text-xs text-ink-muted">
                Il CT guarda forma, OVR e minuti. Una buona stagione al club apre la porta.
              </span>
            </div>
          </div>
        )}
        {club && (
          <div className="px-4 py-3">
            <SectionTitle>Convocati del club</SectionTitle>
            {away.length === 0
              ? <p className="text-sm text-ink-muted mt-1">Nessuno in ritiro in questa finestra.</p>
              : (
                <ul className="mt-2">
                  {away.map(p => (
                    <li key={p.id} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 py-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar seed={p.id} label={p.firstName[0] + p.lastName[0]} size={26} />
                        <span className="text-sm">{p.firstName} {p.lastName}</span>
                      </div>
                      <Badge tone="brand">{p.nationality}</Badge>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}
      </Card>
      {caps.length > 0 && (
        <Card title="Storico caps" subtitle={`${caps.length} presenze`} padded={false}>
          <ul>
            {caps.slice().reverse().slice(0, 16).map((c, i) => (
              <li key={`${c.date}-${i}`} className="flex items-center justify-between gap-2 border-b border-line-soft last:border-0 px-4 py-2.5 hover:bg-bg-elevated/40">
                <span className="text-sm truncate">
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
    <div className="space-y-5">
      <PageHeader
        kicker="La tua carriera"
        title="Il mio percorso"
        subtitle="Crescita, felicità e obiettivi personali: il focus indirizza l'allenamento settimanale."
        stats={[
          { label: 'OVR', value: p.overall, accent: 'brand' },
          { label: 'POT', value: p.potential },
          { label: 'Happiness', value: Math.round(st.happiness), accent: st.happiness >= 60 ? 'ok' : 'warn' },
          { label: 'Media heat', value: Math.round(st.mediaHeat), accent: st.mediaHeat >= 60 ? 'gold' : 'ink' },
        ]}
      />
      <Card title="Focus di crescita" subtitle="Influenza l'allenamento settimanale">
        <div className="flex flex-wrap gap-2">
          {focuses.map(f => (
            <Button key={f} variant={st.growthFocus === f ? 'primary' : 'subtle'}
              onClick={() => updateActive(s => setGrowthFocus(s, f))}>{growthFocusLabel(f)}</Button>
          ))}
        </div>
      </Card>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card title="Obiettivi personali" padded={false}>
          {st.goals.length === 0 ? (
            <EmptyState title="Nessun obiettivo personale" hint="Gli obiettivi si generano con la stagione." />
          ) : (
            <ul className="px-4 py-2">
              {st.goals.map(g => (
                <li key={g.id} className="border-b border-line-soft last:border-0 py-2.5">
                  <div className="flex justify-between mb-1.5">
                    <span className="font-medium text-sm">{g.label}</span>
                    <Badge tone={g.done ? 'ok' : 'soft'}>{g.progress}/{g.target}</Badge>
                  </div>
                  <ProgressBar value={(g.progress / Math.max(1, g.target)) * 100} accent={g.done ? 'ok' : 'brand'} />
                </li>
              ))}
            </ul>
          )}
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
    </div>
  );
}

function StoryArcSection({ save, updateActive }: { save: Save; updateActive: (m: (s: Save) => void) => void }) {
  const arcs = activeArcs(save);
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Narrativa"
        title="Archi narrativi"
        subtitle="Storie che evolvono con i tuoi risultati: crisi, corse europee, race ranking."
        stats={[{ label: 'Archi attivi', value: arcs.length, accent: 'brand' }]}
        actions={<Button variant="subtle" onClick={() => updateActive(s => {
          tickStoryArcs(s, new Rng(`${s.id}:story:${s.world.dayIndex}`));
        })}>Aggiorna</Button>}
      />
      {arcs.length === 0 ? (
        <Card>
          <EmptyState title="Nessun arco attivo" hint="Avanza le settimane: crisi, corsa europea e duelli di classifica diventano storie." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {arcs.map(a => (
            <Card
              key={a.id}
              kicker={`Capitolo ${a.stage} di ${a.maxStage}`}
              title={a.title}
              actions={<Badge tone={a.tone === 'ok' ? 'ok' : a.tone === 'warn' ? 'warn' : a.tone === 'bad' ? 'bad' : a.tone === 'brand' ? 'brand' : 'soft'}>{a.tone}</Badge>}
            >
              <p className="text-sm text-ink-muted leading-relaxed">{a.body}</p>
              <ProgressBar value={(a.stage / a.maxStage) * 100} className="mt-3" />
            </Card>
          ))}
        </div>
      )}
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
    <div className="space-y-5">
      <PageHeader
        kicker="Circuito"
        title="Race to Finals"
        subtitle="Top 8 accedono alle Finals di fine anno. La race conta solo i punti della stagione in corso."
        stats={user ? [
          { label: 'Tua pos.', value: `#${user.rank}`, accent: 'brand' },
          { label: 'Race pt', value: user.points },
          { label: 'Gap Finals', value: user.inFinals ? 'IN' : user.gapToFinals, accent: user.inFinals ? 'ok' : 'warn' },
          { label: 'Cut top8', value: cut },
        ] : undefined}
      />
      <Card padded={false}>
        <GameTable
          count={list.length}
          head={(
            <thead>
              <tr>
                <th className="w-14">#</th>
                <th>Giocatore</th>
                <th className="tbl-center">Race</th>
                <th className="tbl-center">Rank</th>
                <th className="tbl-center">Titoli</th>
              </tr>
            </thead>
          )}
          renderRow={(i) => {
            const e = list[i];
            return (
              <>
                <td className="pl-4">
                  <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-[13px] font-black tabular-nums ${e.rank <= 8 ? 'bg-ok/15 text-ok' : 'text-ink-dim'}`}>
                    {e.rank}
                  </span>
                </td>
                <td className="font-medium">{e.name}</td>
                <td className="tbl-center"><Badge tone={e.rank <= 8 ? 'ok' : 'soft'}>{e.racePoints}</Badge></td>
                <td className="tbl-center text-ink-muted">#{e.ranking}</td>
                <td className="tbl-center text-ink-muted">{e.titles}</td>
              </>
            );
          }}
        />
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
  const ready = list.filter(d => d.ready || d.pace >= 72).length;
  return (
    <div className="space-y-5">
      <PageHeader
        kicker="Scuderia"
        title="Junior Academy"
        subtitle="Sviluppa talenti settimana dopo settimana e promuovili sul sedile quando sono pronti."
        stats={[
          { label: 'Juniores', value: list.length },
          { label: 'Pronti', value: ready, accent: ready > 0 ? 'ok' : 'ink' },
        ]}
        actions={<Button variant="subtle" onClick={() => updateActive(s => {
          ensureAcademy(s, new Rng(`${s.id}:acd`));
          setMsg('Academy aggiornata');
        })}>Refresh roster</Button>}
      />
      {msg && <div className="text-xs text-accent">{msg}</div>}
      <Card padded={false}>
        {list.length === 0 ? (
          <EmptyState title="Nessun junior" hint="Clicca Refresh o avanza una settimana."
            action={<Button onClick={() => updateActive(s => { ensureAcademy(s, new Rng(`${s.id}:acd0`)); })}>Genera</Button>}
          />
        ) : (
          <ul>
            {list.map(d => (
              <li key={d.id} className="flex items-center justify-between gap-3 border-b border-line-soft last:border-0 px-4 py-3 hover:bg-bg-elevated/40 transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Avatar seed={d.id} label={d.firstName[0] + d.lastName[0]} size={28} />
                    <span className="font-medium truncate">{d.firstName} {d.lastName}</span>
                    {d.ready && <Badge tone="ok">READY</Badge>}
                  </div>
                  <div className="text-xs text-ink-muted mt-0.5">
                    {d.nationality} · {d.age}a · pace {Math.round(d.pace)} · pot {d.potential} · {d.weeksInAcademy} sett
                  </div>
                  <ProgressBar value={(d.pace / Math.max(1, d.potential)) * 100} className="mt-1.5 max-w-xs" />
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
